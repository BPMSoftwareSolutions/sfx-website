package com.sidefx.consumer.workbench;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.NullNode;
import com.sidefx.consumer.catalog.DeclarationService;
import com.sidefx.consumer.contracts.CanonicalJson;
import com.sidefx.consumer.contracts.ContractRegistry;
import com.sidefx.consumer.contracts.DocumentBytes;
import com.sidefx.consumer.contracts.StoragePolicy;
import com.sidefx.consumer.evidence.Evidence;
import com.sidefx.consumer.evidence.EvidenceService;
import com.sidefx.consumer.host.HostException;
import com.sidefx.consumer.host.HostGateway;
import com.sidefx.consumer.identity.IdentityService;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.UUID;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Consumer approval ledger. A local transaction can never undo a remote admission. */
@Service
@PreAuthorize("hasAuthority('workbench')")
public class WorkbenchService {
    private final JdbcClient jdbc;
    private final IdentityService identity;
    private final HostGateway host;
    private final DeclarationService declarations;
    private final EvidenceService evidence;
    private final ContractRegistry contracts;
    private final StoragePolicy policy;
    private final DocumentBytes documents;
    private final ObjectMapper mapper;
    private final TransactionTemplate transactions;

    public WorkbenchService(JdbcClient jdbc, IdentityService identity, HostGateway host, DeclarationService declarations,
                            EvidenceService evidence, ContractRegistry contracts, StoragePolicy policy,
                            DocumentBytes documents, ObjectMapper mapper, PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc; this.identity = identity; this.host = host; this.declarations = declarations;
        this.evidence = evidence; this.contracts = contracts; this.policy = policy; this.documents = documents; this.mapper = mapper;
        this.transactions = new TransactionTemplate(transactionManager);
        this.transactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public Interaction stage(JsonNode admission) {
        contracts.require("external/sfx-api/declared-admission", admission);
        String request = CanonicalJson.stringify(admission);
        JsonNode normalized = documents.read(request);
        // The shared wire serialization uses JavaScript binary64 numbers. Reject any loss of
        // mathematical value before resolving a declaration or asking the person to approve it.
        boolean unchanged = admission.equals((left, right) -> left.isNumber() && right.isNumber()
                ? left.decimalValue().compareTo(right.decimalValue()) : (left.equals(right) ? 0 : 1), normalized);
        if (!unchanged) throw new IllegalArgumentException("Request numbers exceed the exact supported wire representation; use the declared contract's string representation when available");
        var session = identity.recheck();
        JsonNode prepared = declarations.prepare(normalized);
        String digest = CanonicalJson.sha256(request);
        String declaration = documents.write(prepared);
        UUID id = UUID.randomUUID();
        Instant now = Instant.now();
        identity.current();
        Interaction result = checked(new Interaction(id, 1, "READY", documents.read(request), digest, null, null, now, now));
        transactions.executeWithoutResult(status -> jdbc.sql("INSERT INTO consumer_interaction(id,owner_id,session_id,version,status,request_json,request_digest,declaration_json,created_at,updated_at) VALUES (?,?,?,1,'READY',?,?,?,?,?)")
                .params(id.toString(), session.principalId(), session.sessionId(), request, digest, declaration, now.toString(), now.toString()).update());
        return result;
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public Interaction approve(UUID id, long expectedVersion, String digest) {
        var session = identity.recheck();
        Stored stored = load(id, session.principalId());
        Interaction pending = stored.interaction();
        if (!"READY".equals(stored.status()) || pending.version() != expectedVersion || !pending.digest().equals(digest))
            throw conflict();
        if (!stored.sessionId().equals(session.sessionId()))
            throw new IllegalArgumentException("Review and stage this request in the current session before approving it");
        declarations.requireCurrent(stored.declaration());
        identity.current();
        // This commits before network I/O. A crash after this point remains uncertain, never retryable.
        transactions.executeWithoutResult(tx -> {
            int changed = jdbc.sql("UPDATE consumer_interaction SET status='SUBMITTING', version=version+1, updated_at=? WHERE id=? AND owner_id=? AND version=? AND status='READY' AND request_digest=?")
                    .params(Instant.now().toString(), id.toString(), session.principalId(), expectedVersion, digest).update();
            if (changed != 1) throw conflict();
        });
        String finalStatus;
        String disposition;
        String runId = null;
        try {
            identity.current();
            JsonNode admitted = host.call("admitRun", session.bearer(), Map.of(), pending.request(), id.toString());
            contracts.require("external/sfx-api/admitted", admitted);
            runId = admitted.path("runId").textValue();
            finalStatus = "ADMITTED";
            disposition = "ACCEPTED";
        } catch (HostException failure) {
            finalStatus = failure.disposition() == HostException.Disposition.REFUSED ? "REFUSED" : "UNCERTAIN";
            disposition = failure.disposition().name();
        } catch (RuntimeException failure) {
            finalStatus = "UNCERTAIN";
            disposition = "ADMISSION_UNCONFIRMED";
        }
        String retainedRun = runId;
        String retainedStatus = finalStatus;
        String retainedDisposition = disposition;
        transactions.executeWithoutResult(tx -> {
            int changed = jdbc.sql("UPDATE consumer_interaction SET status=?, run_id=?, disposition=?, version=version+1, updated_at=? WHERE id=? AND owner_id=? AND status='SUBMITTING'")
                    .param(1, retainedStatus).param(2, retainedRun, java.sql.Types.VARCHAR).param(3, retainedDisposition)
                    .param(4, Instant.now().toString()).param(5, id.toString()).param(6, session.principalId()).update();
            if (changed != 1) throw new IllegalStateException("Admission outcome could not be retained; do not resubmit");
        });
        identity.current(); // Keep the remote outcome durably, but do not return private data after logout.
        return load(id, session.principalId()).interaction();
    }

    public Interaction get(UUID id) { return load(id, identity.current().principalId()).interaction(); }

    public List<Interaction> list() {
        return jdbc.sql("SELECT * FROM consumer_interaction WHERE owner_id=? ORDER BY created_at DESC LIMIT ?")
                .params(identity.current().principalId(), policy.listLimit()).query((rs, row) -> map(rs, row).interaction()).list();
    }

    public Observation observe(UUID id) {
        var session = identity.recheck();
        Interaction interaction = load(id, session.principalId()).interaction();
        if (interaction.runId() == null) throw new IllegalArgumentException("This interaction has no confirmed run to observe");
        JsonNode run = host.call("readRun", session.bearer(), Map.of("runId", interaction.runId()), null, null);
        String runId = interaction.runId();
        if (!runId.equals(run.path("runId").asText()) || (run.path("run").isObject() && !runId.equals(run.path("run").path("runId").asText())))
            throw new IllegalStateException("Run identity does not match the requested run");
        identity.current();
        Evidence retained = null;
        if (run.path("run").path("output").path("available").asBoolean(false)) retained = evidence.retain(runId);
        var observation = new Observation(interaction, run, retained == null ? NullNode.getInstance() : retained.document(),
                retained == null ? null : retained.id());
        contracts.require("consumer/observation", mapper.valueToTree(observation));
        return observation;
    }

    private Stored load(UUID id, String owner) {
        return jdbc.sql("SELECT * FROM consumer_interaction WHERE id=? AND owner_id=?")
                .params(id.toString(), owner).query(this::map).optional()
                .orElseThrow(() -> new NoSuchElementException("Interaction is unavailable"));
    }

    private Stored map(ResultSet rs, int row) throws SQLException {
        String text = rs.getString("request_json");
        String digest = rs.getString("request_digest");
        if (!CanonicalJson.sha256(text).equals(digest)) throw new IllegalStateException("Retained approval digest mismatch");
        JsonNode prepared = documents.read(rs.getString("declaration_json"));
        contracts.require("consumer/prepared-invocation", prepared);
        JsonNode request = documents.read(text);
        if (!prepared.path("body").equals(request) || !CanonicalJson.digest(request).equals(prepared.path("bodyDigest").asText()))
            throw new IllegalStateException("Retained declaration does not match the approved request");
        String status = rs.getString("status");
        String visibleStatus = "SUBMITTING".equals(status) ? "UNCERTAIN" : status;
        String disposition = "SUBMITTING".equals(status) ? "ADMISSION_UNCONFIRMED" : rs.getString("disposition");
        Interaction interaction = checked(new Interaction(UUID.fromString(rs.getString("id")), rs.getLong("version"), visibleStatus,
                request, digest, rs.getString("run_id"), disposition, Instant.parse(rs.getString("created_at")), Instant.parse(rs.getString("updated_at"))));
        return new Stored(interaction, status, rs.getString("session_id"), prepared);
    }

    private Interaction checked(Interaction interaction) { contracts.require("consumer/interaction", mapper.valueToTree(interaction)); return interaction; }
    private OptimisticLockingFailureException conflict() {
        return new OptimisticLockingFailureException("The reviewed request changed or was already submitted. No additional admission was sent.");
    }
    private record Stored(Interaction interaction, String status, String sessionId, JsonNode declaration) {}
}

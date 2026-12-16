package com.sidefx.consumer.workbench;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sidefx.consumer.authoring.DraftService;
import com.sidefx.consumer.catalog.CatalogService;
import com.sidefx.consumer.contracts.CanonicalJson;
import com.sidefx.consumer.evidence.EvidenceService;
import com.sidefx.consumer.host.HostException;
import com.sidefx.consumer.host.HostGateway;
import com.sidefx.consumer.host.HostResponse;
import com.sidefx.consumer.identity.ConsumerSession;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:consumer-persistence;DB_CLOSE_DELAY=-1")
class ConsumerPersistenceTest {
    private static final String CAPABILITY = "example-declaration";
    private static final String NAMESPACE = "example:namespace";
    private static final String RUN = "6f891600-ebec-8848-b8b9-22a780323cce";
    @Autowired ObjectMapper json;
    @Autowired DraftService drafts;
    @Autowired CatalogService catalog;
    @Autowired WorkbenchService workbench;
    @Autowired ConversationService conversations;
    @Autowired EvidenceService evidence;
    @Autowired JdbcClient jdbc;
    @Autowired PlatformTransactionManager transactionManager;
    @MockitoBean HostGateway host;
    private ConsumerSession session;
    private Authentication authentication;

    @BeforeEach void authenticateAndDeclare() throws Exception {
        session = new ConsumerSession(UUID.randomUUID().toString(), UUID.randomUUID().toString(), Instant.now().plusSeconds(600), "test-bearer");
        authentication = authentication(session);
        SecurityContextHolder.getContext().setAuthentication(authentication);
        when(host.call(eq("readSession"), anyString(), eq(Map.of()), isNull(), isNull())).thenAnswer(call -> json.createObjectNode()
                .put("status", "READ").put("kind", "user").put("principalId", session.principalId()).put("sessionId", session.sessionId())
                .put("sessionExpiresAt", session.expiresAt().toString()));
        declaration(1);
        when(host.call(eq("admitRun"), anyString(), eq(Map.of()), any(), anyString())).thenReturn(json.createObjectNode().put("runId", RUN));
    }

    @AfterEach void clearSecurity() { SecurityContextHolder.clearContext(); }

    @Test void concurrentContinuationProposalsClaimOnceAndCancelledClaimCanBeReplaced() throws Exception {
        var reference=json.createObjectNode().put("runId",RUN).put("conversationId",UUID.randomUUID().toString());
        var ready=new CountDownLatch(2);var start=new CountDownLatch(1);
        try(var executor=Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<Boolean> proposal=()->{SecurityContextHolder.getContext().setAuthentication(authentication);ready.countDown();start.await();try{conversations.proposeContinuation(null,"Continue the original objective",reference);return true;}catch(OptimisticLockingFailureException conflict){return false;}finally{SecurityContextHolder.clearContext();}};
            var a=executor.submit(proposal);var b=executor.submit(proposal);assertThat(ready.await(10,TimeUnit.SECONDS)).isTrue();start.countDown();
            assertThat(List.of(a.get(10,TimeUnit.SECONDS),b.get(10,TimeUnit.SECONDS))).containsExactlyInAnyOrder(true,false);
        }
        var entry=conversations.list().getFirst();var original=conversations.get(entry.conversationId());String turn=original.document().path("turns").get(0).path("turnId").asText();
        var cancelled=conversations.cancel(entry.conversationId(),original.version(),turn);
        var replacement=conversations.proposeContinuation(null,"Continue the original objective",reference);
        assertThat(replacement.document().path("turns").get(0).path("continues")).isEqualTo(reference);
        assertThatThrownBy(()->conversations.restore(entry.conversationId(),cancelled.version(),turn)).isInstanceOf(OptimisticLockingFailureException.class);
        verify(host,never()).call(eq("admitRun"),anyString(),anyMap(),any(),anyString());
    }

    @Test void immutableRevisionsRejectStaleEditsAndIsolateOwners() {
        var first = drafts.create("Original", json.createObjectNode().put("value", 1));
        var second = drafts.update(first.id(), first.version(), "Changed", json.createObjectNode().put("value", 2));
        assertThatThrownBy(() -> drafts.update(first.id(), first.version(), "Stale", json.createObjectNode().put("value", 3)))
                .isInstanceOf(OptimisticLockingFailureException.class);
        assertThat(drafts.get(first.id())).isEqualTo(second);
        assertThat(drafts.history(first.id())).extracting(revision -> revision.document().path("value").intValue()).containsExactly(2, 1);
        var stranger = new ConsumerSession(UUID.randomUUID().toString(), UUID.randomUUID().toString(), Instant.now().plusSeconds(600), "other-bearer");
        SecurityContextHolder.getContext().setAuthentication(authentication(stranger));
        assertThat(drafts.list()).isEmpty();
        assertThatThrownBy(() -> drafts.get(first.id())).isInstanceOf(NoSuchElementException.class);
        assertThatThrownBy(() -> drafts.update(first.id(), 2, "Intrusion", json.createObjectNode())).isInstanceOf(OptimisticLockingFailureException.class);
        assertThatThrownBy(() -> drafts.history(first.id())).isInstanceOf(NoSuchElementException.class);
    }

    @Test void draftPointerAndRevisionRollBackTogether() {
        String owner = session.principalId();
        assertThatThrownBy(() -> new TransactionTemplate(transactionManager).execute(status -> {
            drafts.create("Rolled back", json.createObjectNode());
            throw new IllegalStateException("simulated interruption");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(drafts.list()).isEmpty();
        assertThat(jdbc.sql("SELECT COUNT(*) FROM consumer_draft_revision r JOIN consumer_draft d ON d.id=r.draft_id WHERE d.owner_id=?")
                .param(owner).query(Long.class).single()).isZero();
    }

    @Test void readsNeverAdmitAndApprovalForwardsExactReviewedRequestOnce() throws Exception {
        JsonNode request = request("Escaping: \"quoted\"\n雪 & <script>literal</script>");
        var staged = workbench.stage(request);
        String prepared=jdbc.sql("SELECT declaration_json FROM consumer_interaction WHERE id=?").param(staged.id().toString()).query(String.class).single();
        assertThat(prepared).doesNotContain("schemaText");
        assertThat(json.readTree(prepared).path("referenceVersion").asInt()).isEqualTo(1);
        assertThat(workbench.get(staged.id()).request()).isEqualTo(request);
        assertThat(workbench.list()).hasSize(1);
        verify(host, never()).call(eq("admitRun"), anyString(), anyMap(), any(), anyString());
        assertThatThrownBy(() -> workbench.approve(staged.id(), staged.version(), "sha256:" + "0".repeat(64)))
                .isInstanceOf(OptimisticLockingFailureException.class);
        var approved = workbench.approve(staged.id(), staged.version(), staged.digest());
        assertThat(approved.status()).isEqualTo("ADMITTED");
        assertThat(approved.runId()).isEqualTo(RUN);
        verify(host).call("admitRun", session.bearer(), Map.of(), request, staged.id().toString());
        assertThatThrownBy(() -> workbench.approve(staged.id(), staged.version(), staged.digest()))
                .isInstanceOf(OptimisticLockingFailureException.class);
        verify(host, times(1)).call(eq("admitRun"), anyString(), anyMap(), any(), anyString());
    }

    @Test void changedDeclarationRequiresFreshReviewBeforeAnySubmission() throws Exception {
        var staged = workbench.stage(request("a"));
        declaration(2);
        assertThatThrownBy(() -> workbench.approve(staged.id(), staged.version(), staged.digest()))
                .isInstanceOf(OptimisticLockingFailureException.class);
        assertThat(workbench.get(staged.id()).status()).isEqualTo("READY");
        verify(host, never()).call(eq("admitRun"), anyString(), anyMap(), any(), anyString());
    }

    @Test void uncertainAndInterruptedAdmissionsCannotBeResubmitted() {
        when(host.call(eq("admitRun"), anyString(), anyMap(), any(), anyString()))
                .thenThrow(new HostException(HostException.Disposition.UNCERTAIN));
        var staged = workbench.stage(request("uncertain"));
        var result = workbench.approve(staged.id(), staged.version(), staged.digest());
        assertThat(result.status()).isEqualTo("UNCERTAIN");
        assertThatThrownBy(() -> workbench.approve(staged.id(), result.version(), result.digest()))
                .isInstanceOf(OptimisticLockingFailureException.class);
        var interrupted = workbench.stage(request("interrupted"));
        jdbc.sql("UPDATE consumer_interaction SET status='SUBMITTING' WHERE id=?").param(interrupted.id().toString()).update();
        assertThat(workbench.get(interrupted.id()).status()).isEqualTo("UNCERTAIN");
        assertThatThrownBy(() -> workbench.approve(interrupted.id(), interrupted.version(), interrupted.digest()))
                .isInstanceOf(OptimisticLockingFailureException.class);
        verify(host, times(1)).call(eq("admitRun"), anyString(), anyMap(), any(), anyString());
    }

    @Test void simultaneousApprovalCannotCrossTheCommittedSubmissionClaim() throws Exception {
        var staged = workbench.stage(request("race"));
        var enteredHost = new CountDownLatch(1);
        var completeHost = new CountDownLatch(1);
        when(host.call(eq("admitRun"), anyString(), anyMap(), any(), anyString())).thenAnswer(call -> {
            enteredHost.countDown();
            if (!completeHost.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("test did not release Host");
            return json.createObjectNode().put("runId", RUN);
        });
        try (var executor = Executors.newSingleThreadExecutor()) {
            var first = executor.submit(() -> {
                SecurityContextHolder.getContext().setAuthentication(authentication);
                try { return workbench.approve(staged.id(), staged.version(), staged.digest()); }
                finally { SecurityContextHolder.clearContext(); }
            });
            assertThat(enteredHost.await(5, TimeUnit.SECONDS)).isTrue();
            try {
                assertThat(workbench.get(staged.id()).status()).isEqualTo("UNCERTAIN");
                assertThatThrownBy(() -> workbench.approve(staged.id(), staged.version(), staged.digest()))
                        .isInstanceOf(OptimisticLockingFailureException.class);
            } finally { completeHost.countDown(); }
            assertThat(first.get(5, TimeUnit.SECONDS).status()).isEqualTo("ADMITTED");
        }
        verify(host, times(1)).call(eq("admitRun"), anyString(), anyMap(), any(), anyString());
    }

    @Test void evidenceReferencesDeliverVerifiedOriginalBytesWithoutPersistentCopies() throws Exception {
        String original = "{\n  \"status\":\"READ\",\"runId\":\"" + RUN + "\",\"output\":{\"amount\":0.12345678901234567890123456789,\"unfulfilled\":true,\"nested\":{\"payload\":\"" + "x".repeat(100_000) + "\"}}\n}";
        JsonNode body = json.readTree(original);
        when(host.callResponse(eq("readRunOutput"), anyString(), eq(Map.of("runId", RUN)), isNull(), isNull()))
                .thenReturn(new HostResponse(body, original, CanonicalJson.sha256(original)));
        var retained = evidence.retain(RUN);
        assertThat(evidence.get(retained.id()).document()).isEqualTo(body);
        assertThat(evidence.get(retained.id()).document().path("output").path("amount").decimalValue())
                .isEqualByComparingTo(new java.math.BigDecimal("0.12345678901234567890123456789"));
        assertThat(evidence.export(retained.id())).isEqualTo(original);
        assertThat(retained.verification()).isEqualTo("TRANSPORT_VALIDATED_DOMAIN_UNVERIFIED");
        assertThat(evidence.retain(RUN).id()).isEqualTo(retained.id());
        clearInvocations(host);
        assertThat(evidence.list()).allSatisfy(reference -> assertThat(reference.document()).isNull());
        verifyNoInteractions(host);
        assertThat(jdbc.sql("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE LOWER(TABLE_NAME)='consumer_evidence' AND LOWER(COLUMN_NAME)='document'").query(Long.class).single()).isZero();
        when(host.callResponse(eq("readRunOutput"), anyString(), eq(Map.of("runId", RUN)), isNull(), isNull()))
                .thenReturn(response(body));
        // Even semantically identical JSON with different exact bytes is not the retained original.
        assertThatThrownBy(() -> evidence.get(retained.id())).isInstanceOfSatisfying(HostException.class,
                failure -> assertThat(failure.code()).isEqualTo("EVIDENCE_DIGEST_MISMATCH"));
    }

    @Test void observationPreservesUnfulfilledOutputAndNeverInfersDomainSuccess() throws Exception {
        var staged = workbench.stage(request("observe"));
        var approved = workbench.approve(staged.id(), staged.version(), staged.digest());
        JsonNode run = json.readTree("{\"status\":\"READ\",\"runId\":\"" + RUN + "\",\"run\":{\"runId\":\"" + RUN + "\",\"state\":\"completed\",\"output\":{\"available\":true}}}");
        JsonNode output = json.readTree("{\"status\":\"READ\",\"runId\":\"" + RUN + "\",\"output\":{\"objectiveFulfillment\":\"NOT_FULFILLED\",\"nested\":{\"everything\":[1,2,3]}}}");
        when(host.call(eq("readRun"), anyString(), eq(Map.of("runId", RUN)), isNull(), isNull())).thenReturn(run);
        when(host.callResponse(eq("readRunOutput"), anyString(), eq(Map.of("runId", RUN)), isNull(), isNull())).thenReturn(response(output));
        var observed = workbench.observe(approved.id());
        assertThat(observed.output()).isEqualTo(output);
        assertThat(evidence.get(observed.evidenceId()).document()).isEqualTo(output);
        verify(host, times(1)).call(eq("admitRun"), anyString(), anyMap(), any(), anyString());
    }

    @Test void sessionEndingDuringOutputReadPreventsRetention() {
        var body = json.createObjectNode().put("status", "READ").put("runId", RUN);
        body.set("output", json.createObjectNode());
        when(host.callResponse(eq("readRunOutput"), anyString(), anyMap(), isNull(), isNull())).thenAnswer(call -> {
            session.end();
            return response(body);
        });
        assertThatThrownBy(() -> evidence.retain(RUN)).isInstanceOf(org.springframework.security.core.AuthenticationException.class);
        assertThat(jdbc.sql("SELECT COUNT(*) FROM consumer_evidence WHERE owner_id=?").param(session.principalId()).query(Long.class).single()).isZero();
    }

    @Test void sessionEndingDuringCatalogueReadPreventsPrivateDataDelivery() {
        when(host.call(eq("readCircuits"), anyString(), eq(Map.of()), isNull(), isNull())).thenAnswer(call -> {
            session.end();
            return json.createArrayNode();
        });
        assertThatThrownBy(catalog::list).isInstanceOf(org.springframework.security.core.AuthenticationException.class);
    }

    @Test void sessionEndingDuringAdmissionRetainsRemoteEffectButRejectsTheReturnedView() {
        var staged = workbench.stage(request("session expiry while in flight"));
        when(host.call(eq("admitRun"), anyString(), anyMap(), any(), anyString())).thenAnswer(call -> {
            session.end();
            return json.createObjectNode().put("runId", RUN);
        });
        assertThatThrownBy(() -> workbench.approve(staged.id(), staged.version(), staged.digest()))
                .isInstanceOf(org.springframework.security.core.AuthenticationException.class);
        assertThat(jdbc.sql("SELECT status FROM consumer_interaction WHERE id=? AND owner_id=?")
                .params(staged.id().toString(), session.principalId()).query(String.class).single()).isEqualTo("ADMITTED");
        assertThat(jdbc.sql("SELECT run_id FROM consumer_interaction WHERE id=? AND owner_id=?")
                .params(staged.id().toString(), session.principalId()).query(String.class).single()).isEqualTo(RUN);
        verify(host, times(1)).call(eq("admitRun"), anyString(), anyMap(), any(), anyString());
    }

    @Test void precisionLosingAdmissionNumbersAreRejectedBeforeDeclarationReads() throws Exception {
        JsonNode request = request("precision");
        ((com.fasterxml.jackson.databind.node.ObjectNode) request.path("input")).put("amount", new java.math.BigDecimal("0.12345678901234567890123456789"));
        assertThatThrownBy(() -> workbench.stage(request)).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("wire representation");
        ((com.fasterxml.jackson.databind.node.ObjectNode) request.path("input")).remove("amount");
        ((com.fasterxml.jackson.databind.node.ObjectNode) request.path("input")).put("count", new java.math.BigInteger("9007199254740993"));
        assertThatThrownBy(() -> workbench.stage(request)).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("wire representation");
        verify(host, never()).callResponse(eq("readCircuits"), anyString(), anyMap(), isNull(), isNull());
        assertThat(workbench.list()).isEmpty();
        // Drafts keep the submitted numeric value; no wire serialization happens for local state.
        var draft = drafts.create("Exact numbers", request);
        assertThat(drafts.get(draft.id()).document().path("input").path("count").bigIntegerValue())
                .isEqualTo(new java.math.BigInteger("9007199254740993"));
        ((com.fasterxml.jackson.databind.node.ObjectNode) request.path("input")).remove("count");
        ((com.fasterxml.jackson.databind.node.ObjectNode) request.path("input")).put("amount", new java.math.BigDecimal("1.000"));
        var exact = workbench.stage(request);
        assertThat(exact.request().path("input").path("amount").decimalValue()).isEqualByComparingTo("1");
    }

    private JsonNode request(String message) {
        var body = json.createObjectNode().put("object", "capability").put("operation", "observe").put("subject", CAPABILITY).put("namespace", NAMESPACE);
        body.set("input", json.createObjectNode().put("message", message));
        return body;
    }

    private void declaration(int revision) throws Exception {
        JsonNode schema = json.readTree("{\"$schema\":\"https://json-schema.org/draft/2020-12/schema\",\"type\":\"object\",\"properties\":{\"message\":{\"type\":\"string\"},\"amount\":{\"type\":\"number\"}},\"required\":[\"message\"],\"additionalProperties\":false}");
        var catalog = json.createArrayNode().add(json.createObjectNode().put("capabilityId", CAPABILITY).put("namespaceId", NAMESPACE));
        var details = json.createObjectNode().put("contractId", "capability-details.v1").put("status", "READ")
                .put("capabilityId", CAPABILITY).put("namespaceId", NAMESPACE).put("capabilityVersionPk", revision);
        var sets = details.putObject("sets");
        sets.putArray("scenarios").add(json.createObjectNode().put("is_root", true).put("scenario_id", "root"));
        sets.putArray("contracts").add(json.createObjectNode().put("scenario_id", "root").put("contract_role", "INPUT")
                .put("contract_id", "example-input.v1").put("contract_version_pk", 11).put("schema_digest", CanonicalJson.sha256(CanonicalJson.stringify(schema)).substring(7)));
        var scenario = json.createObjectNode().put("contractId", "live-scenario-circuit.v1").put("status", "AVAILABLE").put("capabilityId", CAPABILITY);
        scenario.putObject("detail").put("id", "contract:11").put("kind", "contract").put("label", "example-input.v1").put("status", "DECLARED").set("body", schema);
        when(host.callResponse(eq("readCircuits"), anyString(), eq(Map.of()), isNull(), isNull())).thenReturn(response(catalog));
        when(host.callResponse(eq("readCircuitDetails"), anyString(), eq(Map.of("capabilityId", CAPABILITY)), isNull(), isNull())).thenReturn(response(details));
        when(host.callResponse(eq("readCircuitScenario"), anyString(), eq(Map.of("capabilityId", CAPABILITY, "detailId", "contract:11")), isNull(), isNull())).thenReturn(response(scenario));
    }

    private HostResponse response(JsonNode node) {
        String text = CanonicalJson.stringify(node);
        return new HostResponse(node, text, CanonicalJson.sha256(text));
    }
    private Authentication authentication(ConsumerSession principal) {
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, List.of(new SimpleGrantedAuthority("workbench")));
    }
}

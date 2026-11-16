// Draft flight action: one natural objective, then independent retained-evidence proof.
// Run only as a step of the composed, retained and opened proof mission.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { openCliSession } from '../../../../scripts/records/cli-session.mjs';
import { createSfxApiClient } from '../../../../src/sfx-api/client.js';
import { sfxApiPolicy } from '../../../../src/policy/sfx-api.js';
import { evaluateDeclared } from '../../../../src/lib/json-schema.js';
import { evaluationProfile } from '../../../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';
import { canonicalJson } from '../../../../src/lib/composition.js';
import { observe, session } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { sha256, requireProof, readCompleteRun, executionsOf, executionReceipt, retainedBytes,
  retainedTurnsSql, verifyTurns, verifyStructured } from './read-proof.mjs';
import { verifyReport } from './report-proof.mjs';

const input = JSON.parse(process.argv[2]);
const runs = [], progress = { stage: 'pins', caseId: input.caseId };
const emit = record => console.error(JSON.stringify(record));
const valid = (schema, value) => {
  const r = evaluateDeclared(schema, [value], { profile: evaluationProfile, timeoutMs: workbenchPolicy.authoring.evaluationMs });
  return r.state === 'supported' && r.results?.[0]?.valid === true;
};
async function call(capabilityId, request, timeout = 120) {
  const result = await observe(capabilityId, request, { timeout });
  if (result.runId) runs.push(result.runId);
  emit({ capabilityId, runId: result.runId, stage: progress.stage, exitCode: result.exitCode });
  requireProof(result.runId && result.exitCode === 0 && result.output !== null, 'ESTATE_CALL_DID_NOT_RETURN');
  return result;
}
async function retainProof(principal, events, output) {
  const runId = `local-${crypto.randomUUID()}`, writerId = 'frontier';
  const invoke = async (capabilityId, request, expected) => {
    const result = await call(capabilityId, request);
    requireProof(result.output.status === expected, 'PROOF_RETENTION_NOT_ESTABLISHED');
    return result;
  };
  await invoke('register-run-evidence', { runId, writerId, principalId: principal.principalId, sessionId: principal.sessionId,
    capabilityId: input.proofAgentId, namespaceId: 'frontier:local-work' }, 'REGISTERED');
  const at = new Date().toISOString();
  const chunks = events.map((event, i) => {
    const content = zlib.brotliCompressSync(Buffer.from(JSON.stringify([{ cursor: i + 1, at, caseId: input.caseId, ...event }])));
    requireProof(content.length <= input.retentionChunkLimit, 'PROOF_EVIDENCE_CHUNK_EXCEEDS_BOUND');
    return { firstCursor: i + 1, lastCursor: i + 1, recordCount: 1, sha256: sha256(content).slice(7), content: content.toString('base64') };
  });
  await invoke('append-run-trace-chunks', { runId, writerId, chunks }, 'STORED');
  const completed = await invoke('complete-run-evidence', { runId, writerId,
    runJson: JSON.stringify({ runId, state: output.ok ? 'completed' : 'failed', executor: 'frontier', tool: 'Codex',
      startedAt: at, endedAt: new Date().toISOString(), eventCount: events.length }),
    outputJson: JSON.stringify(output), latestCursor: events.length }, 'STORED');
  const read = await invoke('read-run-evidence', { runId, principalId: principal.principalId }, 'READ');
  requireProof(read.output.captureStatus === 'complete' && read.output.traceComplete === true
    && read.output.latestCursor === events.length, 'PROOF_EVIDENCE_READBACK_INCOMPLETE');
  return { runId, materialDigest: completed.output.materialDigest, readRunId: read.runId, verified: true };
}

try {
  for (const pin of input.pins) requireProof(sha256(fs.readFileSync(pin.path)) === pin.digest, 'PINNED_SOURCE_CHANGED');
  for (const pin of JSON.parse(fs.readFileSync(input.sourcePinsPath, 'utf8')))
    requireProof(sha256(fs.readFileSync(pin.path)) === pin.digest, 'PINNED_SOURCE_CHANGED');
  const rootAuthority = JSON.parse(fs.readFileSync(input.rootAuthorityPath, 'utf8'));
  const requestSchema = rootAuthority.contracts.find(c => c.id === rootAuthority.cli.input.contract)?.schema;
  const artifactAuthority = JSON.parse(fs.readFileSync(input.artifactAuthorityPath, 'utf8'));
  const artifactInputSchema = artifactAuthority.contracts.find(c => c.id === artifactAuthority.cli.input.contract)?.schema;
  const acceptancePolicy = JSON.parse(fs.readFileSync(input.acceptancePolicyPath, 'utf8'));
  const auth = await openCliSession();
  requireProof(!('why' in auth), 'AUTHENTICATED_SESSION_REQUIRED');
  const principal = await session();
  requireProof(principal?.principalId && principal.sessionId, 'AUTHENTICATED_PRINCIPAL_REQUIRED');
  const logger = { debug() {}, info() {}, warn() {}, error() {} };
  const client = createSfxApiClient({ origin: auth.endpoint, policy: sfxApiPolicy, logger });
  const conversationId = crypto.randomUUID();
  const request = { ...structuredClone(input.requestTemplate), principalId: principal.principalId, conversationId };
  requireProof((request.objective ?? request.payload?.objective) === input.objective, 'ORIGINAL_OBJECTIVE_CHANGED');
  requireProof(requestSchema && valid(requestSchema, request), 'ROOT_REQUEST_SCHEMA_NOT_SATISFIED');
  progress.stage = 'natural-objective';
  const admitted = await call('request-capability-from-objective-v3', request, input.objectiveTimeoutSeconds);
  progress.stage = 'complete-retained-read';
  const run = await readCompleteRun({ client, token: auth.token, runId: admitted.runId });
  const root = run.output;
  requireProof(canonicalJson(root) === canonicalJson(admitted.output), 'ROOT_OUTPUT_READBACK_CHANGED');
  requireProof(root.contractId === 'objective-pursuit.v1' && root.conversationId === conversationId
    && root.principalId === principal.principalId && root.objective === input.objective, 'ROOT_OBJECTIVE_IDENTITY_MISMATCH');
  const closed = root.objectiveFulfillment === 'FULFILLED' && root.pursuitDisposition === 'ANSWERED'
    && root.summaryDisposition === 'ANSWERED' && root.summaryStatus === 'AVAILABLE' && root.continuation == null
    && root.verification?.status === 'FULFILLED' && root.retention?.recordDisposition === 'COMMITTED';
  requireProof(closed, 'OBJECTIVE_NOT_CLOSED');
  requireProof(root.callsFailed === 0 && root.callsDeviated === 0, 'ROOT_CALL_FAILURE_OR_DEVIATION');
  const turnRead = await call('sql-database-reader', { dataSource: 'sfx-estate-database', statement: retainedTurnsSql,
    resultColumn: 'value', input: { conversationId } });
  const turns = verifyTurns(turnRead.output, root);
  const admittedContract = turns.find(turn => turn.value.control?.objectiveState?.contract)?.value.control.objectiveState.contract;
  requireProof(admittedContract?.body?.requestId === conversationId && admittedContract.body.principalId === principal.principalId,
    'ADMITTED_CONTRACT_IDENTITY_MISSING');
  const calls = turns.filter(t => t.value.action === 'CALL');
  const signatures = calls.map(t => canonicalJson({ capability: t.value.capability, input: t.value.input }));
  requireProof(calls.every(t => t.value.blocked == null) && new Set(signatures).size === signatures.length,
    'REPEAT_CALL_OR_BLOCKED_LOOP_OBSERVED');
  const payloadCache = new Map();
  async function artifactBytes(reference) {
    if (payloadCache.has(reference.digest)) {
      const bytes = payloadCache.get(reference.digest);
      requireProof(reference.byteLength === undefined || bytes.length === reference.byteLength, 'PAYLOAD_REFERENCE_LENGTH_MISMATCH');
      return bytes;
    }
    const payload = { [input.artifactDigestInput]: reference.digest };
    requireProof(artifactInputSchema && valid(artifactInputSchema, payload), 'ARTIFACT_REQUEST_SCHEMA_NOT_SATISFIED');
    const read = await call('read-retained-artifact', payload);
    const bytes = retainedBytes(read.output, reference);
    payloadCache.set(reference.digest, bytes);
    return bytes;
  }
  progress.stage = 'finance-receipts';
  const financeExecutions = executionsOf(run.events, 'fetch-finance15-module');
  requireProof(financeExecutions.length >= input.modules.length, 'REQUIRED_FINANCE_INVOCATIONS_MISSING');
  const financeEvents = financeExecutions.map(execution => executionReceipt(execution, 'fetch-finance15-module-result.v1', ['FETCHED', 'RETURNED']));
  let finance = [];
  let report = null, structured = null, ui = null;
  if (input.requireReport) {
    progress.stage = 'report-artifact';
    const reports = executionsOf(run.events, 'generate-executive-financial-report');
    requireProof(reports.length === 1, 'REPORT_CALL_COUNT_NOT_ONE');
    const reference = executionReceipt(reports[0], 'executive-financial-report.v1', 'GENERATED');
    const reportCalls = calls.filter(t => t.value.capability === 'generate-executive-financial-report');
    requireProof(reportCalls.length === 1 && reportCalls[0].value.disposition === 'terminated', 'RETAINED_REPORT_CALL_NOT_PROVED');
    const reportProof = await verifyReport(reportCalls[0].value.result, { ticker: input.ticker, modules: input.modules, principalId: principal.principalId,
      artifactBytes, ledgerPolicy: input.reportLedgerPolicy });
    report = { ...reference, retainedTurn: reportCalls[0].turn, receiptDigest: reportCalls[0].receiptDigest, ...reportProof };
    finance = reportProof.financeLedger;
    requireProof(financeEvents.length === finance.length && financeEvents.every(f => f.invocationCursor > reference.invocationCursor
      && f.returnCursor < reference.returnCursor), 'REPORT_FINANCE_EXECUTION_LEDGER_MISMATCH');
    // The source-confirmed ledger preserves the order of the two sequential fetches.
    finance = finance.map((entry, index) => ({ ...entry, ...financeEvents[index] }));
  }
  if (root.verification?.verificationKind === 'STRUCTURED_ACCEPTANCE') {
    progress.stage = 'structured-evidence-readback';
    const v = root.verification;
    requireProof(v?.verificationKind === 'STRUCTURED_ACCEPTANCE', 'STRUCTURED_BRANCH_NOT_PROVED');
    const reconstructed = await call('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value',
      statement: "EXEC analysis.objective_fulfillment_verification_v1 @input=@input,@phase=N'evidence';",
      input: { conversationId, publicationTurn: v.publicationTurn, objective: input.objective,
        expectedObjectiveRevision: v.objectiveRevision, expectedPublicationReceiptDigest: v.publicationReceiptDigest } });
    structured = verifyStructured(root, turns, reconstructed.output, acceptancePolicy);
  }
  requireProof(input.modules.every(module => finance.some(f => f.module === module)), 'FINANCE_MODULE_COVERAGE_INCOMPLETE');
  requireProof(input.modules.every(module => finance.filter(f => f.module === module).length === 1), 'REPEATED_FINANCE_FETCH_OBSERVED');
  const observation = { ok: true, caseId: input.caseId, runId: admitted.runId, conversationId,
    principalId: principal.principalId, objective: input.objective, trace: run.summary,
    parent: { objectiveFulfillment: root.objectiveFulfillment, pursuitDisposition: root.pursuitDisposition,
      verificationStatus: root.verification.status, recordDisposition: root.retention.recordDisposition,
      entryKind: admittedContract.body.entryKind ?? null, objectiveRevision: admittedContract.revisionDigest,
      verificationKind: root.verification.verificationKind ?? null,
      structuredBranchExercised: root.verification.verificationKind === 'STRUCTURED_ACCEPTANCE',
      continuation: null, turnCount: root.turnCount, callsFailed: root.callsFailed, callsDeviated: root.callsDeviated,
      repeatedCalls: 0, blockedCalls: 0, loopClosed: true }, finance, report, structured };
  const proofEvents = [{ kind: 'actual-objective-proof', observation }];
  if (input.requireUi) {
    progress.stage = 'actual-ui-readback';
    const { renderReadback } = await import('../author-ui/render-readback.mjs');
    const answerNames = { readRun: 'run', readRunOutput: 'output', readRunEvents: 'events', readRunGraph: 'graph', readCircuitDetails: 'details' };
    ui = await renderReadback({ runId: admitted.runId, principalId: principal.principalId, objective: input.objective,
      read: async (operation, params) => {
        requireProof(Object.hasOwn(answerNames, operation), 'UI_READ_OUTSIDE_DECLARED_BOUNDARY');
        const answer = await client.call(operation, { answer: answerNames[operation], token: auth.token, params });
        requireProof(answer.kind === 'answer', 'UI_SOURCE_READ_UNAVAILABLE');
        return { text: answer.text, digest: answer.digest };
      } });
    const displayedOutcome = root.invocationResult?.result;
    requireProof(displayedOutcome && typeof displayedOutcome.contractId === 'string' && typeof displayedOutcome.status === 'string'
      && ui.projection.runState === 'completed' && ui.projection.objectiveFulfillment === 'FULFILLED'
      && ui.projection.pursuitDisposition === 'ANSWERED' && ui.projection.continuation == null
      && ui.projection.outcomeContract === displayedOutcome.contractId && ui.projection.outcomeStatus === displayedOutcome.status,
      'UI_READBACK_NOT_PROVED');
    observation.ui = { ok: true, htmlDigest: ui.htmlDigest, projection: ui.projection,
      captures: ui.captures.map(({ text, body, ...source }) => source) };
    proofEvents.push({ kind: 'actual-ui-rendering', html: ui.html, htmlDigest: ui.htmlDigest,
      projection: ui.projection, sourceRunId: admitted.runId, captures: observation.ui.captures });
  }
  progress.stage = 'retain-proof';
  const evidence = await retainProof(principal, proofEvents, observation);
  console.log(JSON.stringify({ ...observation, evidence, runs, stage: 'proved' }));
} catch (error) {
  const code = error instanceof Error && /^[A-Z][A-Z0-9_]+$/.test(error.message) ? error.message : 'PROOF_EXECUTION_FAILED';
  console.log(JSON.stringify({ ok: false, caseId: input.caseId, stage: progress.stage, code, runs }));
  process.exitCode = 1;
}

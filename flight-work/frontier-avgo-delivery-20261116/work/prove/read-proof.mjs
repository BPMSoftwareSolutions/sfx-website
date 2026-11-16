// Flight-local proof observations. Existing API/estate owners perform every read.
// No payload, report prose or credential is written to disk or printed here.
import crypto from 'node:crypto';
import { createRunEvidence } from '../../../../src/sfx-api/events.js';
import { sfxApiPolicy } from '../../../../src/policy/sfx-api.js';

export const sha256 = bytes => `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`;
export const utf16Digest = text => sha256(Buffer.from(text, 'utf16le'));
export function requireProof(condition, code) { if (!condition) throw Error(code); }

export async function readCompleteRun({ client, token, runId }) {
  const evidence = createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes,
    logger: { debug() {}, info() {}, warn() {}, error() {} } });
  const [retained, trace, output] = await Promise.all([
    evidence.readRetainedRun({ runId, token }), evidence.readEvents({ runId, token }),
    client.call('readRunOutput', { answer: 'output', token, params: { runId } }),
  ]);
  requireProof(retained.kind === 'retained' && trace.kind === 'events' && output.kind === 'answer', 'COMPLETE_RUN_READ_UNAVAILABLE');
  requireProof(output.body.runId === runId && retained.run.captureStatus === 'complete' && retained.run.traceComplete === true,
    'RETAINED_CAPTURE_INCOMPLETE');
  const events = trace.events;
  requireProof(events.length > 0 && retained.run.latestCursor === events.at(-1).cursor && events.length === retained.run.latestCursor,
    'RETAINED_EVENT_FRONTIER_MISMATCH');
  const exited = events.filter(e => e.kind === 'run.exited');
  requireProof(exited.length === 1 && exited[0].payload.state === 'completed' && exited[0].payload.exitCode === 0
    && (exited[0].payload.droppedEvents ?? 0) === 0, 'RUN_DID_NOT_EXIT_CLEANLY');
  return { events, output: output.body.output, summary: { runId, captureStatus: 'complete', traceComplete: true,
    eventCount: events.length, latestCursor: retained.run.latestCursor, eventsDigest: trace.digest,
    retainedDigest: retained.digest, outputDigest: output.digest, materialDigest: retained.run.materialDigest ?? null } };
}

export function executionsOf(events, capabilityId) {
  const invocations = events.filter(e => e.kind === 'nested-capability-invocation.v1');
  return invocations.filter(e => e.payload.capabilityId === capabilityId).map(invocation => {
    const root = invocation.payload.rootExecutionId;
    const roots = new Set([root]);
    for (const event of invocations) if (roots.has(event.payload.parentRootExecutionId)) roots.add(event.payload.rootExecutionId);
    const owned = events.filter(e => roots.has(e.payload?.rootExecutionId ?? e.rootExecutionId));
    const returned = events.filter(e => e.kind === 'execution-outcome-returned.v1' && e.payload.rootExecutionId === root);
    const scenario = events.filter(e => e.kind === 'observation' && e.payload.rootExecutionId === root
      && e.payload.cellId === `cell:scenario:${invocation.payload.scenarioId}`);
    const failures = owned.filter(e => e.kind === 'execution-failure-testimony.v1'
      || (e.kind === 'observation' && e.payload.disposition === 'failed'));
    return { invocation, returned, scenario, failures };
  });
}

export function executionReceipt(execution, contractId, variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  requireProof(execution.returned.length === 1, 'CHILD_RETURN_COUNT_MISMATCH');
  const returned = execution.returned[0];
  requireProof(returned.payload.disposition === 'completed' && returned.payload.outcomeContractId === contractId
    && variants.includes(returned.payload.outcomeVariant) && execution.failures.length === 0, 'CHILD_DID_NOT_ESTABLISH_REQUIRED_OUTCOME');
  return { invocationCursor: execution.invocation.cursor, returnCursor: returned.cursor,
    rootExecutionId: execution.invocation.payload.rootExecutionId, outcomeContractId: returned.payload.outcomeContractId,
    outcomeVariant: returned.payload.outcomeVariant, failureCount: 0 };
}

export function financeExecutionReceipt(execution, authority) {
  const scenario = authority?.scenarios?.find(row => row.root === true);
  const contract = authority?.contracts?.find(row => row.id === scenario?.outcomeContract);
  requireProof(authority?.capabilityId === 'fetch-finance15-module'
    && scenario?.outcomeContract === 'fetch-finance15-module-result.v1'
    && contract?.schema?.properties?.status?.enum?.includes('FETCHED'), 'PINNED_FINANCE_DECLARATION_INVALID');
  requireProof(execution.invocation.payload.capabilityId === authority.capabilityId
    && execution.invocation.payload.scenarioId === scenario.scenarioId && execution.returned.length === 1,
    'FINANCE_PRODUCER_RETURN_MISMATCH');
  const returned = execution.returned[0];
  requireProof(returned.payload.rootExecutionId === execution.invocation.payload.rootExecutionId
    && returned.payload.disposition === 'completed' && returned.payload.outcomeVariant === 'FETCHED'
    && execution.failures.length === 0, 'FINANCE_FETCH_NOT_ESTABLISHED');
  requireProof(returned.payload.outcomeContractId == null || returned.payload.outcomeContractId === scenario.outcomeContract,
    'FINANCE_REPORTED_CONTRACT_CONFLICT');
  return { invocationCursor: execution.invocation.cursor, returnCursor: returned.cursor,
    rootExecutionId: execution.invocation.payload.rootExecutionId, outcomeContractId: returned.payload.outcomeContractId ?? null,
    declaredOutcomeContractId: scenario.outcomeContract, contractEvidence: returned.payload.outcomeContractId == null ? 'PINNED_PRODUCER_DECLARATION' : 'REPORTED_AND_DECLARED',
    outcomeVariant: returned.payload.outcomeVariant, failureCount: 0, payloadBytesReadFromEvents: false };
}

export function retainedBytes(output, expected) {
  requireProof(output?.contractId === 'retained-artifact.v1' && output.status === 'READ' && output.contentDigest === expected.digest,
    'ARTIFACT_IDENTITY_MISMATCH');
  requireProof(Number.isSafeInteger(output.byteLength) && output.byteLength > 0, 'ARTIFACT_LENGTH_MISSING');
  let bytes;
  if (output.isText === true && typeof output.text === 'string') bytes = Buffer.from(output.text, 'utf8');
  else if (output.isText === false && typeof output.contentBase64 === 'string') {
    bytes = Buffer.from(output.contentBase64, 'base64');
    requireProof(bytes.toString('base64') === output.contentBase64, 'ARTIFACT_BASE64_INVALID');
  } else throw Error('ARTIFACT_BYTES_MISSING');
  requireProof(bytes.length === output.byteLength && (expected.byteLength === undefined || bytes.length === expected.byteLength)
    && sha256(bytes) === expected.digest, 'ARTIFACT_BYTES_DIGEST_MISMATCH');
  return bytes;
}

export const retainedTurnsSql = `DECLARE @conversation nvarchar(64)=JSON_VALUE(@input,'$.conversationId');
SELECT (SELECT TRY_CONVERT(int,SUBSTRING(a.artifact_kind,LEN(N'objective-pursuit:'+@conversation+N'#')+1,20)) turn,
 N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2)) receiptDigest,DATALENGTH(c.content_bytes) byteLength,
 CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) text
 FROM (SELECT a.*,ROW_NUMBER() OVER(PARTITION BY artifact_kind ORDER BY content_artifact_pk DESC) rn
 FROM model.content_artifact a WHERE artifact_kind LIKE N'objective-pursuit:'+@conversation+N'#%') a
 LEFT JOIN source.content_object c ON c.content_digest=a.content_digest
 WHERE a.rn=1 ORDER BY TRY_CONVERT(int,SUBSTRING(a.artifact_kind,LEN(N'objective-pursuit:'+@conversation+N'#')+1,20))
 FOR JSON PATH,INCLUDE_NULL_VALUES) value;`;

export function verifyTurns(rows, root) {
  requireProof(Array.isArray(rows) && rows.length === root.turnCount && rows.length > 0, 'RETAINED_TURNS_INCOMPLETE');
  return rows.map((row, index) => {
    const bytes = typeof row.text === 'string' ? Buffer.from(row.text, 'utf8') : null;
    requireProof(row.turn === index + 1 && bytes && bytes.length === row.byteLength && sha256(bytes) === row.receiptDigest,
      'RETAINED_TURN_BYTES_INVALID');
    const value = JSON.parse(row.text);
    requireProof(value.turn === row.turn && value.objective === root.objective, 'RETAINED_TURN_IDENTITY_MISMATCH');
    return { turn: row.turn, receiptDigest: row.receiptDigest, value };
  });
}

export function verifyStructured(root, turns, recomputed, policy) {
  const verification = root.verification;
  requireProof(verification?.verificationKind === 'STRUCTURED_ACCEPTANCE' && verification.status === 'FULFILLED',
    'STRUCTURED_BRANCH_NOT_PROVED');
  const published = turns.find(t => t.turn === verification.publicationTurn);
  requireProof(published && published.receiptDigest === verification.publicationReceiptDigest, 'PUBLICATION_RECEIPT_MISMATCH');
  const contract = published.value.control?.objectiveState?.contract;
  requireProof(contract?.body?.entryKind !== 'ATOMIC_TOOL_REQUEST' && contract?.revisionDigest === verification.objectiveRevision
    && contract.body.requestId === root.conversationId && contract.body.originalObjectiveDigest === utf16Digest(root.objective)
    && verification.objectiveHash === utf16Digest(root.objective), 'ADMITTED_OBJECTIVE_IDENTITY_MISMATCH');
  const meaning = contract.body.meaning;
  requireProof(meaning?.obligations?.length >= 1, 'ADMITTED_OBLIGATIONS_NOT_PROVED');
  const expected = [{ questionId: 'scope', predicate: root.objective }];
  for (const [i, obligation] of meaning.obligations.entries())
    for (const [j, acceptance] of obligation.acceptance.entries()) expected.push({ questionId: `acceptance_${i}_${j}`, predicate: acceptance.predicate });
  for (const [i, constraint] of meaning.constraints.entries()) expected.push({ questionId: `constraint_${i}`, predicate: constraint.statement });
  requireProof(recomputed?.route === 'INFER' && recomputed.context?.evidenceStatus === 'PROVED'
    && recomputed.context.objectiveRevision === verification.objectiveRevision
    && recomputed.context.publicationReceiptDigest === verification.publicationReceiptDigest
    && recomputed.context.evidenceSetDigest === verification.evidenceSetDigest, 'RECOMPUTED_EVIDENCE_IDENTITY_MISMATCH');
  requireProof(recomputed.context.checks.length > 0 && recomputed.context.checks.every(c => c.passed === true)
    && verification.checks.length > 0 && verification.checks.every(c => c.passed === true), 'DETERMINISTIC_CHECK_NOT_PROVED');
  const requirements = verification.requirements, answers = verification.inference?.answers;
  requireProof(Array.isArray(requirements) && requirements.length === expected.length && answers
    && Object.keys(answers).length === expected.length && verification.inference.status === 'ANSWERED', 'EXACT_ASSESSMENTS_MISSING');
  for (const requirement of expected) {
    const found = requirements.filter(r => r.questionId === requirement.questionId && r.predicate === requirement.predicate);
    const answer = answers[requirement.questionId];
    requireProof(found.length === 1 && answer?.type === 'choice' && answer.choice === 'ESTABLISHED'
      && answer.confidence >= policy.minimumConfidence && answer.probabilities?.ESTABLISHED >= policy.minimumConfidence,
      'REQUIRED_PREDICATE_NOT_ESTABLISHED');
  }
  for (const receipt of verification.proofReceipts) {
    const actual = turns.find(t => t.turn === receipt.turn);
    requireProof(actual && actual.receiptDigest === receipt.receiptDigest && actual.value.action === 'CALL'
      && actual.value.disposition === 'terminated' && actual.value.blocked == null
      && receipt.outcomeReceipt?.classification === 'success', 'SUCCESSFUL_RECEIPT_BINDING_MISMATCH');
  }
  return { verificationKind: verification.verificationKind, objectiveRevision: verification.objectiveRevision,
    objectiveHash: verification.objectiveHash, publicationTurn: verification.publicationTurn,
    publicationReceiptDigest: verification.publicationReceiptDigest, evidenceSetDigest: verification.evidenceSetDigest,
    obligations: meaning.obligations.length, requiredAssessments: expected.length, proofReceipts: verification.proofReceipts.length,
    recomputed: true, allRequiredAssessmentsEstablished: true };
}

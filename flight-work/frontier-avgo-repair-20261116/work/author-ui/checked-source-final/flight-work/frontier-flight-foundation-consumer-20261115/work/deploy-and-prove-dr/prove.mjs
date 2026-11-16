// Step 5 (deploy-and-prove-dr) of flight frontier-flight-foundation-consumer-20261115 revision 2: a consumer-composed plan
// through the existing estate flight capabilities, using exactly the estate inputs the DR tool prints. Each call is checked
// against its acceptance in order; the first unmet or unanswered acceptance stops the proof with its actual state (no
// fallback, retry or alternate route). Prints one JSON line per call; nothing is written to disk (the runs are the evidence).
//   node prove.mjs dr      compose estate-read-pinned-declaration, retain its promise, record, read back, review (CONFORMANT),
//                          approve (this plan's owner statement), clearance (CLEARED), fly (COMPLETE), closure
//   node prove.mjs draft   compose composition-draft, retain its promise, record, read back, review (verdict and findings)
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const mode = process.argv[2];
const repo = new URL('../../../../', import.meta.url);
const caseFile = { dr: 'test/fixtures/flight-missions/estate-read-pinned-declaration.json', draft: 'test/fixtures/flight-missions/composition-draft.json' }[mode];
if (!caseFile) { console.error('usage: node prove.mjs dr|draft'); process.exit(64); }
const OWNER_STATEMENT = 'Proceed.';
const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');

/** One line per call; stop on the first unmet acceptance. */
function line(step, r, met, detail) {
  console.log(JSON.stringify({ step, runId: r?.runId ?? null, exitCode: r?.exitCode ?? null, met, ...detail }));
  if (!met) { console.log(JSON.stringify({ stopped: step, output: r?.output ?? null, error: r?.error ?? null })); process.exit(1); }
}

const composed = spawnSync(process.execPath, ['scripts/flight/compose.mjs', caseFile], { cwd: repo, encoding: 'utf8' });
const answer = JSON.parse(composed.stdout);
const x = answer.execution;
line('compose', null, answer.disposition === 'composed' && sha(`${x.record.objective}\u0000${x.record.stepsJson}`) === x.recordDigest,
  { disposition: answer.disposition, foundation: answer.plan?.foundation, planDigest: answer.plan?.digest, recordDigest: x?.recordDigest });
const promiseId = answer.plan.mission.promiseId;
const who = { principalId: x.record.principalId, agentId: x.record.agentId };

const promise = await observe('apply-declared-change', x.promiseChange);
line('retain-promise', promise, promise.exitCode === 0 && promise.output?.disposition === 'COMMITTED', { artifactKind: x.promiseChange.payload.artifactKind, disposition: promise.output?.disposition });

const recorded = await observe('record-flight-plan', x.record);
line('record', recorded, recorded.exitCode === 0 && recorded.output?.planDigest === x.recordDigest, { planRevision: recorded.output?.planRevision, planDigest: recorded.output?.planDigest });

const back = await observe('read-flight-plan', who, { timeout: 120 });
const b = back.output ?? {};
line('read-back', back, back.exitCode === 0 && b.planRevision === recorded.output.planRevision && b.planDigest === x.recordDigest && b.stepsJson === x.record.stepsJson && sha(`${b.objective}\u0000${b.stepsJson}`) === x.recordDigest,
  { planRevision: b.planRevision, planDigest: b.planDigest, bytesIdentical: b.stepsJson === x.record.stepsJson });

const review = await observe('review-flight-plan', { ...who, promiseId }, { timeout: 120 });
if (mode === 'draft') {
  // The verdict and every finding are this proof's product: the input of the estate foundation flight.
  console.log(JSON.stringify({ step: 'review', runId: review.runId, exitCode: review.exitCode, met: review.exitCode === 0, verdict: review.output?.verdict, findingCount: review.output?.findingCount, review: review.output }));
  process.exit(review.exitCode === 0 ? 0 : 1);
}
line('review', review, review.exitCode === 0 && review.output?.verdict === 'CONFORMANT', { verdict: review.output?.verdict, findingCount: review.output?.findingCount, findings: review.output?.findings });

const approval = await observe('approve-flight-plan', { ...who, planDigest: x.recordDigest, ownerStatement: OWNER_STATEMENT });
line('approve', approval, approval.exitCode === 0, { clearanceStatus: approval.output?.clearanceStatus });

const clearance = await observe('resolve-flight-clearance', { ...who, promiseId }, { timeout: 120 });
line('clearance', clearance, clearance.exitCode === 0 && clearance.output?.status === 'CLEARED', { status: clearance.output?.status, reviewVerdict: clearance.output?.reviewVerdict, approvalDecision: clearance.output?.approvalDecision });

const flown = await observe('fly-flight-plan', { ...who, promiseId, planRevision: recorded.output.planRevision }, { timeout: 900 });
line('fly', flown, flown.exitCode === 0 && flown.output?.status === 'COMPLETE', { status: flown.output?.status, output: flown.output });

const closure = await observe('read-flight-closure', { promiseId }, { timeout: 120 });
line('closure', closure, closure.exitCode === 0, { output: closure.output });

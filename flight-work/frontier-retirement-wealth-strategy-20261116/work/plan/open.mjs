// One opening of this documentation flight; no retries. Receipts are printed and retained by the estate,
// never written as local transactional files. The owner has already requested this document.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const agentId = 'frontier-retirement-wealth-strategy-20261116';
const mission = `flight-work/${agentId}/work/plan/mission.json`;
const composed = JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', mission], { encoding: 'utf8' }).stdout);
if (composed.disposition !== 'composed') throw Error(`Composition ${composed.disposition}`);
const execution = composed.execution;
const principalId = execution.record.principalId;
const who = { principalId, agentId };
const ownerStatement = 'Let\'s do the research and create durable document of the implementation strategy we can use to build this powerful education workshop.';
async function call(id, input, accepts) {
  const r = await observe(id, input, { timeout: 120 });
  const ok = r.exitCode === 0 && accepts(r.output);
  console.log(JSON.stringify({ step: id, ok, runId: r.runId, output: r.output, error: r.error || undefined }));
  if (!ok) throw Error(`Stopped at ${id}; do not repeat uncertain effects.`);
  return r;
}
const promise = await call('apply-declared-change', execution.promiseChange, (o) => o?.disposition === 'COMMITTED');
const recorded = await call('record-flight-plan', execution.record, (o) => o?.planDigest === execution.recordDigest);
const read = await call('read-flight-plan', who, (o) => o?.planDigest === execution.recordDigest && o.stepsJson === execution.record.stepsJson && crypto.createHash('sha256').update(`${o.objective}\u0000${o.stepsJson}`).digest('hex') === execution.recordDigest);
const reviewed = await call('review-flight-plan', { ...who, promiseId: composed.plan.mission.promiseId }, (o) => o?.verdict === 'CONFORMANT');
const approval = await call('approve-flight-plan', { ...who, planDigest: execution.recordDigest, ownerStatement }, (o) => o?.clearanceStatus === 'CLEARED');
const flightRecordingId = crypto.randomUUID();
const begun = await call('begin-flight-recording', { ...who, flightRecordingId }, (o) => o?.status === 'STARTED' || o?.status === 'BEGUN' || o?.status === 'RECORDING');
console.log(JSON.stringify({ opened: true, agentId, flightRecordingId, planRevision: read.output.planRevision, planDigest: execution.recordDigest, plan: composed.plan.digest, foundation: composed.plan.foundation, runs: [promise.runId,recorded.runId,read.runId,reviewed.runId,approval.runId,begun.runId], draft: `flight-work/${agentId}/work/draft/strategy.md` }));

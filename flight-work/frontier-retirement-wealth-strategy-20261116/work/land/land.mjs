// This flight's explicit Frontier execution and landing using existing estate capabilities; no retries.
// Read its recording identity, opening run identities and truthful supplemental provenance as JSON on stdin.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { observe, session } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { evaluateDeclared } from '../../../../src/lib/json-schema.js';
import { evaluationProfile } from '../../../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';
import { canonicalJson } from '../../../../src/lib/composition.js';
const args = JSON.parse(fs.readFileSync(0, 'utf8'));
const agentId = 'frontier-retirement-wealth-strategy-20261116';
const principalId = '565de6d4-ebcd-408b-9359-04d21dc62183';
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const now = () => new Date().toISOString();
const startedAt = now();
const runs = [...args.openingRuns];
const events = [];
async function call(capability, input, accepts) {
  const r = await observe(capability, input, { timeout: 120 });
  runs.push(r.runId);
  const ok = r.exitCode === 0 && accepts(r.output);
  console.log(JSON.stringify({ capability, runId: r.runId, ok, status: r.output?.status, error: r.error || undefined, ...(ok ? {} : { output: r.output }) }));
  if (!ok) throw Error(`Stopped at ${capability}; reconcile the retained run before any new attempt.`);
  return r;
}
const composed = JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', `flight-work/${agentId}/work/plan/mission.json`], { encoding: 'utf8' }).stdout);
if (composed.disposition !== 'composed') throw Error('Mission no longer composes.');
const plan = await call('read-flight-plan', { principalId, agentId }, (o) => o?.planDigest === args.planDigest && composed.execution.recordDigest === args.planDigest && o.stepsJson === composed.execution.record.stepsJson && sha(`${o.objective}\u0000${o.stepsJson}`) === args.planDigest);
const step = composed.plan.steps[0];
const judged = (schemaText, value) => { const v = evaluateDeclared(JSON.parse(schemaText), [value], { profile: evaluationProfile, timeoutMs: workbenchPolicy.authoring.evaluationMs }); return v.state === 'supported' && v.results?.[0]?.valid === true; };
if (`sha256:${sha(fs.readFileSync(step.action.script))}` !== step.action.scriptDigest || !judged(step.action.input.schemaText, step.input)) throw Error('Pinned action or typed input mismatch.');
const run = spawnSync(process.execPath, [step.action.script, canonicalJson(step.input)], { cwd: step.action.cwd, encoding: 'utf8', windowsHide: true });
let output; try { output = JSON.parse(run.stdout); } catch { output = { parseFailed: true, stdout: run.stdout }; }
const passed = run.status === 0 && judged(step.action.output.schemaText, output) && output.ok === true;
console.log(JSON.stringify({ materialized: passed, output, exitCode: run.status }));
events.push({ at: now(), kind: 'step-execution', command: ['node', step.action.script, canonicalJson(step.input)], scriptDigest: step.action.scriptDigest, input: step.input, output, exitCode: run.status, stderr: run.stderr, acceptance: { path: '$.ok', expected: true, actual: output.ok }, state: passed ? 'passed' : 'failed' });
const newDocumentDiff = spawnSync('git', ['diff', '--no-index', '--check', '--', 'NUL', step.input.document], { encoding: 'utf8', windowsHide: true });
events.push({ at: now(), kind: 'supplemental-untracked-document-whitespace-observation', command: ['git', 'diff', '--no-index', '--check', '--', 'NUL', step.input.document], exitCode: newDocumentDiff.status, stdout: newDocumentDiff.stdout, stderr: newDocumentDiff.stderr });
events.push({ at: now(), kind: 'supplemental-research-provenance', statement: args.researchProvenance, review: args.independentReview, scope: 'Executor-reported tool research and editorial review; the materializer does not independently prove research.' });
events.push({ at: now(), kind: 'bootstrap-deviation', statement: 'Repository/skill discovery, existing flight mechanism inspection, authenticated session read, full catalogue read, research and scaffold preparation preceded the retained plan. They are disclosed as actual supplemental/bootstrap work, never retroactively claimed as planned execution.', catalogue: { readAt: '2026-11-16T11:13:03.729Z', rows: 845, digest: 'sha256:bdcb69f89f7cc7b7d452f33b6f7dec5be61f752fdf52ff81897046810dde5274' } });
events.push({ at: now(), kind: 'supplemental-scaffold-observations', statement: 'Node syntax checks of land.mjs and materialize.mjs exited 0. Read-only live contract inspection confirmed complete-flight-recording-result.v1 status COMPLETED/FAILED and read-flight-recording-result.v1 status READ/NOT_FOUND/FAILED; no additional effect was admitted.' });
const artifactPaths = [step.input.draft, step.input.document, 'README.md', `flight-work/${agentId}/work/plan/mission.json`, `flight-work/${agentId}/work/plan/mission.mjs`, `flight-work/${agentId}/work/plan/open.mjs`, step.action.script, `flight-work/${agentId}/work/land/land.mjs`];
const artifacts = artifactPaths.filter((p) => fs.existsSync(p)).map((path) => { const text = fs.readFileSync(path, 'utf8'); return { path, sha256: sha(text), bytes: Buffer.byteLength(text), text }; });
const head = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true }).stdout.trim();
const status = spawnSync('git', ['status', '--short'], { encoding: 'utf8', windowsHide: true }).stdout.trim();
events.push({ at: now(), kind: 'local-artifacts', head, committed: false, artifacts, status, preservedUnrelatedChanges: ['flight-work/frontier-compose-orchestration-f1-20261115/work/land/land.mjs', 'flight-work/frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs', 'flight-work/frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/local-evidence.mjs'] });
const current = await session();
if (!current) throw Error('Authenticated session unavailable; local artifacts remain and evidence retention is unfinished.');
const runId = `local-${crypto.randomUUID()}`;
const writerId = 'frontier';
await call('register-run-evidence', { runId, principalId, sessionId: current.sessionId, capabilityId: agentId, namespaceId: 'frontier:local-work', writerId }, (o) => o?.status === 'REGISTERED');
const numbered = events.map((e, i) => ({ cursor: i + 1, flight: agentId, planRevision: plan.output.planRevision, planDigest: args.planDigest, stepId: step.stepId, ...e }));
const bytes = zlib.brotliCompressSync(Buffer.from(JSON.stringify(numbered)));
if (bytes.length >= 900 * 1024) throw Error('Evidence exceeds the existing helper chunk size; no trace append attempted.');
await call('append-run-trace-chunks', { runId, writerId, chunks: [{ firstCursor: 1, lastCursor: numbered.length, recordCount: numbered.length, sha256: sha(bytes), content: bytes.toString('base64') }] }, (o) => o?.status === 'STORED');
const retained = await call('complete-run-evidence', { runId, writerId, runJson: JSON.stringify({ runId, kind: 'frontier:local-work', stepId: step.stepId, title: 'Retirement and private wealth workshop research strategy', state: passed ? 'completed' : 'failed', startedAt, endedAt: now(), eventCount: numbered.length, executor: 'frontier', model: 'GPT-6', tool: 'Codex' }), outputJson: JSON.stringify({ disposition: passed ? 'DOCUMENT_DELIVERED_WITH_DISCLOSED_DEVIATIONS' : 'STOPPED', output, head, committed: false }), latestCursor: numbered.length }, (o) => o?.status === 'STORED');
for (const id of [...new Set([runId, ...runs])]) await call('attach-run-to-recording', { principalId, runId: id, flightRecordingId: args.flightRecordingId }, (o) => o?.status === 'ATTACHED');
const verified = await call('read-run-evidence', { principalId, runId }, (o) => o?.status === 'READ' && o.captureStatus === 'complete' && o.traceComplete === true && o.latestCursor === numbered.length);
const landing = { contractId: 'frontier-flight-landing.v1', flight: { agentId, flightRecordingId: args.flightRecordingId, planRevision: plan.output.planRevision, planDigest: args.planDigest, foundation: composed.plan.foundation, plan: composed.plan.digest }, disposition: passed ? 'DOCUMENT_DELIVERED_WITH_DISCLOSED_DEVIATIONS' : 'STOPPED', steps: [{ stepId: step.stepId, state: passed ? 'passed' : 'failed', input: step.input, output }], artifacts: artifacts.map(({ text, ...a }) => a), repository: { head, committed: false, pushed: false, deployed: false }, evidence: { runId, materialDigest: retained.output.materialDigest, verified: true, readRun: verified.runId }, deviations: [ 'Discovery, research, scaffold preparation and draft authoring used Codex tools outside the pinned Node action semantics; retained as supplemental/bootstrap work, never represented as if the materializer executed research.', 'The estate review qualifies this narrow materialization plan; it does not prove the research or autonomous course authoring.', 'Documentation remains uncommitted in the working tree; the exact baseline commit and artifact hashes are retained.' ], remainingWork: [ 'Workshop runtime, lesson material, vendor sandboxes and autonomous two-cycle capability qualification are future implementation work.' ] };
const serializedLanding = JSON.stringify(landing);
await call('complete-flight-recording', { principalId, flightRecordingId: args.flightRecordingId, frontierResponse: serializedLanding }, (o) => o?.status === 'COMPLETED');
const containsLanding = (v) => {
  if (typeof v === 'string') { if (v === serializedLanding) return true; try { return containsLanding(JSON.parse(v)); } catch { return false; } }
  if (!v || typeof v !== 'object') return false;
  if (v.contractId === landing.contractId && canonicalJson(v) === canonicalJson(landing)) return true;
  return Object.values(v).some(containsLanding);
};
const back = await call('read-flight-recording', { principalId, flightRecordingId: args.flightRecordingId }, (o) => o?.status === 'READ' && containsLanding(o));
console.log(JSON.stringify({ landing, readBackRun: back.runId, landingReadBackIdentical: true, recordingStatus: back.output?.recording?.status ?? back.output?.captureStatus ?? back.output?.status }));
process.exitCode = passed ? 0 : 1;

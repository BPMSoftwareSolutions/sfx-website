// Flight frontier-compose-draft-20261115, revision 3: its Frontier executor under the flight foundation v2.
//   Open: read the retained plan, verify SHA-256 of objective + NUL + stepsJson, approve that digest with the owner's
//   statement, begin the recording.
//   Steps, in dependency order (steps whose dependencies have all passed run together), each by the foundation's Frontier
//   invocation: the script at its pinned digest, the complete input held to its pinned input contract before the run,
//   `node <script> <canonical JSON input>` from cwd, the standard output (one JSON document) held to its pinned output
//   contract, the acceptance read from it. The first unmet acceptance stops the flight; the step keeps its actual state.
//   Close: retain the local work, attach every run, complete the recording with the actual outcomes and deviations, read
//   it back.
// The executor's steps are the approved mission (work/plan/mission-revision-3.json) composed by the release's DR tool, which
// must give exactly the retained bytes. Nothing is written to disk: the runs and the recording are the evidence.
//   node fly.mjs --check     compose and pre-check every step locally (pins, inputs, acceptance paths); no estate call
//   node fly.mjs <commit>    fly; <commit> is the repository commit holding these working files
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { retainLocalWork } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/local-evidence.mjs';
import { canonicalJson } from '../../../../src/lib/composition.js';
import { evaluateDeclared } from '../../../../src/lib/json-schema.js';
import { evaluationProfile } from '../../../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';

const repo = new URL('../../../../', import.meta.url);
const P = '565de6d4-ebcd-408b-9359-04d21dc62183';
const A = 'frontier-compose-draft-20261115';
const D3 = '32de57cbbb043d2aceea7d91b65f2bfcdec140673a63b7d65264de341ec1fc40';
const OWNER_STATEMENT = 'approved';
const MISSION_FILE = 'flight-work/frontier-compose-draft-20261115/work/plan/mission-revision-3.json';
const CONTAINER = '/subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24/blobServices/default/containers/content';
// The plan read before revision 3 and revision 3's record, read-back and review: this flight's planning runs.
const PLANNING_RUNS = ['3a71fad2-9336-7d40-2a36-9f517c599e9b', '29c6c5ac-fea5-28a9-5d84-72de9949c0c4', '291ee65a-0fe3-8f3b-bb14-c595f91e25e9', '564b8bd5-ef6f-6788-e838-5d61756cbf07'];

const check = process.argv[2] === '--check';
const commit = process.argv[2];
if (!check && !/^[0-9a-f]{40}$/.test(commit ?? '')) { console.error('usage: node fly.mjs --check | <commit>'); process.exit(64); }

const sha = (/** @type {string | Buffer} */ b) => crypto.createHash('sha256').update(b).digest('hex');
const now = () => new Date().toISOString();
/** @type {any[]} */ const events = [];
/** @type {string[]} */ const runs = [];
const note = (/** @type {object} */ e) => { const ev = { at: now(), ...e }; events.push(ev); console.log(JSON.stringify(ev)); };

/** A value held to a pinned contract by the release's evaluator. @param {string} schemaText @param {unknown} value */
const judged = (schemaText, value) => {
  const v = evaluateDeclared(JSON.parse(schemaText), [value], { profile: evaluationProfile, timeoutMs: workbenchPolicy.authoring.evaluationMs });
  return { state: v.state, valid: v.state === 'supported' && v.results?.[0]?.valid === true };
};

/** The value at an acceptance path (the foundation's jsonPath grammar), or undefined. @param {unknown} doc @param {string} path */
function valueAt(doc, path) {
  const segment = /\.([A-Za-z_][A-Za-z0-9_-]*)|\.("(?:[^"\\\u0000-\u001f]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*")|\[(0|[1-9][0-9]*)\]/y;
  segment.lastIndex = 1;
  let v = /** @type {any} */ (doc);
  for (let m; segment.lastIndex < path.length && (m = segment.exec(path));) {
    const key = m[1] ?? (m[2] ? JSON.parse(m[2]) : Number(m[3]));
    v = v !== null && typeof v === 'object' && Object.hasOwn(v, key) ? v[key] : undefined;
  }
  return v;
}

/** @param {string} script @param {string} argument @param {string} cwd @returns {Promise<{status: number | null, signal: string | null, stdout: string, stderr: string}>} */
const exec = (script, argument, cwd) => new Promise((resolve) => {
  const child = spawn(process.execPath, [script, argument], { cwd, windowsHide: true });
  let stdout = '', stderr = '';
  child.stdout.on('data', (d) => (stdout += d));
  child.stderr.on('data', (d) => (stderr += d));
  child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
});

/** The obligations a step must meet before its effect: the script at its pin, the complete input valid. @param {any} s */
const preRun = (s) => ({ scriptPinned: `sha256:${sha(fs.readFileSync(new URL(s.action.script, repo)))}` === s.action.scriptDigest, input: judged(s.action.input.schemaText, s.input) });

/** One Frontier step under the foundation's invocation. @param {any} s */
async function run(s) {
  const startedAt = now();
  const base = { stepId: s.stepId, script: s.action.script, scriptDigest: s.action.scriptDigest, inputDigest: s.inputDigest, startedAt };
  const pre = preRun(s);
  if (!pre.scriptPinned || !pre.input.valid) return { ...base, state: pre.input.state === 'unavailable' ? 'uncertain' : 'refused', scriptPinned: pre.scriptPinned, inputValid: pre.input.valid, endedAt: now() };
  const r = await exec(s.action.script, canonicalJson(s.input), s.action.cwd);
  let output;
  try { output = JSON.parse(r.stdout); } catch { output = undefined; }
  const out = output === undefined ? { state: 'supported', valid: false } : judged(s.action.output.schemaText, output);
  const actual = output === undefined ? undefined : valueAt(output, s.acceptance.path);
  const met = out.valid && actual !== undefined && canonicalJson(actual) === canonicalJson(s.acceptance.equals);
  return {
    ...base, state: met ? 'passed' : out.state === 'unavailable' ? 'uncertain' : 'failed', endedAt: now(),
    exitCode: r.status, signal: r.signal, output, outputValid: out.valid,
    acceptance: { path: s.acceptance.path, equals: s.acceptance.equals, actual }, stderr: r.stderr.slice(-4000),
  };
}

// The approved mission, composed by the release's DR tool.
const composed = JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', MISSION_FILE], { cwd: repo, encoding: 'utf8' }).stdout);
const steps = composed.plan?.steps ?? [];
if (check) {
  console.log(JSON.stringify({ check: 'compose', disposition: composed.disposition, recordDigest: composed.execution?.recordDigest, equal: composed.execution?.recordDigest === D3 }));
  for (const s of steps) {
    const pre = preRun(s);
    console.log(JSON.stringify({ check: s.stepId, dependsOn: s.dependsOn, scriptPinned: pre.scriptPinned, input: pre.input, argument: canonicalJson(s.input), acceptance: s.acceptance, pathOnSample: valueAt({ [s.acceptance.path.slice(2)]: s.acceptance.equals }, s.acceptance.path) === s.acceptance.equals }));
  }
  process.exit(0);
}

// Open.
const startedAt = now();
const read = await observe('read-flight-plan', { principalId: P, agentId: A }, { timeout: 120 });
runs.push(read.runId);
const plan = read.output ?? {};
note({ part: 'open', id: 'read-plan', runId: read.runId, exitCode: read.exitCode, planRevision: plan.planRevision, planDigest: plan.planDigest });
const verified = read.exitCode === 0 && plan.planRevision === 3 && plan.planDigest === D3 && sha(`${plan.objective}\u0000${plan.stepsJson}`) === D3
  && composed.disposition === 'composed' && composed.execution.recordDigest === D3 && composed.execution.record.stepsJson === plan.stepsJson;
note({ part: 'open', id: 'verify-digest', met: verified, plan: composed.plan?.digest, foundation: composed.plan?.foundation });
if (!verified) { console.log(JSON.stringify({ stopped: 'verify-digest', error: read.error || undefined })); process.exit(1); }
const approval = await observe('approve-flight-plan', { principalId: P, agentId: A, planDigest: D3, ownerStatement: OWNER_STATEMENT });
runs.push(approval.runId);
const approved = approval.exitCode === 0 && approval.output?.planRevision === 3;
note({ part: 'open', id: 'approve', runId: approval.runId, exitCode: approval.exitCode, planRevision: approval.output?.planRevision, clearanceStatus: approval.output?.clearanceStatus, met: approved });
if (!approved) { console.log(JSON.stringify({ stopped: 'approve', output: approval.output, error: approval.error || undefined })); process.exit(1); }
const flightRecordingId = crypto.randomUUID();
const begin = await observe('begin-flight-recording', { principalId: P, agentId: A, flightRecordingId });
runs.push(begin.runId);
note({ part: 'open', id: 'begin-recording', runId: begin.runId, exitCode: begin.exitCode, flightRecordingId, status: begin.output?.status, met: begin.exitCode === 0 });
if (begin.exitCode !== 0) { console.log(JSON.stringify({ stopped: 'begin-recording', output: begin.output, error: begin.error || undefined })); process.exit(1); }

// Steps.
const passed = new Set();
/** @type {any[]} */ const results = [];
/** @type {string | null} */ let stopped = null;
for (let pending = [...steps]; pending.length && !stopped;) {
  const ready = pending.filter((s) => s.dependsOn.every((/** @type {string} */ d) => passed.has(d)));
  pending = pending.filter((s) => !ready.includes(s));
  for (const r of await Promise.all(ready.map(run))) {
    results.push(r);
    note({ part: 'step', ...r });
    for (const id of Object.values(r.output?.runs ?? {})) if (typeof id === 'string') runs.push(id);
    if (r.state === 'passed') passed.add(r.stepId); else stopped ??= r.stepId;
  }
}
const notRun = steps.filter((s) => !results.some((r) => r.stepId === s.stepId)).map((s) => s.stepId);
const disposition = stopped ? 'STOPPED' : 'LANDED';
const resultOf = (/** @type {string} */ stepId) => results.find((r) => r.stepId === stepId);

// Close.
const preOpen = [
  { phase: 'pre-open', id: 'script-pins', answer: 'grant-store-access, prove-store-access and compose-draft answered their revision 2 pins' },
  { phase: 'pre-open', id: 'argument-probe', command: 'az role assignment list --assignee <assignee> --role <role> --scope <container>, passed as revision 2 grant-store-access passes it (execFileSync, shell on win32)', answer: 'ERROR: unrecognized arguments: Blob Data Contributor (exit 2)' },
  { phase: 'pre-open', id: 'account', answer: { user: 'sjones@bpmsoftwaresolutions.com', type: 'user', subscription: '878efc24-f06f-4255-83c0-2d38e71dc51c' } },
  { phase: 'pre-open', id: 'assignments', answer: [{ role: 'User Access Administrator', scope: '/' }, { role: 'Owner', scope: '/subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c' }] },
  { phase: 'pre-open', id: 'storage-network', answer: { publicNetworkAccess: null, defaultAction: 'Allow', ipRules: 0, allowSharedKeyAccess: false } },
  { phase: 'pre-open', id: 'executor-grant', answer: 'refused by the executor tool policy (auto-mode classifier); not run' },
  { phase: 'pre-open', id: 'plan-read', runId: PLANNING_RUNS[0], answer: { planRevision: 2, planDigest: 'adbecde9331dc2dc8038b52e6ac66fa10034aa42b37ed512eb1b1b5c93451515', recomputedEqual: true } },
  { phase: 'pre-open', id: 'script-fix', script: 'flight-work/frontier-compose-draft-20261115/work/create-draft/grant-store-access.mjs', scriptDigest: 'sha256:d3240379e4d07d129d337d0b2f813e32b7447e3fe94b0015edfdd83788f5ca44', answer: 'each value quoted on win32; the same passing answered az role assignment list: []' },
  { phase: 'planning', id: 'revision-3', runs: { record: PLANNING_RUNS[1], readBack: PLANNING_RUNS[2], review: PLANNING_RUNS[3] }, answer: { planRevision: 3, planDigest: D3, bytesIdentical: true, verdict: 'CONFORMANT', findingCount: 0 } },
  { phase: 'pre-open', id: 'owner-grant', at: '2026-11-15T21:42:42.922370+00:00', by: 'owner', answer: { assignment: `${CONTAINER}/providers/Microsoft.Authorization/roleAssignments/7408c6d3-86bc-4fbf-9faa-0af647451f9a`, principalId: '58a0236d-c3c1-4444-b660-f092e317caa2', roleDefinitionId: 'ba92f5b4-2d11-453d-a403-e96b0029c9fe', scope: CONTAINER } },
  { phase: 'pre-open', id: 'existing-assignment-path', answer: 'installed az 2.55.0: create_role_assignment references _error_caused_by_role_assignment_exists and list_role_assignments' },
  { phase: 'pre-open', id: 'propagation', answer: [{ at: '2026-11-15T21:43:39Z', listing: 'refused: permissions' }, { at: '2026-11-15T21:44:17Z', listing: 'refused: permissions' }, { at: '2026-11-15T21:50:21Z', listing: 0 }] },
  { phase: 'pre-open', id: 'link-check', answer: 'compose-draft.mjs and prove-store-access.mjs run without input: imports resolved, stopped at JSON.parse before any effect' },
  { phase: 'pre-open', id: 'session', answer: 'session profile identifiers only: ecbf6263-ddd4-47c5-85c5-44f57a0e7295, active, expires 2026-11-16T07:12:55Z' },
  { phase: 'approval', id: 'owner-statement', answer: OWNER_STATEMENT },
];
/** @type {any} */ let evidence;
try {
  const local = await retainLocalWork({
    flight: { agentId: A, flightRecordingId, planRevision: 3, planDigest: D3 },
    stepId: 'revision-3', title: 'Revision 3: pre-open discovery, planning, open, the Frontier steps',
    events: [...preOpen, ...events], startedAt, state: stopped ? 'failed' : 'completed',
    output: { contractId: 'frontier-step-result.v1', disposition, steps: results.map((r) => ({ stepId: r.stepId, state: r.state })), notRun, commit },
    attachRuns: [...PLANNING_RUNS, ...runs],
  });
  evidence = { localWork: local.runId, materialDigest: local.materialDigest, verified: local.verified, attachedRuns: local.attached, evidenceRuns: local.evidenceRuns };
} catch (error) {
  evidence = { error: String(/** @type {any} */ (error)?.message ?? error) };
}
console.log(JSON.stringify({ part: 'close', id: 'retain-local-work-and-attach-runs', ...evidence }));

const landing = {
  contractId: 'frontier-flight-landing.v1',
  flight: { agentId: A, planRevision: 3, planDigest: D3, flightRecordingId, foundation: composed.plan.foundation, plan: composed.plan.digest, approval: { run: approval.runId, ownerStatement: OWNER_STATEMENT } },
  disposition,
  ...(stopped ? { stoppedAt: stopped } : {}),
  commit,
  open: { read: read.runId, approve: approval.runId, begin: begin.runId },
  steps: results.map((r) => ({ stepId: r.stepId, state: r.state, exitCode: r.exitCode ?? null, startedAt: r.startedAt, endedAt: r.endedAt, acceptance: r.acceptance ?? null, output: r.output ?? null })),
  notRun,
  outputs: (composed.plan.mission.outputs ?? []).map((/** @type {any} */ o) => ({ name: o.name, fromStep: o.fromStep, path: o.path, value: resultOf(o.fromStep)?.state === 'passed' ? valueAt(resultOf(o.fromStep).output, o.path) ?? null : null, consumers: o.consumers })),
  obligations: composed.plan.obligations.map((/** @type {any} */ o) => ({ obligationId: o.obligationId, established: steps.filter((s) => s.obligationIds.includes(o.obligationId)).every((s) => passed.has(s.stepId)) })),
  evidence,
  deviations: [
    'D1: revision 2 (adbecde9) was superseded before approval. Its grant-store-access script passed the role name unquoted through cmd.exe, and az answered "unrecognized arguments: Blob Data Contributor" (pre-open probe). Revision 3 (32de57cb) pins the corrected script (sha256:d3240379); recorded 29c6c5ac, read back 291ee65a, reviewed CONFORMANT 564b8bd5.',
    "D2: the executor's own role assignment was refused by its tool policy. The owner made it before the open (7408c6d3-86bc-4fbf-9faa-0af647451f9a, 2026-11-15T21:42:42Z), and the blob listing answered at 21:50:21Z, before the open.",
    'D3: pre-open reads and probes outside the plan steps, which the owner allowed: script pins, the az argument probe, the account and its role assignments, storage network rules, the retained plan (3a71fad2), the installed az existing-assignment path, blob listing propagation, an effect-free import check of two step scripts, and the session profile identifiers. Each is an event of the local-work run.',
  ],
};
const done = await observe('complete-flight-recording', { principalId: P, flightRecordingId, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ part: 'close', id: 'complete-recording', runId: done.runId, exitCode: done.exitCode, status: done.output?.status ?? null, error: done.error || undefined }));
const back = await observe('read-flight-recording', { principalId: P, flightRecordingId }, { timeout: 120 });
const b = back.output ?? {};
console.log(JSON.stringify({ part: 'close', id: 'read-back-recording', runId: back.runId, exitCode: back.exitCode, status: b.status ?? b.state ?? null, fields: Object.keys(b), error: back.error || undefined }));
console.log(JSON.stringify({ disposition, stoppedAt: stopped, flightRecordingId, outputs: landing.outputs, obligations: landing.obligations }));
process.exitCode = stopped || done.exitCode !== 0 ? 1 : 0;

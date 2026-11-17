// Flight frontier-composition-by-reference-20261116: its Frontier executor under the flight foundation v2 (the
// composition-draft flight's executor, with bound inputs).
//   Open: read the retained plan, verify SHA-256 of objective + NUL + stepsJson, approve that digest with the owner's
//   statement, begin the recording.
//   Steps, in dependency order: a bound input takes its value from the named earlier step's output before the step's
//   complete input is held to its pinned contract; then `node <script> <canonical JSON input>` from cwd with the script
//   at its pinned digest; its one JSON document held to its output contract; the acceptance read from it. The first
//   unmet acceptance stops the flight with the step's actual state.
//   Close: retain the local work, attach every run, complete the recording with the outcomes, the pages the flight
//   landed and the deviations, read it back.
//   node fly.mjs --check                                   compose and pre-check every step locally; no estate call
//   node fly.mjs '{"planDigest":"…","ownerStatement":"…","planningRuns":["…"],"deviations":["…"],"discoveryFile":"…"}'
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
const FLIGHT = 'frontier-composition-by-reference-20261116';
const MISSION_FILE = `flight-work/${FLIGHT}/work/plan/mission.json`;
const P = '565de6d4-ebcd-408b-9359-04d21dc62183';
const SITE = 'https://www.sidefx.io';
const check = process.argv[2] === '--check';
const args = check ? {} : JSON.parse(process.argv[2] ?? 'null');
if (!check && !/^[0-9a-f]{64}$/.test(args?.planDigest ?? '')) { console.error('usage: node fly.mjs --check | <json args>'); process.exit(64); }

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const now = () => new Date().toISOString();
const events = []; const runs = [];
const note = (e) => { const ev = { at: now(), ...e }; events.push(ev); console.log(JSON.stringify(ev)); };
const judged = (schemaText, value) => {
  const v = evaluateDeclared(JSON.parse(schemaText), [value], { profile: evaluationProfile, timeoutMs: workbenchPolicy.authoring.evaluationMs });
  return { state: v.state, valid: v.state === 'supported' && v.results?.[0]?.valid === true };
};
function valueAt(doc, path) {
  const segment = /\.([A-Za-z_][A-Za-z0-9_-]*)|\.("(?:[^"\\\u0000-\u001f]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*")|\[(0|[1-9][0-9]*)\]/y;
  segment.lastIndex = 1;
  let v = doc;
  for (let m; segment.lastIndex < path.length && (m = segment.exec(path));) {
    const key = m[1] ?? (m[2] ? JSON.parse(m[2]) : Number(m[3]));
    v = v !== null && typeof v === 'object' && Object.hasOwn(v, key) ? v[key] : undefined;
  }
  return v;
}
const exec = (script, argument, cwd) => new Promise((resolve) => {
  const child = spawn(process.execPath, [script, argument], { cwd, windowsHide: true });
  let stdout = '', stderr = '';
  child.stdout.on('data', (d) => (stdout += d)); child.stderr.on('data', (d) => (stderr += d));
  child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
});

const composed = JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', MISSION_FILE], { cwd: repo, encoding: 'utf8' }).stdout);
const steps = composed.plan?.steps ?? [];
const results = new Map();

/** The step's complete input: its literal input with every bound member taken from an earlier step's output. */
function inputOf(s) {
  const input = { ...s.input };
  for (const b of s.bind ?? []) input[b.target] = valueAt(results.get(b.fromStep)?.output, b.path);
  return input;
}
async function run(s) {
  const startedAt = now();
  const input = inputOf(s);
  const base = { stepId: s.stepId, inputDigest: `sha256:${sha(canonicalJson(input))}`, startedAt };
  const scriptPinned = `sha256:${sha(fs.readFileSync(new URL(s.action.script, repo)))}` === s.action.scriptDigest;
  const held = judged(s.action.input.schemaText, input);
  if (!scriptPinned || !held.valid) return { ...base, state: held.state === 'unavailable' ? 'uncertain' : 'refused', scriptPinned, inputValid: held.valid, endedAt: now() };
  const r = await exec(s.action.script, canonicalJson(input), s.action.cwd);
  let output; try { output = JSON.parse(r.stdout); } catch { output = undefined; }
  const out = output === undefined ? { state: 'supported', valid: false } : judged(s.action.output.schemaText, output);
  const actual = output === undefined ? undefined : valueAt(output, s.acceptance.path);
  const met = out.valid && actual !== undefined && canonicalJson(actual) === canonicalJson(s.acceptance.equals);
  return { ...base, input, state: met ? 'passed' : out.state === 'unavailable' ? 'uncertain' : 'failed', endedAt: now(), exitCode: r.status, output, outputValid: out.valid,
    acceptance: { path: s.acceptance.path, equals: s.acceptance.equals, actual }, stderr: r.stderr.slice(-4000) };
}

if (check) {
  console.log(JSON.stringify({ check: 'compose', disposition: composed.disposition, recordDigest: composed.execution?.recordDigest }));
  for (const s of steps) {
    const literal = !(s.bind ?? []).length;
    console.log(JSON.stringify({ check: s.stepId, dependsOn: s.dependsOn, bind: s.bind ?? [], scriptPinned: `sha256:${sha(fs.readFileSync(new URL(s.action.script, repo)))}` === s.action.scriptDigest, input: literal ? judged(s.action.input.schemaText, s.input) : 'bound at run time' }));
  }
  process.exit(0);
}

// The discovery between revisions (what was run and found while this revision was prepared, with its outputs), retained
// with the flight's local work: a JSON array of events read from `discoveryFile` (outputs too large for an argument).
for (const d of args.discoveryFile ? JSON.parse(fs.readFileSync(args.discoveryFile, 'utf8')) : []) {
  events.push({ at: now(), part: 'discovery', ...d });
  console.log(JSON.stringify({ part: 'discovery', id: d.id, bytes: JSON.stringify(d).length }));
}

// Open.
const startedAt = now();
const read = await observe('read-flight-plan', { principalId: P, agentId: FLIGHT }, { timeout: 120 });
runs.push(read.runId);
const plan = read.output ?? {};
note({ part: 'open', id: 'read-plan', runId: read.runId, exitCode: read.exitCode, planRevision: plan.planRevision, planDigest: plan.planDigest });
const verified = read.exitCode === 0 && plan.planDigest === args.planDigest && sha(`${plan.objective}\u0000${plan.stepsJson}`) === args.planDigest
  && composed.disposition === 'composed' && composed.execution.recordDigest === args.planDigest && composed.execution.record.stepsJson === plan.stepsJson;
note({ part: 'open', id: 'verify-digest', met: verified, plan: composed.plan?.digest });
if (!verified) { console.log(JSON.stringify({ stopped: 'verify-digest', error: read.error || undefined })); process.exit(1); }
const approval = await observe('approve-flight-plan', { principalId: P, agentId: FLIGHT, planDigest: args.planDigest, ownerStatement: args.ownerStatement });
runs.push(approval.runId);
note({ part: 'open', id: 'approve', runId: approval.runId, exitCode: approval.exitCode, planRevision: approval.output?.planRevision, clearanceStatus: approval.output?.clearanceStatus, met: approval.exitCode === 0 });
if (approval.exitCode !== 0) { console.log(JSON.stringify({ stopped: 'approve', output: approval.output, error: approval.error || undefined })); process.exit(1); }
const flightRecordingId = crypto.randomUUID();
const begin = await observe('begin-flight-recording', { principalId: P, agentId: FLIGHT, flightRecordingId });
runs.push(begin.runId);
note({ part: 'open', id: 'begin-recording', runId: begin.runId, exitCode: begin.exitCode, flightRecordingId, status: begin.output?.status, met: begin.exitCode === 0 });
if (begin.exitCode !== 0) { console.log(JSON.stringify({ stopped: 'begin-recording', output: begin.output, error: begin.error || undefined })); process.exit(1); }

// Steps.
const passed = new Set(); const order = []; let stopped = null;
for (let pending = [...steps]; pending.length && !stopped;) {
  const ready = pending.filter((s) => s.dependsOn.every((d) => passed.has(d)));
  pending = pending.filter((s) => !ready.includes(s));
  for (const r of await Promise.all(ready.map(run))) {
    results.set(r.stepId, r); order.push(r);
    note({ part: 'step', ...r });
    if (r.state === 'passed') passed.add(r.stepId); else stopped ??= r.stepId;
  }
}
const notRun = steps.filter((s) => !results.has(s.stepId)).map((s) => s.stepId);
const disposition = stopped ? 'STOPPED' : 'LANDED';
const landed = results.get('push')?.output?.remote ?? null;

// Close.
let evidence;
try {
  const local = await retainLocalWork({
    flight: { agentId: FLIGHT, flightRecordingId, planRevision: plan.planRevision, planDigest: args.planDigest },
    stepId: `revision-${plan.planRevision}`, title: `Revision ${plan.planRevision}: open, the landing checks, close`,
    events, startedAt, state: stopped ? 'failed' : 'completed',
    output: { contractId: 'frontier-step-result.v1', disposition, steps: order.map((r) => ({ stepId: r.stepId, state: r.state })), notRun, landed },
    // The begin run is not listed: begin-flight-recording attaches its own run to the recording it begins.
    attachRuns: [...(args.planningRuns ?? []), ...runs.filter((id) => id !== begin.runId)],
  });
  evidence = { localWork: local.runId, materialDigest: local.materialDigest, verified: local.verified, attachedRuns: local.attached, refused: local.refused };
} catch (error) { evidence = { error: String(error?.message ?? error) }; }
console.log(JSON.stringify({ part: 'close', id: 'retain-local-work-and-attach-runs', ...evidence }));

// This flight lands a record and a policy: documents of the repository. No page of the site changes (${SITE} is the
// same build's behavior), so what it lands is listed by path.
const pages = [
  'docs/composition-by-reference.md (the decision, the violation as recorded, rules CE1 to CE8, what closes it)',
  'docs/architecture.md (section 3: the Ring 0 rule and its classification; 7.6: what an approval does not decide)',
  'AGENTS.md (rule 13) and README.md (architecture rule 10)',
  'docs/consumer-stability-audit.md (finding F09)',
];
const landing = {
  contractId: 'frontier-flight-landing.v1',
  flight: { agentId: FLIGHT, planRevision: plan.planRevision, planDigest: args.planDigest, flightRecordingId, foundation: composed.plan.foundation, plan: composed.plan.digest, approval: { run: approval.runId, ownerStatement: args.ownerStatement } },
  disposition, ...(stopped ? { stoppedAt: stopped } : {}), landed,
  open: { read: read.runId, approve: approval.runId, begin: begin.runId },
  steps: order.map((r) => ({ stepId: r.stepId, state: r.state, startedAt: r.startedAt, endedAt: r.endedAt, input: r.input ?? null, acceptance: r.acceptance ?? null, output: r.output ?? null })),
  notRun,
  pages: stopped ? [] : pages,
  evidence,
  deviations: args.deviations ?? [],
};
const done = await observe('complete-flight-recording', { principalId: P, flightRecordingId, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ part: 'close', id: 'complete-recording', runId: done.runId, exitCode: done.exitCode, status: done.output?.status ?? null, error: done.error || undefined }));
const back = await observe('read-flight-recording', { principalId: P, flightRecordingId }, { timeout: 120 });
console.log(JSON.stringify({ part: 'close', id: 'read-back-recording', runId: back.runId, exitCode: back.exitCode, status: back.output?.status ?? null }));
console.log(JSON.stringify({ disposition, stoppedAt: stopped, flightRecordingId, landed, pages: landing.pages }));
process.exitCode = stopped || done.exitCode !== 0 ? 1 : 0;

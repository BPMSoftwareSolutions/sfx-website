// @ts-check
/**
 * Writes the examples of the workspace coach's contracts from the recorded design sessions (designs/sre-coach/data/sessions: every answer there was made
 * live by the estate's ask-model, every result is the dashboard's own engine), so the examples are real data and nothing here is typed by hand:
 *
 *   node scripts/contracts/coach-examples.mjs            write the examples into the contracts, then hold each to its contract
 *   node scripts/contracts/coach-examples.mjs --check    hold each example in the contracts to its contract and to this tool's reading of the sessions
 *
 * The contracts that take examples: workbench/workspace-coach/{answer,proposal,explanation,result}, workbench/workspace-coach-{session,call}, and the
 * `coach` member of workbench/workspace-view (one example for each state of the panel: sign-in, ready, running, answered with a proposal, refused,
 * explained, explained with what each change did alone, stopped, limit). The view's examples are worked out at each session's own scenario with the app's
 * own workspace engine, and every word in them is the data's or the coach policy's (src/policy/workspace-coach.json). Run `node scripts/contracts/generate.mjs`
 * after: the contracts' text is what the generated validators and editor bundles are made from.
 */
import fs from 'node:fs';
import { workspaceLayer, workspaceCoaches, workspaceCoachPolicy } from '../../src/policy/workspace.js';
import { renderWorkspace } from '../../src/lib/workspace/render.js';
import { validate as validateAnswer } from '../../src/generated/validators/workspace-coach-answer.js';
import { validate as validateProposal } from '../../src/generated/validators/workspace-coach-proposal.js';
import { validate as validateExplanation } from '../../src/generated/validators/workspace-coach-explanation.js';
import { validate as validateResult } from '../../src/generated/validators/workspace-coach-result.js';
import { validate as validateSession } from '../../src/generated/validators/workbench-workspace-coach-session.js';
import { validate as validateCall } from '../../src/generated/validators/workbench-workspace-coach-call.js';
import { validate as validateView } from '../../src/generated/validators/workbench-workspace-view.js';

const ROOT = new URL('../../', import.meta.url);
const SESSIONS = 'designs/sre-coach/data/sessions/';
const WORKSPACE = 'retail-settlement-sre';
const PAGE = '/admin/workbench/p/learning-studio/learning/sre-dashboard';
const PRINCIPAL = '3f2b8c1e-5a47-4d6e-9b0c-7e1d2a4f6b83';
const KEY = `p${PRINCIPAL.replace(/-/g, '')}`;
const policy = workspaceCoachPolicy;
const coach = workspaceCoaches[WORKSPACE];

/** @param {string} file */
const readJson = (file) => JSON.parse(fs.readFileSync(new URL(file, ROOT), 'utf8'));
/** @param {string} file @param {any} value */
const writeJson = (file, value) => fs.writeFileSync(new URL(file, ROOT), `${JSON.stringify(value, null, 2)}\n`);
const sessions = Object.fromEntries(['reach-90', 'explain-metric', 'limits'].map((id) => [id, readJson(`${SESSIONS}${id}.json`)]));

/** @param {string} template @param {Record<string, unknown>} values */
const fill = (template, values) => template.replace(/\{([A-Za-z][A-Za-z0-9-]*)\}/g, (m, k) => (values[k] === undefined ? m : String(values[k])));
/** @param {number} value @param {number} [digits] */
const round = (value, digits = 0) => Number(value.toFixed(digits));
const panel = (/** @type {string} */ key, values = {}) => fill(policy.panel[key], values);
/** @param {number} n */
const stamp = (n) => new Date(Date.UTC(2026, 10, 24, 10, 0, 0) + n * 60000).toISOString();

/** The workspace's own records at a scenario. @param {string} query */
function recordsOf(query) {
  const r = renderWorkspace(workspaceLayer, WORKSPACE, { inputs: Object.fromEntries(new URLSearchParams(query)), recordsOnly: true });
  return /** @type {{ controls: any[], decisions: Record<string, any>, facts: Record<string, any>, signals: Record<string, any> }} */ (r.data);
}

/** What a value is called and shown as at a scenario: a fact, a lever, a decision, or a figure of a signal. @param {ReturnType<typeof recordsOf>} rec @param {string} name */
function shown(rec, name) {
  const fact = rec.facts[name];
  if (fact) return { label: fact.label, value: round(fact.value, fact.digits ?? 0), ...(fact.unit ? { unit: fact.unit } : {}) };
  const control = rec.controls.find((c) => c.name === name);
  if (control) return { label: control.label, value: control.value, ...(control.unit ? { unit: control.unit } : {}) };
  const decision = rec.decisions[name];
  if (decision) return { label: decision.label, value: decision.pick };
  const stat = /^(.*)-(now|p95|mean|max)$/.exec(name);
  const signal = stat ? rec.signals[stat[1]] ?? rec.signals[stat[1]] : undefined;
  if (stat && signal) return { label: panel('name.stat', { label: signal.label, stat: stat[2] }), value: round(signal[stat[2]] ?? 0, signal.digits ?? 0), ...(signal.unit ? { unit: signal.unit } : {}) };
  return { label: name };
}

/** @param {any} value @param {string | undefined} unit */
const withUnit = (value, unit) => (unit ? panel('value.withUnit', { value, unit }) : String(value));

/** The goal, drawn at a scenario. @param {string} query */
function goalView(query) {
  const rec = recordsOf(query);
  const goal = Object.values(coach.goals)[0];
  const availability = rec.facts['submission-success'];
  return {
    label: rec.facts[goal.value].label, now: round(rec.facts[goal.value].value), target: goal.target, max: goal.max,
    availability: { label: availability.label, value: round(availability.value, availability.digits ?? 0), unit: availability.unit ?? '' },
    holds: goal.holds.flatMap((/** @type {string} */ role) => rec.controls.filter((c) => coach.roles.inputs[c.name] === role).map((c) => ({
      label: c.label, role,
      value: c.kind === 'choice' ? (c.options?.find((/** @type {any} */ o) => o.id === c.value)?.label ?? String(c.value)) : withUnit(c.value, c.unit),
    }))),
  };
}

/** The starters with their placeholders filled, and the values a person may pick. @param {string} query */
function startersAndMetrics(query) {
  const rec = recordsOf(query);
  const goal = Object.values(coach.goals)[0];
  const facts = Object.fromEntries(Object.entries(rec.facts).map(([n, f]) => [n, round(f.value, f.digits ?? 0)]));
  const fills = { ...facts, metric: rec.facts[goal.value].label, value: facts[goal.value], target: goal.target };
  return {
    starters: coach.starters.map((/** @type {any} */ s) => ({ id: s.id, label: fill(s.label, fills), ask: fill(s.ask, fills) })),
    metrics: goal.parts.map((/** @type {string} */ n) => ({ name: n, label: rec.facts[n].label })),
  };
}

/** A run row of the turn, from a recorded call. @param {any} call @param {string} [state] */
const runRow = (call, state = 'output') => ({
  station: call.station, run: call.run, state, findings: call.findings,
  model: call.model, seconds: call.seconds, tokensIn: call.tokens.in, tokensOut: call.tokens.out,
});

/** The proposal as drawn: each change with the lever's label, role and value now. @param {any} proposal @param {ReturnType<typeof recordsOf>} rec @param {any} [changes] */
function proposalView(proposal, rec, changes) {
  return {
    hypothesis: proposal.hypothesis,
    changes: changes ?? proposal.changes.map((/** @type {any} */ c) => {
      const control = rec.controls.find((k) => k.name === c.lever);
      return { lever: c.lever, label: control?.label ?? rec.decisions[c.lever]?.label ?? c.lever, role: coach.roles.inputs[c.lever] ?? 'control', from: control?.value ?? rec.decisions[c.lever]?.pick, to: c.to };
    }),
    evidence: proposal.evidence, expected: proposal.expected, success: proposal.success, assumptions: proposal.assumptions,
  };
}

/** The evaluator's result as drawn. @param {any} result @param {ReturnType<typeof recordsOf>} rec */
function resultView(result, rec) {
  if (!result.accepted) return { accepted: false, findings: result.findings };
  const goal = Object.values(coach.goals)[0];
  const named = (/** @type {string} */ n) => ({ name: n, ...shown(rec, n) });
  const first = [goal.value, ...goal.parts].filter((n) => result.values.some((/** @type {any} */ v) => v.name === n && v.delta !== null));
  const rest = result.values.filter((/** @type {any} */ v) => !first.includes(v.name) && v.delta !== null)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => Math.abs(b.delta) - Math.abs(a.delta)).map((/** @type {any} */ v) => v.name);
  const moved = [...first, ...rest].slice(0, 12).map((n) => {
    const v = result.values.find((/** @type {any} */ x) => x.name === n);
    return { name: n, label: v.label, ...(v.unit ? { unit: v.unit } : {}), before: v.before, after: v.after, delta: v.delta };
  });
  return {
    accepted: true, findings: result.findings,
    goal: { before: result.goal.before, after: result.goal.after, target: result.goal.target, reached: result.goal.reached },
    success: result.success.map((/** @type {any} */ s) => ({ holds: s.holds, words: s.words, met: s.met, named: Object.entries(s.named).map(([n, value]) => ({ ...named(n), value })) })),
    expected: result.expected.map((/** @type {any} */ e) => ({ name: e.name, label: shown(rec, e.name).label, direction: e.direction, before: e.before, after: e.after, held: e.held })),
    moved,
    movedCount: { values: result.values.length, signals: result.signals.length },
    decisions: result.decisions.map((/** @type {any} */ d) => ({ label: d.label, before: d.before, after: d.after })),
    ...(result.attribution ? { attribution: result.attribution.map((/** @type {any} */ a) => ({
      lever: a.lever, label: shown(rec, a.lever).label,
      moved: moved.filter((m) => a.moved[m.name] !== undefined && a.moved[m.name] !== 0).map((m) => ({ name: m.name, delta: a.moved[m.name] })),
    })) } : {}) };
}

/** The explanation as drawn: each name with its label, each driver with its lever's label. @param {any} explanation @param {ReturnType<typeof recordsOf>} rec */
const explanationView = (explanation, rec) => ({
  verdict: explanation.verdict, lesson: explanation.lesson,
  moved: explanation.moved.map((/** @type {any} */ m) => ({ name: m.name, label: shown(rec, m.name).label, before: m.before, after: m.after, why: m.why,
    ...(m.drivers ? { drivers: m.drivers.map((/** @type {string} */ d) => shown(rec, d).label) } : {}) })),
  unchanged: explanation.unchanged.map((/** @type {any} */ u) => ({ name: u.name, label: shown(rec, u.name).label, why: u.why })),
  next: explanation.next,
});

/** The query of the experiment: the scenario with the changes. @param {any} result */
const experimentOf = (result) => result.experiment;
const pageAt = (/** @type {string} */ query) => `${PAGE}?${query}#coach`;

/**
 * One turn of a recorded session, drawn in the state it was in.
 * @param {any} session @param {number} index @param {number} n @param {'answered'|'explained'|'running'|'stopped'|'refused'} state
 */
function turnView(session, index, n, state) {
  const t = session.turns[index];
  const rec = recordsOf(t.scenario);
  const answered = t.calls.filter((/** @type {any} */ c) => c.station === 'answer');
  const base = { id: `t${String(index + 1).padStart(10, '0')}`, n, question: t.ask, ...(t.metric ? { metric: rec.facts[t.metric]?.label ?? t.metric } : {}) };
  const proposal = t.answer?.proposal ? proposalView(t.answer.proposal, rec) : undefined;
  const answer = t.answer && { notice: { text: t.answer.notice.text, refs: t.answer.notice.refs.map((/** @type {string} */ r) => ({ name: r, ...shown(rec, r) })) }, try: t.answer.try.text, watch: t.answer.watch.text };
  if (state === 'running') {
    return { ...base, state, runs: [runRow(answered[0]), { station: 'answer', state: 'running', findings: [] }] };
  }
  if (state === 'stopped') {
    const findings = answered[0].findings;
    return { ...base, state, runs: answered.slice(0, 1).map((c) => runRow(c)), stop: { station: 'answer', state: 'stalled', findings } };
  }
  if (state === 'answered') {
    return { ...base, state, runs: answered.map((c) => runRow(c)), answer, proposal, run: { action: PAGE, turn: base.id } };
  }
  if (state === 'refused') {
    const lever = 'stores';
    const control = rec.controls.find((c) => c.name === lever);
    const changes = [{ lever, label: control.label, role: coach.roles.inputs[lever], from: control.value, to: control.value + 100 }];
    const finding = fill(policy.words.held, { label: control.label, role: policy.roles[coach.roles.inputs[lever]].word.toLowerCase() });
    return { ...base, state, runs: answered.map((c) => runRow(c)), answer, proposal: { ...proposalView(t.answer.proposal, rec, changes) }, result: { accepted: false, findings: [finding] } };
  }
  return {
    ...base, state: 'explained', runs: t.calls.filter((/** @type {any} */ c) => !c.superseded).map((/** @type {any} */ c) => runRow(c)),
    answer, proposal: proposalView(t.answer.proposal, rec, t.result.changes), result: resultView(t.result, rec), explanation: explanationView(t.explanation, rec),
    links: { experiment: pageAt(experimentOf(t.result)), baseline: pageAt(t.scenario) },
  };
}

/** @param {any[]} turns @param {any[]} sourceCalls */
function evidenceOf(turns, sourceCalls) {
  const calls = sourceCalls.filter((c) => !c.superseded);
  return { runs: calls.length, seconds: round(calls.reduce((a, c) => a + c.seconds, 0), 1), tokensIn: calls.reduce((a, c) => a + c.tokens.in, 0), tokensOut: calls.reduce((a, c) => a + c.tokens.out, 0) };
}

/** The coach member of the view, in every state. */
function viewExamples() {
  const reach = sessions['reach-90'], limits = sessions.limits;
  const query = reach.baseline;
  const head = { goal: goalView(query), ...startersAndMetrics(query) };
  const form = { action: PAGE, scenario: query, maxChars: policy.limits.questionMaxChars };
  const callsOf = (/** @type {any} */ s, /** @type {number[]} */ ixs) => ixs.flatMap((i) => s.turns[i].calls);
  const one = (/** @type {any} */ s, /** @type {number} */ i, /** @type {any} */ state) => turnView(s, i, 1, state);
  const explainedTurns = [turnView(reach, 2, 1, 'explained'), turnView(reach, 3, 2, 'explained')];
  return [
    { state: 'sign-in', ...head, turns: [], evidence: { runs: 0 }, signIn: { href: '/admin/sign-in' } },
    { state: 'ready', ...head, form, turns: [], evidence: { runs: 0 } },
    { state: 'running', ...head, form, turns: [one(reach, 3, 'running')], evidence: { runs: 1, seconds: reach.turns[3].calls[0].seconds, tokensIn: reach.turns[3].calls[0].tokens.in, tokensOut: reach.turns[3].calls[0].tokens.out } },
    { state: 'ready', ...head, form, turns: [one(reach, 3, 'answered')], evidence: evidenceOf([], reach.turns[3].calls.filter((/** @type {any} */ c) => c.station === 'answer')), newSession: { action: PAGE } },
    { state: 'ready', ...head, form, turns: [one(reach, 3, 'refused')], evidence: evidenceOf([], reach.turns[3].calls.filter((/** @type {any} */ c) => c.station === 'answer')), newSession: { action: PAGE } },
    { state: 'ready', ...head, form, turns: explainedTurns, evidence: evidenceOf([], callsOf(reach, [2, 3])), newSession: { action: PAGE } },
    { state: 'ready', goal: goalView(limits.baseline), ...startersAndMetrics(limits.baseline), form: { ...form, scenario: limits.baseline }, turns: [turnView(limits, 0, 1, 'explained')], evidence: evidenceOf([], limits.turns[0].calls), newSession: { action: PAGE } },
    { state: 'ready', ...head, form, turns: [one(reach, 3, 'stopped')], evidence: evidenceOf([], [reach.turns[3].calls[0]]), newSession: { action: PAGE } },
    { state: 'limit', ...head, form, turns: [], evidence: { runs: 0 }, limit: { count: 30, next: '10:42' } },
  ];
}

/** The stored conversation and one of its calls. */
function storedExamples() {
  const reach = sessions['reach-90'];
  const turns = [2, 3].map((index, i) => {
    const t = reach.turns[index];
    return { id: `t${String(index + 1).padStart(10, '0')}`, n: i + 1, question: t.ask, scenario: t.scenario, state: 'explained', createdAt: stamp(i * 4), updatedAt: stamp(i * 4 + 3), answer: t.answer, explanation: t.explanation };
  });
  const session = { id: `${KEY}.c4k2m9x1q7ab`, principalId: PRINCIPAL, workspace: WORKSPACE, baseline: reach.baseline, goal: reach.goal, state: 'idle', createdAt: stamp(0), updatedAt: stamp(8), turns };
  const call = reach.turns[3].calls[0];
  const stored = {
    id: `${session.id}.1`, sessionId: session.id, turn: turns[1].id, principalId: PRINCIPAL, sequence: 1, station: call.station, capabilityId: policy.model.capabilityId,
    requestDigest: `sha256:${call.requestDigest}`, requestId: `${policy.model.idPrefix}:${call.run}`, idempotencyKey: '9d1c7a52-3e84-4b06-a1f7-5c2e8b0d4a63', admittedAt: stamp(4),
    state: 'output', runId: call.run, digest: `sha256:${call.outputDigest}`, model: call.model, seconds: call.seconds, tokens: call.tokens, findings: call.findings,
  };
  return { session, call: stored };
}

/** @returns {Record<string, { file: string, at: string[], examples: any[], validate: any }>} */
function targets() {
  const reach = sessions['reach-90'], limits = sessions.limits;
  const { session, call } = storedExamples();
  const answer = reach.turns[3].answer;
  const R = 'contracts/workbench/workspace-coach/';
  return {
    answer: { file: `${R}answer.schema.json`, at: [], examples: [answer], validate: validateAnswer },
    proposal: { file: `${R}proposal.schema.json`, at: [], examples: [answer.proposal], validate: validateProposal },
    explanation: { file: `${R}explanation.schema.json`, at: [], examples: [reach.turns[3].explanation, limits.turns[0].explanation], validate: validateExplanation },
    result: { file: `${R}result.schema.json`, at: [], examples: [reach.turns[0].result, limits.turns[0].result, { accepted: false, scenario: reach.turns[3].scenario, findings: [fill(policy.words.held, { label: 'Stores', role: policy.roles.situation.word.toLowerCase() })] }], validate: validateResult },
    session: { file: 'contracts/workbench/workspace-coach-session.schema.json', at: [], examples: [session], validate: validateSession },
    call: { file: 'contracts/workbench/workspace-coach-call.schema.json', at: [], examples: [call], validate: validateCall },
    view: { file: 'contracts/workbench/workspace-view.schema.json', at: ['$defs', 'coach'], examples: viewExamples(), validate: null },
  };
}

const check = process.argv.includes('--check');
let failed = 0;
for (const [name, t] of Object.entries(targets())) {
  const contract = readJson(t.file);
  const holder = t.at.reduce((/** @type {any} */ at, key) => at[key], contract);
  if (check) {
    const found = JSON.stringify(holder.examples) === JSON.stringify(t.examples);
    if (!found) { console.error(`${name}: the examples in ${t.file} are not what the recorded sessions give; run: node scripts/contracts/coach-examples.mjs`); failed += 1; }
  } else {
    holder.examples = t.examples;
    writeJson(t.file, contract);
  }
}
// Hold every example to its contract (the view's through a whole page view, whose coach member it is).
for (const [name, t] of Object.entries(targets())) {
  for (const [i, example] of t.examples.entries()) {
    const ok = t.validate ? t.validate(example) : validateViewMember(example);
    if (!ok) { failed += 1; console.error(`${name} example ${i}: ${JSON.stringify((t.validate ?? validateView).errors?.slice(0, 3))}`); }
  }
}
/** The coach member alone, through the view's validator with the members around it left out of the finding. @param {any} coachMember */
function validateViewMember(coachMember) {
  const ok = validateView({ project: {}, workspace: WORKSPACE, inputs: {}, nav: {}, network: {}, coach: coachMember });
  const errors = (validateView.errors ?? []).filter((e) => e.instancePath.startsWith('/coach'));
  validateView.errors = errors;
  return ok || errors.length === 0;
}
console.log(failed ? `${failed} problems.` : check ? 'The examples hold.' : 'The examples are written and hold.');
process.exit(failed ? 1 : 0);

// @ts-check
/**
 * The workspace coach's worker, called as the app calls it, against a fake estate that uses the coach contracts' examples with the current scenario's
 * measurements (src/server/workbench/workspace-coach.js). What no schema states is proven here: a question is one admission of the estate's ask-model as the
 * person and lands an answered turn, kept by run and digest; a proposal the dashboard's rules refuse goes back to the same conversation as a finding
 * in the policy's word, and the mended answer holds; running the proposal evaluates it with no run and then explains it, held to the result; a model
 * that is unavailable and the hourly admissions each stop the turn in their own state; viewing or polling admits nothing, one turn runs at a time,
 * a session's end stops the worker before its next admission (X11), and a turn whose worker stopped is recorded uncertain when it is read.
 * Assertions use the reply fixtures, the contracts and the policy.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { canonicalDigest } from '../../src/lib/authoring.js';
import { createCoach } from '../../src/lib/workspace/coach.js';
import { workspaceCoachPolicy as policy, workspaceCoaches, workspaceLayer } from '../../src/policy/workspace.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { validate as answerValidator } from '../../src/generated/validators/workspace-coach-answer.js';
import { validate as explanationValidator } from '../../src/generated/validators/workspace-coach-explanation.js';
import { coachSchemas } from '../../src/generated/workspace-coach-schemas.js';
import { createMemoryContentStore } from '../../src/store/content/memory.js';
import { coachAdmissionsSince, createWorkspaceCoach } from '../../src/server/workbench/workspace-coach.js';
import { fill } from '../../src/server/text.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { examplesOf } from '../helpers/learning-world.js';

const WORKSPACE = 'retail-settlement-sre';
/** The recorded example's scenario, evaluated with the shipped model. */
const SCENARIO = 'stores=682&batches=3&peak=35&reads=84&range=h6&pod-floor=4&choose-calls=queued-calls';
const COACH = `${contractId('workbench/workspace-view.schema.json')}#/$defs/coach`;
const CALL = contractId('workbench/workspace-coach-call.schema.json');
const [recordedAnswer] = examplesOf('workbench/workspace-coach/answer.schema.json');
const [recordedExplanation] = examplesOf('workbench/workspace-coach/explanation.schema.json');
const completedRun = examplesOf('external/sfx-api/run.schema.json')[0].run;
const quiet = { error() {}, warn() {}, info() {} };
const tick = () => new Promise((done) => setTimeout(done, 5));
const validators = { answer: answerValidator, explanation: explanationValidator, schemas: coachSchemas };
/** The engine the worker uses, for what only it knows: a lever's label, what a held change is told. */
const engine = createCoach({ L: workspaceLayer, workspace: WORKSPACE, coach: workspaceCoaches[WORKSPACE], policy, validators });
const { evidence } = policy.model;

// Keep the recorded sessions as historical evidence. The fake estate answers about the current run.
const baseline = engine.records(SCENARIO);
/** @param {string} name */
const factAtBaseline = (name) => baseline.facts[name];
const podFloor = 10;
const proposal = {
  ...recordedAnswer.proposal,
  changes: [{ lever: 'pod-floor', to: podFloor }],
  evidence: recordedAnswer.proposal.evidence.map((/** @type {any} */ entry) => {
    const fact = factAtBaseline(entry.name);
    return { ...entry, value: Number(fact.value.toFixed(fact.digits ?? 0)), why: fact.label };
  }),
  expected: recordedAnswer.proposal.expected.map((/** @type {any} */ entry) => ({ ...entry, why: factAtBaseline(entry.name).label })),
};
const experiment = engine.evaluate(SCENARIO, proposal);
assert.ok(experiment.accepted, 'the example proposes an allowed change');
const goal = experiment.goal;
const answerExample = {
  ...recordedAnswer,
  notice: { ...recordedAnswer.notice, text: `Health is ${goal.before} against a target of ${goal.target}.` },
  try: { text: `Raise the pod floor to ${podFloor}.` },
  watch: { text: `Check whether health reaches ${goal.target} as capacity headroom rises.` },
  proposal: { ...proposal, hypothesis: 'Increasing the pod floor raises capacity headroom and the health score.' },
};
const explanationExample = {
  ...recordedExplanation,
  moved: recordedExplanation.moved.map((/** @type {any} */ entry) => {
    const value = experiment.values.find((/** @type {any} */ value) => value.name === entry.name);
    assert.ok(value, `${entry.name} moved in the example experiment`);
    return { ...entry, before: value.before, after: value.after, why: value.label };
  }),
  lesson: `With a pod floor of ${podFloor}, health moved from ${goal.before} to ${goal.after}.`,
  next: { question: 'What happens at a higher peak load?', why: 'Peak demand determines how much capacity headroom the service needs.' },
};

/** Set a value at a JSON pointer. @param {any} doc @param {string} pointer @param {unknown} value */
function setAt(doc, pointer, value) {
  const keys = pointer.split('/').slice(1);
  const last = /** @type {string} */ (keys.pop());
  let at = doc;
  for (const key of keys) at = at[key] ??= {};
  at[last] = value;
}

/** The carrier the estate retains for a run that answered with a text, or for one that did not (a disposition). @param {string} requestId @param {string} text @param {string} [disposition] */
function carrier(requestId, text, disposition = evidence.success) {
  const out = {};
  for (const [pointer, value] of [[evidence.carrierPointer, evidence.carrier], [evidence.requestPointer, requestId], [evidence.dispositionPointer, disposition],
    [evidence.modelPointer, 'a-model'], [evidence.usagePointer, { inputTokens: 7, outputTokens: 3 }], ...(text ? [[evidence.textPointer, text]] : [])]) setAt(out, pointer, value);
  return out;
}

/** One person's coach against a fake estate. @param {{limits?: any}} [options] */
function bench({ limits = workbenchPolicy.limits } = {}) {
  const store = createMemoryContentStore();
  const principal = randomUUID();
  const clock = { now: Date.now() };
  /** @type {Map<string, any>} */
  const outputs = new Map();
  /** @type {any[]} the bodies admitted, in order */
  const admitted = [];
  /** What the estate answers at each station, in order: a value (sent as JSON), a text, or {disposition} for a run that did not answer. @type {Record<string, any[]>} */
  const replies = { answer: [], explain: [] };
  let gate = Promise.resolve();
  let release = () => {};
  const runs = {
    admitDeclared: async (/** @type {any} */ { body }) => {
      await gate;
      admitted.push(body);
      const station = body.input.modelRequest.interaction.messages[0].content === policy.stations.explain.system.join('\n') ? 'explain' : 'answer';
      const reply = replies[station].shift();
      const runId = randomUUID();
      const output = typeof reply === 'object' && reply?.disposition
        ? carrier(body.input.requestId, '', reply.disposition)
        : carrier(body.input.requestId, typeof reply === 'string' ? reply : JSON.stringify(reply));
      outputs.set(runId, { kind: 'output', output, digest: canonicalDigest(output) });
      return { kind: 'admitted', runId };
    },
    read: async () => ({ kind: 'run', run: completedRun, digest: canonicalDigest(completedRun) }),
    readOutput: async (/** @type {any} */ { runId }) => outputs.get(runId) ?? { kind: 'not-found' },
  };
  const coach = createWorkspaceCoach({ store, runs, policy, coaches: workspaceCoaches, layer: workspaceLayer, validators, pollSeconds: 1, now: () => clock.now, logger: quiet, limits,
    admissionsInLastHour: (who) => coachAdmissionsSince(store, who, clock.now - 3_600_000),
    invocations: { bindAll: async (/** @type {any[]} */ targets) => ({ disposition: 'bound', providers: targets.map((target) => ({
      pin: { ...target }, body: (/** @type {any} */ input) => ({ subject: target.capabilityId, namespace: target.namespaceId, input }) })) }) } });
  const page = { address: '/admin/workbench/p/learning-studio/learning/sre-dashboard', href: (/** @type {string} */ query) => `${query}#coach`, signIn: { href: '/admin/sign-in' } };
  return {
    store, principal, clock, admitted, replies, runs, coach,
    /** @param {string} question @param {string} [scenario] */
    ask: (question, scenario = SCENARIO) => coach.ask(principal, 'identity-token', WORKSPACE, { question, scenario }),
    /** @param {string} turn */
    run: (turn) => coach.run(principal, 'identity-token', WORKSPACE, { turn }),
    /** The panel's view data, held to its contract each time it is read. @param {string} [scenario] */
    async view(scenario = SCENARIO) {
      const data = await coach.view(principal, WORKSPACE, scenario, page);
      assertContract(COACH, data, 'the coach panel');
      return /** @type {any} */ (data);
    },
    /** Hold the estate's next admissions until released. */
    hold() { gate = new Promise((done) => { release = /** @type {() => void} */ (done); }); },
    release: () => release(),
    /** The view once no turn is running. */
    async settle(scenario = SCENARIO) {
      let data = await this.view(scenario);
      for (let i = 0; i < 4000 && data.state === 'running'; i++) { await tick(); data = await this.view(scenario); }
      return data;
    },
    async calls() {
      const rows = await store.list('workspace-coach-calls');
      for (const { doc } of rows) assertContract(CALL, doc, 'a kept call');
      return rows.map((r) => r.doc).sort((a, b) => a.sequence - b.sequence);
    },
  };
}

const question = workspaceCoaches[WORKSPACE].starters[1].ask;

test('a question admits one run, lands an answered turn kept by run and digest, and running its proposal explains it', async () => {
  const b = bench();
  assert.equal((await b.view()).state, 'ready');
  b.replies.answer.push(answerExample);
  b.replies.explain.push(explanationExample);
  assert.equal((await b.ask(question)).state, 'started');
  const answered = await b.settle();
  assert.equal(b.admitted.length, 1, 'one question is one admission');
  const [turn] = answered.turns;
  assert.equal(turn.state, 'answered', JSON.stringify(turn.stop));
  assert.equal(turn.answer.try, answerExample.try.text);
  assert.equal(turn.runs.length, 1);
  assert.equal(turn.run.turn, turn.id, 'a proposal is offered to run');
  assert.deepEqual(turn.proposal.changes.map((/** @type {any} */ c) => [c.lever, c.to]), answerExample.proposal.changes.map((/** @type {any} */ c) => [c.lever, c.to]));
  const [call] = await b.calls();
  assert.equal(call.digest, canonicalDigest(carrier(call.requestId, JSON.stringify(answerExample))), 'the answer is kept by digest');
  assert.equal(call.model, 'a-model');
  assert.deepEqual(call.tokens, { in: 7, out: 3 });
  assert.equal(JSON.stringify(call).includes(answerExample.try.text), false, 'the model output stays in the estate');

  // Running it evaluates with no run, then admits the explain station once.
  const attempts = await Promise.all([b.run(turn.id), b.run(turn.id)]);
  assert.deepEqual(attempts.map((a) => a.state).sort(), ['busy', 'started'], 'only one request acquires the explanation');
  const ran = attempts.find((a) => a.state === 'started');
  assert.ok(ran.experiment?.includes(String(answerExample.proposal.changes[0].to)), 'the experiment is the scenario with the change');
  const explained = await b.settle();
  const [done] = explained.turns;
  assert.equal(done.state, 'explained', JSON.stringify(done.stop));
  assert.equal(b.admitted.length, 2);
  assert.equal(done.result.accepted, true);
  assert.equal(done.result.goal.reached, true);
  assert.equal(done.explanation.verdict, explanationExample.verdict);
  assert.ok(done.links.experiment.startsWith(ran.experiment ?? ''), 'the experiment is a link');
  assert.equal(done.run, undefined, 'a turn that was run offers no run');
  assert.equal(explained.evidence.runs, 2);
  assert.equal(await b.ask('   ').then((r) => r.state), 'empty');
  assert.equal(b.admitted.length, 2, 'a refused question admits nothing');
});

test('a change the dashboard refuses goes back to the same conversation as a finding, and the mended answer holds', async () => {
  const b = bench();
  const held = engine.levers(SCENARIO).find((l) => l.role !== 'control' && l.value !== undefined);
  assert.ok(held, 'the workspace has a lever the goal holds');
  const refused = { ...answerExample, proposal: { ...answerExample.proposal, changes: [{ lever: held.name, to: held.max ?? held.options[0] }] } };
  b.replies.answer.push(refused, answerExample);
  await b.ask(question);
  const [turn] = (await b.settle()).turns;
  assert.equal(turn.state, 'answered', JSON.stringify(turn.stop));
  assert.equal(b.admitted.length, 2, 'each round is one admission');
  const finding = fill(policy.words.held, { label: held.label, role: policy.roles[held.role].word.toLowerCase() });
  assert.deepEqual(turn.runs.map((/** @type {any} */ r) => r.findings), [[finding], []]);
  const sent = b.admitted[1].input.modelRequest.interaction.messages;
  assert.ok(sent.some((/** @type {any} */ m) => m.role === 'user' && m.content.startsWith(policy.stations.answer.mend) && m.content.includes(finding)), 'the finding went back in the same conversation');
  assert.deepEqual(sent.find((/** @type {any} */ m) => m.role === 'assistant').content, JSON.stringify(refused));
});

test('a completed run whose output appears on a later poll delivers its answer with one admission', async () => {
  const b = bench();
  const read = b.runs.readOutput;
  const reads = [];
  b.runs.readOutput = async (request) => {
    reads.push(request.runId);
    return reads.length === 1 ? { kind: 'not-found' } : read(request);
  };
  b.replies.answer.push(answerExample);
  await b.ask(question);
  const [turn] = (await b.settle()).turns;
  assert.equal(turn.state, 'answered', JSON.stringify(turn.stop));
  assert.deepEqual(reads, [turn.runs[0].run, turn.runs[0].run]);
  assert.equal(b.admitted.length, 1);
});

test('repairs share the station deadline and a late answer cannot win or trigger a new admission', async () => {
  const b = bench();
  const read = b.runs.readOutput;
  b.runs.readOutput = async (request) => {
    b.clock.now += policy.model.wait * 1000 / 2;
    return read(request);
  };
  b.replies.answer.push({ ...answerExample, notice: { ...answerExample.notice, refs: ['unknown-value'] } }, answerExample);
  await b.ask(question);
  const [turn] = (await b.settle()).turns;
  assert.equal(turn.stop.state, 'timeout');
  assert.equal(turn.answer, undefined);
  assert.equal(b.admitted.length, 2);
});

test('an unavailable model and the hourly admissions stop the turn in their own states, and a new question at the limit admits nothing', async () => {
  const down = bench();
  down.replies.answer.push({ disposition: evidence.unavailable[0] });
  await down.ask(question);
  const [stopped] = (await down.settle()).turns;
  assert.equal(stopped.state, 'stopped');
  assert.deepEqual(stopped.stop, { station: 'answer', state: 'unavailable', findings: [evidence.unavailable[0]] });
  assert.equal(down.admitted.length, 1, 'an unavailable model is not asked again');

  const capped = bench({ limits: { ...workbenchPolicy.limits, admissionsPerHour: 1 } });
  capped.replies.answer.push({ ...answerExample, notice: { ...answerExample.notice, refs: ['nothing-is-named-this'] } }, answerExample);
  await capped.ask(question);
  const after = await capped.settle();
  assert.equal(after.turns[0].stop.state, 'limit-admissions');
  assert.equal(capped.admitted.length, 1, 'the second round is past the bound');
  assert.equal(after.state, 'limit');
  assert.equal(after.limit.count, 1);
  assert.equal((await capped.ask(question)).state, 'limit');
  assert.equal(capped.admitted.length, 1);
});

test('viewing and polling admit nothing, one turn runs at a time, and a session ending stops the worker before its next admission', async () => {
  const b = bench();
  b.hold();
  b.replies.answer.push(answerExample);
  await b.ask(question);
  assert.equal((await b.ask(question)).state, 'busy');
  for (let i = 0; i < 100 && !(await b.calls()).length; i++) await tick();
  for (let i = 0; i < 5; i++) assert.equal((await b.view()).state, 'running');
  b.coach.sessionEnded(b.principal);
  b.release();
  const stopped = await b.settle();
  assert.equal(stopped.turns[0].stop.state, 'ended');
  assert.equal(b.admitted.length, 1, 'only the question was admitted: viewing, polling and the busy question sent nothing');
});

test('a turn whose worker stopped without a result is recorded uncertain when it is read, and a new conversation keeps what the last held', async () => {
  const b = bench();
  b.hold();
  await b.ask(question);
  for (let i = 0; i < 100 && !(await b.calls()).length; i++) await tick();
  const [{ doc }] = await b.store.list('workspace-coach-sessions');
  b.clock.now = Date.parse(doc.expiresAt) + 1;
  const [turn] = (await b.view()).turns;
  assert.equal(turn.state, 'stopped');
  assert.equal(turn.stop.state, 'uncertain');
  const [call] = await b.calls();
  assert.equal(call.state, 'uncertain');
  assert.ok(call.reason);
  b.release();
  await tick();
  assert.equal((await b.view()).turns[0].stop.state, 'uncertain', 'a worker that wakes after it was recorded stranded changes nothing');
  assert.equal((await b.coach.reset(b.principal, WORKSPACE)).state, 'ended');
  const fresh = await b.view();
  assert.deepEqual(fresh.turns, []);
  assert.equal((await b.store.list('workspace-coach-sessions')).length, 1, 'the ended conversation is kept');
});

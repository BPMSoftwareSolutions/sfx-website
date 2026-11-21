// @ts-check
/**
 * The Scene Builder's handler and composition worker, called as the app calls them, against a fake estate that answers from the
 * contracts' own examples (test/helpers/learning-world.js). What no schema states is proven here: an approval admits each station
 * once and keeps its answer by reference; a lost admission is recorded with its reason and stops the composition (W2); sending the
 * description again reuses the runs that finished and admits only the rest; a person's hourly admissions and running compositions
 * are bounded (W7); a session's end stops the worker before its next admission (X11); a composition whose worker stopped is
 * recorded uncertain when it is read; old bookmarks keep their scene. Every expectation is read from the contracts, the copy and
 * the policy; nothing is typed here.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { canonicalDigest } from '../../src/lib/authoring.js';
import { loadData } from '../../src/lib/data.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { learningCatalog, learningCopy, learningModules } from '../../src/content/workbench.js';
import { sceneBuilderPolicy } from '../../src/policy/learning-scene-builder.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { createMemoryContentStore } from '../../src/store/content/memory.js';
import { assemble as assemblePattern, patternData, patternRoles } from '../../src/server/workbench/learning-scene-pattern.js';
import { createSceneArtifacts } from '../../src/server/workbench/scene-artifacts.js';
import { createSceneBuilder } from '../../src/server/workbench/scene-builder.js';
import { sceneAdmissionsSince } from '../../src/server/workbench/scene-compositions.js';
import { lengthOf, normalizeObjective } from '../../src/server/workbench/service.js';
import { fill } from '../../src/server/text.js';
import { assertContract, contractId, contractValidator } from '../helpers/contracts.js';
import { answerSets, estateAnswer, examplesOf } from '../helpers/learning-world.js';

/** @type {any} */
const copy = loadData('content/workbench-learning-scene-builder.json');
const paths = workbenchPaths('/admin/workbench');
const VIEW = contractId('workbench/learning-scene-builder-view.schema.json');
const CALL = contractId('workbench/scene-model-call.schema.json');
const posts = examplesOf('workbench/input/learning-scene.schema.json');
const completedRun = examplesOf('external/sfx-api/run.schema.json')[0].run;
/** A reason the transport can give for an uncertain admission, from the call contract. */
const lostReason = /** @type {any} */ (contractValidator().getSchema(CALL)).schema.properties.reason.enum[0];
/** The builder's states, by name, as its view contract declares them. */
const S = new Proxy(/** @type {Record<string, string>} */ ({}), { get: (_, key) => {
  assert.ok(/** @type {any} */ (contractValidator().getSchema(VIEW)).schema.$defs.state.enum.includes(key), `${String(key)} is a builder state`);
  return /** @type {string} */ (key);
} });
const [patternAnswers] = answerSets.filter((a) => a.pattern);
const quiet = { error() {}, warn() {}, info() {} };
const tick = () => new Promise((done) => setTimeout(done, 5));

/** One person's Scene Builder against a fake estate answering from an answer set. @param {{answers?: any, limits?: any}} [options] */
function bench({ answers = patternAnswers, limits = workbenchPolicy.limits } = {}) {
  const store = createMemoryContentStore();
  const principal = randomUUID();
  const clock = { now: Date.now() };
  /** @type {Map<string, any>} */
  const outputs = new Map();
  /** @type {any[]} */
  const admitted = [];
  /** @type {Set<number>} admission ordinals the estate never answers */
  const lost = new Set();
  /** @type {Map<string, any>} */
  const legacy = new Map();
  let gate = Promise.resolve();
  let release = () => {};
  const state = { revision: '1' };
  const project = { id: learningCopy.project, name: learningCopy.project, color: 'indigo' };
  const base = { token: 'form-token', nav: { pinned: [], projects: [], groups: [], archivedCount: 0 },
    network: { state: 'ok', capability: sceneBuilderPolicy.capabilityId, namespace: sceneBuilderPolicy.namespaceId } };
  const handler = createSceneBuilder(/** @type {any} */ ({ paths, modules: learningModules, catalog: learningCatalog,
    store, artifacts: createSceneArtifacts({ store }), now: () => clock.now, logger: quiet, pollSeconds: 1, limits,
    admissionsInLastHour: (/** @type {string} */ who) => sceneAdmissionsSince(store, who, 0),
    service: { get: async (/** @type {string} */ _who, /** @type {string} */ id) => legacy.get(id) },
    invocations: { bindAll: async (/** @type {any[]} */ targets) => ({ disposition: 'bound', providers: targets.map((target) => ({
      pin: { ...target, capabilityRevision: state.revision, contractRevision: state.revision, contractDigest: canonicalDigest(target) },
      body: (/** @type {any} */ input) => ({ subject: target.capabilityId, namespace: target.namespaceId, input }),
    })) }) },
    runs: {
      admitDeclared: async (/** @type {any} */ { body }) => {
        await gate;
        const n = admitted.push(body);
        if (lost.has(n)) return { kind: 'uncertain', reason: lostReason };
        const runId = randomUUID();
        const output = estateAnswer(body.input, answers);
        outputs.set(runId, { kind: 'output', output, digest: canonicalDigest(output) });
        return { kind: 'admitted', runId };
      },
      read: async () => ({ kind: 'run', run: completedRun, digest: canonicalDigest(completedRun) }),
      readOutput: async (/** @type {any} */ { runId }) => outputs.get(runId) ?? { kind: 'not-found' },
    },
    redirect: (/** @type {any} */ _res, /** @type {string} */ href) => href, notFound: () => 404,
    renderPage: (/** @type {any[]} */ ...args) => {
      const data = args[5];
      assertContract(VIEW, data, 'the page data');
      return data.builder;
    },
  }));
  /** @param {string} href @param {any} [post] @param {string} [who] @returns {Promise<any>} */
  const open = (href, post, who = principal) => handler(/** @type {any} */ ({
    req: {}, res: { setHeader() {} }, viewer: {}, url: new URL(href, 'http://localhost'), route: paths.parse(href),
    project, base, principal: who, token: 'identity-token', post,
  }));
  return {
    store, principal, clock, outputs, admitted, lost, legacy, state, handler, open,
    entry: paths.learningSceneBuilder(project.id),
    /** @param {string} href @param {string} description @returns {Promise<any>} */
    propose: (href, description) => open(href, { intent: 'learning-scene', input: { description } }),
    /** @param {string} href @param {string} turn */
    approve: (href, turn) => open(href, { intent: 'approve', input: { turn } }),
    /** Hold the estate's next admissions until released. */
    hold() { gate = new Promise((done) => { release = /** @type {() => void} */ (done); }); },
    release: () => release(),
    /** @param {string} href */
    async settle(href) {
      let page = await open(href);
      for (let i = 0; i < 400 && page.state === S.running; i++) { await tick(); page = await open(href); }
      return page;
    },
    async calls() {
      const rows = await store.list('scene-model-calls');
      for (const { doc } of rows) assertContract(CALL, doc, 'a kept call');
      return rows.map((r) => r.doc).sort((a, b) => a.sequence - b.sequence);
    },
  };
}

const description = normalizeObjective(posts[0].description);

test('the description form keeps the person’s words, refuses one past the Studio objective’s bound, and admits nothing', async () => {
  const b = bench();
  assert.equal((await b.open(b.entry)).state, S.empty);
  for (const input of posts) {
    const expired = await b.open(b.entry, { intent: input.intent, input, expired: true });
    assert.equal(expired.state, S.expired);
    assert.equal(expired.description, normalizeObjective(input.description));
  }
  const words = description.split(' ');
  let long = description;
  for (let i = 0; lengthOf(long) <= workbenchPolicy.limits.objectiveMaxChars; i++) long += ` ${words[i % words.length]}`;
  assert.equal((await b.propose(b.entry, long)).state, S['too-long']);
  assert.deepEqual(await b.store.list('scene-compositions'), []);
  assert.equal(b.admitted.length, 0);
});

test('one approval admits each station once, keeps every answer by run and digest, and lands the scene its grammar draws', async () => {
  assert.ok(answerSets.length > 1, 'the examples drive more than one grammar');
  for (const answers of answerSets) {
    const b = bench({ answers });
    const href = await b.propose(b.entry, description);
    const draft = await b.open(href);
    assert.equal(draft.state, S.ready);
    assert.equal(b.admitted.length, 0, 'review admits nothing');
    b.state.revision = '2';
    assert.equal((await b.approve(href, draft.turn)).state, S.invalid, 'a declaration that changed since review is not approved');
    assert.equal(b.admitted.length, 0);
    b.state.revision = '1';
    await Promise.all([b.approve(href, draft.turn), b.approve(href, draft.turn)]);
    const landed = await b.settle(href);
    assert.equal(landed.state, S.landed, landed.detail);
    assert.ok(Object.hasOwn(landed, answers.grammar.choice), 'the landed scene is drawn as its grammar');
    const calls = await b.calls();
    assert.equal(calls.length, b.admitted.length, 'every call was admitted once');
    for (const call of landed.calls) assert.equal(call.digest, b.outputs.get(call.runId).digest, 'each answer is kept by run and digest');
    assert.equal(await b.open(href, undefined, randomUUID()), 404, 'another person’s composition is not found');
  }
});

test('a lost admission is recorded with its reason and stops; sending the description again reuses the runs that finished', async () => {
  const b = bench();
  b.lost.add(2);
  const href = await b.propose(b.entry, description);
  await b.approve(href, (await b.open(href)).turn);
  const stopped = await b.settle(href);
  assert.equal(stopped.state, S.uncertain);
  const lost = stopped.calls.find((/** @type {any} */ c) => c.state === stopped.state);
  assert.equal(lost.reason, lostReason);
  assert.equal(lost.runId, undefined);
  assert.equal(stopped.detail, fill(copy.stops[stopped.state], { station: copy.stations[lost.station], reason: copy.reasons[lost.reason], status: '', code: '' }));
  assert.equal(b.admitted.length, 2, 'the lost admission is never sent again');

  const again = await b.propose(href, description);
  const draft = await b.open(again);
  const finished = stopped.calls.filter((/** @type {any} */ c) => c.runId && c.digest);
  assert.equal(draft.reuses, finished.length);
  assert.equal(draft.priorHref, href);
  await b.approve(again, draft.turn);
  const landed = await b.settle(again);
  assert.equal(landed.state, S.landed, landed.detail);
  const reused = landed.calls.filter((/** @type {any} */ c) => c.reusedFrom);
  assert.equal(reused.length, finished.length);
  for (const call of reused) assert.ok(finished.some((/** @type {any} */ f) => f.id === call.reusedFrom && f.runId === call.runId && f.digest === call.digest), 'a reused call names the run it reuses');
  assert.equal(b.admitted.length, 2 + landed.calls.length - reused.length, 'only what did not finish is admitted again');
});

test('a person’s hourly admissions bound every station', async () => {
  // A bound of one admission: the composition's first station is admitted and its next is not.
  const b = bench({ limits: { ...workbenchPolicy.limits, admissionsPerHour: 1 } });
  const href = await b.propose(b.entry, description);
  await b.approve(href, (await b.open(href)).turn);
  const stopped = await b.settle(href);
  assert.equal(stopped.state, S['limit-admissions']);
  assert.equal(b.admitted.length, 1);
  const next = await b.propose(b.entry, description);
  assert.equal((await b.approve(next, (await b.open(next)).turn)).state, S['limit-admissions'], 'a new approval past the bound admits nothing');
  assert.equal(b.admitted.length, 1);
});

test('a person runs one composition at a time, and a session’s end stops its worker before the next admission', async () => {
  const b = bench();
  b.hold();
  const first = await b.propose(b.entry, description);
  await b.approve(first, (await b.open(first)).turn);
  const second = await b.propose(b.entry, description);
  assert.equal((await b.approve(second, (await b.open(second)).turn)).state, S.busy);
  b.handler.sessionEnded(b.principal);
  b.release();
  const stopped = await b.settle(first);
  assert.equal(stopped.state, S.failed);
  assert.ok(Object.values(copy.stations).some((station) => stopped.detail === fill(copy.stops.ended, { station, reason: '', status: '', code: '' })), stopped.detail);
  assert.equal(b.admitted.length, 1, 'nothing is admitted after the session ended');
});

test('a composition whose worker stopped without a result is recorded uncertain when it is read', async () => {
  const b = bench();
  b.hold();
  const href = await b.propose(b.entry, description);
  await b.approve(href, (await b.open(href)).turn);
  for (let i = 0; i < 100 && !(await b.calls()).length; i++) await tick();
  const [{ doc }] = await b.store.list('scene-compositions');
  b.clock.now = Date.parse(doc.expiresAt) + 1;
  const stranded = await b.open(href);
  assert.equal(stranded.state, S.uncertain);
  assert.equal(stranded.detail, copy.interrupted);
  const [call] = await b.calls();
  assert.equal(call.state, stranded.state);
  assert.ok(call.reason);
  b.release();
  await tick();
  assert.equal((await b.open(href)).state, S.uncertain, 'a worker that wakes after it was recorded stranded changes nothing');
});

test('an old bookmark keeps its scene and is read by reference', async () => {
  const b = bench();
  // The scene an old single-run draft retained: the pattern the pattern answers assemble, inside the governed evidence carrier.
  const { grammar, ...answers } = patternAnswers;
  const candidate = assemblePattern({ id: 'bookmark', description, answers }, { roles: patternRoles, patterns: [...patternData] });
  const requestId = sceneBuilderPolicy.request.idPrefix + randomUUID();
  const { evidence } = sceneBuilderPolicy;
  /** @type {any} */
  const output = {};
  for (const [pointer, value] of [[evidence.requestId, requestId], [evidence.carrierPointer, evidence.carrier],
    [evidence.dispositionPointer, evidence.success], [evidence.formatPointer, sceneBuilderPolicy.request.format], [evidence.valuePointer, candidate]]) {
    const keys = pointer.split('/').slice(1);
    const last = /** @type {string} */ (keys.pop());
    let at = output;
    for (const key of keys) at = at[key] ??= {};
    at[last] = value;
  }
  const conversation = paths.parse(await b.propose(b.entry, description)).conversation;
  const legacyId = /** @type {string} */ (conversation).replace(/[0-9a-z]/g, '0').replace(/^0/, 'c');
  const turnId = 't' + '0'.repeat(10);
  const runId = randomUUID();
  const digest = canonicalDigest(output);
  const turn = { turnId, runId, phase: 'completed', objective: description, result: { digest },
    invocation: { body: { subject: sceneBuilderPolicy.capabilityId, namespace: sceneBuilderPolicy.namespaceId, input: { requestId } },
      declaration: { contractId: sceneBuilderPolicy.inputContract } } };
  b.legacy.set(legacyId, { conversationId: legacyId, turns: [turn] });
  b.outputs.set(runId, { kind: 'output', output, digest });
  const bookmark = paths.learningSceneBuilder(learningCopy.project, legacyId, turnId);
  assert.equal((await b.open(bookmark)).scene.runId, runId);
  turn.result.digest = canonicalDigest(randomUUID());
  assert.equal((await b.open(bookmark)).state, S.unavailable, 'a retained answer whose digest differs is not drawn');
  assert.equal(b.admitted.length, 0, 'reading an old draft admits nothing');
});

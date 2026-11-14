// @ts-check
/**
 * The SideFX API boundary for the contract crawl (test/helpers/observe.js; docs/sfx-api-integration-plan.md
 * Phase 0; docs/gcp-integration-plan.md P0.4): the real client (src/sfx-api/) against the fake API (sfx-api-fake.js),
 * through every operation and every failure mode. It observes what the client sends (external/sfx-api/signin,
 * admission) and every answer, frame and refusal it reads (session, whoami, signout, circuits, admitted, run, output,
 * event, streamend, sessionend, events, graph, retained, details, scenario, inspection, page, refusal), and every
 * log line the client writes (log-record), so those contracts are proven against real traffic.
 *
 * The journey's reads are driven through each failure the client must survive: the API down, slow, answering
 * garbage or a non-JSON 502; a stream that drops and resumes after its cursor, ends at a session's end, never ends
 * (bounded by its caller), never answers its head, or ends at once for a run the host no longer holds; retained events
 * with no chunks, a chunk whose digest differs and a chunk that expands past the decoded bound (each unavailable,
 * nothing used); a page whose bytes differ, whose length differs or whose declared digest lies.
 *
 * testPolicy() is the contract-valid policy tests use against the fake: the shipped policy with short timeouts, a
 * small decoded-bytes bound, and the page read the fake alone serves (no such read is published, U8), checked
 * against contracts/policy/sfx-api.schema.json like the shipped file.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createIdentity } from '../../src/sfx-api/identity.js';
import { createEstate } from '../../src/sfx-api/estate.js';
import { createRuns } from '../../src/sfx-api/runs.js';
import { createStreamReader } from '../../src/sfx-api/stream.js';
import { createRunEvidence } from '../../src/sfx-api/events.js';
import { createLogger } from '../../src/lib/logger.js';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { fakeSfxApi } from './sfx-api-fake.js';
import { surfaceOf } from '../../scripts/contracts/sources/sfx-api-boundary.mjs';

/**
 * The shipped policy with test-sized waits and bounds, and the reads only the fake serves (the page read, U8; the incident
 * operations' six reads, U19 to U21: docs/incident-operations-plan.md 7.4), proven contract-valid.
 * @param {Partial<import('../../src/policy/sfx-api.js').SfxApiPolicy>} [overrides]
 * @returns {import('../../src/policy/sfx-api.js').SfxApiPolicy}
 */
export function testPolicy(overrides = {}) {
  const shipped = structuredClone(sfxApiPolicy);
  const policy = {
    ...shipped,
    requestTimeoutSeconds: 1,
    retryDelaysMs: [50],
    operations: {
      ...shipped.operations,
      readRunEvents: { ...shipped.operations.readRunEvents, maxDecodedBytes: 65536, timeoutSeconds: 1 },
      readCircuitScenario: { ...shipped.operations.readCircuitScenario, timeoutSeconds: 1 },
      readProviderInspection: { ...shipped.operations.readProviderInspection, timeoutSeconds: 1 },
      readRunPage: { method: /** @type {const} */ ('GET'), path: '/runs/{runId}/page', retry: false, maxResponseBytes: 1048576 },
      ...OPERATIONS_READS,
    },
    ...overrides,
  };
  assertContract(contractId('policy/sfx-api.schema.json'), { $schema: '../../contracts/editor/policy/sfx-api.schema.json', ...policy }, 'test sfx-api policy');
  return policy;
}

/**
 * The incident operations' six reads as the crawls declare them (policy/sfx-api v5's own path consts; not published, so
 * the shipped policy declares none): each a GET, never retried, with its own response bound.
 */
export const OPERATIONS_READS = Object.freeze({
  readServiceConditions: { method: /** @type {const} */ ('GET'), path: '/service-conditions', retry: /** @type {const} */ (false), maxResponseBytes: 1048576 },
  readIncidents: { method: /** @type {const} */ ('GET'), path: '/incidents', retry: /** @type {const} */ (false), maxResponseBytes: 1048576 },
  readIncident: { method: /** @type {const} */ ('GET'), path: '/incidents/{incidentId}', retry: /** @type {const} */ (false), maxResponseBytes: 1048576 },
  readRehearsals: { method: /** @type {const} */ ('GET'), path: '/rehearsals', retry: /** @type {const} */ (false), maxResponseBytes: 1048576 },
  readRehearsal: { method: /** @type {const} */ ('GET'), path: '/rehearsals/{rehearsalId}', retry: /** @type {const} */ (false), maxResponseBytes: 1048576 },
  readRunAdvisory: { method: /** @type {const} */ ('GET'), path: '/runs/{runId}/advisory', retry: /** @type {const} */ (false), maxResponseBytes: 262144 },
});

/** A sign-in the fake accepts, from the request contract's own example. */
export const EDITOR = { identifier: 'editor@example.com', password: 'correct horse battery staple' };

/**
 * Every frame a stream yields, until it closes or `stopAfter` ms pass (a stream that never ends is bounded by its caller).
 * @param {AsyncIterable<any>} stream @param {AbortController} [controller] @param {number} [stopAfter]
 */
export async function framesOf(stream, controller, stopAfter) {
  const timer = controller && stopAfter ? setTimeout(() => controller.abort(), stopAfter) : undefined;
  /** @type {any[]} */
  const out = [];
  for await (const frame of stream) out.push(frame);
  clearTimeout(timer);
  return out;
}

/**
 * The contract a fake API answer is read with: the run answers, the journey's reads and refusals by path.
 * @param {{method: string, path: string, status: number}} a
 * @returns {string | null} a contract file under contracts/, or null when the answer is no JSON body the client reads
 */
export function answerContract(a) {
  if (a.status >= 400) return 'external/sfx-api/refusal.schema.json';
  if (a.method === 'POST') {
    if (a.path === '/sfx/v1/runs') return 'external/sfx-api/admitted.schema.json';
    if (a.path.endsWith('/logout')) return 'external/sfx-api/signout.schema.json';
    return 'external/sfx-api/session.schema.json';
  }
  if (a.path === '/sfx/v1/session') return 'external/sfx-api/whoami.schema.json';
  if (a.path === '/sfx/v1/circuits') return 'external/sfx-api/circuits.schema.json';
  if (/\/details$/.test(a.path)) return 'external/sfx-api/details.schema.json';
  if (/\/scenario$/.test(a.path)) return 'external/sfx-api/scenario.schema.json';
  if (/\/inspection$/.test(a.path)) return 'external/sfx-api/inspection.schema.json';
  if (/^\/sfx\/v1\/retained-runs\//.test(a.path)) return 'external/sfx-api/retained.schema.json';
  if (/\/events$/.test(a.path)) return 'external/sfx-api/events.schema.json';
  if (/\/graph$/.test(a.path)) return 'external/sfx-api/graph.schema.json';
  if (/\/page$/.test(a.path)) return 'external/sfx-api/page.schema.json';
  // The incident operations' reads (docs/incident-operations-plan.md 7.4; only the fake serves them).
  if (a.path === '/sfx/v1/service-conditions') return 'external/sfx-api/conditions.schema.json';
  if (a.path === '/sfx/v1/incidents') return 'external/sfx-api/incidents.schema.json';
  if (/^\/sfx\/v1\/incidents\/[^/]+$/.test(a.path)) return 'external/sfx-api/incident.schema.json';
  if (a.path === '/sfx/v1/rehearsals') return 'external/sfx-api/rehearsals.schema.json';
  if (/^\/sfx\/v1\/rehearsals\/[^/]+$/.test(a.path)) return 'external/sfx-api/rehearsal.schema.json';
  if (/\/advisory$/.test(a.path)) return 'external/sfx-api/advisory.schema.json';
  if (/\/output$/.test(a.path)) return 'external/sfx-api/output.schema.json';
  if (/^\/sfx\/v1\/runs\/[^/]+$/.test(a.path)) return 'external/sfx-api/run.schema.json';
  return null;
}

/**
 * Every stream frame the fake wrote, as the contract each one's data is read with.
 * @param {import('./sfx-api-fake.js').FakeSfxApi} fake @param {string} label
 * @param {(file: string, label: string, value: unknown) => void} add
 */
export function observeFrames(fake, label, add) {
  fake.frames.forEach((f, i) => {
    const file = f.kind === 'end' ? 'external/sfx-api/streamend.schema.json' : f.kind === 'session-ended' ? 'external/sfx-api/sessionend.schema.json' : 'external/sfx-api/event.schema.json';
    add(file, `${label}: stream frame ${i + 1} (${f.kind})`, JSON.parse(f.data));
  });
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeSfxApi({ t, add }) {
  const fake = await fakeSfxApi(t);
  fake.addAccount(EDITOR.identifier, EDITOR.password);
  /** @type {string[]} */
  const lines = [];
  const logger = createLogger({ level: 'debug', write: (line) => lines.push(line) });

  /** @type {import('./sfx-api-fake.js').FakeMode} */
  let mode = 'normal';
  /** Every answer the client received, with the mode the fake was in. @type {{mode: string, method: string, path: string, status: number, body: unknown}[]} */
  const answers = [];
  /** @type {typeof globalThis.fetch} */
  const recordingFetch = async (input, init) => {
    const res = await fetch(input, init);
    // A stream's body is the stream reader's: its frames are observed from the fake's record of them.
    if (String(res.headers.get('content-type') ?? '').startsWith('text/event-stream')) return res;
    let body;
    try {
      body = JSON.parse(await res.clone().text());
    } catch {
      body = undefined;
    }
    answers.push({ mode, method: String(init?.method ?? 'GET'), path: new URL(String(input)).pathname, status: res.status, body });
    return res;
  };
  const policy = testPolicy();
  add('architecture/sfx-api-boundary.schema.json', 'sfx-api: policy exercised by the real client against the fake', surfaceOf(policy, 'exercised'));
  const client = createSfxApiClient({ origin: fake.origin, policy, logger, fetch: recordingFetch });
  const identity = createIdentity({ client });
  const estate = createEstate({ client });
  /** @param {import('./sfx-api-fake.js').FakeMode} next */
  const switchTo = (next) => {
    mode = next;
    fake.setMode(next);
  };

  // The real lifecycle: sign in, read, sign out; then an ended session is refused, as is a wrong password.
  const opened = await identity.openSession(EDITOR, { clientIp: '203.0.113.7' });
  assert.equal(opened.disposition, 'signed-in', 'the fake signs the editor in');
  const token = opened.disposition === 'signed-in' ? opened.session.token : '';
  assert.equal((await identity.readSession(token)).disposition, 'live');
  assert.equal((await identity.revokeSession(token)).disposition, 'revoked');
  assert.equal((await identity.readSession(token)).disposition, 'ended');
  assert.equal((await identity.revokeSession(token)).disposition, 'ended');
  assert.equal((await identity.openSession({ ...EDITOR, password: 'not the password' })).disposition, 'rejected');
  assert.equal((await identity.openSession({ identifier: ' ', password: '' })).disposition, 'input-invalid', 'a body its contract refuses is never sent');

  // Refusals the API answers under load and in outages.
  switchTo('throttled');
  assert.equal((await identity.openSession(EDITOR)).disposition, 'throttled');
  switchTo('unavailable');
  assert.equal((await identity.openSession(EDITOR)).disposition, 'unavailable');
  // Answers the client must never trust.
  for (const failure of /** @type {const} */ (['garbage', 'html502', 'down'])) {
    switchTo(failure);
    assert.equal((await identity.openSession(EDITOR)).disposition, 'unavailable', `sign-in while the API is ${failure}`);
    assert.equal(identity.last(), 'unavailable', `readiness learns the API is ${failure}`);
  }
  switchTo('normal');
  const again = await identity.openSession(EDITOR);
  assert.equal(again.disposition, 'signed-in');
  assert.equal(identity.last(), 'ok');

  // The estate read: the catalog with a live bearer (its digest is the SHA-256 of the bytes), refused without one.
  const live = again.disposition === 'signed-in' ? again.session.token : '';
  const catalog = await estate.read('readCircuits', live);
  assert.equal(catalog.disposition, 'answer', 'a live editor reads the circuit catalog');
  assert.match(catalog.disposition === 'answer' ? catalog.digest : '', /^sha256:[0-9a-f]{64}$/);
  assert.equal((await estate.read('readCircuits', token)).disposition, 'ended', 'a revoked bearer reads nothing');
  switchTo('garbage');
  assert.equal((await estate.read('readCircuits', live)).disposition, 'unavailable', 'an answer outside its contract is never used');
  switchTo('normal');

  // Objective runs (docs/workbench-plan.md section 2): an admission with its idempotency key, the run read until it
  // ends (not written yet, running, completed), and its output; then every disposition the run client gives.
  const runs = createRuns({ client, policy: workbenchPolicy });
  const objective = /** @type {any} */ (contractValidator().getSchema(contractId('external/sfx-api/admission.schema.json')))?.schema.examples[0].input.payload.objective;
  const key = crypto.randomUUID();
  const admission = await runs.admit({ objective, token: live, idempotencyKey: key });
  assert.equal(admission.kind, 'admitted', 'a live caller admits a run');
  assert.equal(fake.admissions.at(-1)?.idempotencyKey, key, 'the admission carries its idempotency key');
  const runId = admission.kind === 'admitted' ? admission.runId : '';
  for (const state of [null, 'running', 'completed']) {
    const read = await runs.read({ runId, token: live });
    assert.equal(read.kind === 'run' ? (read.run?.state ?? null) : read.kind, state, `the run reads ${state ?? 'not written yet'}`);
  }
  assert.equal((await runs.readOutput({ runId, token: live })).kind, 'output', 'an ended run has its output read');
  assert.equal((await runs.read({ runId: crypto.randomUUID(), token: live })).kind, 'not-found', 'an unknown run is not found');
  assert.equal((await runs.read({ runId, token })).kind, 'ended', 'a revoked bearer reads no run');
  assert.equal((await runs.admit({ objective, token, idempotencyKey: crypto.randomUUID() })).kind, 'ended', 'a revoked bearer admits nothing');
  assert.equal((await runs.admit({ objective: ' ', token: live, idempotencyKey: crypto.randomUUID() })).kind, 'invalid-request', 'a body its contract refuses is never sent');
  switchTo('throttled');
  assert.equal((await runs.admit({ objective, token: live, idempotencyKey: crypto.randomUUID() })).kind, 'refused', 'a 4xx refusal is refused');
  for (const failure of /** @type {const} */ (['unavailable', 'garbage', 'down'])) {
    switchTo(failure);
    assert.equal((await runs.admit({ objective, token: live, idempotencyKey: crypto.randomUUID() })).kind, 'uncertain', `an admission while the API is ${failure} is uncertain (W2)`);
    assert.equal((await runs.read({ runId, token: live })).kind, 'unavailable', `a run read while the API is ${failure} is unavailable`);
  }
  switchTo('normal');

  // ---------------------------------------------------------------- the journey's reads (P0.4)
  const openStream = createStreamReader({ client, bounds: workbenchPolicy.observe, logger });
  const evidence = createRunEvidence({ client, maxDecodedBytes: policy.operations.readRunEvents.maxDecodedBytes, logger });
  const admissionsBefore = fake.admissions.length;
  /** Admit one run under `plan` and read it until it ended. @param {Partial<import('./sfx-api-fake.js').RunPlan>} plan */
  const admitUnder = async (plan) => {
    fake.planRuns(plan);
    const a = await runs.admit({ objective, token: live, idempotencyKey: crypto.randomUUID() });
    assert.equal(a.kind, 'admitted');
    return a.kind === 'admitted' ? a.runId : '';
  };
  /** Read a run until it ended (the fake's stream ends once its reads did). @param {string} id */
  const endRun = async (id) => {
    for (let i = 0; i < 3; i++) await runs.read({ runId: id, token: live });
  };

  // A stream followed to its end: every event in order, then end; the stream answered while the run ran.
  const followed = await admitUnder({});
  const controller = new AbortController();
  const reading = framesOf(openStream({ runId: followed, token: live, signal: controller.signal }), controller, 5000);
  await new Promise((r) => setTimeout(r, 100));
  await endRun(followed);
  const all = await reading;
  assert.deepEqual(all.filter((f) => f.type === 'event').map((f) => f.cursor), all.filter((f) => f.type === 'event').map((_, i) => String(i + 1)), 'the stream sends every event, contiguous from 1');
  assert.equal(all.at(-1)?.type, 'end', 'the stream ends with end once the run ended');

  // A stream that drops: the reader yields dropped with the last cursor, and a resume after it continues to the end.
  const dropping = await admitUnder({ stream: 'drop' });
  await endRun(dropping);
  const first = await framesOf(openStream({ runId: dropping, token: live, signal: new AbortController().signal }));
  const dropped = first.at(-1);
  assert.equal(dropped?.type, 'dropped', 'a connection that ends without end is dropped');
  const resumed = await framesOf(openStream({ runId: dropping, token: live, after: dropped?.cursor, signal: new AbortController().signal }));
  assert.equal(resumed[0]?.cursor, String(Number(dropped?.cursor) + 1), 'a resume starts after the last cursor read');
  assert.equal(resumed.at(-1)?.type, 'end');

  // A session's end, a run the host no longer holds, a stream that never ends (bounded), one that never answers.
  const expiring = await admitUnder({ stream: 'session-ended' });
  assert.equal((await framesOf(openStream({ runId: expiring, token: live, signal: new AbortController().signal }))).at(-1)?.type, 'session-ended');
  const notHeld = await admitUnder({ stream: 'not-held' });
  assert.deepEqual((await framesOf(openStream({ runId: notHeld, token: live, signal: new AbortController().signal }))).map((f) => f.type), ['end'], 'a run the host no longer holds ends at once, replaying nothing');
  const silent = await admitUnder({ stream: 'silent' });
  const quiet = new AbortController();
  const silentFrames = await framesOf(openStream({ runId: silent, token: live, signal: quiet.signal }), quiet, 300);
  assert.ok(silentFrames.every((f) => f.type === 'event'), 'a stream that never ends yields its events until its caller stops it');
  const headless = await admitUnder({ stream: 'no-head' });
  assert.deepEqual((await framesOf(openStream({ runId: headless, token: live, signal: new AbortController().signal }))).map((f) => f.reason), ['timeout'], 'a stream that never answers times out');
  const busy = await admitUnder({ stream: 'unavailable' });
  assert.deepEqual((await framesOf(openStream({ runId: busy, token: live, signal: new AbortController().signal }))).map((f) => f.reason), ['status']);
  assert.deepEqual((await framesOf(openStream({ runId: crypto.randomUUID(), token: live, signal: new AbortController().signal }))).map((f) => f.reason), ['not-found'], 'another principal\'s or an unknown run is not found');
  assert.deepEqual((await framesOf(openStream({ runId: followed, token, signal: new AbortController().signal }))).map((f) => f.reason), ['ended'], 'a revoked bearer follows nothing');
  for (const [failure, reason] of /** @type {const} */ ([['down', 'network'], ['garbage', 'contract'], ['html502', 'status']])) {
    switchTo(failure);
    assert.deepEqual((await framesOf(openStream({ runId: followed, token: live, signal: new AbortController().signal }))).map((f) => f.reason), [reason], `a stream while the API is ${failure}`);
  }
  switchTo('normal');

  // Retained events: decoded and verified; none; a chunk whose digest differs; a chunk past the decoded bound.
  const read = await evidence.readEvents({ runId: followed, token: live });
  assert.equal(read.kind, 'events', 'an ended run\'s events are read');
  if (read.kind === 'events') read.events.forEach((e, i) => add('external/sfx-api/event.schema.json', `decoded event ${i + 1} of run ${followed}`, e));
  for (const [plan, kind] of /** @type {const} */ ([['none', 'events'], ['digest', 'unavailable'], ['expand', 'unavailable']])) {
    const id = await admitUnder({ events: plan });
    await endRun(id);
    const r = await evidence.readEvents({ runId: id, token: live });
    assert.equal(r.kind, kind, `retained events (${plan})`);
    if (plan === 'none' && r.kind === 'events') assert.equal(r.events.length, 0, 'no chunks: no events retained');
  }
  assert.equal((await evidence.readEvents({ runId: crypto.randomUUID(), token: live })).kind, 'events', 'an unknown run reads no chunks, never not-found');
  assert.equal((await evidence.readEvents({ runId: followed, token })).kind, 'ended');
  // The graph (null for a run the declared API executed) and the retained run.
  const graph = await evidence.readGraph({ runId: followed, token: live });
  assert.ok(graph.kind === 'graph' && graph.graphs === null, 'a graph answered null is an answer');
  assert.equal((await evidence.readGraph({ runId: crypto.randomUUID(), token: live })).kind, 'not-found');
  assert.equal((await evidence.readRetainedRun({ runId: followed, token: live })).kind, 'retained');
  assert.equal((await evidence.readRetainedRun({ runId: crypto.randomUUID(), token: live })).kind, 'not-found');
  for (const failure of /** @type {const} */ (['garbage', 'html502', 'down'])) {
    switchTo(failure);
    for (const r of [await evidence.readEvents({ runId: followed, token: live }), await evidence.readGraph({ runId: followed, token: live })]) assert.equal(r.kind, 'unavailable', `an evidence read while the API is ${failure}`);
  }
  switchTo('normal');

  // A delivered page (only the fake serves the read, U8): not published, matching, wrong, mis-sized, mislabeled.
  for (const [plan, kind] of /** @type {const} */ ([['not-published', 'not-published'], ['match', 'bytes'], ['wrong', 'bytes'], ['length', 'unavailable'], ['mislabeled', 'unavailable']])) {
    const id = await admitUnder({ output: 'route', page: plan });
    await endRun(id);
    assert.equal((await evidence.readPage({ runId: id, token: live })).kind, kind, `a page read (${plan})`);
  }

  // Declarations: a capability's details and scenario (and a contract's detail), a provider's inspection.
  const declared = /** @type {any[]} */ (fake.catalog())[0].capabilityId;
  assert.equal((await estate.readDetails({ capabilityId: declared, token: live })).disposition, 'answer', 'a declared capability\'s details are read');
  assert.equal((await estate.readDetails({ capabilityId: 'no-such-capability-for-details', token: live })).disposition, 'not-found');
  assert.equal((await estate.readDetails({ capabilityId: 'Not/A/Capability', token: live })).disposition, 'unavailable', 'a parameter its pattern refuses is never sent');
  assert.equal((await estate.readScenario({ capabilityId: declared, token: live })).disposition, 'answer');
  assert.equal((await estate.readScenario({ capabilityId: declared, token: live, detailId: 'contract:113858' })).disposition, 'answer', 'a contract\'s detail is read');
  assert.equal((await estate.readScenario({ capabilityId: 'no-such-capability', token: live })).disposition, 'not-found');
  assert.equal((await estate.readInspection({ providerId: 'sfx-vault-file-host', token: live })).disposition, 'answer', 'a provider\'s inspection is read');
  assert.equal((await estate.readInspection({ providerId: 'sfx-vault-file-host', token })).disposition, 'ended');
  for (const failure of /** @type {const} */ (['garbage', 'html502', 'down', 'slow'])) {
    switchTo(failure);
    assert.equal((await estate.readDetails({ capabilityId: declared, token: live })).disposition, 'unavailable', `a declaration read while the API is ${failure}`);
    assert.equal((await estate.readInspection({ providerId: 'sfx-vault-file-host', token: live })).disposition, 'unavailable', `an inspection while the API is ${failure}`);
  }
  switchTo('normal');
  assert.equal(fake.admissions.length, admissionsBefore + 15, 'reading streams, events, graphs, pages, declarations and inspections admitted nothing');

  // What the client sent: every sign-in body, every admission body.
  fake.requests
    .filter((r) => r.method === 'POST' && r.path === '/sfx/v1/session')
    .forEach((r, i) => add('external/sfx-api/signin.schema.json', `sign-in body ${i + 1} the client sent`, r.body));
  fake.requests
    .filter((r) => r.method === 'POST' && r.path === '/sfx/v1/runs')
    .forEach((r, i) => add('external/sfx-api/admission.schema.json', `admission body ${i + 1} the client sent`, r.body));
  // What it read: every answer outside the deliberately broken modes, by operation, and every stream frame.
  for (const [i, a] of answers.entries()) {
    if (a.mode === 'garbage' || a.mode === 'html502' || a.mode === 'down' || a.body === undefined) continue;
    const contract = answerContract(a);
    if (contract) add(contract, `answer ${i + 1}: ${a.method} ${a.path} ${a.status} (${a.mode})`, a.body);
  }
  observeFrames(fake, 'sfx-api client', add);
  // What it logged: never an identifier, a password or a bearer (log-record v2).
  lines.forEach((line, i) => add('observed/log-record.schema.json', `sfx-api client log line ${i + 1}`, JSON.parse(line)));
  return { fake };
}

// @ts-check
/**
 * The SideFX API boundary for the contract crawl (test/helpers/observe.js; docs/sfx-api-integration-plan.md
 * Phase 0): the real client (src/sfx-api/) against the fake API (sfx-api-fake.js), through every operation
 * and every failure mode. It observes what the client sends (external/sfx-api/signin, admission) and every
 * answer and refusal it reads (session, whoami, signout, circuits, admitted, run, output, refusal), and every
 * log line the client writes (log-record), so those contracts are proven against real traffic.
 *
 * testPolicy() is the contract-valid policy tests use against the fake: the shipped policy with a short
 * timeout, checked against contracts/policy/sfx-api.schema.json like the shipped file.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createIdentity } from '../../src/sfx-api/identity.js';
import { createEstate } from '../../src/sfx-api/estate.js';
import { createRuns } from '../../src/sfx-api/runs.js';
import { createLogger } from '../../src/lib/logger.js';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { fakeSfxApi } from './sfx-api-fake.js';

/**
 * The shipped policy with test-sized waits, proven contract-valid.
 * @param {Partial<import('../../src/policy/sfx-api.js').SfxApiPolicy>} [overrides]
 * @returns {import('../../src/policy/sfx-api.js').SfxApiPolicy}
 */
export function testPolicy(overrides = {}) {
  const policy = { ...structuredClone(sfxApiPolicy), requestTimeoutSeconds: 1, retryDelaysMs: [50], ...overrides };
  assertContract(contractId('policy/sfx-api.schema.json'), { $schema: '../../contracts/editor/policy/sfx-api.schema.json', ...policy }, 'test sfx-api policy');
  return policy;
}

/** A sign-in the fake accepts, from the request contract's own example. */
export const EDITOR = { identifier: 'editor@example.com', password: 'correct horse battery staple' };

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
    let body;
    try {
      body = JSON.parse(await res.clone().text());
    } catch {
      body = undefined;
    }
    answers.push({ mode, method: String(init?.method ?? 'GET'), path: new URL(String(input)).pathname, status: res.status, body });
    return res;
  };
  const client = createSfxApiClient({ origin: fake.origin, policy: testPolicy(), logger, fetch: recordingFetch });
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

  // What the client sent: every sign-in body, every admission body.
  fake.requests
    .filter((r) => r.method === 'POST' && r.path === '/sfx/v1/session')
    .forEach((r, i) => add('external/sfx-api/signin.schema.json', `sign-in body ${i + 1} the client sent`, r.body));
  fake.requests
    .filter((r) => r.method === 'POST' && r.path === '/sfx/v1/runs')
    .forEach((r, i) => add('external/sfx-api/admission.schema.json', `admission body ${i + 1} the client sent`, r.body));
  // What it read: every answer outside the deliberately broken modes, by operation.
  for (const [i, a] of answers.entries()) {
    if (a.mode === 'garbage' || a.mode === 'html502' || a.mode === 'down' || a.body === undefined) continue;
    const label = `answer ${i + 1}: ${a.method} ${a.path} ${a.status} (${a.mode})`;
    if (a.status >= 400) add('external/sfx-api/refusal.schema.json', label, a.body);
    else if (a.path.endsWith('/logout')) add('external/sfx-api/signout.schema.json', label, a.body);
    else if (a.path.endsWith('/circuits')) add('external/sfx-api/circuits.schema.json', label, a.body);
    else if (a.path === '/sfx/v1/runs') add('external/sfx-api/admitted.schema.json', label, a.body);
    else if (/^\/sfx\/v1\/runs\/[^/]+\/output$/.test(a.path)) add('external/sfx-api/output.schema.json', label, a.body);
    else if (/^\/sfx\/v1\/runs\/[^/]+$/.test(a.path)) add('external/sfx-api/run.schema.json', label, a.body);
    else if (a.method === 'POST') add('external/sfx-api/session.schema.json', label, a.body);
    else add('external/sfx-api/whoami.schema.json', label, a.body);
  }
  // What it logged: never an identifier, a password or a bearer (log-record v2).
  lines.forEach((line, i) => add('observed/log-record.schema.json', `sfx-api client log line ${i + 1}`, JSON.parse(line)));
  return { fake };
}

// @ts-check
/**
 * Estate readings in the editor, in the observation tests (docs/sfx-api-integration-plan.md, Phase 2, I2.5): capturing a
 * reading in /admin/content against the fake API (sfx-api-fake.js serves the circuit catalog), with SideFX
 * sign-in enabled, and the readings section of an editor without it.
 *
 *   renderReadingsAdminPages  every page state the readings section renders (no reading yet, after a capture,
 *                             after a second one, each refusal, a viewer without a SideFX session, SideFX
 *                             sign-in off, a form left open too long), for G2 and the rendered-classes contract
 *                             via real-app.js
 *   observeReadingsAdmin      for the contract observation tests (observe.js): the page contexts of those views, every
 *                             capture post (cms/input/reading), the editor query on every redirect
 *                             (query/editor), every reading the capture stores (cms/estate-reading), and every
 *                             log line they write
 *
 * Inputs come from contract examples, the rendered forms and policy, never typed by hand.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { httpPolicy } from '../../src/policy/http.js';
import { editorPaths } from '../../src/lib/editor-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { estateReadingsPolicy } from '../../src/policy/estate-readings.js';
import { formFields } from './cms-admin.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, signIn } from './identity.js';
import { FORM_HEADERS, startApp } from './server-harness.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = editorPaths(endpoints.adminContent);

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */
/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */
/** @typedef {(label: string, req: RequestOptions) => Promise<Response>} Fetch */
/** @typedef {(t: import('node:test').TestContext, opts?: any) => Promise<any>} Boot */

/**
 * Reading kinds, proven against contracts/policy/estate-readings.schema.json like the shipped file.
 * @param {import('../../src/policy/estate-readings.js').EstateReadingsPolicy['readings']} readings
 */
function readingsPolicy(readings) {
  const policy = { readings };
  assertContract(contractId('policy/estate-readings.schema.json'), { $schema: '../../contracts/editor/policy/estate-readings.schema.json', ...policy }, 'test estate-readings policy');
  return policy;
}

/** The circuit catalog's contract example (an array), as the fake answers it by default. @returns {Record<string, unknown>[]} */
const catalogExample = () => structuredClone(/** @type {any} */ (contractValidator().getSchema(contractId('external/sfx-api/circuits.schema.json')))?.schema.examples[0]);

/**
 * Drive the readings section through every state, reporting each request through `fetch`.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: Boot,
 *   bootOpts?: Record<string, unknown>,
 *   fetchFor: (app: any) => Fetch,
 *   onPost?: (label: string, body: Record<string, string>) => void,
 *   onRedirect?: (label: string, location: string) => void,
 * }} ctx
 * @returns {Promise<any[]>} every app it booted (for their stores and logs)
 */
async function driveReadings({ t, boot, bootOpts = {}, fetchFor, onPost, onRedirect }) {
  const clock = { t: Date.now() };
  const { app, fake } = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t, boot: bootOpts });
  const fetch = fetchFor(app);
  const { cookie } = await signIn(app);
  assert.ok(cookie, 'the editor signs in with SideFX');
  const session = { Cookie: /** @type {string} */ (cookie) };

  /**
   * Post the capture form the readings page renders for the first kind, as the editor's browser would.
   * @param {string} label @param {Record<string, string>} headers @param {number} status
   */
  const capture = async (label, headers, status) => {
    const page = await fetch(`${label} (form)`, { path: paths.readings(), headers });
    const fields = formFields(page.text, paths.readings());
    assert.ok(fields, `${label}: the readings page renders a capture form`);
    onPost?.(label, Object.fromEntries(fields));
    const res = await fetch(label, { method: 'POST', path: paths.readings(), headers: { ...FORM_HEADERS, Origin: app.origin, ...headers }, body: fields.toString() });
    assert.equal(res.status, status, `${label}: status`);
    if (res.status === 303) {
      const location = String(res.headers.location);
      onRedirect?.(label, location);
      await fetch(`${label} -> ${location}`, { path: location, headers });
    }
    return res;
  };

  // No reading yet, a capture, and a second capture of a larger catalog: the history keeps both.
  await capture('readings: first capture', session, 303);
  const catalog = catalogExample();
  fake.setCatalog([...catalog, ...catalog.map((row, i) => ({ ...row, capabilityId: `${row.capabilityId}-${i + 1}` }))]);
  await capture('readings: second capture', session, 303);
  const stored = await app.content.list('readings');
  assert.equal(stored.length, 2, 'every capture is kept');

  // The API down: nothing is stored.
  fake.setMode('down');
  await capture('readings: API unavailable', session, 503);
  fake.setMode('normal');

  // The API ended the editor's session before the website's next recheck.
  for (const bearer of fake.sessions.keys()) fake.revoke(bearer);
  await capture('readings: session ended at the API', session, 401);
  assert.equal((await app.content.list('readings')).length, 2, 'a refused capture stores nothing');

  // A viewer without a SideFX session (the break-glass password): no capture form; a post carrying a token the
  // editor rendered for that viewer (any editor form's) is refused.
  const glass = breakGlassAuth(app);
  await fetch('readings: break-glass viewer', { path: paths.readings(), headers: glass });
  const settings = await fetch('readings: break-glass viewer (settings form for a token)', { path: paths.settings(), headers: glass });
  const token = formFields(settings.text, paths.settings())?.get('_token');
  assert.ok(token, 'the settings page renders a token for the break-glass viewer');
  const body = { _token: /** @type {string} */ (token), intent: 'capture', kind: String(stored[0].doc.kind) };
  onPost?.('readings: break-glass capture', body);
  const glassPost = await fetch('readings: break-glass capture', { method: 'POST', path: paths.readings(), headers: { ...FORM_HEADERS, Origin: app.origin, ...glass }, body: new URLSearchParams(body).toString() });
  assert.equal(glassPost.status, 403, 'a viewer without a SideFX session captures nothing');

  // SideFX sign-in off: the section explains it, a post is refused, and a form left open too long is shown again.
  const offClock = { t: Date.now() };
  const off = await boot(t, { ...bootOpts, env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => offClock.t });
  const offFetch = fetchFor(off);
  const offAuth = breakGlassAuth(off);
  await offFetch('readings: SideFX sign-in off', { path: paths.readings(), headers: offAuth });
  const offSettings = await offFetch('readings: SideFX sign-in off (settings form for a token)', { path: paths.settings(), headers: offAuth });
  const offToken = /** @type {string} */ (formFields(offSettings.text, paths.settings())?.get('_token'));
  const offBody = { _token: offToken, intent: 'capture', kind: body.kind };
  onPost?.('readings: capture while SideFX sign-in is off', offBody);
  const disabled = await offFetch('readings: capture while SideFX sign-in is off', { method: 'POST', path: paths.readings(), headers: { ...FORM_HEADERS, Origin: off.origin, ...offAuth }, body: new URLSearchParams(offBody).toString() });
  assert.equal(disabled.status, 503, 'with SideFX sign-in off nothing is captured');
  offClock.t += (httpPolicy.formTokens.maxAgeSeconds + 1) * 1000;
  onPost?.('readings: capture form left open too long', offBody);
  const expired = await offFetch('readings: capture form left open too long', { method: 'POST', path: paths.readings(), headers: { ...FORM_HEADERS, Origin: off.origin, ...offAuth }, body: new URLSearchParams(offBody).toString() });
  assert.equal(expired.status, 422, 'an expired capture form is shown again, not accepted');
  assert.deepEqual(await off.content.list('readings'), [], 'nothing was captured with SideFX sign-in off');

  // A kind whose projection finds nothing in a valid answer: the shipped kind, reading the first capability's id
  // (which the example answer has, so the server starts) from an empty catalog (which the contract allows).
  const [kind, def] = /** @type {[string, any]} */ (Object.entries(estateReadingsPolicy.readings)[0]);
  const valueOfFirst = readingsPolicy({ [kind]: { ...def, projection: { kind: 'value', pointer: '/0/capabilityId' } } });
  const empty = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, boot: { ...bootOpts, estateReadingsPolicy: valueOfFirst } });
  const emptyFetch = fetchFor(empty.app);
  const emptySession = { Cookie: /** @type {string} */ ((await signIn(empty.app)).cookie) };
  empty.fake.setCatalog([]);
  const page = await emptyFetch('readings: an answer with no value (form)', { path: paths.readings(), headers: emptySession });
  const fields = /** @type {URLSearchParams} */ (formFields(page.text, paths.readings()));
  onPost?.('readings: an answer with no value', Object.fromEntries(fields));
  const unusable = await emptyFetch('readings: an answer with no value', { method: 'POST', path: paths.readings(), headers: { ...FORM_HEADERS, Origin: empty.app.origin, ...emptySession }, body: fields.toString() });
  assert.equal(unusable.status, 502, 'an answer the projection finds nothing in stores nothing');
  assert.deepEqual(await empty.app.content.list('readings'), [], 'nothing was captured from an empty catalog');

  // No kinds declared (0..n, architecture rule 9): the section says so.
  const none = await boot(t, { ...bootOpts, env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, estateReadingsPolicy: readingsPolicy({}) });
  await fetchFor(none)('readings: no kinds declared', { path: paths.readings(), headers: breakGlassAuth(none) });
  return [app, off, empty.app, none];
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<Response>,
 *   bootReal: Boot,
 * }} ctx
 */
export async function renderReadingsAdminPages({ t, grab, bootReal }) {
  await driveReadings({ t, boot: bootReal, fetchFor: (app) => (label, req) => grab(app, `editor: ${label}`, req) });
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeReadingsAdmin({ t, add }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const real = defaultViewLoader();
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = await real(key);
    return { default: (/** @type {any} */ ctx) => (seen.push({ key, ctx }), mod.default(ctx)) };
  };
  const apps = await driveReadings({
    t,
    boot: startApp,
    bootOpts: { loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    fetchFor: (app) => (_label, req) => app.request(req),
    onPost: (label, body) => add('cms/input/reading.schema.json', `${label}: the post the rendered form makes`, body),
    onRedirect: (label, location) => add('query/editor.schema.json', `${location} (redirect after ${label})`, readQuery(/** @type {any} */ (querySchemas).editor, /** @type {any} */ (queryValidators).editor, new URL(location, 'http://redirect.invalid').searchParams)),
  });

  for (const [i, app] of apps.entries()) {
    for (const { doc } of await app.content.list('readings')) add('cms/estate-reading.schema.json', `readings: ${doc.id} stored by a capture`, doc);
    app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `readings app ${i + 1} log line ${n + 1} ("${record.msg}")`, record));
  }
  const readingsViews = seen.filter((s) => s.key === 'admin-content-readings');
  assert.ok(readingsViews.some((s) => s.ctx.data.capture === 'available' && s.ctx.data.kinds.some((/** @type {any} */ k) => k.history.length > 0)), 'the observation run rendered a captured reading');
  assert.ok(readingsViews.some((s) => s.ctx.data.refused), 'the observation run rendered a refused capture');
  for (const { key, ctx } of seen) add('page-context.schema.json', `readings: ctx for view "${key}" at ${ctx.path}`, ctx);
}

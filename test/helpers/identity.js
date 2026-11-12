// @ts-check
/**
 * Admin identity in the crawls (docs/sfx-api-integration-plan.md, Phase 1): the sign-in, sign-out and
 * break-glass flows against the fake API (sfx-api-fake.js), with SFX_API_ORIGIN and SESSION_KEY set.
 *
 *   renderIdentityPages  every page state they render (the sign-in page and each disposition, the editor and
 *                        lead pages with a signed-in viewer, the gate's refusals), for G2 and the
 *                        rendered-classes contract via real-app.js; and where signing in without a return
 *                        path lands (the workbench for its role, docs/workbench-plan.md WD1)
 *   observeIdentity      for the contract crawl (observe.js): the page contexts of those views, every sign-in
 *                        and sign-out post (identity/input/*), the return-path query (query/signin), every
 *                        sealed session the server issues, unsealed with the test key (identity/session), and
 *                        every log line they write
 *
 * The setup helpers (bootIdentity, signIn, sessionCookie, signOut) are shared with the guards (G3, G11–G13).
 * Inputs come from contract examples and policy, never typed by hand.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { httpPolicy } from '../../src/policy/http.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { createSealer } from '../../src/lib/seal.js';
import { createFormTokens } from '../../src/lib/form-token.js';
import { readQuery } from '../../src/lib/validate.js';
import { ALL_ROLES, signOutFormId } from '../../src/server/viewer.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { formFields } from './cms-admin.js';
import { fakeSfxApi } from './sfx-api-fake.js';
import { EDITOR, testPolicy } from './sfx-api.js';
import { FORM_HEADERS, startApp } from './server-harness.js';

/** The test session key: 32 fixed bytes (contracts/env.schema.json SESSION_KEY). */
export const SESSION_KEY = Buffer.alloc(32, 0x5a).toString('base64');
/** A key this site never seals with. */
export const FOREIGN_KEY = Buffer.alloc(32, 0x3c).toString('base64');
/** The break-glass password the identity apps run with. */
export const BREAK_GLASS_PASSWORD = 'identity-break-glass-pw';
/** The editor name the access policy gives the fake account: the identity actor's own example (contracts/identity/actor). */
const EDITOR_NAME = /** @type {any} */ (contractValidator().getSchema(contractId('identity/actor.schema.json')))?.schema.examples.find((/** @type {unknown} */ e) => typeof e === 'object').name;

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const COOKIE = sfxApiPolicy.session.cookie.name;

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */
/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */
/** @typedef {Awaited<ReturnType<typeof startApp>>} App */

/** @typedef {import('../../src/policy/access.js').Role} Role */

/**
 * An access policy, proven against contracts/policy/access.schema.json like the shipped file.
 * @param {{principalId: string, name: string, roles: Role[]}[]} principals
 */
export function accessFor(principals) {
  const policy = { principals };
  assertContract(contractId('policy/access.schema.json'), { $schema: '../../contracts/editor/policy/access.schema.json', ...policy }, 'test access policy');
  return policy;
}

/**
 * An app with identity sign-in enabled against a fresh fake API, which knows the EDITOR account; the access
 * policy admits that account with `roles`.
 * @param {import('node:test').TestContext} t
 * @param {(t: import('node:test').TestContext, opts?: any) => Promise<App>} boot  startApp, or real-app's bootReal
 * @param {{env?: Record<string, string>, roles?: Role[], now?: () => number, boot?: Record<string, unknown>, policy?: Record<string, unknown>, slowMs?: number, origin?: string}} [opts]
 *   origin: an API origin other than the fake's, e.g. an unreachable https one where production refuses loopback
 */
export async function bootIdentity(t, boot, opts = {}) {
  // The fake shares the app's clock, so the sessions it issues expire on the same timeline.
  const fake = await fakeSfxApi(t, { slowMs: opts.slowMs, ...(opts.now ? { now: opts.now } : {}) });
  const principalId = fake.addAccount(EDITOR.identifier, EDITOR.password);
  const app = await boot(t, {
    ...opts.boot,
    env: { SFX_API_ORIGIN: opts.origin ?? fake.origin, SESSION_KEY, ...opts.env },
    sfxApiPolicy: testPolicy(opts.policy),
    accessPolicy: accessFor([{ principalId, name: EDITOR_NAME, roles: opts.roles ?? ['content', 'leads'] }]),
    ...(opts.now ? { now: opts.now } : {}),
  });
  return { app, fake, principalId };
}

/** Every Set-Cookie value a response carries. @param {{headers: import('node:http').IncomingHttpHeaders}} res */
export function setCookies(res) {
  const raw = res.headers['set-cookie'];
  return Array.isArray(raw) ? raw : raw ? [raw] : [];
}

/** The `name=value` of the session cookie a response sets (empty value when it clears it), or null. @param {{headers: import('node:http').IncomingHttpHeaders}} res */
export function sessionCookie(res) {
  const c = setCookies(res).find((s) => s.startsWith(`${COOKIE}=`));
  return c ? c.split(';')[0] : null;
}

/** The sealed value of a `name=value` session cookie. @param {string} cookie */
export const sealedValue = (cookie) => cookie.slice(COOKIE.length + 1);

/** Unseal a session cookie the server issued, with the test key. @param {string} cookie */
export function unsealCookie(cookie) {
  const opened = createSealer({ keys: [SESSION_KEY] }).unseal(sealedValue(cookie));
  assert.ok(opened.ok, 'the server seals sessions with SESSION_KEY');
  return opened.ok ? opened.value : null;
}

/**
 * The sign-in form's fields as the page rendered them: from the markup with real views, from the view
 * context with stub views.
 * @param {App} app @param {Response} page
 */
function renderedSignInFields(app, page) {
  const fromMarkup = formFields(page.text, endpoints.adminSignIn);
  if (fromMarkup) return fromMarkup;
  const data = app.views?.last()?.ctx?.data;
  assert.ok(data?.token, 'the sign-in page renders its form');
  return new URLSearchParams({ _token: data.token, ...(data.return ? { return: data.return } : {}), identifier: '', password: '' });
}

/**
 * Sign in through the rendered form: GET the page, POST it back with credentials (same-origin).
 * @param {App} app
 * @param {{identifier?: string, password?: string, back?: string, cookie?: string, fetch?: (label: string, req: RequestOptions) => Promise<Response>, label?: string, beforePost?: () => void}} [opts]
 */
export async function signIn(app, opts = {}) {
  const fetch = opts.fetch ?? ((/** @type {string} */ _l, /** @type {RequestOptions} */ req) => app.request(req));
  const cookie = opts.cookie ? { Cookie: opts.cookie } : {};
  // The form is fetched without the session: a signed-in visitor who opens the sign-in page is sent straight on,
  // so signing in over a live session means posting a form opened earlier (another tab, say).
  const page = await fetch(`${opts.label ?? 'sign-in'} (form)`, { path: opts.back ? `${endpoints.adminSignIn}?${new URLSearchParams({ return: opts.back })}` : endpoints.adminSignIn });
  const fields = renderedSignInFields(app, page);
  fields.set('identifier', opts.identifier ?? EDITOR.identifier);
  fields.set('password', opts.password ?? EDITOR.password);
  opts.beforePost?.();
  const res = await fetch(opts.label ?? 'sign-in', { method: 'POST', path: endpoints.adminSignIn, headers: { ...FORM_HEADERS, Origin: app.origin, ...cookie }, body: fields.toString() });
  return { res, cookie: sessionCookie(res), fields };
}

/**
 * A sign-out token for the viewer a session cookie names: from the sign-out form an admin page renders when it
 * shows one, otherwise issued the way the composition root issues it (same secret, same form id).
 * @param {App} app @param {string} cookie @param {() => number} [now]
 */
export async function signOutToken(app, cookie, now = Date.now) {
  const page = await app.request({ path: endpoints.adminContent, headers: { Cookie: cookie } });
  const rendered = formFields(page.text, endpoints.adminSignOut)?.get('_token') ?? app.views?.last()?.ctx?.viewer?.signOut?.token;
  if (rendered) return rendered;
  const p = /** @type {any} */ (unsealCookie(cookie));
  const viewer = p.kind === 'identity' ? { kind: /** @type {const} */ ('identity'), principalId: p.principalId, name: '', roles: [], session: /** @type {const} */ (true) } : { kind: /** @type {const} */ ('basic'), name: p.name, roles: [], session: true };
  const tokens = createFormTokens({ secret: app.config.formSecret, minSeconds: 0, maxAgeSeconds: httpPolicy.formTokens.maxAgeSeconds, maxClockSkewSeconds: httpPolicy.formTokens.maxClockSkewSeconds, now });
  return tokens.issue(signOutFormId(viewer));
}

/**
 * Sign out with the viewer's own sign-out form.
 * @param {App} app @param {string} cookie @param {{fetch?: (label: string, req: RequestOptions) => Promise<Response>, now?: () => number, label?: string}} [opts]
 */
export async function signOut(app, cookie, opts = {}) {
  const fetch = opts.fetch ?? ((/** @type {string} */ _l, /** @type {RequestOptions} */ req) => app.request(req));
  const body = { _token: await signOutToken(app, cookie, opts.now) };
  const res = await fetch(opts.label ?? 'sign-out', { method: 'POST', path: endpoints.adminSignOut, headers: { ...FORM_HEADERS, Origin: app.origin, Cookie: cookie }, body: new URLSearchParams(body).toString() });
  return { res, body };
}

/** Basic credentials for the break-glass route. @param {App} app */
export const breakGlassAuth = (app) => ({ Authorization: `Basic ${Buffer.from(`${app.config.adminUser}:${BREAK_GLASS_PASSWORD}`).toString('base64')}` });

/** Every disposition the sign-in page can explain (contracts/identity/defs.schema.json). @returns {string[]} */
const dispositions = () => /** @type {any} */ (contractValidator().getSchema(`${contractId('identity/defs.schema.json')}#/$defs/disposition`))?.schema.enum ?? [];

/**
 * Drive every identity flow once against `app`, reporting each request through `fetch`.
 * @param {{
 *   app: App,
 *   fake: import('./sfx-api-fake.js').FakeSfxApi,
 *   fetch: (label: string, req: RequestOptions) => Promise<Response>,
 *   clock: {t: number},
 *   onPost?: (contract: 'signin'|'signout', label: string, body: Record<string, string>) => void,
 * }} ctx
 */
async function driveIdentity({ app, fake, fetch, clock, onPost }) {
  const accepted = (/** @type {string} */ label, /** @type {URLSearchParams} */ fields) => onPost?.('signin', label, Object.fromEntries(fields));

  // The page, and every notice a redirect can carry it.
  await fetch('sign-in', { path: endpoints.adminSignIn });
  const notices = dispositions();
  assert.ok(notices.length > 0, 'the disposition enum is read from its contract');
  for (const notice of notices) await fetch(`sign-in (notice ${notice})`, { path: `${endpoints.adminSignIn}?${new URLSearchParams({ notice, return: endpoints.adminContent })}` });

  // Refusals through the form.
  const rejected = await signIn(app, { fetch, label: 'sign-in (rejected)', password: `not ${EDITOR.password}` });
  assert.equal(rejected.res.status, 401, 'a wrong password is refused');
  accepted('rejected', rejected.fields);
  const invalid = await signIn(app, { fetch, label: 'sign-in (input-invalid)', password: '' });
  assert.equal(invalid.res.status, 400, 'an empty password is refused by the input contract');
  for (const mode of /** @type {const} */ (['throttled', 'unavailable', 'down'])) {
    fake.setMode(mode);
    const r = await signIn(app, { fetch, label: `sign-in (API ${mode})` });
    assert.equal(r.res.status, mode === 'throttled' ? 429 : 503, `sign-in while the API is ${mode}`);
    accepted(mode, r.fields);
  }
  fake.setMode('normal');
  const stranger = fake.addAccount(`stranger-${EDITOR.identifier}`, EDITOR.password);
  void stranger;
  const notAdmitted = await signIn(app, { fetch, label: 'sign-in (not-admitted)', identifier: `stranger-${EDITOR.identifier}` });
  assert.equal(notAdmitted.res.status, 403, 'a principal the access policy does not admit is refused');
  accepted('not-admitted', notAdmitted.fields);
  const expired = await signIn(app, { fetch, label: 'sign-in (expired-form)', beforePost: () => (clock.t += (httpPolicy.formTokens.maxAgeSeconds + 1) * 1000) });
  assert.equal(expired.res.status, 422, 'a sign-in form left open too long is shown again');

  // Signing in, using the admin surfaces, a recheck, and signing out.
  const ok = await signIn(app, { fetch, label: 'sign-in (signed in)', back: endpoints.adminContent });
  assert.equal(ok.res.status, 303, 'the right credentials sign in');
  assert.ok(ok.cookie, 'signing in sets the session cookie');
  accepted('signed in', ok.fields);
  const cookie = /** @type {string} */ (ok.cookie);
  await fetch('editor with an identity viewer', { path: endpoints.adminContent, headers: { Cookie: cookie } });
  await fetch('leads with an identity viewer', { path: endpoints.admin, headers: { Cookie: cookie } });
  clock.t += (sfxApiPolicy.session.recheckSeconds + 1) * 1000;
  const rechecked = await fetch('editor after the recheck interval', { path: endpoints.adminContent, headers: { Cookie: cookie } });
  const resealed = sessionCookie(rechecked) ?? cookie;
  // Signing in again over a live session.
  const again = await signIn(app, { fetch, label: 'sign-in (over a live session)', cookie: resealed });
  accepted('over a live session', again.fields);
  const current = again.cookie ?? resealed;
  const out = await signOut(app, current, { fetch, now: () => clock.t });
  assert.equal(out.res.status, 303, 'signing out redirects to sign-in');
  onPost?.('signout', 'sign-out', out.body);
  await fetch('sign-in after signing out', { path: String(out.res.headers.location) });

  // The gate's answers: no session, an unavailable recheck, an ended session.
  await fetch('editor without a session', { path: endpoints.adminContent });
  const later = await signIn(app, { fetch, label: 'sign-in (before an outage)' });
  const lateCookie = /** @type {string} */ (later.cookie);
  clock.t += (sfxApiPolicy.session.recheckSeconds + 1) * 1000;
  fake.setMode('down');
  const outage = await fetch('editor while the API is down', { path: endpoints.adminContent, headers: { Cookie: lateCookie } });
  assert.equal(outage.status, 503, 'a recheck the API cannot answer fails closed');
  fake.setMode('normal');
  for (const token of fake.sessions.keys()) fake.revoke(token);
  await fetch('editor after the session was revoked', { path: endpoints.adminContent, headers: { Cookie: lateCookie } });

  // Break-glass: the challenge, then a break-glass session, then signing it out.
  await fetch('break-glass (challenge)', { path: endpoints.adminBreakGlass });
  const glass = await fetch('break-glass (signed in)', { path: `${endpoints.adminBreakGlass}?${new URLSearchParams({ return: endpoints.admin })}`, headers: breakGlassAuth(app) });
  const glassCookie = sessionCookie(glass);
  assert.ok(glassCookie, 'break-glass issues a session');
  await fetch('leads with a break-glass viewer', { path: endpoints.admin, headers: { Cookie: /** @type {string} */ (glassCookie) } });
  const glassOut = await signOut(app, /** @type {string} */ (glassCookie), { fetch, now: () => clock.t, label: 'sign-out (break-glass)' });
  onPost?.('signout', 'sign-out (break-glass)', glassOut.body);
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<Response>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderIdentityPages({ t, grab, bootReal }) {
  const clock = { t: Date.now() };
  const { app, fake } = await bootIdentity(t, bootReal, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t });
  await driveIdentity({ app, fake, clock, fetch: (label, req) => grab(app, `identity: ${label}`, req) });

  // A viewer whose roles don't include a surface is refused it.
  const narrow = await bootIdentity(t, bootReal, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: ['content'] });
  const { res: narrowIn, cookie } = await signIn(narrow.app);
  await grab(narrow.app, 'identity: leads refused to a content-only viewer', { path: endpoints.admin, headers: { Cookie: /** @type {string} */ (cookie) } });

  // Where signing in without a return path lands (docs/workbench-plan.md WD1): the workbench for a SideFX identity
  // whose roles include it, after signing in and on opening the sign-in page signed in; otherwise the editor, as
  // before, and for a break-glass viewer, who has no SideFX session to run an objective with (W3).
  assert.equal(narrowIn.headers.location, endpoints.adminContent, 'signing in lands a viewer without the workbench role where it always did');
  const wide = await bootIdentity(t, bootReal, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: [...ALL_ROLES] });
  const landed = await signIn(wide.app);
  assert.equal(landed.res.headers.location, endpoints.adminWorkbench, 'signing in lands a workbench viewer on the workbench');
  const reopened = await wide.app.request({ path: endpoints.adminSignIn, headers: { Cookie: /** @type {string} */ (landed.cookie) } });
  assert.equal(reopened.headers.location, endpoints.adminWorkbench, 'a signed-in workbench viewer who opens sign-in is sent to the workbench');
  const glass = /** @type {string} */ (sessionCookie(await wide.app.request({ path: endpoints.adminBreakGlass, headers: breakGlassAuth(wide.app) })));
  const glassReopened = await wide.app.request({ path: endpoints.adminSignIn, headers: { Cookie: glass } });
  assert.equal(glassReopened.headers.location, endpoints.adminContent, 'a break-glass viewer who opens sign-in keeps the editor');
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   add: (file: string, label: string, value: unknown) => void,
 * }} ctx
 */
export async function observeIdentity({ t, add }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const real = defaultViewLoader();
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = await real(key);
    return { default: (/** @type {any} */ ctx) => (seen.push({ key, ctx }), mod.default(ctx)) };
  };
  const clock = { t: Date.now() };
  const { app, fake } = await bootIdentity(t, startApp, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t, boot: { loadView, publicDir: PUBLIC_DIR, captureLogs: true } });

  /** @param {string} label @param {string} location */
  const observeLocation = (label, location) => {
    const url = new URL(location, app.origin);
    if (url.pathname === endpoints.adminSignIn || url.pathname === endpoints.adminBreakGlass) {
      add('query/signin.schema.json', label, readQuery(/** @type {any} */ (querySchemas).signin, /** @type {any} */ (queryValidators).signin, url.searchParams));
    }
  };
  /** @type {(label: string, req: RequestOptions) => Promise<Response>} */
  const fetch = async (label, req) => {
    const res = await app.request(req);
    if (res.headers.location) observeLocation(`${label}: redirect`, String(res.headers.location));
    for (const m of res.text.matchAll(/\shref="([^"#]*)"/g)) {
      const href = m[1].replace(/&amp;/g, '&');
      if (href.startsWith(endpoints.adminSignIn) || href.startsWith(endpoints.adminBreakGlass)) observeLocation(`${label}: link`, href);
    }
    const cookie = sessionCookie(res);
    if (cookie && sealedValue(cookie)) add('identity/session.schema.json', `${label}: the sealed session it set`, unsealCookie(cookie));
    return res;
  };
  await driveIdentity({
    app,
    fake,
    clock,
    fetch,
    onPost: (contract, label, body) => add(`identity/input/${contract}.schema.json`, `${label}: the post the rendered form makes`, body),
  });
  // A hostile query: nothing it carries survives the contract.
  add('query/signin.schema.json', 'hostile return and notice', readQuery(/** @type {any} */ (querySchemas).signin, /** @type {any} */ (queryValidators).signin, new URLSearchParams({ return: '//elsewhere.example/admin', notice: '<script>' })));

  for (const { key, ctx } of seen) add('page-context.schema.json', `identity: ctx for view "${key}" at ${ctx.path}`, ctx);
  assert.ok(seen.some((s) => s.key === 'admin-sign-in'), 'the crawl rendered the sign-in view');
  app.logs().forEach((record, i) => add('observed/log-record.schema.json', `identity log line ${i + 1} ("${record.msg}")`, record));
}

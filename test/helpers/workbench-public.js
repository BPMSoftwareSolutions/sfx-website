// @ts-check
/**
 * The public workbench page, /workbench, in the crawls (docs/workbench-plan.md, WD1, W8): the front door is the
 * same for every visitor. Whoever opens it, signed in or not, gets the same markup, and rendering it calls the
 * API for nobody. Its composer opens the signed-in workbench, through sign-in for a visitor without a session.
 *
 *   renderWorkbenchPublicPages  the page without a session, with a SideFX session (signed in through the fake
 *                               API, with every role) and with a break-glass session, and with admin off (no
 *                               Sign in), for G2, the rendered-classes contract and the client-hooks check via
 *                               real-app.js. It asserts the three are byte-identical (extending G13) and that
 *                               rendering them made no API call (extending G12). Both extensions are PENDING
 *                               OWNER APPROVAL (docs/testing.md). It then follows the composer without a script:
 *                               its form carries no field, so the objective never reaches a URL, and sending it
 *                               leads to sign-in with the workbench as the return path.
 *   observeWorkbenchPublic      for the contract crawl (observe.js): its page contexts without and with a
 *                               session (page-context: a public page never receives a viewer), and every log line
 *
 * The page is found in the route registry by its view key, never by a path typed here. Inputs come from
 * contract examples and policy.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { pages } from '../../src/content/site.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { ALL_ROLES } from '../../src/server/viewer.js';
import { formFields } from './cms-admin.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, signIn } from './identity.js';
import { startApp } from './server-harness.js';

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

/** The front door's registry entry: the page rendered by the view `workbench`. */
function frontDoor() {
  const page = pages.find((p) => p.key === 'workbench');
  assert.ok(page, 'the route registry has the workbench front door');
  return page;
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchPublicPages({ t, grab, bootReal }) {
  const page = frontDoor();
  const { app, fake } = await bootIdentity(t, bootReal, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: [...ALL_ROLES] });
  const identity = (await signIn(app)).cookie;
  const glass = sessionCookie(await app.request({ path: endpoints.adminBreakGlass, headers: breakGlassAuth(app) }));
  assert.ok(identity && glass, 'both kinds of session were issued');

  // The same for every visitor, and no API call to render it (extends G13 and G12; pending owner approval).
  const calls = fake.requests.length;
  const plain = await grab(app, `workbench: ${page.path} (no session)`, { path: page.path });
  assert.equal(plain.status, 200, `${page.path} renders`);
  for (const [kind, cookie] of /** @type {const} */ ([['a SideFX session', identity], ['a break-glass session', glass]])) {
    const res = await grab(app, `workbench: ${page.path} (${kind})`, { path: page.path, headers: { Cookie: cookie } });
    assert.equal(res.status, plain.status, `${page.path}: same status with ${kind}`);
    assert.equal(res.text, plain.text, `${page.path}: the same markup with ${kind} as without a session`);
  }
  assert.equal(fake.requests.length, calls, `rendering ${page.path} called the SideFX API`);

  // Admin off: no Sign in to offer, and the page still renders.
  await grab(await bootReal(t), `workbench: ${page.path} (admin off)`, { path: page.path });

  // The composer without a script: a GET to the signed-in workbench that carries no field, so the objective never
  // reaches a URL; without a session, sending it goes to sign-in, which returns to the workbench.
  const fields = formFields(plain.text, endpoints.adminWorkbench);
  assert.ok(fields, `${page.path} renders a composer that opens ${endpoints.adminWorkbench}`);
  assert.deepEqual([...fields.keys()], [], 'the composer sends no field');
  const sent = await app.request({ path: `${endpoints.adminWorkbench}?${fields}` });
  assert.equal(sent.status, 303, 'sending without a session goes to sign in');
  const toSignIn = new URL(String(sent.headers.location), app.origin);
  assert.equal(toSignIn.pathname, endpoints.adminSignIn, 'sending without a session goes to sign in');
  assert.equal(toSignIn.searchParams.get('return')?.split('?')[0], endpoints.adminWorkbench, 'sign-in returns to the workbench');
  await grab(app, 'workbench: sign-in from the front door', { path: `${toSignIn.pathname}${toSignIn.search}` });
}

/**
 * @param {{t: import('node:test').TestContext, add: (contract: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchPublic({ t, add }) {
  const page = frontDoor();
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const real = defaultViewLoader();
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = await real(key);
    return { default: (/** @type {any} */ ctx) => (seen.push({ key, ctx }), mod.default(ctx)) };
  };
  const { app } = await bootIdentity(t, startApp, {
    env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD },
    roles: [...ALL_ROLES],
    boot: { loadView, publicDir: PUBLIC_DIR, captureLogs: true },
  });
  const cookie = /** @type {string} */ ((await signIn(app)).cookie);

  for (const [state, headers] of /** @type {const} */ ([['no session', {}], ['a SideFX session', { Cookie: cookie }]])) {
    const at = seen.length;
    const res = await app.request({ path: page.path, headers });
    assert.equal(res.status, 200, `${page.path} renders (${state})`);
    const ctx = seen.slice(at).find((s) => s.key === page.key)?.ctx;
    assert.ok(ctx, `the crawl rendered the front door (${state})`);
    add('page-context.schema.json', `workbench: ctx for view "${page.key}" at ${ctx.path} (${state})`, ctx);
  }
  app.logs().forEach((/** @type {unknown} */ record, /** @type {number} */ i) => add('observed/log-record.schema.json', `workbench front door log line ${i + 1}`, record));
}

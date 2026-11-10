// @ts-check
/**
 * The real app (real views, real /public) plus a crawler that renders EVERY kind of page the server
 * can produce: each registry route, form error and notice states, admin (list, empty, error), the
 * 404 and 500 views, and the server's plain fallback pages. Behavior invariants (CSP safety, styling
 * coverage, page structure) run over this one list, so they never enumerate pages by hand.
 */
import path from 'node:path';
import { pages } from '../../src/content/site.js';
import { defaultViewLoader, ViewNotFoundError } from '../../src/app.js';
import { ROOT_DIR } from '../../src/config.js';
import { createMemoryStore } from '../../src/store/memory.js';
import { httpPolicy } from '../../src/policy/http.js';
import { startApp, formBody, FORM_HEADERS } from './server-harness.js';

export const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
export const ADMIN_PASSWORD = 'invariants-admin-pw';

const realViews = defaultViewLoader();

/**
 * @param {import('node:test').TestContext} t
 * @param {Parameters<typeof startApp>[1]} [opts]
 */
export function bootReal(t, opts = {}) {
  return startApp(t, { loadView: realViews, publicDir: PUBLIC_DIR, ...opts });
}

/** @param {string} s */
export const decodeEntities = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** @param {string} html */
export function formToken(html) {
  const m = html.match(/name="_token"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="_token"/);
  return decodeEntities(m?.[1] ?? m?.[2] ?? '');
}

/** A store holding one lead of each form type, with hostile content to exercise escaping. */
async function seededStore() {
  const store = createMemoryStore();
  await store.save({ type: 'getStarted', createdAt: '2026-11-01T10:00:00.000Z', name: '<b>Ada</b>', email: 'ada@example.com', company: 'AE', teamSize: '11–50', updates: 'yes', source: '/get-started', userAgent: 'x' });
  await store.save({ type: 'contact', createdAt: '2026-11-02T10:00:00.000Z', name: '=HYPERLINK("x")', email: 'x@example.com', company: 'Co', topic: 'sales', message: 'line1\nline2', source: '/contact', userAgent: 'x' });
  return store;
}

/**
 * @typedef {{label: string, status: number, html: string, origin: string}} RenderedPage
 */

/**
 * Render every kind of HTML page the server produces.
 * @param {import('node:test').TestContext} t
 * @returns {Promise<RenderedPage[]>}
 */
export async function renderAllPages(t) {
  /** @type {RenderedPage[]} */
  const out = [];
  /** @param {Awaited<ReturnType<typeof bootReal>>} app @param {string} label @param {import('./server-harness.js').RequestOptions} req */
  const grab = async (app, label, req) => {
    const res = await app.request(req);
    if (/text\/html/.test(String(res.headers['content-type']))) out.push({ label, status: res.status, html: res.text, origin: app.origin });
    return res;
  };

  const app = await bootReal(t, { env: { ADMIN_PASSWORD }, store: await seededStore() });
  const admin = { Authorization: `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}` };

  // Every registry route.
  for (const page of pages) await grab(app, page.path, { path: page.path });

  // Links that render extra page state through query parameters (e.g. a careers "apply" link that
  // prefills the contact form), discovered from the rendered pages rather than listed here.
  const stateLinks = new Set();
  for (const p of [...out]) {
    for (const m of p.html.matchAll(/<a\b[^>]*\shref="(\/[^"#]*\?[^"#]+)"/g)) stateLinks.add(decodeEntities(m[1]));
  }
  for (const link of stateLinks) await grab(app, link, { path: link });

  // Form error states (validation errors) and an info notice (bad token), for every form page.
  for (const page of pages.filter((p) => p.form)) {
    const get = await app.request({ path: page.path });
    const token = formToken(get.text);
    await grab(app, `${page.path} (validation errors)`, { method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ email: 'not-an-email', _token: token }) });
    await grab(app, `${page.path} (expired token notice)`, { method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ _token: 'expired' }) });
  }

  // Error notice: rate limited.
  const limited = await bootReal(t, { env: { RATE_LIMIT_MAX: '1' } });
  const formPage = pages.find((p) => p.form);
  if (formPage) {
    for (let i = 0; i < 2; i++) {
      const token = formToken((await limited.request({ path: formPage.path })).text);
      await grab(limited, `${formPage.path} (rate-limited notice)`, { method: 'POST', path: formPage.path, headers: FORM_HEADERS, body: formBody({ _token: token }) });
    }
  }

  // Admin: list, filtered, empty, storage error.
  await grab(app, '/admin', { path: '/admin', headers: admin });
  await grab(app, '/admin?type=contact', { path: '/admin?type=contact', headers: admin });
  const empty = await bootReal(t, { env: { ADMIN_PASSWORD } });
  await grab(empty, '/admin (empty)', { path: '/admin', headers: admin });
  const broken = { kind: /** @type {const} */ ('memory'), init: async () => {}, save: async () => ({ id: 'x' }), check: async () => {}, list: async () => { throw new Error('down'); } };
  const failing = await bootReal(t, { env: { ADMIN_PASSWORD }, store: broken });
  await grab(failing, '/admin (storage error)', { path: '/admin', headers: admin });
  // A store that always returns a full page: admin shows its "most recent N" note.
  const fullLead = (await (await seededStore()).list({ limit: 1 }))[0];
  const full = {
    kind: /** @type {const} */ ('memory'), init: async () => {}, save: async () => ({ id: 'x' }), check: async () => {},
    list: async (/** @type {{limit?: number}} */ q = {}) => Array.from({ length: q.limit ?? 1 }, (_, i) => ({ ...fullLead, id: `${fullLead.id}-${i}` })),
  };
  const busy = await bootReal(t, { env: { ADMIN_PASSWORD }, store: full });
  await grab(busy, '/admin (limit reached)', { path: '/admin', headers: admin });

  // 404 and 500 views.
  await grab(app, '404', { path: '/definitely-not-a-page' });
  const throwing = await bootReal(t, {
    loadView: async (key) => {
      if (key === 'about') return { default: () => { throw new Error('boom'); } };
      return realViews(key);
    },
  });
  await grab(throwing, '500', { path: '/about' });

  // Plain fallback pages produced by the server itself.
  await grab(app, '405', { method: 'DELETE', path: '/about' });
  if (formPage) {
    await grab(app, '413', { method: 'POST', path: formPage.path, headers: FORM_HEADERS, body: 'x=' + 'y'.repeat(httpPolicy.limits.formBodyBytes + 1) });
    await grab(app, '415', { method: 'POST', path: formPage.path, headers: { 'Content-Type': 'application/json' }, body: '{}' });
    await grab(app, '403', { method: 'POST', path: formPage.path, headers: { ...FORM_HEADERS, Origin: 'https://evil.example' }, body: 'a=1' });
  }
  return out;
}

export { ViewNotFoundError };

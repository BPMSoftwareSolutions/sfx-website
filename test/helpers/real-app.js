// @ts-check
/**
 * The real app (real views, real /public) plus a driver that renders EVERY kind of page the server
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
import { endpoints } from '../../src/policy/endpoints.js';
import { startApp, formBody, FORM_HEADERS } from './server-harness.js';
import { formIds, storedLead } from './leads.js';
import { renderCmsPublicPages } from './cms-public.js';
import { renderCmsAdminPages } from './cms-admin.js';
import { renderIdentityPages } from './identity.js';
import { renderReadingsAdminPages } from './readings-admin.js';
import { renderReadingsPublicPages } from './readings-public.js';
import { renderWorkbenchAdminPages } from './workbench-admin.js';
import { renderWorkbenchPublicPages } from './workbench-public.js';
import { renderWorkbenchViews } from './workbench-views.js';
import { renderWorkbenchProgramPages } from './workbench-program.js';
import { renderWorkbenchComposePages } from './workbench-compose.js';
import { renderWorkbenchOperationsPages } from './workbench-ops.js';
import { renderWorkbenchAuthorPages } from './workbench-author.js';
import { renderWorkbenchLearningPages } from './workbench-learning.js';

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

/** A store holding one lead of each form type, generated from the lead-form contracts. */
async function seededStore() {
  const store = createMemoryStore();
  for (const formId of formIds) await store.save(storedLead(formId));
  return store;
}

/**
 * @typedef {{label: string, status: number, html: string, origin: string}} RenderedPage
 */

/**
 * Render every kind of HTML page the server produces, handing each page to `visit` as it is drawn and keeping none: a run draws
 * thousands of pages, and holding them all at once outgrew the observed suite's heap (AGENTS.md rule 13: a limit passed is a stop,
 * so the pages are not kept and the limit is not raised). Returns how many pages it drew.
 * @param {import('node:test').TestContext} t @param {(page: RenderedPage) => void} visit
 * @returns {Promise<number>}
 */
export async function renderAllPages(t, visit) {
  let drawn = 0;
  /** @param {RenderedPage} page */
  const keep = (page) => { drawn += 1; visit(page); };
  /** @param {Awaited<ReturnType<typeof bootReal>>} app @param {string} label @param {import('./server-harness.js').RequestOptions} req */
  const grab = async (app, label, req) => {
    const res = await app.request(req);
    if (/text\/html/.test(String(res.headers['content-type']))) keep({ label, status: res.status, html: res.text, origin: app.origin });
    return res;
  };

  const app = await bootReal(t, { env: { ADMIN_PASSWORD }, store: await seededStore() });
  const admin = { Authorization: `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}` };

  // Every registry route, and the links on those pages that render extra page state through query parameters (e.g. a careers
  // "apply" link that prefills the contact form), discovered from the rendered pages rather than listed here.
  const stateLinks = new Set();
  for (const page of pages) {
    const res = await grab(app, page.path, { path: page.path });
    if (/text\/html/.test(String(res.headers['content-type']))) {
      for (const m of String(res.text).matchAll(/<a\b[^>]*\shref="(\/[^"#]*\?[^"#]+)"/g)) stateLinks.add(decodeEntities(m[1]));
    }
  }
  for (const link of stateLinks) await grab(app, link, { path: link });

  // Form error states (validation errors) and an info notice (bad token), for every form page.
  for (const page of pages.filter((p) => p.form)) {
    const get = await app.request({ path: page.path });
    const token = formToken(get.text);
    await grab(app, `${page.path} (validation errors)`, { method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ _token: token }) });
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
  const list = await grab(app, endpoints.admin, { path: endpoints.admin, headers: admin });
  // Filtered views: the filter links admin itself renders.
  for (const m of list.text.matchAll(/\shref="([^"#]*\?[^"#]+)"/g)) {
    const link = decodeEntities(m[1]);
    if (link.startsWith(`?`)) await grab(app, link, { path: link, headers: admin });
  }
  const empty = await bootReal(t, { env: { ADMIN_PASSWORD } });
  await grab(empty, ` (empty)`, { path: endpoints.admin, headers: admin });
  const broken = { kind: /** @type {const} */ ('memory'), init: async () => {}, save: async () => ({ id: 'x' }), check: async () => {}, list: async () => { throw new Error('down'); } };
  const failing = await bootReal(t, { env: { ADMIN_PASSWORD }, store: broken });
  await grab(failing, ` (storage error)`, { path: endpoints.admin, headers: admin });
  // A store that always returns a full page: admin shows its "most recent N" note.
  const fullLead = (await (await seededStore()).list({ limit: 1 }))[0];
  const full = {
    kind: /** @type {const} */ ('memory'), init: async () => {}, save: async () => ({ id: 'x' }), check: async () => {},
    list: async (/** @type {{limit?: number}} */ q = {}) => Array.from({ length: q.limit ?? 1 }, (_, i) => ({ ...fullLead, id: `${fullLead.id}-${i}` })),
  };
  const busy = await bootReal(t, { env: { ADMIN_PASSWORD }, store: full });
  await grab(busy, ` (limit reached)`, { path: endpoints.admin, headers: admin });

  // The content system: public delivery and the editor.
  await renderCmsPublicPages({ t, grab, bootReal });
  await renderCmsAdminPages({ t, grab, bootReal, adminPassword: ADMIN_PASSWORD });
  await renderIdentityPages({ t, grab, bootReal });
  // Estate readings: captured in the editor, rendered on public pages (Phase 2).
  await renderReadingsAdminPages({ t, grab, bootReal });
  await renderReadingsPublicPages({ t, grab, bootReal });
  // The agentic workbench (docs/workbench-plan.md): every signed-in state, and its public front door.
  await renderWorkbenchAdminPages({ t, grab, bootReal });
  await renderWorkbenchPublicPages({ t, grab, bootReal });
  // The workbench's views from contract-valid fixtures: every state, beside the engine's real observation tests.
  await renderWorkbenchViews({ t, push: (label, html) => keep({ label: `workbench view: ${label}`, status: 200, html, origin: app.origin }) });
  // The workbench's machinery tabs and programs (docs/gcp-integration-plan.md M1, M2, R1-R3).
  await renderWorkbenchProgramPages({ t, grab, bootReal });
  // The Capability Composer (docs/capability-composer-plan.md section 10): every page state.
  await renderWorkbenchComposePages({ t, grab, bootReal });
  // The incident operations (docs/incident-operations-plan.md section 10): every page state.
  await renderWorkbenchOperationsPages({ t, grab, bootReal });
  // The capability drafts (docs/capability-authoring-port-assessment.md): every page state the authoring driver reaches.
  await renderWorkbenchAuthorPages({ t, grab, bootReal });
  // The Learning Studio (designs/learning-studio): every page state the learning observation tests reaches.
  await renderWorkbenchLearningPages({ t, grab, bootReal });

  // 404 and 500 views.
  await grab(app, '404', { path: '/definitely-not-a-page' });
  const throwing = await bootReal(t, {
    loadView: async (key) => {
      if (key === pages[0].key) return { default: () => { throw new Error('boom'); } };
      return realViews(key);
    },
  });
  await grab(throwing, '500', { path: pages[0].path });

  // Plain fallback pages produced by the server itself.
  await grab(app, '405', { method: 'DELETE', path: pages[0].path });
  if (formPage) {
    await grab(app, '413', { method: 'POST', path: formPage.path, headers: FORM_HEADERS, body: 'x=' + 'y'.repeat(httpPolicy.limits.formBodyBytes + 1) });
    await grab(app, '415', { method: 'POST', path: formPage.path, headers: { 'Content-Type': 'application/json' }, body: '{}' });
    await grab(app, '403', { method: 'POST', path: formPage.path, headers: { ...FORM_HEADERS, Origin: 'https://evil.example' }, body: 'a=1' });
  }
  return drawn;
}

export { ViewNotFoundError };

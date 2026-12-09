// @ts-check
/**
 * Captures the HEADERS of real responses of every class the server produces — registry pages, the
 * 404 page, form pages, health JSON, protocol pages (405/413/415/403), the 500 page, PRG and
 * normalization redirects, versioned and unversioned assets, feeds, admin (page, CSV, 401) — in
 * plain-HTTP development, HTTPS development and production. Tests validate each observation against
 * contracts/observed/response-headers.schema.json and compare values with src/policy/http.json.
 * Pages are discovered from the route registry, never listed here.
 */
import { pages } from '../../src/content/site.js';
import { httpPolicy } from '../../src/policy/http.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { bootReal, ADMIN_PASSWORD, formToken } from './real-app.js';
import { formBody, FORM_HEADERS } from './server-harness.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, signIn, signOut } from './identity.js';
import { deliveredRun, publishedDesign } from './workbench-admin.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';

/** @typedef {'page'|'private'|'admin'|'versionedAsset'|'unversionedAsset'|'feed'|'redirect'|'deliveredDocument'|'designFile'} ResponseClass */
/**
 * @typedef {{label: string, class: ResponseClass, production: boolean, https: boolean, status: number, headers: Record<string, string>}} ObservedResponse
 */

/** Settings production requires (contracts/env.schema.json). */
export const PRODUCTION_ENV = {
  NODE_ENV: 'production',
  FORM_SECRET: 'p'.repeat(32),
  SITE_URL: 'https://sidefx.test',
  AZURE_STORAGE_TABLE_ENDPOINT: 'https://acct.table.core.windows.net',
  AZURE_STORAGE_BLOB_ENDPOINT: 'https://acct.blob.core.windows.net',
};

/** @param {import('node:http').IncomingHttpHeaders} headers */
function flatten(headers) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [k, v] of Object.entries(headers)) if (v !== undefined) out[k] = Array.isArray(v) ? v.join(', ') : String(v);
  return out;
}

/**
 * @param {import('node:test').TestContext} t
 * @returns {Promise<ObservedResponse[]>}
 */
export async function observeResponses(t) {
  /** @type {ObservedResponse[]} */
  const out = [];
  const modes = [
    { name: 'dev', production: false, https: false, env: {}, headers: {} },
    { name: 'dev+https', production: false, https: true, env: {}, headers: { 'X-Forwarded-Proto': 'https' } },
    { name: 'production', production: true, https: false, env: PRODUCTION_ENV, headers: {} },
    { name: 'production+https', production: true, https: true, env: PRODUCTION_ENV, headers: { 'X-Forwarded-Proto': 'https' } },
  ];
  const basic = { Authorization: `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}` };

  for (const mode of modes) {
    const app = await bootReal(t, { env: { ...mode.env, ADMIN_PASSWORD } });
    /** @param {string} label @param {ResponseClass} cls @param {import('./server-harness.js').RequestOptions} req */
    const grab = async (label, cls, req) => {
      const res = await app.request({ ...req, headers: { ...mode.headers, ...req.headers } });
      out.push({ label: `${mode.name} ${label} [${res.status}]`, class: cls, production: mode.production, https: mode.https, status: res.status, headers: flatten(res.headers) });
      return res;
    };

    for (const page of pages) await grab(page.path, page.form ? 'private' : 'page', { path: page.path });
    await grab('404', 'page', { path: '/definitely-not-a-page' });
    const [first] = pages.filter((p) => p.path !== '/');
    await grab(`/ (normalization)`, 'redirect', { path: `/` });

    const asset = endpoints.stylesheet;
    await grab(`${asset} (fingerprinted)`, 'versionedAsset', { path: app.app.assets.url(asset) });
    await grab(`${asset} (unversioned)`, 'unversionedAsset', { path: asset });
    await grab(`${asset} (stale fingerprint)`, 'unversionedAsset', { path: `${asset}?v=00000000` });

    for (const feed of [endpoints.robots, endpoints.sitemap, endpoints.feed]) await grab(feed, 'feed', { path: feed });
    for (const probe of [endpoints.health, endpoints.ready]) await grab(probe, 'private', { path: probe });

    await grab(endpoints.admin, 'admin', { path: endpoints.admin, headers: basic });
    await grab(endpoints.adminCsv, 'admin', { path: endpoints.adminCsv, headers: basic });
    await grab(` (no credentials)`, 'admin', { path: endpoints.admin });

    await grab('405', 'private', { method: 'DELETE', path: first.path });
    const formPage = pages.find((p) => p.form);
    if (formPage) {
      const token = formToken((await app.request({ path: formPage.path, headers: mode.headers })).text);
      // Honeypot filled: the pipeline answers with its PRG redirect without storing anything.
      await grab(`${formPage.path} (PRG)`, 'private', { method: 'POST', path: formPage.path, headers: FORM_HEADERS, body: formBody({ website: 'bot', _token: token }) });
      await grab('413', 'private', { method: 'POST', path: formPage.path, headers: FORM_HEADERS, body: `x=${'y'.repeat(httpPolicy.limits.formBodyBytes + 1)}` });
      await grab('415', 'private', { method: 'POST', path: formPage.path, headers: { 'Content-Type': 'application/json' }, body: '{}' });
      await grab('403', 'private', { method: 'POST', path: formPage.path, headers: { ...FORM_HEADERS, Origin: 'https://evil.example' }, body: 'a=1' });
    }

    // Admin identity (docs/sfx-api-integration-plan.md): every response sign-in, sign-out, break-glass and the gate
    // produce, including the session cookie they set or clear. Production refuses a loopback API origin, so there
    // the API is unreachable: sign-in answers `unavailable`, and break-glass (no API involved) issues the session.
    const { app: id } = await bootIdentity(t, bootReal, {
      env: { ...mode.env, ADMIN_PASSWORD: BREAK_GLASS_PASSWORD },
      ...(mode.production ? { origin: 'https://sfx-api.invalid' } : {}),
    });
    /** @param {string} label @param {import('./server-harness.js').RequestOptions} req */
    const grabIdentity = async (label, req) => {
      const res = await id.request({ ...req, headers: { ...mode.headers, ...req.headers } });
      out.push({ label: `${mode.name} identity ${label} [${res.status}]`, class: 'admin', production: mode.production, https: mode.https, status: res.status, headers: flatten(res.headers) });
      return res;
    };
    await signIn(id, { fetch: grabIdentity });
    await grabIdentity('editor without a session', { path: endpoints.adminContent });
    await grabIdentity('break-glass challenge', { path: endpoints.adminBreakGlass });
    const glass = sessionCookie(await grabIdentity('break-glass', { path: endpoints.adminBreakGlass, headers: breakGlassAuth(id) }));
    if (glass) {
      await grabIdentity('editor with a break-glass session', { path: endpoints.adminContent, headers: { Cookie: glass } });
      await signOut(id, glass, { fetch: grabIdentity });
    }

    // The review's two response classes (docs/gcp-integration-plan.md GD12): the review page, and the delivered document
    // its page route serves, inline and as a download. Production refuses the fake API's loopback origin, so a page is
    // delivered only in development modes.
    if (!mode.production) {
      const wb = workbenchPaths(endpoints.adminWorkbench);
      const { app: signedIn, browser, conversationId, turnId } = await deliveredRun(t, bootReal, { env: mode.env, headers: mode.headers });
      /** @param {string} label @param {ResponseClass} cls @param {string} path */
      const grabReview = async (label, cls, path) => {
        const res = await browser.get(label, path);
        out.push({ label: `${mode.name} review ${label} [${res.status}]`, class: cls, production: mode.production, https: mode.https, status: res.status, headers: flatten(res.headers) });
      };
      await grabReview('page', 'admin', wb.withQuery(wb.review(conversationId), { turn: turnId }));
      await grabReview('delivered document', 'deliveredDocument', wb.withQuery(wb.reviewPage(conversationId), { turn: turnId }));
      await grabReview('delivered document (download)', 'deliveredDocument', wb.withQuery(wb.reviewPage(conversationId), { turn: turnId, download: '1' }));
      // A published design's file (policy/http designFile), at the designs endpoint, behind the same sign-in.
      const design = await publishedDesign(signedIn, Date.now);
      await grabReview('a published design', 'designFile', design.file);
    }
  }

  // The 500 page (a view that throws), in development and production.
  for (const mode of [modes[0], modes[3]]) {
    const realViews = (await import('../../src/app.js')).defaultViewLoader();
    const app = await bootReal(t, {
      env: mode.env,
      loadView: async (key) => {
        if (key === pages[0].key) return { default: () => { throw new Error('boom'); } };
        return realViews(key);
      },
    });
    const res = await app.request({ path: pages[0].path, headers: mode.headers });
    out.push({ label: `${mode.name} 500 [${res.status}]`, class: 'private', production: mode.production, https: mode.https, status: res.status, headers: flatten(res.headers) });
  }
  return out;
}

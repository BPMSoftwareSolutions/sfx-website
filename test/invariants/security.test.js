// @ts-check
/**
 * Ring 0 guards: security and privacy behavior no schema can express, whose failure would be silent and severe
 * (docs/testing.md, G2–G7). Generic: pages come from the registry, endpoints and limits from policy, field
 * names and valid values from the lead-form contracts. No page, copy or policy value is typed here.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pages } from '../../src/content/site.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { httpPolicy } from '../../src/policy/http.js';
import crypto from 'node:crypto';
import { renderAllPages, bootReal, formToken, PUBLIC_DIR } from '../helpers/real-app.js';
import { assertCspSafe, assertDeliveredDocument } from '../helpers/csp.js';
import { deliveredRun, journeyCatalog, renderDeliveredDocuments } from '../helpers/workbench-admin.js';
import { workbenchProviders, workbenchServices } from '../../src/content/workbench.js';
import { parseCsvExport } from '../helpers/csv.js';
import { fieldNames, formIds, freeTextFields, submissionFor } from '../helpers/leads.js';
import { FORM_HEADERS, formBody, startApp } from '../helpers/server-harness.js';
import { contractId, contractValidator, exampleOf } from '../helpers/contracts.js';
import { editorPaths } from '../../src/lib/editor-paths.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { createSealer } from '../../src/lib/seal.js';
import { EDITOR } from '../helpers/sfx-api.js';
import { BREAK_GLASS_PASSWORD, FOREIGN_KEY, bootIdentity, breakGlassAuth, sealedValue, sessionCookie, signIn, signOutToken, unsealCookie } from '../helpers/identity.js';
import { capturesOf, driveOperations, schemaOf } from '../helpers/workbench-ops.js';
import { observationWorkbenchPolicy } from '../helpers/workbench-ops-person.js';
import { composeViews } from '../helpers/workbench-compose.js';

const formPages = pages.filter((p) => p.form);
const HOSTILE = '"><script>alert(1)</script>';
const FOREIGN = 'https://elsewhere.example';

/** @param {string} user @param {string} pass */
const basic = (user, pass) => ({ Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` });

/** A fresh form token from a stub-view app (the view context carries it). @param {Awaited<ReturnType<typeof startApp>>} app @param {string} path */
async function tokenFrom(app, path) {
  await app.request({ path });
  const token = app.views.last().ctx.form?.token;
  assert.ok(token, `${path} renders a form token`);
  return token;
}

test('G2: every page the server can render is CSP-safe, and static scripts and styles load nothing external', async (t) => {
  // Each page is checked as it is drawn and kept nowhere (renderAllPages).
  const drawn = await renderAllPages(t, (page) => assertCspSafe(page.html, page.origin, `${page.label} (${page.status})`));
  assert.ok(drawn > 0);
  // The review's delivered document (GD12) is checked against its own response class, not the site's.
  const documents = await renderDeliveredDocuments({ t, bootReal });
  assert.ok(documents.length > 0 && documents.every((d) => d.status === 200), 'the page route served the delivered documents');
  for (const doc of documents) assertDeliveredDocument(doc);

  /** @param {string} dir @returns {string[]} */
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const file of files(PUBLIC_DIR).filter((f) => /\.(css|js)$/.test(f))) {
    const name = path.relative(PUBLIC_DIR, file);
    const src = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(src, /https?:\/\/|url\(\s*['"]?\/\//, `${name} must not reference external URLs`);
    assert.doesNotMatch(src, /@import/, `${name} must not @import`);
    if (file.endsWith('.js')) {
      assert.doesNotMatch(src, /\beval\(|new Function\(|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write/, `${name}: no string-to-code or HTML injection sinks`);
      assert.doesNotMatch(src, /setAttribute\(\s*['"](?:style|on[a-z]+)['"]/, `${name}: no inline style or handler attributes`);
      assert.doesNotMatch(src, /\.style\.(?!setProperty|removeProperty)/, `${name}: styles only through CSSOM setProperty`);
    }
  }
});

test('G3: admin is closed: disabled without a password, refuses missing or wrong credentials, and locks out repeated failures', async (t) => {
  const off = await startApp(t);
  for (const p of [endpoints.admin, endpoints.adminCsv, endpoints.adminContent]) assert.equal((await off.request({ path: p })).status, 404, `${p} without ADMIN_PASSWORD`);

  const password = `guard-${Date.now()}`;
  const app = await startApp(t, { env: { ADMIN_PASSWORD: password } });
  const user = app.config.adminUser;
  for (const p of [endpoints.admin, endpoints.adminCsv, endpoints.adminContent]) {
    assert.equal((await app.request({ path: p })).status, 401, `${p} without credentials`);
    assert.equal((await app.request({ path: p, headers: basic(user, `not-${password}`) })).status, 401, `${p} with a wrong password`);
    assert.equal((await app.request({ path: p, headers: basic(`not-${user}`, password) })).status, 401, `${p} with a wrong user`);
    assert.equal((await app.request({ path: p, headers: basic(user, password) })).status, 200, `${p} with the right credentials`);
  }

  const { max, windowSeconds } = httpPolicy.admin.authFailures;
  const locked = await startApp(t, { env: { ADMIN_PASSWORD: password } });
  for (let i = 0; i < max; i++) assert.equal((await locked.request({ path: endpoints.admin, headers: basic(user, `wrong-${i}`) })).status, 401);
  const blocked = await locked.request({ path: endpoints.admin, headers: basic(user, password) });
  assert.equal(blocked.status, 429, 'locked out after the policy number of failures, even with the right password');
  assert.equal(blocked.headers['retry-after'], String(windowSeconds));

  // One lockout for everything under /admin: failures on the content-management interface count too.
  const shared = await startApp(t, { env: { ADMIN_PASSWORD: password } });
  for (let i = 0; i < max; i++) assert.equal((await shared.request({ path: endpoints.adminContent, headers: basic(user, `wrong-${i}`) })).status, 401);
  for (const p of [endpoints.admin, endpoints.adminContent]) {
    assert.equal((await shared.request({ path: p, headers: basic(user, password) })).status, 429, `${p} locked out by failures on ${endpoints.adminContent}`);
  }

  // The editor writes nothing from a cross-origin, origin-less, tokenless or forged post, even with valid credentials.
  const editor = await startApp(t, { env: { ADMIN_PASSWORD: password } });
  const auth = basic(user, password);
  const create = editorPaths(endpoints.adminContent).articleNew();
  await editor.request({ path: create, headers: auth });
  const token = editor.views.last().ctx.data?.token;
  assert.ok(token, `${create} renders a form token`);
  const article = exampleOf(contractId('cms/article.schema.json'));
  const fields = { intent: 'save', slug: article.slug, kind: article.kind, title: article.title, summary: article.summary, body: article.body };
  const attempts = [
    { label: 'cross-origin', headers: { Origin: FOREIGN }, body: { ...fields, _token: token } },
    { label: 'cross-site referer', headers: { Referer: `${FOREIGN}/page` }, body: { ...fields, _token: token } },
    { label: 'no origin or referer', headers: {}, body: { ...fields, _token: token } },
    { label: 'tokenless', headers: { Origin: editor.origin }, body: fields },
    { label: 'forged token', headers: { Origin: editor.origin }, body: { ...fields, _token: `${Date.now()}.${'A'.repeat(43)}` } },
  ];
  for (const a of attempts) {
    const res = await editor.request({ method: 'POST', path: create, headers: { ...auth, ...FORM_HEADERS, ...a.headers }, body: formBody(a.body) });
    assert.equal(res.status, 403, `${create} refuses a ${a.label} post`);
  }
  assert.deepEqual(await editor.content.list('articles'), [], 'no refused editor post wrote anything');
});

test('G4: the form pipeline stores nothing from cross-origin, tokenless, forged, expired, oversized, non-form or over-rate submissions', async (t) => {
  for (const page of formPages) {
    const formId = /** @type {string} */ (page.form);
    const valid = submissionFor(formId);

    let clock = Date.now();
    const app = await startApp(t, { now: () => clock, env: { RATE_LIMIT_MAX: '1000' } });
    /** @param {Record<string, string>} fields @param {Record<string, string>} [headers] */
    const post = (fields, headers = {}) => app.request({ method: 'POST', path: page.path, headers: { ...FORM_HEADERS, ...headers }, body: formBody(fields) });

    for (const headers of [{ Origin: FOREIGN }, { Origin: 'null' }, { Referer: `${FOREIGN}/form` }]) {
      assert.equal((await post({ ...valid, _token: await tokenFrom(app, page.path) }, headers)).status, 403, `${page.path}: ${JSON.stringify(headers)}`);
    }
    const otherForm = formPages.find((p) => p.form !== formId);
    const foreignToken = otherForm ? [await tokenFrom(app, otherForm.path)] : [];
    for (const token of ['', 'forged', `${clock}.${'A'.repeat(43)}`, ...foreignToken]) {
      assert.equal((await post({ ...valid, _token: token })).status, 422, `${page.path}: token "${token.slice(0, 12)}"`);
    }
    const old = await tokenFrom(app, page.path);
    clock += (httpPolicy.formTokens.maxAgeSeconds + 1) * 1000;
    assert.equal((await post({ ...valid, _token: old })).status, 422, `${page.path}: expired token`);
    assert.equal((await post({ x: 'y'.repeat(httpPolicy.limits.formBodyBytes + 1) })).status, 413, `${page.path}: oversized body`);
    assert.equal((await app.request({ method: 'POST', path: page.path, headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 415, `${page.path}: non-form body`);
    assert.deepEqual(await app.store.list(), [], `${page.path}: nothing stored`);

    // Over-rate, keyed on the real client behind one proxy hop: a spoofed left-most entry changes nothing.
    const limited = await startApp(t, { env: { RATE_LIMIT_MAX: '1', TRUST_PROXY_HOPS: '1' } });
    /** @param {string} xff */
    const viaProxy = async (xff) => limited.request({ method: 'POST', path: page.path, headers: { ...FORM_HEADERS, 'X-Forwarded-For': xff }, body: formBody({ ...valid, _token: await tokenFrom(limited, page.path) }) });
    assert.equal((await viaProxy('198.51.100.1:5000')).status, 303, `${page.path}: first submission`);
    assert.equal((await viaProxy('203.0.113.9, 198.51.100.1:6000')).status, 429, `${page.path}: same client, spoofed forwarding entry`);
    assert.equal((await limited.store.list()).length, 1, `${page.path}: only the accepted submission is stored`);
  }
});

test('G5: visitor-supplied values are escaped wherever they render, and cannot inject formulas into the export', async (t) => {
  const password = `guard-${Date.now()}`;
  const app = await bootReal(t, { env: { ADMIN_PASSWORD: password } });
  const auth = basic(app.config.adminUser, password);
  const FORMULA = '=HYPERLINK("http://elsewhere.example")';
  for (const page of formPages) {
    const formId = /** @type {string} */ (page.form);
    // Every field hostile: the submission fails validation and the page re-renders every value.
    const hostile = Object.fromEntries(fieldNames(formId).map((n) => [n, HOSTILE]));
    const token = formToken((await app.request({ path: page.path })).text);
    const rerender = await app.request({ method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ ...hostile, _token: token }) });
    assert.equal(rerender.status, 422);
    assert.doesNotMatch(rerender.text, /<script>alert/, `${page.path}: re-rendered values are escaped`);

    // Hostile free text that IS valid gets stored, then shown in admin and exported.
    const accepted = { ...submissionFor(formId), ...Object.fromEntries(freeTextFields(formId).map((n, i) => [n, i % 2 ? FORMULA : HOSTILE])) };
    const ok = await app.request({ method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ ...accepted, _token: formToken((await app.request({ path: page.path })).text) }) });
    assert.equal(ok.status, 303);
  }
  const admin = await app.request({ path: endpoints.admin, headers: auth });
  assert.equal(admin.status, 200);
  assert.doesNotMatch(admin.text, /<script>alert/, 'admin escapes lead content');
  const csv = parseCsvExport((await app.request({ path: endpoints.adminCsv, headers: auth })).text);
  for (const row of csv.rows) {
    for (const [column, cell] of Object.entries(row)) assert.doesNotMatch(String(cell ?? ''), /^[=+\-@]/, `export cell ${column} starts a formula`);
  }
});

test('G6: static files never escape public/ or expose dotfiles, and no redirect leaves the site', async (t) => {
  const app = await startApp(t);
  for (const p of ['/.hidden', '/../package.json', '/%2e%2e/package.json', '/css/..%2f..%2fpackage.json', '/%E0%A4%A']) {
    assert.equal((await app.request({ path: p })).status, 404, p);
  }
  for (const p of ['//elsewhere.example/', '/\\elsewhere.example/', '///elsewhere.example//']) {
    const location = (await app.request({ path: p })).headers.location ?? '';
    assert.ok(location === '' || (/^\/[^/\\]/.test(location) && !/^https?:/i.test(location)), `${p} redirected to ${location}`);
  }
});

test('G7: failures never leak: error pages and readiness hide details, and logs never carry lead content', async (t) => {
  const SECRET = `secret-detail-${Date.now()}`;
  const [first] = pages;
  const failingView = await startApp(t, {
    loadView: async (key) => ({ default: () => { throw new Error(`${SECRET} in ${key}`); } }),
  });
  const error = await failingView.request({ path: first.path });
  assert.equal(error.status, 500);
  assert.ok(!error.text.includes(SECRET), 'the 500 page carries no error detail');

  const failingStore = { kind: /** @type {const} */ ('memory'), init: async () => {}, save: async () => { throw new Error(SECRET); }, list: async () => [], check: async () => { throw new Error(SECRET); } };
  const degraded = await startApp(t, { store: failingStore, captureLogs: true });
  const ready = await degraded.request({ path: endpoints.ready });
  assert.equal(ready.status, 503);
  assert.ok(!ready.text.includes(SECRET), 'readiness carries no storage error detail');

  // Every outcome of the pipeline, with distinctive lead content; none of it may reach the logs.
  const app = await startApp(t, { captureLogs: true, env: { RATE_LIMIT_MAX: '3' } });
  /** @type {string[]} */
  const content = [];
  for (const page of formPages) {
    const formId = /** @type {string} */ (page.form);
    const submission = { ...submissionFor(formId), ...Object.fromEntries(freeTextFields(formId).map((n) => [n, `lead-content-${n}-${Date.now()}`])) };
    content.push(...Object.values(submission).filter((v) => v.length >= 8));
    for (const on of [app, degraded]) {
      /** @param {Record<string, string>} extra @param {Record<string, string>} [headers] */
      const post = async (extra, headers = {}) =>
        on.request({ method: 'POST', path: page.path, headers: { ...FORM_HEADERS, ...headers }, body: formBody({ ...submission, _token: await tokenFrom(on, page.path), ...extra }) });
      await post({});
      await post({ _token: 'forged' });
      await post({ website: 'filled' });
      await post({}, { Origin: FOREIGN });
    }
  }
  const text = JSON.stringify([...app.logs(), ...degraded.logs()]);
  assert.ok(text.length > 2, 'the pipeline logged its outcomes');
  for (const value of content) assert.ok(!text.includes(value), `lead content reached the logs: ${value}`);

  // The review (docs/gcp-integration-plan.md X9; approved 2026-11-12): a delivered page's bytes and a declaration's
  // text never reach a log or a URL, through the declared services, the page's retrieval (U8: retrieve-page, approved on
  // its card, its run's output read), the review's tabs and its page and download.
  const wb = workbenchPaths(endpoints.adminWorkbench);
  /** Every URL the browser asked for or was sent to. @type {string[]} */
  const urls = [];
  const delivered = await deliveredRun(t, bootReal, {
    boot: { captureLogs: true },
    fetch: (on) => async (_label, req) => {
      const res = await on.request(req);
      urls.push(String(req.path), ...(res.headers.location ? [String(res.headers.location)] : []));
      return res;
    },
  });
  for (const s of workbenchServices) await delivered.browser.get('home (a service chosen)', wb.withQuery(wb.home(), { service: s.id }));
  for (const tab of ['page', 'basis', 'timing']) await delivered.browser.get(`review (${tab})`, wb.withQuery(wb.review(delivered.conversationId), { tab, turn: delivered.turnId }));
  for (const query of [{ turn: delivered.turnId }, { turn: delivered.turnId, download: '1' }]) {
    assert.equal((await delivered.browser.get('the delivered page', wb.withQuery(wb.reviewPage(delivered.conversationId), query))).status, 200, 'the page route served the page');
  }
  assert.ok(delivered.fake.requests.some((r) => r.path.endsWith('/details')), 'the declarations were read');
  const artifact = exampleOf(contractId('external/sfx-estate/retained-artifact.schema.json'));
  const declaration = exampleOf(contractId('external/sfx-api/details.schema.json'));
  const passages = [
    artifact.text,
    Buffer.from(artifact.text, 'utf8').toString('base64'),
    ...declaration.sets.capability_intent.filter((/** @type {any} */ r) => r.scope === 'CAPABILITY' && r.field !== 'name').map((/** @type {any} */ r) => r.value),
    ...declaration.sets.scenario_outputs.map((/** @type {any} */ r) => r.experience),
  ];
  const logged = JSON.stringify(delivered.app.logs());
  const asked = [...urls, ...delivered.fake.requests.map((r) => `${r.path}?${new URLSearchParams(r.query)}`)].map((u) => decodeURIComponent(u));
  for (const passage of passages) {
    assert.ok(!logged.includes(passage), 'a page\'s bytes or a declaration\'s text reached the logs');
    assert.ok(!asked.some((u) => u.includes(passage)), 'a page\'s bytes or a declaration\'s text reached a URL');
  }

  // Incident operations (docs/incident-operations-plan.md section 10, approved 2026-11-14 with the plan; RI16; rewritten
  // with the boundary correction of 2026-11-14): a signal's payload, a communication's text and an advisory never reach a
  // log or a URL, through the operations observation tests' whole drive (every page, section, poll and post of the incident
  // operations over kept query outcomes, and the person's advisory, carried in their own run's events, in every state).
  /** Every URL a viewer of the drive asked for or was sent to. @type {string[]} */
  const operationsUrls = [];
  const views = composeViews();
  const drive = await driveOperations({
    t,
    boot: bootReal,
    bootOpts: { loadView: views.loadView, captureLogs: true },
    views,
    fetchFor: (on) => async (_label, req) => {
      const res = await on.request(req);
      operationsUrls.push(String(req.path), ...(res.headers.location ? [String(res.headers.location)] : []));
      return res;
    },
  });
  /** A value's words: its string members that hold a space (an identifier holds none). @param {unknown} v @returns {string[]} */
  const words = (v) => (typeof v === 'string' ? (/\s/.test(v) ? [v] : []) : v && typeof v === 'object' ? Object.values(v).flatMap(words) : []);
  const payloads = capturesOf('service-conditions').flatMap((/** @type {any} */ c) => c.outcome.services.flatMap((/** @type {any} */ s) => s.signals.map((/** @type {any} */ g) => g.record.asGiven).filter(Boolean)));
  const said = [
    ...payloads.flatMap((/** @type {unknown} */ p) => [JSON.stringify(p), ...words(p)]),
    ...capturesOf('incident').flatMap((/** @type {any} */ c) => c.outcome.records.filter((/** @type {any} */ r) => r.part === 'communication').flatMap((/** @type {any} */ r) => r.record.statements.map((/** @type {any} */ s) => s.text))),
    ...schemaOf('external/sfx-estate/run-advisory.schema.json').examples.flatMap((/** @type {any} */ a) => a.statements.map((/** @type {any} */ s) => s.text)),
  ];
  assert.ok(payloads.length && said.length > payloads.length, 'the contracts\' examples give signal payloads, communications and advisories');
  const operationsLogged = JSON.stringify(drive.apps.flatMap((a) => a.logs()));
  assert.ok(operationsLogged.length > 2, 'the drive logged its outcomes');
  const operationsAsked = [...operationsUrls, ...drive.fakes.flatMap((f) => f.requests.map((r) => `${r.path}?${new URLSearchParams(r.query)}`))].map((u) => decodeURIComponent(u.replace(/\+/g, ' ')));
  for (const passage of said) {
    assert.ok(!operationsLogged.includes(passage), 'a signal\'s payload, a communication\'s text or an advisory reached the logs');
    assert.ok(!operationsAsked.some((u) => u.includes(passage)), 'a signal\'s payload, a communication\'s text or an advisory reached a URL');
  }
});

test('G3 (identity sign-in): forged identity posts write no session, failures share the lockout, and an ended, tampered, foreign or role-less session opens nothing', async (t) => {
  const cleared = `${sfxApiPolicy.session.cookie.name}=`;
  const clock = { t: Date.now() };
  const { app, fake } = await bootIdentity(t, startApp, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t });

  // Sign-in writes no session from a cross-origin, cross-site, origin-less, tokenless or forged post.
  await app.request({ path: endpoints.adminSignIn });
  const token = app.views.last().ctx.data?.token;
  assert.ok(token, `${endpoints.adminSignIn} renders a form token`);
  const credentials = { identifier: EDITOR.identifier, password: EDITOR.password };
  const forged = `${clock.t}.${'A'.repeat(43)}`;
  const attempts = (/** @type {string} */ origin, /** @type {Record<string, string>} */ base, /** @type {string} */ good) => [
    { label: 'cross-origin', headers: { Origin: FOREIGN }, body: { ...base, _token: good } },
    { label: 'cross-site referer', headers: { Referer: `${FOREIGN}/page` }, body: { ...base, _token: good } },
    { label: 'no origin or referer', headers: {}, body: { ...base, _token: good } },
    { label: 'tokenless', headers: { Origin: origin }, body: base },
    { label: 'forged token', headers: { Origin: origin }, body: { ...base, _token: forged } },
  ];
  for (const a of attempts(app.origin, credentials, token)) {
    const res = await app.request({ method: 'POST', path: endpoints.adminSignIn, headers: { ...FORM_HEADERS, ...a.headers }, body: formBody(a.body) });
    assert.equal(res.status, 403, `${endpoints.adminSignIn} refuses a ${a.label} post`);
    assert.equal(sessionCookie(res), null, `a ${a.label} sign-in post sets no session`);
  }
  assert.equal(fake.requests.length, 0, 'no refused sign-in post reached the API');

  // Sign-out refuses the same posts, writes nothing, and the session keeps working.
  const { cookie } = await signIn(app);
  assert.ok(cookie, 'the right credentials sign in');
  const live = /** @type {string} */ (cookie);
  const outToken = await signOutToken(app, live, () => clock.t);
  for (const a of attempts(app.origin, {}, outToken)) {
    const res = await app.request({ method: 'POST', path: endpoints.adminSignOut, headers: { ...FORM_HEADERS, Cookie: live, ...a.headers }, body: formBody(a.body) });
    assert.equal(res.status, 403, `${endpoints.adminSignOut} refuses a ${a.label} post`);
    assert.equal(sessionCookie(res), null, `a ${a.label} sign-out post writes no cookie`);
  }
  assert.equal((await app.request({ path: endpoints.adminContent, headers: { Cookie: live } })).status, 200, 'the session survived every refused sign-out');

  // Capturing an estate reading refuses the same posts: nothing is stored and nothing is read from the API.
  const readingsPath = editorPaths(endpoints.adminContent).readings();
  await app.request({ path: readingsPath, headers: { Cookie: live } });
  const readingsData = app.views.last().ctx.data;
  assert.ok(readingsData?.token && readingsData.kinds?.length, `${readingsPath} renders a capture form`);
  const capture = { intent: 'capture', kind: readingsData.kinds[0].kind };
  const apiCalls = fake.requests.length;
  for (const a of attempts(app.origin, capture, readingsData.token)) {
    const res = await app.request({ method: 'POST', path: readingsPath, headers: { ...FORM_HEADERS, Cookie: live, ...a.headers }, body: formBody(a.body) });
    assert.equal(res.status, 403, `${readingsPath} refuses a ${a.label} post`);
  }
  assert.deepEqual(await app.content.list('readings'), [], 'no refused capture stored a reading');
  assert.equal(fake.requests.slice(apiCalls).filter((r) => r.path.endsWith('/circuits')).length, 0, 'no refused capture read the API');

  // Rejected sign-ins count toward the one admin lockout: Basic and break-glass are locked out too.
  const { max } = httpPolicy.admin.authFailures;
  const locked = await bootIdentity(t, startApp, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD } });
  for (let i = 0; i < max; i++) assert.equal((await signIn(locked.app, { password: `wrong-${i}` })).res.status, 401);
  assert.equal((await signIn(locked.app)).res.status, 429, 'sign-in is locked out after the policy number of rejected sign-ins');
  assert.equal((await locked.app.request({ path: endpoints.adminBreakGlass, headers: breakGlassAuth(locked.app) })).status, 429, 'break-glass shares the lockout');
  assert.equal((await locked.app.request({ path: endpoints.admin, headers: basic(locked.app.config.adminUser, BREAK_GLASS_PASSWORD) })).status, 429, 'Basic shares the lockout');

  // A session revoked at the API stops working once the recheck interval passes.
  for (const bearer of fake.sessions.keys()) fake.revoke(bearer);
  clock.t += (sfxApiPolicy.session.recheckSeconds + 1) * 1000;
  const revoked = await app.request({ path: endpoints.adminContent, headers: { Cookie: live } });
  assert.equal(revoked.status, 303, 'a revoked session is sent to sign in');
  assert.equal(sessionCookie(revoked), cleared, 'and its cookie is cleared');

  // Tampered, foreign-key and expired cookies are refused and cleared.
  const fresh = /** @type {string} */ ((await signIn(app)).cookie);
  const sealed = sealedValue(fresh);
  const flipped = sealed.slice(0, -2) + (sealed.at(-2) === 'A' ? 'B' : 'A') + sealed.slice(-1);
  const foreign = createSealer({ keys: [FOREIGN_KEY] }).seal(unsealCookie(fresh));
  for (const [label, value] of [['tampered', flipped], ['foreign-key', foreign]]) {
    const res = await app.request({ path: endpoints.adminContent, headers: { Cookie: `${cleared}${value}` } });
    assert.equal(res.status, 303, `a ${label} cookie is sent to sign in`);
    assert.equal(sessionCookie(res), cleared, `a ${label} cookie is cleared`);
  }
  clock.t += (sfxApiPolicy.session.maxAgeSeconds + 1) * 1000;
  const expired = await app.request({ path: endpoints.adminContent, headers: { Cookie: fresh } });
  assert.equal(expired.status, 303, 'an expired session is sent to sign in');
  assert.equal(sessionCookie(expired), cleared, 'an expired cookie is cleared');

  // An identity viewer is refused a surface their roles don't include.
  for (const [roles, surface] of /** @type {const} */ ([[['content'], endpoints.admin], [['leads'], endpoints.adminContent]])) {
    const narrow = await bootIdentity(t, startApp, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: [...roles] });
    const own = /** @type {string} */ ((await signIn(narrow.app)).cookie);
    assert.equal((await narrow.app.request({ path: surface, headers: { Cookie: own } })).status, 403, `${surface} refuses a viewer with roles ${roles.join(', ')}`);
  }
});

// Extension of G3 to the workbench (docs/workbench-plan.md section 10): PENDING OWNER APPROVAL.
test('G3 (workbench): a cross-origin, cross-site, origin-less, tokenless, forged or other viewer\'s workbench post stores nothing and admits nothing', async (t) => {
  // The viewer also holds `operations`, and the app runs the operations observation tests' workbench policy (approve-plan declared),
  // for the incident operations' posts below.
  const { app, fake, principalId } = await bootIdentity(t, startApp, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: ['workbench', 'operations'], boot: { workbenchPolicy: observationWorkbenchPolicy() } });
  const own = { Cookie: /** @type {string} */ ((await signIn(app)).cookie) };
  const wb = workbenchPaths(endpoints.adminWorkbench);
  /** A contract's first example. @param {string} file */
  const example = (file) => /** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema.examples[0];
  const { objective } = example('workbench/input/objective.schema.json');
  /** The view data a workbench page renders for a viewer (stub views record it). @param {string} path @param {Record<string, string>} headers */
  const dataOf = async (path, headers) => {
    assert.equal((await app.request({ path, headers })).status, 200, `${path} renders`);
    return app.views.last().ctx.data;
  };
  const forged = `${Date.now()}.${'A'.repeat(43)}`;
  /** Every refused way to post `base` to `path`, each answered 403. @param {string} path @param {Record<string, string>} base @param {string} good */
  const refused = async (path, base, good) => {
    for (const a of [
      { label: 'cross-origin', headers: { Origin: FOREIGN }, body: { ...base, _token: good } },
      { label: 'cross-site referer', headers: { Referer: `${FOREIGN}/page` }, body: { ...base, _token: good } },
      { label: 'no origin or referer', headers: {}, body: { ...base, _token: good } },
      { label: 'tokenless', headers: { Origin: app.origin }, body: base },
      { label: 'forged token', headers: { Origin: app.origin }, body: { ...base, _token: forged } },
    ]) {
      const res = await app.request({ method: 'POST', path, headers: { ...FORM_HEADERS, ...own, ...a.headers }, body: formBody(a.body) });
      assert.equal(res.status, 403, `${path} refuses a ${a.label} ${base.intent} post`);
    }
  };

  // No conversation starts from a refused objective post.
  const home = await dataOf(wb.home(), own);
  await refused(wb.home(), { intent: 'objective', objective }, home.token);
  assert.deepEqual(await app.content.list('workbench'), [], 'no refused objective post stored anything');

  // A proposed turn: no refused post approves, cancels, renames or deletes it, and none admits a run.
  const started = await app.request({ method: 'POST', path: wb.home(), headers: { ...FORM_HEADERS, ...own, Origin: app.origin }, body: formBody({ _token: home.token, intent: 'objective', objective }) });
  assert.equal(started.status, 303, 'a same-origin post with its token starts a conversation');
  const at = String(started.headers.location).split('?')[0];
  const page = await dataOf(at, own);
  const turn = page.conversation.turns[0].turnId;
  const before = (await app.content.list('workbench')).map((r) => r.doc);
  for (const base of [{ intent: 'approve', turn }, { intent: 'cancel', turn }, { intent: 'rename', title: example('workbench/input/rename.schema.json').title }, { intent: 'delete', confirm: 'delete' }]) {
    await refused(at, base, page.token);
  }
  // A token rendered for another viewer (break-glass, which holds every role) is refused for this one.
  const glass = await dataOf(wb.home(), breakGlassAuth(app));
  const crossed = await app.request({ method: 'POST', path: at, headers: { ...FORM_HEADERS, ...own, Origin: app.origin }, body: formBody({ _token: glass.token, intent: 'approve', turn }) });
  assert.equal(crossed.status, 403, 'a workbench token rendered for another viewer is refused');
  assert.deepEqual((await app.content.list('workbench')).map((r) => r.doc), before, 'no refused post changed the conversation');
  assert.equal(fake.admissions.length, 0, 'no refused post admitted a run');

  // The service, action and inspect posts (docs/gcp-integration-plan.md, approved 2026-11-12): refused the same ways,
  // they store and change nothing, admit nothing, and nothing reaches the API (the gate's own session reads aside).
  fake.setCatalog(journeyCatalog());
  const service = /** @type {import('../../src/content/workbench.js').WorkbenchService} */ (workbenchServices.at(-1));
  const provider = workbenchProviders[0];
  const { input } = example('workbench/input/service.schema.json');
  const posts = [
    { path: wb.home(), token: (await dataOf(wb.home(), own)).token, body: { intent: 'service', service: service.id, input } },
    { path: at, token: (await dataOf(at, own)).token, body: { intent: 'service', service: service.id, input } },
    { path: at, token: (await dataOf(at, own)).token, body: { intent: 'action', turn } },
    ...(provider ? [{ path: wb.networkProviders(), token: (await dataOf(wb.networkProviders(), own)).token, body: { intent: 'inspect', provider: provider.id } }] : []),
  ];
  const stored = async () => ({ workbench: (await app.content.list('workbench')).map((r) => r.doc), inspections: (await app.content.list('inspections')).map((r) => r.doc) });
  const held = await stored();
  /** What reached the API beyond the gate's own session reads. */
  const apiCalls = () => fake.requests.filter((r) => r.path !== '/sfx/v1/session').length;
  const calls = apiCalls();
  for (const p of posts) {
    await refused(p.path, p.body, p.token);
    const other = await app.request({ method: 'POST', path: p.path, headers: { ...FORM_HEADERS, ...own, Origin: app.origin }, body: formBody({ _token: glass.token, ...p.body }) });
    assert.equal(other.status, 403, `a ${p.body.intent} token rendered for another viewer is refused`);
  }
  assert.deepEqual(await stored(), held, 'no refused service, action or inspect post stored or changed anything');
  assert.equal(fake.admissions.length, 0, 'no refused post admitted a run');
  assert.equal(apiCalls(), calls, 'no refused post reached the API');

  // The propose post (an incident's act) and the continue post (a run's continuation) (docs/incident-operations-plan.md
  // section 10, approved 2026-11-14 with the plan; rewritten with the boundary correction of 2026-11-14). An open
  // incident's kept query outcome (the capture contract's example) offers the act its declared action pins, and a kept run
  // account (the contract's example that kept a continuation, as this viewer's, its run held by the API) offers Continue.
  // Refused the same ways, they store nothing, admit nothing, and nothing reaches the API.
  const kept = capturesOf('incident').find((/** @type {any} */ c) => c.outcome.closed === false && c.outcome.acts?.some((/** @type {any} */ a) => !a.delegated));
  await app.content.put('captures', kept.id, kept);
  const active = kept.outcome;
  const account = schemaOf('workbench/run-account.schema.json').examples.find((/** @type {any} */ a) => a.continuation);
  const accountId = `p${principalId.toLowerCase().replace(/-/g, '')}.${account.runId}`;
  await app.content.put('run-accounts', accountId, { ...account, id: accountId, principalId: principalId.toLowerCase() });
  fake.holdRun(principalId, account.runId);
  const response = await dataOf(wb.withQuery(wb.networkIncident(active.incidentId), { tab: 'response' }), own);
  const act = response.incident.acts?.find((/** @type {any} */ a) => a.action);
  assert.ok(act, `${wb.networkIncident(active.incidentId)} offers the act a declared action pins`);
  const runPage = await dataOf(wb.networkRun(account.runId), own);
  assert.equal(runPage.run.continuation?.act, 'offered', `${wb.networkRun(account.runId)} offers Continue from the kept account`);
  const operationsPosts = [
    { path: wb.networkIncident(active.incidentId), token: response.token, body: { intent: 'propose', act: act.actId, action: act.action } },
    { path: wb.networkRun(account.runId), token: runPage.token, body: { intent: 'continue' } },
  ];
  const operationsStored = async () => ({ ...(await stored()), captures: (await app.content.list('captures')).map((r) => r.doc), accounts: (await app.content.list('run-accounts')).map((r) => r.doc) });
  const operationsHeld = await operationsStored();
  const operationsCalls = apiCalls();
  for (const p of operationsPosts) {
    await refused(p.path, p.body, p.token);
    const other = await app.request({ method: 'POST', path: p.path, headers: { ...FORM_HEADERS, ...own, Origin: app.origin }, body: formBody({ _token: glass.token, ...p.body }) });
    assert.equal(other.status, 403, `a ${p.body.intent} token rendered for another viewer is refused`);
  }
  assert.deepEqual(await operationsStored(), operationsHeld, 'no refused propose or continue post stored or changed anything');
  assert.equal(fake.admissions.length, 0, 'no refused propose or continue post admitted a run');
  assert.equal(apiCalls(), operationsCalls, 'no refused propose or continue post reached the API');
});

test('G14: the review\'s page route never serves bytes whose SHA-256 differs from the digest the retained outcome named', async (t) => {
  const wb = workbenchPaths(endpoints.adminWorkbench);
  // U8 as corrected on 2026-11-14 (docs/sfx-api-foundation-boundary.md): no Host read of the website's own. The bytes come
  // from the person's own approved run of the declared estate capability read-retained-artifact (retrieve-page), admitted
  // through the established admission and read through the established run output read. Its answer
  // (external/sfx-estate/retained-artifact) carries the matching bytes, wrong bytes, bytes of another length, bytes that
  // differ from the digest it declares, or NOT_FOUND; and a page never retrieved has no source at all.
  for (const artifact of /** @type {const} */ (['match', 'wrong', 'length', 'mislabeled', 'not-found', 'not retrieved'])) {
    const { app, fake, browser, conversationId, turnId, retrievalTurnId } = await deliveredRun(t, bootReal, artifact === 'not retrieved' ? { retrieve: false } : { artifact });
    const turn = (await app.content.list('workbench')).find((r) => r.doc.conversationId === conversationId)?.doc.turns.find((/** @type {any} */ x) => x.turnId === turnId);
    const named = (turn?.outcome?.fields ?? []).map((/** @type {any} */ f) => f.value).filter((/** @type {unknown} */ v) => typeof v === 'string' && /^sha256:[0-9a-f]{64}$/.test(v));
    assert.ok(named.length > 0, 'the retained outcome names the delivered page by its digest');
    const admitted = fake.admissions.length;
    /** What reached the API beyond the gate's own session reads. */
    const apiCalls = () => fake.requests.filter((r) => r.path !== '/sfx/v1/session').length;
    const calls = apiCalls();
    // The delivered turn's page route, and its retrieval turn's (which shows the page of the turn it is about).
    for (const shown of [turnId, ...(retrievalTurnId ? [retrievalTurnId] : [])]) {
      for (const query of [{ turn: shown }, { turn: shown, download: '1' }]) {
        const res = await browser.get(`the page (${artifact})`, wb.withQuery(wb.reviewPage(conversationId), query));
        const digest = `sha256:${crypto.createHash('sha256').update(/** @type {Buffer} */ (res.body)).digest('hex')}`;
        if (res.status === 200) assert.ok(named.includes(digest), `the page route served bytes the outcome did not name (${artifact})`);
        assert.equal(res.status === 200, artifact === 'match', `the page route serves the bytes exactly when they match (${artifact})`);
      }
    }
    assert.equal(fake.admissions.length, admitted, `the page route admits nothing (${artifact})`);
    if (!retrievalTurnId) assert.equal(apiCalls(), calls, 'with no retrieval, the page route calls nothing');
  }
});

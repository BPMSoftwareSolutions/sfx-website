// @ts-check
/**
 * The observation crawl behind test/contracts/observed.test.js. It boots the real app (real views, real
 * /public), drives every kind of output the site produces, and returns, keyed by contract $id, every value
 * it saw for each observed contract in contracts/manifest.json.
 *
 * Nothing here names a page, field, copy or policy value: routes come from the route registry, endpoints
 * from the endpoints policy, submissions from the lead-form contracts (exampleOf), query strings from the
 * links the rendered pages actually contain. Where a contract governs a SERIALIZATION (feeds) or declares
 * what another component uses (client-script hooks), the observation also proves the served bytes or the
 * script match it; otherwise the observation would not be of the thing the contract governs.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pages, site } from '../../src/content/site.js';
import { entries as changelogEntries } from '../../src/content/changelog.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { crawlerPolicy } from '../../src/policy/crawlers.js';
import { defaultViewLoader } from '../../src/app.js';
import { loadData } from '../../src/lib/data.js';
import { readQuery } from '../../src/lib/validate.js';
import { atomModel, atomXmlFrom, robotsModel, robotsTxtFrom, sitemapModel, sitemapXmlFrom } from '../../src/lib/seo.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { createFileStore } from '../../src/store/file.js';
import { createTableStore } from '../../src/store/table.js';
import { sharedKeyAuth } from '../../src/store/azure-auth.js';
import { newLeadId } from '../../src/store/keys.js';
import { newReadReport } from '../../src/store/records.js';
import { checkLeads } from '../../scripts/data/check-leads.mjs';
import { contractId, contractValidator } from './contracts.js';
import { parseCsvExport } from './csv.js';
import { formIds, storedLead, submissionFor } from './leads.js';
import { DEV_KEY, fakeTableServer } from './table-fake.js';
import { HOOK_FILES, declaredHooks, readPublic, renderedClasses, renderedHooks, scriptHooks, selectorParts } from './markup.js';
import { ADMIN_PASSWORD, PUBLIC_DIR, decodeEntities, formToken, renderAllPages } from './real-app.js';
import { crawlResponses } from './responses.js';
import { observeCmsStorage } from './cms-storage.js';
import { observeCmsPublic } from './cms-public.js';
import { observeCmsAdmin } from './cms-admin.js';
import { observeSfxApi } from './sfx-api.js';
import { observeIdentity } from './identity.js';
import { observeReadingsAdmin } from './readings-admin.js';
import { observeReadingsPublic } from './readings-public.js';
import { observeWorkbenchAdmin } from './workbench-admin.js';
import { observeWorkbenchPublic } from './workbench-public.js';
import { observeWorkbenchProgram } from './workbench-program.js';
import { observeWorkbenchCompose } from './workbench-compose.js';
import { observeComposeOrchestration } from './compose-orchestration.js';
import { observeWorkbenchOperations } from './workbench-ops.js';
import { observeWorkbenchAuthor } from './workbench-author.js';
import { observeWorkbenchLearning } from './workbench-learning.js';
import { FORM_HEADERS, formBody, startApp } from './server-harness.js';

/** @typedef {{label: string, value: unknown}} Observation */

/** A value no contract accepts for any declared query parameter: markup, a newline, far too long. */
const HOSTILE = `<x y="z">\n${'x'.repeat(300)}`;

/** Basic credentials for the admin endpoints. */
const ADMIN_AUTH = { Authorization: `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}` };

/** Real views (the production loader), wrapped to record every context and to fail one render on demand (the 500 path). */
function recordingViews() {
  /** @type {{key: string, ctx: import('../../src/views/layout.js').PageContext}[]} */
  const seen = [];
  let failNext = false;
  const realViews = defaultViewLoader();
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = /** @type {{default: (ctx: import('../../src/views/layout.js').PageContext) => unknown}} */ (await realViews(key));
    return {
      /** @param {import('../../src/views/layout.js').PageContext} ctx */
      default: (ctx) => {
        if (failNext && key !== 'error') {
          failNext = false;
          throw new Error('simulated view failure (observation crawl)');
        }
        seen.push({ key, ctx });
        return mod.default(ctx);
      },
    };
  };
  return { loadView, seen, failOnce: () => void (failNext = true) };
}

/** Links with a query string in rendered HTML, as [path, query string]. @param {string} html */
function queryLinks(html) {
  return [...html.matchAll(/\shref="(\/[^"#?]*)\?([^"#]+)"/g)].map((m) => [m[1], decodeEntities(m[2])]);
}

/** A query string carrying the hostile value for every parameter a query contract declares. @param {string} name */
function hostileQuery(name) {
  return Object.keys(/** @type {any} */ (querySchemas)[name].properties ?? {}).map((p) => `${p}=${encodeURIComponent(HOSTILE)}`).join('&');
}

/**
 * @param {import('node:test').TestContext} t
 * @returns {Promise<Map<string, Observation[]>>} contract $id -> observations
 */
export async function observeSite(t) {
  /** @type {Map<string, Observation[]>} */
  const seen = new Map();
  /** @param {string} file contract file under contracts/ @param {string} label @param {unknown} value */
  const add = (file, label, value) => {
    const id = contractId(file);
    if (!seen.has(id)) seen.set(id, []);
    /** @type {Observation[]} */ (seen.get(id)).push({ label, value });
  };
  /** @param {string} name query contract name @param {string} label @param {string} qs */
  const observeQuery = (name, label, qs) =>
    add(`query/${name}.schema.json`, label, readQuery(/** @type {any} */ (querySchemas)[name], /** @type {any} */ (queryValidators)[name], new URLSearchParams(qs)));

  const views = recordingViews();
  const app = await startApp(t, { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true, env: { ADMIN_PASSWORD, RATE_LIMIT_MAX: '1000' } });
  /** @type {Map<string, string>} label -> rendered HTML */
  const html = new Map();
  /** @param {string} label @param {import('./server-harness.js').RequestOptions} req @param {number} [status] */
  const get = async (label, req, status) => {
    const res = await app.request(req);
    if (status !== undefined) assert.equal(res.status, status, `${label}: status`);
    if (/text\/html/.test(String(res.headers['content-type']))) html.set(label, res.text);
    return res;
  };

  // Every registered page.
  for (const page of pages) await get(page.path, { path: page.path }, 200);

  // Query strings: every link the pages render, plus a hostile value for every declared parameter.
  for (const [label, body] of [...html]) {
    for (const [target, qs] of queryLinks(body)) {
      const page = pages.find((p) => p.path === target);
      if (!page?.query) continue;
      await get(`${target}?${qs} (linked from ${label})`, { path: `${target}?${qs}` }, 200);
      observeQuery(page.query, `${target}?${qs}`, qs);
    }
  }
  for (const page of pages.filter((p) => p.query)) {
    const qs = hostileQuery(/** @type {string} */ (page.query));
    await get(`${page.path} (hostile query)`, { path: `${page.path}?${qs}` }, 200);
    observeQuery(/** @type {string} */ (page.query), `${page.path} (hostile query)`, qs);
  }

  // Every form: a failed POST and a successful one generated from the form's contract, then its thanks page.
  for (const page of pages.filter((p) => p.form)) {
    const formId = /** @type {string} */ (page.form);
    const failed = await app.request({ path: page.path });
    await get(`${page.path} (failed POST)`, { method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ _token: formToken(failed.text), website: '' }) }, 422);
    const fresh = await app.request({ path: page.path });
    const ok = await app.request({ method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ ...submissionFor(formId), _token: formToken(fresh.text), website: '' }) });
    assert.equal(ok.status, 303, `${page.path}: a submission generated from its contract is accepted`);
    await get(`${page.path} (thanks)`, { path: String(ok.headers.location) }, 200);
  }

  // Not found, and a server error rendered by the error view.
  await get('404', { path: `/${'observation-missing-page'}` }, 404);
  views.failOnce();
  await get('500', { path: pages[0].path }, 500);

  // Admin: the page, every filter link it renders, and the CSV export (unfiltered and per filter).
  const adminPage = await get(endpoints.admin, { path: endpoints.admin, headers: ADMIN_AUTH }, 200);
  /** @param {string} label @param {string} pathWithQuery */
  const exportCsv = async (label, pathWithQuery) => {
    const res = await app.request({ path: pathWithQuery, headers: ADMIN_AUTH });
    assert.equal(res.status, 200, `${label}: status`);
    add('observed/csv-export.schema.json', label, parseCsvExport(res.text));
  };
  await exportCsv(endpoints.adminCsv, endpoints.adminCsv);
  for (const [target, qs] of queryLinks(adminPage.text)) {
    if (target !== endpoints.admin && target !== endpoints.adminCsv) continue;
    observeQuery('admin', `${target}?${qs}`, qs);
    if (target === endpoints.admin) await get(`${target}?${qs}`, { path: `${target}?${qs}`, headers: ADMIN_AUTH }, 200);
    else await exportCsv(`${target}?${qs}`, `${target}?${qs}`);
  }
  observeQuery('admin', `${endpoints.admin} (hostile query)`, hostileQuery('admin'));

  // The content system: the editor, then public delivery.
  await observeCmsAdmin({ t, app, get, add, auth: ADMIN_AUTH });
  await observeCmsPublic({ t, app, get, add });

  // Health: healthy, and degraded (a store whose check fails).
  /** @param {Awaited<ReturnType<typeof startApp>>} on @param {string} label */
  const health = async (on, label) => {
    add('health.schema.json', `${endpoints.health} (${label})`, JSON.parse((await on.request({ path: endpoints.health })).text));
    add('health-ready.schema.json', `${endpoints.ready} (${label})`, JSON.parse((await on.request({ path: endpoints.ready })).text));
  };
  await health(app, 'healthy');
  const failingCheck = { kind: /** @type {const} */ ('memory'), init: async () => {}, save: async () => ({ id: 'x' }), list: async () => [], check: async () => { throw new Error('storage down'); } };
  const degraded = await startApp(t, { store: failingCheck, captureLogs: true });
  await health(degraded, 'degraded');

  // Feeds: each is served as exactly the serialization of its model.
  const robotsRes = await app.request({ path: endpoints.robots });
  const robots = robotsModel(app.origin, crawlerPolicy, endpoints.sitemap);
  assert.equal(robotsRes.text, robotsTxtFrom(robots), `${endpoints.robots} is the serialization of its model`);
  add('observed/robots.schema.json', endpoints.robots, robots);
  const sitemapRes = await app.request({ path: endpoints.sitemap });
  const lastmod = sitemapRes.text.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? '';
  // Registered pages, then every listed article the content store publishes (seeded by the CMS observations above).
  const sitemap = sitemapModel(app.origin, pages, lastmod, await app.app.cmsPublic.contentUrls());
  assert.equal(sitemapRes.text, sitemapXmlFrom(sitemap), `${endpoints.sitemap} is the serialization of its model`);
  add('observed/sitemap.schema.json', endpoints.sitemap, sitemap);
  const feedRes = await app.request({ path: endpoints.feed });
  const feed = atomModel(app.origin, changelogEntries, { siteName: site.name, lastmod });
  assert.equal(feedRes.text, atomXmlFrom(feed), `${endpoints.feed} is the serialization of its model`);
  add('observed/atom-feed.schema.json', endpoints.feed, feed);

  // Asset fingerprints the rendered pages emit.
  for (const [label, body] of html) {
    for (const m of body.matchAll(/\s(?:href|src)="(\/[^"?#]+)\?([^"#]+)"/g)) {
      if (pages.some((p) => p.path === m[1]) || m[1].startsWith(endpoints.admin)) continue;
      add('query/asset.schema.json', `${m[1]} (on ${label})`, Object.fromEntries(new URLSearchParams(decodeEntities(m[2]))));
    }
  }

  // The edge applies the request-header contract: a header violating it never reaches the code (it is
  // removed, and only its NAME is logged). Every declared header is sent with a value its contract refuses.
  const requestId = contractId('request/headers.schema.json');
  const requestSchema = /** @type {any} */ (contractValidator().getSchema(requestId)?.schema);
  /** The shortest value the header's own contract refuses: a non-ASCII value, or one past its length bound. @param {string} h */
  const refused = (h) => {
    const accepts = /** @type {(v: unknown) => boolean} */ (contractValidator().getSchema(`${requestId}#/properties/${h}`));
    const short = 'ÿ'.repeat(8);
    return accepts(short) ? 'ÿ'.repeat((requestSchema.properties[h].maxLength ?? 0) + 1) : short;
  };
  // host carries the request itself and content-length frames the body: everything else is sent refused.
  const violating = Object.fromEntries(Object.keys(requestSchema.properties).filter((h) => h !== 'host' && h !== 'content-length').map((h) => [h, refused(h)]));
  await app.request({ path: pages[0].path, headers: violating });
  const droppedLog = app.logs().find((r) => r.msg === 'request headers dropped by contract');
  assert.deepEqual(new Set(droppedLog?.headers ?? []), new Set(Object.keys(violating)), 'the edge removes every header that violates contracts/request/headers.schema.json');

  // What the views received, what was stored, and what was logged. The crawl must have reached every view.
  const viewed = new Set(views.seen.map((s) => s.key));
  const missing = [...new Set([...pages.map((p) => p.key), 'admin', 'not-found', 'error'])].filter((k) => !viewed.has(k));
  assert.deepEqual(missing, [], 'the observation crawl rendered every view');
  for (const { key, ctx } of views.seen) {
    add('page-context.schema.json', `ctx for view "${key}" at ${ctx.path}`, ctx);
    if (ctx.form) add('form-state.schema.json', `ctx.form for view "${key}" at ${ctx.path}`, ctx.form);
  }
  for (const lead of await app.store.list()) add('lead.schema.json', `lead ${lead.id} saved by the form pipeline`, lead);
  for (const [label, logs] of /** @type {const} */ ([['crawl', app.logs()], ['degraded', degraded.logs()]])) {
    logs.forEach((record, i) => add('observed/log-record.schema.json', `${label} log line ${i + 1} ("${record.msg}")`, record));
  }

  // The Table store: every entity it writes, and every lead it reads back.
  const fake = await fakeTableServer(t);
  const table = createTableStore({ endpoint: fake.endpoint, tableName: 'leads', auth: sharedKeyAuth({ account: 'devstoreaccount1', key: DEV_KEY }), retryDelaysMs: [] });
  await table.init();
  for (const formId of formIds) await table.save(storedLead(formId));
  fake.insertedEntities().forEach((entity, i) => add('external/table-entity.schema.json', `entity ${i + 1} written by the Table store`, entity));
  for (const lead of await table.list()) add('lead.schema.json', `lead ${lead.id} read back from the Table store`, lead);

  // The durable content stores: what they write and read back.
  await observeCmsStorage({ t, add });

  // The SideFX API boundary: the client against the fake API (Phase 0), then the admin identity flows.
  await observeSfxApi({ t, add });
  await observeIdentity({ t, add });
  // Estate readings: the capture in the editor, and public pages that cite a reading (Phase 2).
  await observeReadingsAdmin({ t, add });
  await observeReadingsPublic({ t, add });
  // The agentic workbench (docs/workbench-plan.md): signed in, and its public front door.
  await observeWorkbenchAdmin({ t, add });
  await observeWorkbenchPublic({ t, add });
  // The workbench's machinery tabs and programs (docs/gcp-integration-plan.md M1, M2, R1-R3).
  await observeWorkbenchProgram({ t, add });
  // The Capability Composer (docs/capability-composer-plan.md section 10).
  const composed = await observeWorkbenchCompose({ t, add });
  // Compose orchestrations (docs/compose-orchestration-plan.md 7.2, 9): the foundation's Ring 0 over every derivation case,
  // and each case's screens, driven through the compose crawl's rendered forms.
  observeComposeOrchestration(add, composed.orchestration);
  // The incident operations (docs/incident-operations-plan.md section 10): the foundation's driver and its five track files.
  await observeWorkbenchOperations({ t, add });
  // The capability drafts (docs/capability-authoring-port-assessment.md): the generic authoring driver over every case document.
  await observeWorkbenchAuthor({ t, add });
  // The Learning Studio (designs/learning-studio): every page through its rendered links and GET forms, and its screen facts.
  await observeWorkbenchLearning({ t, add });

  // check-leads over a file store holding valid, legacy (one per declared migration), violating and corrupt records.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-observe-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = Object.assign(createFileStore({ dir }), { describe: 'file (observation)' });
  await file.init();
  for (const formId of formIds) await file.save(storedLead(formId));
  const { migrations } = /** @type {{migrations: {id: string, type: string, rename: Record<string, string>}[]}} */ (loadData('store/migrations/lead.json'));
  const lines = [];
  for (const migration of migrations) {
    const legacy = /** @type {Record<string, unknown>} */ ({ ...storedLead(migration.type, { include: Object.values(migration.rename) }), id: newLeadId() });
    for (const [from, to] of Object.entries(migration.rename)) {
      legacy[from] = legacy[to];
      delete legacy[to];
    }
    lines.push(JSON.stringify(legacy));
  }
  const [someForm] = formIds;
  lines.push(JSON.stringify({ ...storedLead(someForm), id: newLeadId(), undeclaredField: 'x' }), '{truncated');
  fs.appendFileSync(file.file, `${lines.join('\n')}\n`);
  const report = newReadReport();
  for (const lead of await file.list({ report })) add('lead.schema.json', `lead ${lead.id} read back from the file store`, lead);
  assert.equal(report.migrated, migrations.length, 'every declared migration was observed upgrading a legacy record');
  add('observed/lead-check-report.schema.json', 'check-leads over valid, legacy, violating and corrupt records', await checkLeads(file));

  // Response headers of every response class, in every mode.
  for (const o of await crawlResponses(t)) add('observed/response-headers.schema.json', o.label, { class: o.class, production: o.production, https: o.https, headers: o.headers });

  // Classes on every page the server can render, and the classes each client script adds. Each script must
  // use exactly the hooks its contracts/ui/ hooks file declares, and every selector it queries must match markup.
  // Each page is measured as it is drawn and kept nowhere (renderAllPages).
  /** @param {Iterable<string>} a */
  const sorted = (a) => [...new Set(a)].sort();
  const markup = { classes: new Set(), ids: new Set(), attrs: new Set(), tags: new Set() };
  await renderAllPages(t, (page) => {
    const classes = renderedClasses(page.html);
    add('observed/rendered-classes.schema.json', `${page.label} (${page.status})`, { source: 'page', classes: [...classes] });
    classes.forEach((c) => markup.classes.add(c));
    const hooks = renderedHooks(page.html);
    hooks.ids.forEach((v) => markup.ids.add(v));
    hooks.attrs.forEach((v) => markup.attrs.add(v));
    hooks.tags.forEach((v) => markup.tags.add(v));
  });
  for (const file of HOOK_FILES) {
    const declared = declaredHooks(file);
    const used = scriptHooks(readPublic(`/${declared.script.replace(/^public\//, '')}`));
    for (const k of /** @type {const} */ (['selectors', 'toggled', 'containsChecks', 'readAttrs', 'setAttrs', 'setVars'])) {
      assert.deepEqual(sorted(used[k]), sorted(declared[k]), `${declared.script} uses exactly the ${k} contracts/ui/${file} declares`);
    }
    const dangling = [...declared.selectors].filter((selector) => {
      const p = selectorParts(selector);
      return !(
        p.classes.every((c) => markup.classes.has(c) || declared.toggled.has(c)) &&
        p.ids.every((i) => markup.ids.has(i)) &&
        p.attrs.every((a) => markup.attrs.has(a) || declared.setAttrs.has(a)) &&
        p.tags.every((tag) => markup.tags.has(tag))
      );
    });
    assert.deepEqual(dangling, [], `${declared.script} queries markup no page renders`);
    add('observed/rendered-classes.schema.json', `${declared.script} (classes it adds)`, { source: 'script', classes: [...declared.toggled] });
  }

  return seen;
}

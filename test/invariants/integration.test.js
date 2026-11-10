// @ts-check
/**
 * End-to-end: the real server, the real views and the real /public assets, together.
 * Crawls every registered page, follows every internal link and asset, and runs both
 * lead forms through the real markup. Guards the seams between workstreams.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pages, site } from '../../src/content/site.js';
import { entries as changelogEntries } from '../../src/content/changelog.js';
import { atomModel, atomXmlFrom, robotsModel, robotsTxtFrom, sitemapModel, sitemapXmlFrom } from '../../src/lib/seo.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { crawlerPolicy } from '../../src/policy/crawlers.js';
import { formBody, FORM_HEADERS } from '../helpers/server-harness.js';
import { bootReal as boot, decodeEntities as decode } from '../helpers/real-app.js';
import { roles } from '../../src/content/careers.js';
import { assertContract, contractId } from '../helpers/contracts.js';

const LEAD = contractId('lead.schema.json');
const SITEMAP = contractId('observed/sitemap.schema.json');
const ATOM_FEED = contractId('observed/atom-feed.schema.json');
const ROBOTS = contractId('observed/robots.schema.json');
const ASSET_QUERY = contractId('query/asset.schema.json');

/** @param {string} htmlText */
function internalRefs(htmlText) {
  const refs = new Set();
  for (const m of htmlText.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = decode(m[1]);
    if (url.startsWith('/') && !url.startsWith('//')) refs.add(url);
  }
  return refs;
}

test('every registered page responds 200 with HTML', async (t) => {
  const app = await boot(t);
  for (const page of pages) {
    const res = await app.request({ path: page.path });
    assert.equal(res.status, 200, `${page.path} status`);
    assert.match(String(res.headers['content-type']), /text\/html/, `${page.path} content-type`);
  }
});

test('every internal link, fragment and asset on the site resolves', async (t) => {
  const app = await boot(t);
  /** @type {Map<string, string>} url -> first page that links to it */
  const refs = new Map();
  /** @type {Map<string, string>} path -> html */
  const bodies = new Map();
  for (const page of pages) {
    const res = await app.request({ path: page.path });
    bodies.set(page.path, res.text);
    for (const ref of internalRefs(res.text)) if (!refs.has(ref)) refs.set(ref, page.path);
  }
  // Sanity check that the crawl saw the whole site: every page plus assets and query/fragment links.
  assert.ok(refs.size >= pages.length + 5, `crawl found ${refs.size} internal references`);

  for (const [ref, from] of refs) {
    const [withoutHash, fragment] = ref.split('#');
    const target = withoutHash || '/';
    const res = await app.request({ path: target });
    assert.equal(res.status, 200, `${ref} (linked from ${from}) -> ${res.status}`);
    if (fragment) {
      const targetPath = target.split('?')[0];
      const html = bodies.get(targetPath) ?? res.text;
      assert.ok(html.includes(`id="${fragment}"`), `${ref} (linked from ${from}): #${fragment} exists on ${targetPath}`);
    }
  }

  // Stylesheets may reference further assets via url(...).
  for (const ref of refs.keys()) {
    if (!/\.css(\?|$)/.test(ref)) continue;
    const css = (await app.request({ path: ref })).text;
    for (const m of css.matchAll(/url\(\s*['"]?(\/[^'")]+)['"]?\s*\)/g)) {
      const res = await app.request({ path: m[1] });
      assert.equal(res.status, 200, `${m[1]} referenced from ${ref}`);
    }
  }
});

test('get-started form: real markup round-trips through validation, storage and the thanks page', async (t) => {
  const app = await boot(t);
  const page = await app.request({ path: '/get-started' });
  const token = decode(page.text.match(/name="_token"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="_token"/)?.slice(1).find(Boolean) ?? '');
  assert.ok(token, 'form renders a _token');
  assert.match(page.text, /name="website"/, 'honeypot present');

  const invalid = await app.request({
    method: 'POST', path: '/get-started', headers: FORM_HEADERS,
    body: formBody({ name: '', email: 'not-an-email', _token: token, website: '' }),
  });
  assert.equal(invalid.status, 422);
  assert.match(invalid.text, /class="error-summary"/);
  assert.match(invalid.text, /aria-invalid="true"/);
  assert.match(invalid.text, /value="not-an-email"/, 'submitted values are preserved');

  const ok = await app.request({
    method: 'POST', path: '/get-started', headers: FORM_HEADERS,
    body: formBody({ name: 'Ada Lovelace', email: 'ada@example.com', company: 'Analytical', role: 'Engineering', teamSize: '11–50', useCase: 'Triage', updates: 'yes', _token: token, website: '' }),
  });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.location, '/get-started/thanks');
  const thanks = await app.request({ path: '/get-started/thanks' });
  assert.equal(thanks.status, 200);

  const leads = await app.store.list({ limit: 10 });
  assert.equal(leads.length, 1);
  assertContract(LEAD, leads[0], 'lead saved through the real form');
  assert.equal(leads[0].type, 'getStarted');
  assert.equal(leads[0].teamSize, '11–50');
});

test('contact form: careers prefill renders the role and submits', { skip: roles.length === 0 && 'src/content/careers.json lists no open roles, so /careers has no apply link' }, async (t) => {
  const app = await boot(t);
  const careers = await app.request({ path: '/careers' });
  const applyHref = decode(careers.text.match(/href="(\/contact\?topic=careers&amp;role=[^"]+)"/)?.[1] ?? '');
  assert.ok(applyHref, 'careers page links to a role-specific contact form');
  const role = new URLSearchParams(applyHref.split('?')[1]).get('role') ?? '';

  const form = await app.request({ path: applyHref });
  assert.equal(form.status, 200);
  assert.match(form.text, /Applying for:/);
  // The careers link's ?role=<slug> arrives as the contact contract's hidden `position` field.
  assert.match(form.text, new RegExp(`name="position"[^>]*value="${role}"|value="${role}"[^>]*name="position"`));
  const token = decode(form.text.match(/name="_token"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="_token"/)?.slice(1).find(Boolean) ?? '');

  const ok = await app.request({
    method: 'POST', path: '/contact', headers: FORM_HEADERS,
    body: formBody({ name: 'Grace Hopper', email: 'grace@example.com', company: 'Navy', topic: 'careers', position: role, message: 'Hello!', _token: token, website: '' }),
  });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.location, '/contact/thanks');
  const [lead] = await app.store.list({ type: 'contact', limit: 1 });
  assertContract(LEAD, lead, 'careers lead saved through the real form');
  assert.equal(lead.topic, 'careers');
  assert.equal(lead.position, role);
});

test('contact form: an unknown ?role= is ignored end to end', async (t) => {
  const app = await boot(t);
  const form = await app.request({ path: '/contact?topic=evil&role=not-a-role' });
  assert.equal(form.status, 200);
  assert.doesNotMatch(form.text, /name="position"/);
  assert.doesNotMatch(form.text, /Applying for:/);
  assert.match(form.text, /<option value="sales" selected/);
});

test('unknown paths render the real 404 page', async (t) => {
  const app = await boot(t);
  const res = await app.request({ path: '/definitely-not-here' });
  assert.equal(res.status, 404);
  assert.match(res.text, /<h1[\s>]/);
  assert.match(res.text, /href="\/"/);
});

test('sitemap.xml and changelog.xml are the serialization of models that satisfy their contracts', async (t) => {
  const app = await boot(t);
  const sitemap = await app.request({ path: endpoints.sitemap });
  assert.equal(sitemap.status, 200);
  // lastmod is the boot date; read it back rather than racing midnight.
  const lastmod = sitemap.text.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? '';
  const sitemapData = sitemapModel(app.origin, pages, lastmod);
  assertContract(SITEMAP, sitemapData, 'sitemap model');
  assert.equal(sitemap.text, sitemapXmlFrom(sitemapData), 'served sitemap = serialized model');
  assert.deepEqual(
    sitemapData.urls.map((u) => u.loc),
    pages.filter((p) => p.sitemap !== false && !p.noindex).map((p) => app.origin + p.path),
    'every indexable page, nothing else'
  );

  const atom = await app.request({ path: endpoints.feed });
  assert.equal(atom.status, 200);
  const atomData = atomModel(app.origin, changelogEntries, { siteName: site.name, lastmod });
  assertContract(ATOM_FEED, atomData, 'atom feed model');
  assert.equal(atom.text, atomXmlFrom(atomData), 'served feed = serialized model');
  assert.equal(atomData.entries.length, changelogEntries.length);

  // Hostile entries still produce a contract-valid model (escaping happens in the serializer).
  const hostile = atomModel('https://x.test', [{ slug: 'a"b', date: '2026-01-01', title: '<script>&', summary: "it's <b>", items: ['<i>'], tags: ['"t"'] }], { siteName: 'SideFX', lastmod });
  assertContract(ATOM_FEED, hostile, 'atom model of hostile entries');
});

test('robots.txt is the serialization of a model built from the crawler policy that satisfies its contract', async (t) => {
  const app = await boot(t);
  const robots = await app.request({ path: endpoints.robots });
  assert.equal(robots.status, 200);
  const model = robotsModel(app.origin, crawlerPolicy, endpoints.sitemap);
  assertContract(ROBOTS, model, 'robots model');
  assert.equal(robots.text, robotsTxtFrom(model), 'served robots.txt = serialized model');
});

test('every asset fingerprint the pages emit satisfies the asset query contract', async (t) => {
  const app = await boot(t);
  const home = await app.request({ path: '/' });
  const fingerprints = [...home.text.matchAll(/(?:href|src)="(\/[^"?]+)\?([^"]+)"/g)];
  assert.ok(fingerprints.length > 0, 'pages reference fingerprinted assets');
  for (const [, file, query] of fingerprints) {
    assertContract(ASSET_QUERY, Object.fromEntries(new URLSearchParams(query.replace(/&amp;/g, '&'))), `query of ${file}`);
  }
});
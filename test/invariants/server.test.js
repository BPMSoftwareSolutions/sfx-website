// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { startApp, stubViews } from '../helpers/server-harness.js';
import { pages } from '../../src/content/site.js';
import { loadConfig } from '../../src/config.js';
import { parseUrl } from '../../src/app.js';
import { clientIp, stripPort } from '../../src/lib/client-ip.js';
import { negotiateEncoding, etagMatches, cacheControlHeader } from '../../src/lib/http.js';
import { securityHeaders } from '../../src/lib/security.js';
import { createRateLimiter } from '../../src/lib/rate-limit.js';
import { parseDotEnv } from '../../src/lib/dotenv.js';
import { httpPolicy } from '../../src/policy/http.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { crawlResponses } from '../helpers/responses.js';

// Header VALUES are policy (src/policy/http.json); tests never re-type them.
const CACHE = {
  page: cacheControlHeader(httpPolicy.cache.page),
  private: cacheControlHeader(httpPolicy.cache.private),
  versionedAsset: cacheControlHeader(httpPolicy.cache.versionedAsset),
  unversionedAsset: cacheControlHeader(httpPolicy.cache.unversionedAsset),
  feed: cacheControlHeader(httpPolicy.cache.feed),
};
const RESPONSE_HEADERS = contractId('observed/response-headers.schema.json');

/* ------------------------------------------------------------- routing */

// The shape of PageContext / FormState is a contract (contracts/page-context, form-state); this
// test pins only the routing behavior: the right view, for the right page, with form state iff
// the page hosts a form.
test('every registry page renders its own view, with form state only on form pages', async (t) => {
  const app = await startApp(t);
  for (const page of pages) {
    const res = await app.request({ path: page.path });
    assert.equal(res.status, 200, page.path);
    assert.match(res.headers['content-type'] ?? '', /^text\/html; charset=utf-8/);
    const { key, ctx } = app.views.last();
    assert.equal(key, page.key);
    assert.equal(ctx.path, page.path);
    assert.equal(ctx.page, page);
    assert.equal(ctx.origin, app.origin);
    assert.equal(Boolean(ctx.form), Boolean(page.form), `${page.path}: form state iff the page hosts a form`);
  }
});

test('views never receive the raw query string (only route query contracts reach forms)', async (t) => {
  const app = await startApp(t);
  await app.request({ path: '/changelog?tag=Agents&tag=Core&x=1' });
  assert.equal(Object.hasOwn(app.views.last().ctx, 'query'), false);
});

test('unknown paths render the not-found view with 404', async (t) => {
  const app = await startApp(t);
  const res = await app.request({ path: '/does-not-exist' });
  assert.equal(res.status, 404);
  const { key, ctx } = app.views.last();
  assert.equal(key, 'not-found');
  assert.equal(ctx.status, 404);
  assert.equal(ctx.page?.noindex, true);
});

test('missing view modules fall back to 404, then to a plain page', async (t) => {
  const views = stubViews({ missing: ['about', 'not-found'] });
  const app = await startApp(t, { views });
  const res = await app.request({ path: '/about' });
  assert.equal(res.status, 404);
  assert.match(res.text, /<h1>Page not found<\/h1>/);
});

test('view errors render the error view with 500 and never leak details', async (t) => {
  const views = stubViews({ throwing: ['about'] });
  const app = await startApp(t, { views });
  const res = await app.request({ path: '/about' });
  assert.equal(res.status, 500);
  assert.equal(app.views.last().key, 'error');
  assert.equal(app.views.last().ctx.status, 500);
  assert.doesNotMatch(res.text, /boom/);
  assert.equal(res.headers['cache-control'], CACHE.private);
});

test('error view failing too still yields a safe 500 page', async (t) => {
  const views = stubViews({ throwing: ['about', 'error'] });
  const app = await startApp(t, { views });
  const res = await app.request({ path: '/about' });
  assert.equal(res.status, 500);
  assert.match(res.text, /Something went wrong/);
  assert.doesNotMatch(res.text, /boom/);
});

test('trailing slashes redirect permanently and keep the query string', async (t) => {
  const app = await startApp(t);
  const res = await app.request({ path: '/intake/?a=1' });
  assert.equal(res.status, 301);
  assert.equal(res.headers.location, '/intake?a=1');
  const idx = await app.request({ path: '/index.html' });
  assert.equal(idx.status, 301);
  assert.equal(idx.headers.location, '/');
});

test('protocol-relative tricks never produce an off-site redirect', async (t) => {
  const app = await startApp(t);
  for (const p of ['//evil.example/', '/\\evil.example/', '///evil.example//']) {
    const res = await app.request({ path: p });
    const loc = res.headers.location ?? '';
    // Any redirect must stay on this site: a single-slash relative path.
    assert.ok(loc === '' || (/^\/[^/\\]/.test(loc) && !/^https?:/i.test(loc)), `${p} -> ${loc}`);
  }
  assert.equal(parseUrl('//evil.example/x')?.host, 'internal.invalid');
  assert.equal(parseUrl('/\\evil.example/x')?.host, 'internal.invalid');
});

test('HEAD returns headers without a body', async (t) => {
  const app = await startApp(t);
  const get = await app.request({ path: '/about' });
  const head = await app.request({ path: '/about', method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body.length, 0);
  assert.equal(head.headers['content-length'], get.headers['content-length']);
});

test('unsupported methods get 405 with Allow', async (t) => {
  const app = await startApp(t);
  const res = await app.request({ path: '/about', method: 'DELETE' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.allow, 'GET, HEAD');
  const post = await app.request({ path: '/about', method: 'POST', body: 'a=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  assert.equal(post.status, 405);
});

test('CANONICAL_HOST redirects other hosts but not health probes', async (t) => {
  const app = await startApp(t, { env: { CANONICAL_HOST: 'www.sidefx.example' } });
  const res = await app.request({ path: '/about?x=1' });
  assert.equal(res.status, 301);
  assert.equal(res.headers.location, 'https://www.sidefx.example/about?x=1');
  const ok = await app.request({ path: '/about', headers: { Host: 'www.sidefx.example' } });
  assert.equal(ok.status, 200);
  const health = await app.request({ path: '/healthz' });
  assert.equal(health.status, 200);
});

test('SITE_URL overrides the request origin for canonical URLs', async (t) => {
  const app = await startApp(t, { env: { SITE_URL: 'https://www.sidefx.example/' } });
  await app.request({ path: '/' });
  assert.equal(app.views.last().ctx.origin, 'https://www.sidefx.example');
});

test('origin derives from forwarded proto/host and rejects malformed hosts', async (t) => {
  const app = await startApp(t);
  await app.request({ path: '/', headers: { 'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': 'sidefx.example' } });
  assert.equal(app.views.last().ctx.origin, 'https://sidefx.example');
  await app.request({ path: '/', headers: { 'X-Forwarded-Host': 'evil"><script>' } });
  assert.equal(app.views.last().ctx.origin, 'http://localhost');
});

/* ------------------------------------------------------------- headers */

// Every response class, in plain-HTTP development, HTTPS and production: (a) the wire satisfies the
// observed-headers contract (security invariants independent of the policy data) and (b) every value
// is exactly what src/policy/http.json serializes to.
test('every response class carries the contracted headers with the policy values', async (t) => {
  const observed = await crawlResponses(t);
  const classes = new Set(observed.map((o) => o.class));
  for (const c of /** @type {const} */ (['page', 'private', 'admin', 'versionedAsset', 'unversionedAsset', 'feed', 'redirect'])) {
    assert.ok(classes.has(c), `crawl observed a "${c}" response`);
  }
  for (const o of observed) {
    assertContract(RESPONSE_HEADERS, { class: o.class, production: o.production, https: o.https, headers: o.headers }, o.label);
    const expected = securityHeaders(httpPolicy, { isProduction: o.production, https: o.https });
    for (const [name, value] of expected) assert.equal(o.headers[name.toLowerCase()], value, `${o.label}: ${name}`);
    if (!expected.some(([name]) => name === 'Strict-Transport-Security')) assert.equal(o.headers['strict-transport-security'], undefined, `${o.label}: no HSTS`);
    if (o.class === 'redirect') continue;
    assert.equal(o.headers['cache-control'], o.class === 'admin' ? CACHE.private : CACHE[o.class], `${o.label}: Cache-Control`);
    if (o.class === 'admin') assert.equal(o.headers['x-robots-tag'], httpPolicy.headers.privateRobots, `${o.label}: X-Robots-Tag`);
  }
});

/* -------------------------------------------------------------- html */

/** @param {string} enc @param {Buffer} body */
const decode = (enc, body) => (enc === 'br' ? zlib.brotliDecompressSync(body) : zlib.gunzipSync(body)).toString();

test('HTML is compressed when accepted (policy codings, in preference order), with ETag/304', async (t) => {
  const app = await startApp(t);
  const { encodings } = httpPolicy.compression;
  const plain = await app.request({ path: '/about' });
  assert.ok(plain.body.length > httpPolicy.compression.dynamic.compressAboveBytes, 'page is above the compression threshold');
  assert.equal(plain.headers['content-encoding'], undefined);
  assert.equal(plain.headers['cache-control'], CACHE.page);
  assert.match(plain.headers.vary ?? '', /Accept-Encoding/);
  assert.match(plain.headers.etag ?? '', /^W\/"/);

  // Client accepts everything offered: the policy's first choice wins.
  const preferred = await app.request({ path: '/about', headers: { 'Accept-Encoding': [...encodings].reverse().join(', ') } });
  assert.equal(preferred.headers['content-encoding'], encodings[0]);
  assert.equal(decode(encodings[0], preferred.body), plain.text);
  assert.equal(Number(preferred.headers['content-length']), preferred.body.length);

  // Each offered coding is used when it is the only acceptable one.
  for (const enc of encodings) {
    const only = await app.request({ path: '/about', headers: { 'Accept-Encoding': [enc, ...encodings.filter((e) => e !== enc).map((e) => `${e};q=0`)].join(', ') } });
    assert.equal(only.headers['content-encoding'], enc);
    assert.equal(decode(enc, only.body), plain.text);
  }

  const notModified = await app.request({ path: '/about', headers: { 'If-None-Match': String(plain.headers.etag) } });
  assert.equal(notModified.status, 304);
  assert.equal(notModified.body.length, 0);
});

/* ------------------------------------------------------------ static */

test('static assets: types, fingerprinting, caching, compression and 304', async (t) => {
  const app = await startApp(t);
  const url = app.app.assets.url('/css/site.css');
  assert.match(url, /^\/css\/site\.css\?v=[0-9a-f]{8}$/);
  assert.equal(app.app.assets.url('/nope.css'), '/nope.css');

  const { contentTypes } = httpPolicy.static;
  const versioned = await app.request({ path: url });
  assert.equal(versioned.status, 200);
  assert.equal(versioned.headers['content-type'], contentTypes['.css']);
  assert.equal(versioned.headers['cache-control'], CACHE.versionedAsset);

  const stale = await app.request({ path: '/css/site.css?v=deadbeef' });
  assert.equal(stale.headers['cache-control'], CACHE.unversionedAsset);
  const unversioned = await app.request({ path: '/css/site.css' });
  assert.equal(unversioned.headers['cache-control'], CACHE.unversionedAsset);

  // Precompressed with every policy coding (the fixture stylesheet is above the static threshold).
  for (const enc of httpPolicy.compression.encodings) {
    const res = await app.request({ path: url, headers: { 'Accept-Encoding': enc } });
    assert.equal(res.headers['content-encoding'], enc);
    assert.equal(decode(enc, res.body), versioned.text);
  }

  const cached = await app.request({ path: url, headers: { 'If-None-Match': String(versioned.headers.etag) } });
  assert.equal(cached.status, 304);

  // Types for the fixture's other files come from the policy; non-compressible types are never encoded.
  const png = await app.request({ path: '/img/og.png', headers: { 'Accept-Encoding': httpPolicy.compression.encodings.join(', ') } });
  assert.equal(png.headers['content-type'], contentTypes['.png']);
  assert.ok(!httpPolicy.static.compressibleExtensions.includes('.png'));
  assert.equal(png.headers['content-encoding'], undefined);
  assert.equal((await app.request({ path: '/favicon.svg' })).headers['content-type'], contentTypes['.svg']);
  assert.equal((await app.request({ path: '/js/site.js' })).headers['content-type'], contentTypes['.js']);
});

test('static lookup never escapes /public and hides dotfiles', async (t) => {
  const app = await startApp(t);
  for (const p of ['/.hidden', '/../package.json', '/%2e%2e/package.json', '/css/..%2f..%2fpackage.json', '/%E0%A4%A', '/favicon.ico']) {
    const res = await app.request({ path: p });
    assert.equal(res.status, 404, p);
  }
});

test('static files reload from disk in development', async (t) => {
  const { publicFixture } = await import('../helpers/server-harness.js');
  const dir = publicFixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const app = await startApp(t, { publicDir: dir });
  const before = app.app.assets.url('/css/site.css');
  fs.writeFileSync(path.join(dir, 'css', 'site.css'), 'body{color:red}' + ' '.repeat(10));
  const after = app.app.assets.url('/css/site.css');
  assert.notEqual(before, after);
  assert.equal((await app.request({ path: '/css/site.css' })).text.trim(), 'body{color:red}');
});

/* ------------------------------------------------------------ health */

test('/healthz is a dependency-free liveness probe', async (t) => {
  // A memory store whose storage check fails: liveness must not care, readiness must.
  const failing = { kind: /** @type {const} */ ('memory'), init: async () => {}, save: async () => ({ id: 'x' }), list: async () => [], check: async () => { throw new Error('down'); } };
  const app = await startApp(t, { store: failing });
  const res = await app.request({ path: '/healthz' });
  assert.equal(res.status, 200);
  assert.equal(res.headers['cache-control'], CACHE.private);
  const json = JSON.parse(res.text);
  assertContract('https://www.sidefx.io/contracts/health/v1.json', json, '/healthz');
  assert.equal(json.build, 'dev', 'build defaults to "dev" outside an image');

  const ready = await app.request({ path: '/healthz/ready' });
  assert.equal(ready.status, 503);
  const readyJson = JSON.parse(ready.text);
  assertContract('https://www.sidefx.io/contracts/health-ready/v1.json', readyJson, '/healthz/ready (degraded)');
  assert.equal(readyJson.status, 'degraded');
  assert.equal(readyJson.store, 'memory');
  assert.doesNotMatch(ready.text, /down/, 'no error details leak');
});

test('/healthz reports the image build baked in via BUILD_ID', async (t) => {
  const app = await startApp(t, { env: { BUILD_ID: '20261110-130000' } });
  const json = JSON.parse((await app.request({ path: '/healthz' })).text);
  assertContract('https://www.sidefx.io/contracts/health/v1.json', json, '/healthz');
  assert.equal(json.build, '20261110-130000');
});

test('/healthz/ready is 200 and names the store when storage is healthy', async (t) => {
  const app = await startApp(t);
  const res = await app.request({ path: '/healthz/ready' });
  assert.equal(res.status, 200);
  const json = JSON.parse(res.text);
  assertContract('https://www.sidefx.io/contracts/health-ready/v1.json', json, '/healthz/ready');
  assert.equal(json.status, 'ok');
  assert.equal(json.store, 'memory');
});

/* --------------------------------------------------------------- seo */

test('robots.txt points at the sitemap and hides /admin', async (t) => {
  const app = await startApp(t, { env: { SITE_URL: 'https://sidefx.example' } });
  const res = await app.request({ path: '/robots.txt' });
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'] ?? '', /^text\/plain/);
  assert.match(res.text, /Disallow: \/admin/);
  assert.match(res.text, /Sitemap: https:\/\/sidefx\.example\/sitemap\.xml/);
});

test('sitemap.xml lists indexable registry pages with absolute URLs', async (t) => {
  const app = await startApp(t, { env: { SITE_URL: 'https://sidefx.example' } });
  const res = await app.request({ path: '/sitemap.xml' });
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'] ?? '', /^application\/xml/);
  for (const p of pages) {
    const listed = res.text.includes(`<loc>https://sidefx.example${p.path}</loc>`);
    assert.equal(listed, p.sitemap !== false && !p.noindex, p.path);
  }
  assert.match(res.text, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});

test('changelog.xml is a valid-looking Atom feed with escaped content', async (t) => {
  const app = await startApp(t, { env: { SITE_URL: 'https://sidefx.example' } });
  const res = await app.request({ path: '/changelog.xml' });
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'] ?? '', /^application\/atom\+xml/);
  assert.match(res.text, /^<\?xml version="1\.0" encoding="utf-8"\?>\n<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(res.text, /<link rel="self" type="application\/atom\+xml" href="https:\/\/sidefx\.example\/changelog\.xml"\/>/);
  assert.match(res.text, /<entry>[\s\S]*<id>https:\/\/sidefx\.example\/changelog#[\w-]+<\/id>/);
  // Embedded markup is double-escaped inside type="html" content.
  assert.match(res.text, /<content type="html">&lt;p&gt;/);
  assert.doesNotMatch(res.text.replace(/<\/?(feed|entry|title|subtitle|link|id|updated|author|name|summary|content|category)\b[^>]*>/g, ''), /<[a-z]/);
});

test('changelogAtom escapes hostile entry fields', async () => {
  const { changelogAtom } = await import('../../src/lib/seo.js');
  const xml = changelogAtom('https://x.test', [{ slug: 'a"b', date: '2026-01-01', title: '<script>&', summary: "it's <b>", items: ['<i>'], tags: ['"t"'] }], { siteName: 'SideFX' });
  assert.match(xml, /<title>&lt;script&gt;&amp;<\/title>/);
  assert.match(xml, /term="&quot;t&quot;"/);
  assert.doesNotMatch(xml, /<script>|<b>|<i>/);
});

/* ------------------------------------------------------------ helpers */

test('stripPort / clientIp handle App Service X-Forwarded-For formats', () => {
  assert.equal(stripPort('203.0.113.5:54321'), '203.0.113.5');
  assert.equal(stripPort('[2001:db8::1]:443'), '2001:db8::1');
  assert.equal(stripPort('2001:db8::1'), '2001:db8::1');
  assert.equal(stripPort('::ffff:127.0.0.1'), '127.0.0.1');
  const req = /** @type {any} */ ({ headers: { 'x-forwarded-for': '6.6.6.6, 203.0.113.5:54321' }, socket: { remoteAddress: '10.0.0.1' } });
  assert.equal(clientIp(req, 1), '203.0.113.5'); // spoofed left-most entry ignored
  assert.equal(clientIp(req, 2), '6.6.6.6');
  assert.equal(clientIp(req, 0), '10.0.0.1');
  assert.equal(clientIp(/** @type {any} */ ({ headers: {}, socket: { remoteAddress: '::ffff:10.1.2.3' } }), 1), '10.1.2.3');
});

test('negotiateEncoding and etagMatches follow the HTTP rules', () => {
  // Pure function under test: the offered list is an input here, not the site policy.
  const offered = ['br', 'gzip'];
  assert.equal(negotiateEncoding('gzip, deflate, br', offered), 'br');
  assert.equal(negotiateEncoding('br;q=0, gzip', offered), 'gzip');
  assert.equal(negotiateEncoding('gzip, br', ['gzip', 'br']), 'gzip', 'server preference order wins');
  assert.equal(negotiateEncoding('identity', offered), null);
  assert.equal(negotiateEncoding('*', offered), 'br');
  assert.equal(negotiateEncoding('*;q=0', offered), null);
  assert.equal(negotiateEncoding(undefined, offered), null);
  assert.ok(etagMatches('W/"abc", "def"', '"def"'));
  assert.ok(etagMatches('*', 'W/"x"'));
  assert.ok(!etagMatches('"abc"', 'W/"abd"'));
});

test('rate limiter: fixed window, reset and bounded memory', () => {
  let t = 0;
  const rl = createRateLimiter({ max: 2, windowMs: 1000, maxKeys: 3, now: () => t });
  assert.equal(rl.hit('a').allowed, true);
  assert.equal(rl.hit('a').allowed, true);
  const third = rl.hit('a');
  assert.equal(third.allowed, false);
  assert.equal(third.retryAfterSeconds, 1);
  assert.equal(rl.isBlocked('a'), true);
  t = 1001;
  assert.equal(rl.isBlocked('a'), false);
  assert.equal(rl.hit('a').allowed, true);
  for (const k of ['b', 'c', 'd', 'e']) rl.hit(k);
  assert.ok(rl.size() <= 4);
});

test('config: defaults, App Service detection and validation', () => {
  const c = loadConfig({});
  assert.equal(c.port, 3000);
  assert.equal(c.isProduction, false);
  assert.equal(c.trustProxyHops, 0);
  assert.equal(c.formSecretGenerated, true);
  assert.equal(c.storage.tableName, 'leads');
  assert.equal(c.adminPassword, null);
  const azure = loadConfig({
    WEBSITE_SITE_NAME: 'sfx', NODE_ENV: 'production', PORT: '8080', SITE_URL: 'https://a.example/x',
    FORM_SECRET: 's'.repeat(32), AZURE_STORAGE_TABLE_ENDPOINT: 'https://acct.table.core.windows.net',
  });
  assert.equal(azure.trustProxyHops, 1);
  assert.equal(azure.port, 8080);
  assert.equal(azure.siteUrl, 'https://a.example');
  assert.equal(azure.logLevel, 'info');
  assert.equal(azure.storage.dataDir, path.resolve('/home/data'));
  assert.throws(() => loadConfig({ SITE_URL: 'not a url' }), /SITE_URL/);
  assert.throws(() => loadConfig({ LEADS_TABLE_NAME: 'bad-name' }), /LEADS_TABLE_NAME/);
});

test('dotenv parser handles quotes, comments and export', () => {
  const parsed = parseDotEnv('# c\nexport A=1\nB="two words"\nC=\'x#y\'\nD=val # trailing\n\nbad line\n');
  assert.deepEqual(parsed, { A: '1', B: 'two words', C: 'x#y', D: 'val' });
});

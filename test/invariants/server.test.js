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
import { negotiateEncoding, etagMatches } from '../../src/lib/http.js';
import { createRateLimiter } from '../../src/lib/rate-limit.js';
import { parseDotEnv } from '../../src/lib/dotenv.js';
import { assertContract } from '../helpers/contracts.js';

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

test('query parameters are passed to views (first value wins)', async (t) => {
  const app = await startApp(t);
  await app.request({ path: '/changelog?tag=Agents&tag=Core&x=1' });
  assert.deepEqual(app.views.last().ctx.query, { tag: 'Agents', x: '1' });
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
  assert.equal(res.headers['cache-control'], 'no-store');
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

test('security headers are present on every response', async (t) => {
  const app = await startApp(t);
  for (const p of ['/', '/css/site.css', '/missing', '/healthz', '/robots.txt']) {
    const res = await app.request({ path: p });
    const csp = res.headers['content-security-policy'] ?? '';
    assert.match(csp, /default-src 'self'/, p);
    assert.match(csp, /frame-ancestors 'none'/, p);
    assert.match(csp, /object-src 'none'/, p);
    assert.doesNotMatch(csp, /unsafe-inline/, p);
    assert.equal(res.headers['x-content-type-options'], 'nosniff', p);
    assert.equal(res.headers['referrer-policy'], 'strict-origin-when-cross-origin', p);
    assert.equal(res.headers['x-frame-options'], 'DENY', p);
    assert.match(res.headers['permissions-policy'] ?? '', /camera=\(\).*browsing-topics=\(\)/, p);
    assert.equal(res.headers['cross-origin-opener-policy'], 'same-origin', p);
    assert.equal(res.headers['cross-origin-resource-policy'], 'same-origin', p);
    assert.equal(res.headers['x-powered-by'], undefined, p);
  }
});

test('HSTS only over HTTPS (or in production) and upgrade-insecure-requests only in production', async (t) => {
  const dev = await startApp(t);
  assert.equal((await dev.request({ path: '/' })).headers['strict-transport-security'], undefined);
  const https = await dev.request({ path: '/', headers: { 'X-Forwarded-Proto': 'https' } });
  assert.equal(https.headers['strict-transport-security'], 'max-age=31536000');
  assert.doesNotMatch(https.headers['content-security-policy'] ?? '', /upgrade-insecure-requests/);

  // Production requires these settings (contracts/env.schema.json).
  const prod = await startApp(t, {
    env: { NODE_ENV: 'production', FORM_SECRET: 'p'.repeat(32), SITE_URL: 'https://sidefx.test', AZURE_STORAGE_TABLE_ENDPOINT: 'https://acct.table.core.windows.net' },
  });
  const res = await prod.request({ path: '/' });
  assert.equal(res.headers['strict-transport-security'], 'max-age=31536000');
  assert.match(res.headers['content-security-policy'] ?? '', /upgrade-insecure-requests/);
});

/* -------------------------------------------------------------- html */

test('HTML is compressed when accepted, with ETag/304 and no-cache', async (t) => {
  const app = await startApp(t);
  const plain = await app.request({ path: '/about' });
  assert.equal(plain.headers['content-encoding'], undefined);
  assert.equal(plain.headers['cache-control'], 'no-cache');
  assert.match(plain.headers.vary ?? '', /Accept-Encoding/);
  assert.match(plain.headers.etag ?? '', /^W\/"/);

  const br = await app.request({ path: '/about', headers: { 'Accept-Encoding': 'gzip, br' } });
  assert.equal(br.headers['content-encoding'], 'br');
  assert.equal(zlib.brotliDecompressSync(br.body).toString(), plain.text);
  assert.equal(Number(br.headers['content-length']), br.body.length);

  const gz = await app.request({ path: '/about', headers: { 'Accept-Encoding': 'gzip, br;q=0' } });
  assert.equal(gz.headers['content-encoding'], 'gzip');
  assert.equal(zlib.gunzipSync(gz.body).toString(), plain.text);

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

  const versioned = await app.request({ path: url });
  assert.equal(versioned.status, 200);
  assert.equal(versioned.headers['content-type'], 'text/css; charset=utf-8');
  assert.equal(versioned.headers['cache-control'], 'public, max-age=31536000, immutable');

  const stale = await app.request({ path: '/css/site.css?v=deadbeef' });
  assert.equal(stale.headers['cache-control'], 'public, max-age=300');
  const unversioned = await app.request({ path: '/css/site.css' });
  assert.equal(unversioned.headers['cache-control'], 'public, max-age=300');

  const br = await app.request({ path: url, headers: { 'Accept-Encoding': 'br' } });
  assert.equal(br.headers['content-encoding'], 'br');
  assert.equal(zlib.brotliDecompressSync(br.body).toString(), versioned.text);
  const gz = await app.request({ path: url, headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(gz.headers['content-encoding'], 'gzip');

  const cached = await app.request({ path: url, headers: { 'If-None-Match': String(versioned.headers.etag) } });
  assert.equal(cached.status, 304);

  const png = await app.request({ path: '/img/og.png', headers: { 'Accept-Encoding': 'br, gzip' } });
  assert.equal(png.headers['content-type'], 'image/png');
  assert.equal(png.headers['content-encoding'], undefined);
  assert.equal((await app.request({ path: '/favicon.svg' })).headers['content-type'], 'image/svg+xml');
  assert.equal((await app.request({ path: '/js/site.js' })).headers['content-type'], 'text/javascript; charset=utf-8');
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
  assert.equal(res.headers['cache-control'], 'no-store');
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
  assert.equal(negotiateEncoding('gzip, deflate, br'), 'br');
  assert.equal(negotiateEncoding('br;q=0, gzip'), 'gzip');
  assert.equal(negotiateEncoding('identity'), null);
  assert.equal(negotiateEncoding('*'), 'br');
  assert.equal(negotiateEncoding('*;q=0'), null);
  assert.equal(negotiateEncoding(undefined), null);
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

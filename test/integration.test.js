// @ts-check
/**
 * End-to-end: the real server, the real views and the real /public assets, together.
 * Crawls every registered page, follows every internal link and asset, and runs both
 * lead forms through the real markup. Guards the seams between workstreams.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pages, outboundLinks, toptal } from '../src/content/site.js';
import { ViewNotFoundError } from '../src/app.js';
import { startApp, formBody, FORM_HEADERS } from './helpers/server-harness.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');

/** @param {string} key */
async function realView(key) {
  try {
    return await import(pathToFileURL(path.join(root, 'src', 'views', 'pages', `${key}.js`)).href);
  } catch (err) {
    if (/** @type {any} */ (err).code === 'ERR_MODULE_NOT_FOUND') throw new ViewNotFoundError(key);
    throw err;
  }
}

/** @param {import('node:test').TestContext} t */
const boot = (t) => startApp(t, { loadView: realView, publicDir });

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** @param {string} htmlText */
function internalRefs(htmlText) {
  const refs = new Set();
  for (const m of htmlText.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = decode(m[1]);
    if (url.startsWith('/') && !url.startsWith('//')) refs.add(url);
  }
  return refs;
}

test('every registered page renders cleanly through the real server', async (t) => {
  const app = await boot(t);
  const titles = new Set();
  for (const page of pages) {
    const res = await app.request({ path: page.path });
    assert.equal(res.status, 200, `${page.path} status`);
    assert.match(String(res.headers['content-type']), /text\/html/, `${page.path} content-type`);
    const body = res.text;
    assert.equal((body.match(/<h1[\s>]/g) ?? []).length, 1, `${page.path} has exactly one <h1>`);
    assert.doesNotMatch(body, /\sstyle="/, `${page.path} has no inline style attributes (CSP)`);
    assert.doesNotMatch(body, /<script(?![^>]*\ssrc=)[^>]*>/, `${page.path} has no inline scripts (CSP)`);
    // External URLs: only approved outbound <a> links (never resources).
    for (const m of body.matchAll(/<(\w+)\b[^>]*\s(?:href|src)="(https?:\/\/[^"]+)"/g)) {
      const [, tag, url] = m;
      if (url.startsWith(app.origin)) continue; // canonical / og:url point at the site itself
      assert.ok(tag === 'a' && outboundLinks.includes(decode(url)), `${page.path}: unexpected external ${tag} -> ${url}`);
    }
    const title = body.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title, `${page.path} has a <title>`);
    assert.ok(!titles.has(title), `${page.path} title is unique: ${title}`);
    titles.add(title);
    assert.match(String(res.headers['content-security-policy']), /default-src 'self'/);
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
  assert.equal(leads[0].type, 'getStarted');
  assert.equal(leads[0].email, 'ada@example.com');
  assert.equal(leads[0].teamSize, '11–50');
});

test('contact form: careers prefill renders the role and submits', async (t) => {
  const app = await boot(t);
  const careers = await app.request({ path: '/careers' });
  const applyHref = decode(careers.text.match(/href="(\/contact\?topic=careers&amp;role=[^"]+)"/)?.[1] ?? '');
  assert.ok(applyHref, 'careers page links to a role-specific contact form');
  const role = new URLSearchParams(applyHref.split('?')[1]).get('role') ?? '';

  const form = await app.request({ path: applyHref });
  assert.equal(form.status, 200);
  assert.match(form.text, /Applying for:/);
  assert.match(form.text, new RegExp(`name="role"[^>]*value="${role}"|value="${role}"[^>]*name="role"`));
  const token = decode(form.text.match(/name="_token"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="_token"/)?.slice(1).find(Boolean) ?? '');

  const ok = await app.request({
    method: 'POST', path: '/contact', headers: FORM_HEADERS,
    body: formBody({ name: 'Grace Hopper', email: 'grace@example.com', company: 'Navy', topic: 'careers', role, message: 'Hello!', _token: token, website: '' }),
  });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.location, '/contact/thanks');
  const [lead] = await app.store.list({ type: 'contact', limit: 1 });
  assert.equal(lead.topic, 'careers');
  assert.equal(lead.role, role);
});

test('Toptal badge appears in the footer of every page, CSP-safe and opening in a new tab', async (t) => {
  const app = await boot(t);
  for (const page of pages) {
    const { text } = await app.request({ path: page.path });
    const badge = text.match(/<div class="tt-badge">[\s\S]*?<\/a>/)?.[0] ?? '';
    assert.ok(badge, `${page.path} renders the badge`);
    assert.ok(text.indexOf('class="tt-badge"') > text.indexOf('<footer'), `${page.path}: badge is inside the footer`);
    assert.match(badge, /TOP 3% TALENT/);
    assert.match(badge, /role="img" aria-label="Toptal"/);
    assert.ok(badge.includes(`href="${toptal.url}" target="_blank" rel="noopener"`), `${page.path}: profile link`);
    assert.match(badge, /opens in a new tab/, 'link announces the new tab to screen readers');
  }
  const css = (await app.request({ path: '/css/site.css' })).text;
  for (const cls of ['tt-badge', 'tt-hex', 'tt-face', 'tt-title', 'tt-rule', 'tt-vetted', 'tt-wordmark', 'tt-cta']) {
    assert.ok(css.includes(`.${cls}`), `site.css styles .${cls}`);
  }
  assert.doesNotMatch(css, /typekit|@import/i, 'no third-party font import');
});

test('unknown paths render the real 404 page', async (t) => {
  const app = await boot(t);
  const res = await app.request({ path: '/definitely-not-here' });
  assert.equal(res.status, 404);
  assert.match(res.text, /<h1[\s>]/);
  assert.match(res.text, /href="\/"/);
});

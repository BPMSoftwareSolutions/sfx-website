// @ts-check
/**
 * Structural, accessibility and privacy behavior that must hold on every page the server renders.
 * Generic over the crawl (test/helpers/real-app.js): no page, title or copy is named here.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pages } from '../../src/content/site.js';
import { renderAllPages, bootReal, formToken, ADMIN_PASSWORD } from '../helpers/real-app.js';
import { formBody, FORM_HEADERS } from '../helpers/server-harness.js';

/** @param {import('node:test').TestContext} t */
async function crawl(t) {
  const rendered = await renderAllPages(t);
  assert.ok(rendered.length >= pages.length);
  return rendered;
}

/** @param {string} html */
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);

test('every page has exactly one h1 and never skips heading levels', async (t) => {
  for (const page of await crawl(t)) {
    assert.equal((page.html.match(/<h1[\s>]/g) ?? []).length, 1, `${page.label}: exactly one <h1>`);
    const levels = [...page.html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    for (let i = 1; i < levels.length; i++) {
      assert.ok(levels[i] <= levels[i - 1] + 1, `${page.label}: heading h${levels[i - 1]} -> h${levels[i]} skips a level`);
    }
  }
});

test('ids are unique and every in-page anchor has a target', async (t) => {
  for (const page of await crawl(t)) {
    const all = ids(page.html);
    const dupes = all.filter((id, i) => all.indexOf(id) !== i);
    assert.deepEqual(dupes, [], `${page.label}: duplicate ids`);
    const known = new Set(all);
    for (const m of page.html.matchAll(/\shref="#([^"]+)"/g)) assert.ok(known.has(m[1]), `${page.label}: #${m[1]} has no target`);
    for (const m of page.html.matchAll(/\saria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
      for (const ref of m[1].split(/\s+/)) assert.ok(known.has(ref), `${page.label}: aria reference ${ref} has no target`);
    }
  }
});

test('rendered markup never leaks template or JavaScript values', async (t) => {
  for (const page of await crawl(t)) {
    const text = page.html.replace(/<script\b[^>]*><\/script>/g, '');
    assert.doesNotMatch(text, /\$\{|\bundefined\b|\[object Object\]|\bNaN\b/, `${page.label}: leaked value`);
  }
});

test('registry pages have unique titles, a description, and canonical or noindex as declared', async (t) => {
  const app = await bootReal(t);
  const titles = new Map();
  for (const def of pages) {
    const { text } = await app.request({ path: def.path });
    const title = text.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title, `${def.path}: <title>`);
    assert.ok(!titles.has(title), `${def.path}: title also used by ${titles.get(title)}`);
    titles.set(title, def.path);
    assert.match(text, /<meta name="description" content="[^"]+">/, `${def.path}: meta description`);
    if (def.noindex) assert.match(text, /<meta name="robots" content="noindex/, `${def.path}: noindex`);
    else assert.match(text, /<link rel="canonical" href="[^"]+">/, `${def.path}: canonical`);
  }
});

test('error pages are never indexed', async (t) => {
  for (const page of await crawl(t)) {
    // 422/429/503 on a form page re-render that page with a notice; they are not error pages.
    if (page.status < 400 || /<form class="form" method="post"/.test(page.html)) continue;
    assert.match(page.html, /<meta name="robots" content="noindex/, `${page.label} (${page.status}) must be noindex`);
  }
});

test('links that open a new tab cannot reach back into the page', async (t) => {
  for (const page of await crawl(t)) {
    for (const m of page.html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
      assert.match(m[0], /\srel="[^"]*\bnoopener\b[^"]*"/, `${page.label}: ${m[0]}`);
    }
  }
});

test('public pages publish no email addresses', async (t) => {
  const app = await bootReal(t);
  for (const def of pages) {
    const { text } = await app.request({ path: def.path });
    assert.doesNotMatch(text.replace(/<script\b[^>]*><\/script>/g, ''), /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, `${def.path}: email address`);
  }
});

test('the site sets no cookies (the privacy policy promises this)', async (t) => {
  const app = await bootReal(t, { env: { ADMIN_PASSWORD } });
  /** @type {import('../helpers/server-harness.js').RequestOptions[]} */
  const requests = [...pages.map((p) => ({ path: p.path })), { path: '/missing' }, { path: '/healthz' }, { path: '/sitemap.xml' }, { path: '/css/site.css' }];
  for (const r of requests) assert.equal((await app.request(r)).headers['set-cookie'], undefined, `${r.path} sets a cookie`);
  for (const p of pages.filter((d) => d.form)) {
    const token = formToken((await app.request({ path: p.path })).text);
    const res = await app.request({ method: 'POST', path: p.path, headers: FORM_HEADERS, body: formBody({ _token: token }) });
    assert.equal(res.headers['set-cookie'], undefined, `POST ${p.path} sets a cookie`);
  }
  const admin = await app.request({ path: '/admin', headers: { Authorization: `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}` } });
  assert.equal(admin.headers['set-cookie'], undefined, '/admin sets a cookie');
});

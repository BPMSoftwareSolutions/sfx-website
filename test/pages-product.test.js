// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { renderPage } from './helpers/ctx.js';
import { pages, outboundLinks } from '../src/content/site.js';
import { escapeHtml } from '../src/lib/html.js';
import { categories } from '../src/content/integrations.js';

const KEYS = ['product', 'intake', 'plan', 'agents', 'build', 'asks', 'insights', 'integrations'];
const KNOWN_PATHS = new Set(pages.map((p) => p.path));

/** Is an <a href> allowed by the site link policy? */
function linkAllowed(href) {
  if (outboundLinks.includes(href)) return true;
  if (href.startsWith('#')) return true;
  if (href === '/changelog.xml') return true;
  if (href.startsWith('/contact?')) return true;
  const path = href.split('#')[0];
  return KNOWN_PATHS.has(path);
}

for (const key of KEYS) {
  const page = pages.find((p) => p.key === key);

  test(`${key}: renders a complete, policy-compliant page`, async () => {
    assert.ok(page, `registry entry for ${key}`);
    const out = await renderPage(key, { path: page.path });

    assert.match(out, /^<!DOCTYPE html>/);
    assert.equal((out.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one <h1>');
    assert.ok(out.includes(`<title>${escapeHtml(page.title)} — SideFX</title>`), 'title from registry');
    assert.ok(out.includes('/css/product.css'), 'loads product.css');
    assert.doesNotMatch(out, /\sstyle=/, 'no inline style attributes');
    assert.equal((out.match(/<script\b[^>]*>/g) ?? []).filter((s) => !/\ssrc=/.test(s)).length, 0, 'no inline <script>');
    const withoutApproved = outboundLinks.reduce((s, url) => s.split(`href="${url}"`).join(''), out);
    assert.doesNotMatch(withoutApproved, /https?:\/\/(?!sidefx\.test)/, 'no external URLs beyond approved outbound links');
    assert.doesNotMatch(out, /\$\{|undefined|\[object Object\]/, 'no template leaks');
    assert.ok(out.includes('id="start"'), 'ends with the CTA band');

    const hrefs = [...out.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
    assert.ok(hrefs.length > 10, 'has navigation links');
    const bad = hrefs.filter((h) => !linkAllowed(h));
    assert.deepEqual(bad, [], 'all links resolve to known pages');

    // In-page anchors must point at an element on the page.
    for (const h of hrefs.filter((x) => x.startsWith('#') && x.length > 1)) {
      assert.ok(out.includes(`id="${h.slice(1)}"`), `anchor target ${h} exists`);
    }

    // Heading levels never skip downward (h1 → h3 without an h2, etc.).
    const levels = [...out.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    for (let i = 1; i < levels.length; i++) {
      assert.ok(levels[i] <= levels[i - 1] + 1, `heading order: h${levels[i - 1]} → h${levels[i]}`);
    }
  });
}

test('stage pages link to their neighbours and the hub links to every stage', async () => {
  const chain = ['/product', '/intake', '/plan', '/agents', '/build', '/method'];
  for (let i = 1; i < chain.length - 1; i++) {
    const key = chain[i].slice(1);
    const out = await renderPage(key, { path: chain[i] });
    assert.ok(out.includes(`href="${chain[i - 1]}"`), `${key} links back to ${chain[i - 1]}`);
    assert.ok(out.includes(`href="${chain[i + 1]}"`), `${key} links forward to ${chain[i + 1]}`);
    assert.ok(out.includes(`href="${chain[i]}" aria-current="step"`), `${key} marks itself as the current step`);
  }
  const hub = await renderPage('product', { path: '/product' });
  for (const p of ['/intake', '/plan', '/agents', '/build', '/asks', '/insights', '/integrations', '/changelog']) {
    assert.ok(hub.includes(`href="${p}"`), `hub links to ${p}`);
  }
});

test('integrations page renders every category and tile from content', async () => {
  const out = await renderPage('integrations', { path: '/integrations' });
  for (const cat of categories) {
    assert.ok(out.includes(`id="${cat.id}"`), `section for ${cat.id}`);
    for (const item of cat.items) assert.ok(out.includes(`<h3>${escapeHtml(item.name)}</h3>`), `tile ${item.name}`);
  }
  assert.ok(out.includes('href="/contact?topic=partnerships"'), 'request-an-integration CTA');
});

test('insights charts are inline SVG with labelled illustrative data', async () => {
  const out = await renderPage('insights', { path: '/insights' });
  assert.ok((out.match(/<svg class="p-viz"/g) ?? []).length >= 3, 'three charts');
  assert.match(out, /Illustrative data/);
  assert.doesNotMatch(out, /NaN/);
});

test('product.css exists and only defines p- prefixed classes', async () => {
  const url = new URL('../public/css/product.css', import.meta.url);
  assert.ok(existsSync(url));
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(url, 'utf8');
  const classes = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]);
  const shared = new Set(['mock', 'split-visual', 'card', 'split-copy', 'icon', 'av', 'fig', 'add', 'del', 'ok', 'warn', 'prog', 'pending', 'fail', 'done', 'active', 'current', 'next', 'prev', 'agent', 'system', 'people', 'agents', 'planned', 'grid', 'axis', 'axis-strong', 'dlabel', 'm1', 'm2', 'm3', 'm4']);
  const stray = [...new Set(classes.filter((c) => !c.startsWith('p-') && !c.startsWith('s-') && !c.startsWith('m-') && !shared.has(c)))];
  assert.deepEqual(stray, [], 'no unprefixed page-level selectors');
});

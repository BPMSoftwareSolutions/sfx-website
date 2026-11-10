// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderPage } from './helpers/ctx.js';
import { demoTabs } from '../src/content/demo.js';
import { outboundLinks } from '../src/content/site.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (/** @type {string} */ p) => readFileSync(root + p, 'utf8');
const css = read('public/css/site.css');
const js = read('public/js/site.js');
const ORIGIN = 'https://sidefx.test';

/** Static class names used in a source file: class="…" attributes (expression tokens dropped) + cx('…') literals. */
function classNamesIn(/** @type {string} */ source) {
  const names = new Set();
  for (const m of source.matchAll(/class="([^"]*)"/g)) {
    const staticPart = m[1].replace(/\S*\$\{[^}]*\}\S*/g, ' ');
    for (const n of staticPart.split(/\s+/)) if (/^[a-z][\w-]*$/i.test(n)) names.add(n);
  }
  for (const m of source.matchAll(/\bcx\(([^)]*)\)/g)) {
    for (const lit of m[1].matchAll(/'([\w\s-]+)'/g)) for (const n of lit[1].split(/\s+/)) if (n) names.add(n);
  }
  return names;
}

/** @param {string} htmlOut */
function assertCspSafeHtml(htmlOut) {
  assert.doesNotMatch(htmlOut, /\sstyle\s*=/i, 'no inline style attributes');
  assert.doesNotMatch(htmlOut, /<style[\s>]/i, 'no <style> blocks');
  assert.doesNotMatch(htmlOut, /<script(?![^>]*\bsrc=)[^>]*>/i, 'no inline <script>');
  assert.doesNotMatch(htmlOut, /\son[a-z]+\s*=/i, 'no inline event handlers');
  const urls = htmlOut.match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
  for (const u of urls) assert.ok(u.startsWith(ORIGIN) || outboundLinks.includes(u), `unexpected external URL in HTML: ${u}`);
}

test('home renders hero, system, agents, evidence, stats, quote and CTA', async () => {
  const out = await renderPage('home', { path: '/' });
  assert.match(out, /<title>SideFX — The product development system for teams and agents<\/title>/);
  assert.match(out, /Now with agent-native workflows/);
  assert.match(out, /system for teams and agents/);
  assert.match(out, /href="\/get-started">Start building/);
  assert.match(out, /href="\/product">See the system/);
  for (const id of ['system', 'agents', 'evidence', 'craft', 'customers', 'start']) assert.match(out, new RegExp(`id="${id}"`));
  for (const stage of ['/intake', '/plan', '/agents', '/build']) assert.match(out, new RegExp(`class="stage" href="${stage}"`));
  assert.match(out, /50k\+/);
  assert.match(out, /Staff Software Engineer, OpenAI/);
  assert.match(out, /sha256:9f2c…e41a/);
  assert.match(out, /href="\/method"/);
  assertCspSafeHtml(out);
});

test('home product preview is an accessible tab set with Inbox selected', async () => {
  const out = await renderPage('home', { path: '/' });
  assert.match(out, /role="tablist"/);
  const tabs = [...out.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => m[0]);
  assert.equal(tabs.length, demoTabs.length);
  assert.equal(tabs.filter((t) => t.includes('aria-selected="true"')).length, 1);
  assert.ok(tabs[0].includes('aria-selected="true"') && tabs[0].includes('tabindex="0"'));
  for (const t of tabs.slice(1)) assert.ok(t.includes('tabindex="-1"'));
  const panels = [...out.matchAll(/<div class="mock-panel"[^>]*>/g)].map((m) => m[0]);
  assert.equal(panels.length, demoTabs.length);
  assert.ok(!panels[0].includes('hidden'), 'first panel visible without JS');
  for (const p of panels.slice(1)) assert.ok(/\shidden(\s|>)/.test(p), 'other panels hidden');
  for (const t of demoTabs) {
    assert.match(out, new RegExp(`aria-controls="demo-panel-${t.id}"`));
    assert.match(out, new RegExp(`id="demo-panel-${t.id}"`));
  }
  // Original inbox rows are preserved.
  for (const id of ['SFX-8852', 'SFX-8841', 'SFX-8830', 'SFX-8819']) assert.match(out, new RegExp(id));
  assert.match(out, /drafted the PRD for offline mode/);
});

test('not-found page renders with status and recovery links', async () => {
  const out = await renderPage('not-found', { path: '/nope', status: 404 });
  assert.match(out, /<title>Page not found — SideFX<\/title>/);
  assert.match(out, /404/);
  assert.match(out, /drifted out of orbit/);
  assert.match(out, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(out, /href="\/"/);
  assert.match(out, /href="\/contact"/);
  assertCspSafeHtml(out);
});

test('error page renders with status', async () => {
  const out = await renderPage('error', { path: '/boom', status: 500 });
  assert.match(out, /<title>Something went wrong — SideFX<\/title>/);
  assert.match(out, /500/);
  assert.match(out, /noindex/);
  assertCspSafeHtml(out);
});

test('site.css is well-formed and covers every class used by shared views', () => {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const ch of stripped) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    assert.ok(depth >= 0, 'unbalanced closing brace');
  }
  assert.equal(depth, 0, 'balanced braces');

  const files = ['src/views/layout.js', 'src/views/components.js', 'src/views/pages/home.js', 'src/views/pages/not-found.js', 'src/views/pages/error.js'];
  const missing = [];
  for (const f of files) {
    for (const name of classNamesIn(read(f))) {
      const re = new RegExp(`\\.${name.replace(/[-]/g, '\\-')}(?![\\w-])`);
      if (!re.test(stripped)) missing.push(`${f}: .${name}`);
    }
  }
  assert.deepEqual(missing, [], `classes without CSS rules:\n${missing.join('\n')}`);
});

test('site.css defines the form, prose and admin classes other pages rely on', () => {
  const required = [
    'form-layout', 'form-aside', 'form', 'field', 'req', 'field-hint', 'field-error', 'has-error', 'error-summary',
    'form-notice', 'error', 'info', 'checkbox-field', 'form-actions', 'form-legal', 'hp', 'is-loading',
    'prose', 'admin', 'admin-filters', 'table-scroll', 'data-table',
    'muted', 'center', 'visually-hidden', 'tag-list', 'pill', 'badge', 'skip-link', 'reveal-ready', 'is-visible', 'is-open',
  ];
  for (const name of required) assert.match(css, new RegExp(`\\.${name}(?![\\w-])`), `.${name}`);
  assert.match(css, /\[data-reveal\]/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /button\.btn/);
});

test('static assets reference no external origins and use no inline-style escapes', () => {
  for (const [name, src] of [['site.css', css], ['site.js', js]]) {
    assert.doesNotMatch(src, /https?:\/\//, `${name} must not reference external URLs`);
    assert.doesNotMatch(src, /@import/, `${name} must not @import`);
  }
  assert.doesNotMatch(js, /\beval\(|new Function\(|innerHTML\s*=|setAttribute\(\s*['"]style['"]/, 'site.js stays CSP-safe');
  assert.doesNotMatch(js, /\.style\.(?!setProperty)/, 'only CSSOM setProperty is used for styles');
});

test('brand assets exist and are valid', () => {
  for (const f of ['public/favicon.svg', 'public/favicon.ico', 'public/apple-touch-icon.png', 'public/img/og.png', 'public/site.webmanifest']) {
    assert.ok(existsSync(root + f), `${f} exists`);
  }
  const png = readFileSync(root + 'public/img/og.png');
  assert.equal(png.readUInt32BE(0), 0x89504e47, 'og.png is a PNG');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  const touch = readFileSync(root + 'public/apple-touch-icon.png');
  assert.equal(touch.readUInt32BE(16), 180);
  const ico = readFileSync(root + 'public/favicon.ico');
  assert.equal(ico.readUInt16LE(2), 1, 'ico type');
  assert.equal(ico.readUInt16LE(4), 1, 'one image');
  const manifest = JSON.parse(read('public/site.webmanifest'));
  assert.equal(manifest.name, 'SideFX');
  assert.equal(manifest.theme_color, '#08090a');
});

// @ts-check
/**
 * Ring 0 behavior: the strict CSP (no inline style/script, nothing external) holds for every page the
 * server can produce, and for the static assets those pages load. Pages are discovered by crawling the
 * real app (test/helpers/real-app.js), never listed here.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { renderAllPages, PUBLIC_DIR } from '../helpers/real-app.js';
import { assertCspSafe } from '../helpers/csp.js';

test('every page the server can render is CSP-safe', async (t) => {
  const rendered = await renderAllPages(t);
  assert.ok(rendered.length > 0);
  for (const page of rendered) assertCspSafe(page.html, page.origin, `${page.label} (${page.status})`);
});

test('stylesheets and scripts load nothing external and need no unsafe CSP', () => {
  /** @param {string} dir @returns {string[]} */
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const assets = files(PUBLIC_DIR).filter((f) => /\.(css|js)$/.test(f));
  assert.ok(assets.length > 0);
  for (const file of assets) {
    const name = path.relative(PUBLIC_DIR, file);
    const src = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(src, /https?:\/\/|url\(\s*['"]?\/\//, `${name} must not reference external URLs`);
    assert.doesNotMatch(src, /@import/, `${name} must not @import`);
    if (file.endsWith('.js')) {
      assert.doesNotMatch(src, /\beval\(|new Function\(|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write/, `${name}: no string-to-code or HTML injection sinks`);
      assert.doesNotMatch(src, /setAttribute\(\s*['"](?:style|on[a-z]+)['"]/, `${name}: no inline style/handler attributes (CSP)`);
      assert.doesNotMatch(src, /\.style\.(?!setProperty|removeProperty)/, `${name}: styles only through CSSOM setProperty`);
    }
  }
});

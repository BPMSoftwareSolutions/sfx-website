// @ts-check
/**
 * One walk of a design's pages after its glyphs moved to data/glyphs.json: starts the design's own server on a spare port, opens its
 * review page and its prototype in Chrome, and reports what broke: errors (a module that failed to load among them), and every glyph
 * drawn that the sprite doesn't hold (an undefined role draws #i-undefined). Stops the server when done.
 *
 *   node designs/circuit-maintenance/scripts/glyph-walk.mjs <design> [<page>…]    pages default to index.html and prototype.html
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGNS, sprite as spriteOf } from './glyph-check.mjs';

const [name, ...pages] = process.argv.slice(2);
if (!name) { console.error('usage: node designs/circuit-maintenance/scripts/glyph-walk.mjs <design> [<page>…]'); process.exit(2); }
const sprite = await spriteOf();
const port = 47000 + Math.floor(Math.random() * 900);
const server = spawn(process.execPath, [path.join(DESIGNS, name, 'scripts/serve.mjs'), '--port', String(port)], { stdio: 'ignore' });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
try {
  let base = '';
  for (let i = 0; i < 60 && !base; i++) {
    await sleep(250);
    for (const b of [`http://127.0.0.1:${port}/designs/${name}/`, `http://127.0.0.1:${port}/`]) {
      try { if ((await fetch(`${b}prototype.html`)).ok) { base = b; break; } } catch { /* not up yet */ }
    }
  }
  if (!base) throw new Error(`${name}: its server never answered on ${port}`);
  const { launch } = await import(pathToFileURL(path.join(DESIGNS, 'sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
  const browser = await launch();
  try {
    for (const p of pages.length ? pages : ['index.html', 'prototype.html']) {
      const page = await browser.page({ width: 1440, height: 900, scripts: true });
      await page.goto(`${base}${p}`);
      // Wait for the page to draw (its bundle is put together on the first request), then a moment more.
      for (let i = 0; i < 40 && !(await page.evaluate(`document.querySelectorAll('use').length`)); i++) await page.sleep(500);
      await page.sleep(1500);
      const seen = JSON.parse(await page.evaluate(`JSON.stringify([...document.querySelectorAll('use')].map((u) => (u.getAttribute('href') ?? u.getAttribute('xlink:href') ?? '')).filter((h) => h.startsWith('#i-')).map((h) => h.slice(3)))`));
      const missing = [...new Set(seen.filter((/** @type {string} */ g) => !sprite.has(g)))];
      const errors = page.errors.map((/** @type {any} */ e) => String(e.text ?? e.message ?? e).slice(0, 200));
      bad += missing.length + errors.length;
      if (!seen.length) bad += 1;
      console.log(`${name}/${p}: ${seen.length} glyphs drawn${seen.length ? '' : ' (nothing drawn: ' + String(await page.evaluate(`document.body.innerText.slice(0, 160).replace(/\\s+/g, ' ')`)) + ')'}${missing.length ? `, not in the sprite: ${missing.join(' ')}` : ''}${errors.length ? `\n  errors:\n  ${errors.join('\n  ')}` : ''}`);
      await page.close();
    }
  } finally { await browser.close(); }
} finally { server.kill(); }
process.exit(bad ? 1 : 0);

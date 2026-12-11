// node designs/circuit-maintenance/scripts/drag.mjs [--url <page> | --at <address under circuit maintenance>] [--handle <selector>] [--by <pixels>]
//   Drags a panel's splitter handle the way a person does (the browser's own mouse: press, moves with the button held, release) and prints
//   the panel's size before and after, then reloads and prints it again, so a resize is seen working and kept. With no --url it starts
//   circuit maintenance's own server and opens --at (default: the sej scene at a step with the lens open); with --url it opens that page (any design's served page). The handle is the
//   first `.split-handle` unless --handle names one; --by is how far it moves (default 80). Exit 1 when the size didn't change or wasn't kept.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const arg = (/** @type {string} */ k, /** @type {string} */ d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const by = Number(arg('--by', '80')), sel = arg('--handle', '.split-handle');
let server = null, url = arg('--url', '');
if (!url) { const { start } = await import('./serve.mjs'); server = await start(0); url = server.url + arg('--at', 'prototype.html?scene=sej&play=0&at=14'); }
const browser = await launch();
let failed = false;
try {
  const page = await browser.page({ width: 1440, height: 900 });
  await page.goto(url);
  await page.until(`!!document.querySelector(${JSON.stringify(sel)})`, 20000);
  // The page may redraw and put its handles back; wait for one to stand before measuring.
  const box = async () => { await page.until(`!!document.querySelector(${JSON.stringify(sel)})`, 20000); return box1(); };
  const box1 = () => page.evaluate(`(() => { const h = document.querySelector(${JSON.stringify(sel)}); h.scrollIntoView({ block: "center" }); const p = h.parentElement.getBoundingClientRect(), r = h.getBoundingClientRect(); return JSON.stringify({ panel: h.dataset.panel, edge: [...h.classList].find((c) => c.startsWith('split-') && c !== 'split-handle'), w: Math.round(p.width), h: Math.round(p.height), x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`).then(JSON.parse);
  const a = await box();
  const across = a.edge === 'split-left' || a.edge === 'split-right';
  await page.mouse('mouseMoved', a.x, a.y);
  await page.mouse('mousePressed', a.x, a.y);
  for (let i = 1; i <= 8; i++) await page.mouse('mouseMoved', a.x + (across ? (by * i) / 8 : 0), a.y + (across ? 0 : (by * i) / 8), true);
  await page.mouse('mouseReleased', a.x + (across ? by : 0), a.y + (across ? 0 : by));
  const b = await box();
  await page.goto(url);
  await page.until(`!!document.querySelector(${JSON.stringify(sel)})`, 20000);
  const c = await box();
  const size = (/** @type {any} */ x) => (across ? x.w : x.h);
  console.log(`${a.panel} (${a.edge}): ${size(a)}px → dragged ${by}px → ${size(b)}px → after reload ${size(c)}px`);
  failed = size(b) === size(a) || size(c) !== size(b);
  console.log(failed ? '✗ the drag did not resize the panel, or the size was not kept' : '✓ dragged, resized and kept');
  if (page.errors.length) { console.log('page threw:', page.errors.join(' | ')); failed = true; }
} finally {
  await browser.close();
  await server?.close();
}
process.exit(failed ? 1 : 0);

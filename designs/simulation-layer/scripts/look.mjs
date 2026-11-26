// @ts-check
/**
 * A look at the simulation layer's pages as a person sees them: the pages, built when asked for by a server of the look's own on a free port of this
 * machine (scripts/serve.mjs, closed when the look ends), opened in headless Chrome, one full-page screenshot of each written to the folder named
 * (throwaway images, never the design's), each file printed with the page's title and theme and anything the page threw. A walk, not a check. Exit 1
 * when a page answers anything but 200 or throws. Chrome is the one named by CHROME (on the owner's Mac: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome").
 *
 *   node designs/simulation-layer/scripts/look.mjs <out-dir> [--paths "<path>,<path>"] [--theme light] [--width 1440] [--height 1000] [--webgl] [--wait <ms>]
 *
 *   --paths   addresses under the design's folder, comma-separated (runs/retail-settlement-sre?scenario=slow-partner&t=18:30); default: the review,
 *             the run at the review's situation, the run under the first scenario at 18:30, and each experiment
 *   --theme   the theme to draw in (data/layer.json pages themes)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadLayer } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const paths = option('--paths'), theme = option('--theme'), width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 1000);
// --tap "<x>,<y>[;<x>,<y>...]": on a page with a scene, tap its canvas at those shares of its width and height (as a person taps, no move between down
// and up), one after another until a card opens, and print what the card says.
const taps = (option('--tap') ?? '').split(';').filter(Boolean).map((p) => p.split(',').map(Number));
// --wait <ms>: how long a page plays before its shot (a scene that plays a run moves on as it plays).
const wait = Number(option('--wait') ?? 0);
// --webgl: draw with WebGL (on the CPU), as a browser draws a world in 3D; without it a scene falls back to Canvas.
const webgl = args.includes('--webgl');
if (webgl) args.splice(args.indexOf('--webgl'), 1);
const [out] = args;
if (!out) { console.error('usage: look.mjs <out-dir> [--paths "<path>,<path>"] [--theme light] [--width 1440] [--height 1000]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const L = loadLayer(), review = L.layer.review, scenario = Object.keys(L.models[L.bindings[review.binding].model].scenarios ?? {})[0];
const wanted = paths ? paths.split(',') : [
  '',
  `runs/${review.binding}?${review.situation}`,
  ...(scenario ? [`runs/${review.binding}?${review.situation}&scenario=${scenario}&t=18:30`] : []),
  ...Object.entries(/** @type {Record<string, any>} */ (L.experiments)).flatMap(([file, set]) => set.experiments.map((/** @type {any} */ x) => `experiments/${file}/${x.id}`)),
];
const server = await start(0);
const browser = await launch({ webgl });
let failed = false;
const base = new URL(server.url).pathname;
for (const [n, given] of wanted.entries()) {
  // A path under the design's folder, given with or without the folder's own address in front.
  const p = given.startsWith(base) ? given.slice(base.length) : given.replace(/^\//, '');
  const address = server.url + p + (theme ? `${p.includes('?') ? '&' : '?'}theme=${theme}` : '');
  const answer = await fetch(address);
  if (answer.status !== 200) { failed = true; console.log(`${address}\n  answered ${answer.status}, not 200`); continue; }
  // A full-page shot: the page is measured at the given size, then opened again at the height it needs (the pipe takes the viewport only).
  const probe = await browser.page({ width, height });
  await probe.goto(address);
  const tall = Math.min(16000, Math.max(height, Number(await probe.evaluate('document.documentElement.scrollHeight'))));
  await probe.close();
  const page = await browser.page({ width, height: tall });
  await page.goto(address);
  if (wait) await new Promise((done) => setTimeout(done, wait));
  for (const [fx, fy] of taps) {
    const said = await page.evaluate(`(async () => {
      const host = document.querySelector('[data-sl-host]');
      if (!host) return '';
      const b = host.getBoundingClientRect(), x = b.left + b.width * ${fx}, y = b.top + b.height * ${fy}, o = { bubbles: true, pointerId: 7, isPrimary: true, clientX: x, clientY: y, button: 0, pointerType: 'mouse' };
      host.dispatchEvent(new PointerEvent('pointerdown', o)); host.dispatchEvent(new PointerEvent('pointerup', o));
      await new Promise((done) => setTimeout(done, 300));
      const card = document.querySelector('[data-sl-card]');
      if (!card || card.hidden) return '';
      const open = [...card.querySelectorAll('[data-sl-part], [data-sl-model-card]')].find((s) => !s.hidden);
      return open ? open.innerText.replace(/\\s+/g, ' ').trim() : '';
    })()`);
    console.log(`  tap ${fx},${fy}: ${said || 'no card'}`);
    if (said) break;
  }
  const file = path.join(out, `${String(n + 1).padStart(2, '0')}-${(p || 'review').replace(/[^a-z0-9]+/gi, '_').slice(0, 60)}${theme ? `-${theme}` : ''}-${width}.png`);
  await page.screenshot(file);
  const state = await page.evaluate(`JSON.stringify({ title: document.title, theme: document.documentElement.getAttribute('data-theme'), tiles: document.querySelectorAll('.tile').length, charts: document.querySelectorAll('svg.ch').length })`);
  console.log(`${file}\n  ${state}`);
  if (page.errors.length) { failed = true; console.log(`  errors: ${page.errors.join(' | ')}`); }
  await page.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);

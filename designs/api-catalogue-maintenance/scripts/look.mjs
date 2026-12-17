// @ts-check
/**
 * A look at the API catalogue maintenance design as a person sees it: the design's server (on a free port, closed when the look ends), Chrome
 * (the repository's own pipe driver, headless, closed when the look ends) and screenshots, written to the folder named (throwaway images, never
 * the design's). Clicks and hovers use the browser's own mouse, never events fired at an element. Prints each file with what the page shows
 * then, and anything the page threw. A walk, not a check: the owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/api-catalogue-maintenance/scripts/look.mjs <out-dir> [--only review,screens,beats-<scene>,play-<scene>] [--theme dark|light|both] [--width 1440] [--height 900] [--settle 900]
 *
 *   review              the review page, top and each section
 *   screens             the free screens: the catalogue, a circuit chip hovered, a generation, a command, its circuit opened and tried, a tile hovered
 *   gcp                 Google Cloud: its overview, a class with its tiers' icons and one hovered, a Pod with a kernel language's logo hovered, the
 *                       cluster with a capability's emblem hovered, the data tier's Azure starting point hovered, the gateway's settings by their
 *                       logos, and the vault's storage editor with each choice's logo
 *   host                the catalogue's host row (GKE, Cloud Storage, the kernels' logos) hovered, its lens with a kernel hovered, the store's lens,
 *                       and the Engineering row
 *   panels              the catalogue's lens handle hovered, then raised by the arrow keys (no frozen panels)
 *   sql                 SQL: Object Explorer and the toolbar's databases by the SQL Server logo
 *   estimate            the estimate: today's bill, stage 5 at 10K users for four hours a day with a line hovered, Cloud SQL's terms at stage 6,
 *                       and the vault's change with its finding, repaired in the estimate
 *   beats-<scene>       every beat of a scene, paused at it (the state the scene leaves there)
 *   play-<scene>        the scene played by its player at speed, a shot every few seconds
 *
 *   --settle  how long a beat is left to settle before its shot, in ms (default 900; the chips' reveal restarts when a beat clicks)
 *   CHROME    the Chrome executable (default: the pipe driver's own search)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, start } from './serve.mjs';

const ROOT = path.resolve(DESIGN, '../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const only = option('--only')?.split(','), themeArg = option('--theme') ?? 'dark', width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900), settle = Number(option('--settle') ?? 900);
const out = args[0];
if (!out) { console.error('usage: node designs/api-catalogue-maintenance/scripts/look.mjs <out-dir> [--only review,screens,beats-<scene>,play-<scene>] [--theme dark|light|both]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg];
const story = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/story.json'), 'utf8'));
const beatsOf = (/** @type {string} */ id) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);

/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void>, screenshot: (f: string) => Promise<void>, errors: string[], close: () => Promise<void>, base: string, theme: string }} Page */

/** Where an element is on the screen. @param {Page} page @param {string} sel */
async function where(page, sel) {
  const at = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return ''; el.scrollIntoView?.({ block: 'nearest' }); const r = el.getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`);
  if (!at) throw new Error(`nothing at ${sel}`);
  return JSON.parse(at);
}
/** Click as a person does. @param {Page} page @param {string} sel */
async function click(page, sel) { const { x, y } = await where(page, sel); await page.mouse('mouseMoved', x, y); await page.mouse('mousePressed', x, y); await page.mouse('mouseReleased', x, y); }
/** Hover as a person does. @param {Page} page @param {string} sel */
async function hover(page, sel) { const { x, y } = await where(page, sel); await page.mouse('mouseMoved', x, y); }
const SEEN = `JSON.stringify({ crumbs: [...document.querySelectorAll('.crumbs .crumb')].map((e) => e.textContent.trim()).join(' › '), lens: document.querySelector('.lens-title h2')?.textContent ?? '', say: document.querySelector('.pl-say p')?.textContent?.slice(0, 90) ?? '', pop: !document.getElementById('pop')?.hidden ? document.getElementById('pop')?.textContent?.slice(0, 80) : '', overflow: document.documentElement.scrollWidth > innerWidth })`;
const ready = `!!document.querySelector('#app .canvas > svg') || !!document.querySelector('.rv h1')`;

/** @type {{ name: string, address: string, take: (page: Page, shot: (suffix?: string) => Promise<void>) => Promise<void> }[]} */
const LOOKS = [
  { name: 'review', address: '', async take(page, shot) {
    await page.sleep(1200);
    await shot('top');
    for (const sel of ['.cards', '.shots', '.parts', '.real']) { await page.evaluate(`document.querySelector('${sel}').scrollIntoView({ block: 'start' }); scrollBy(0, -70)`); await page.sleep(500); await shot(sel.slice(1)); }
  } },
  { name: 'screens', address: 'prototype.html', async take(page, shot) {
    await page.sleep(2600); await shot('catalogue');
    await hover(page, '[data-t="op:publish-host-capabilities"]'); await page.sleep(400); await shot('circuit-hover');
    await click(page, '[data-t="gen:20@52624341"]'); await page.sleep(900); await shot('withdrawn');
    await click(page, '[data-t="command:list-ontology-reviews"]'); await page.sleep(900); await shot('command');
    await hover(page, '[data-t="tile:calls"]'); await page.sleep(400); await shot('tile-hover');
    await click(page, '[data-t="act:open-circuit"]'); await page.sleep(1200); await shot('circuit');
    await click(page, '[data-t="act:try"]'); await page.sleep(2500); await shot('trying'); await page.sleep(6000); await shot('tried');
  } },
  { name: 'gcp', address: 'prototype.html?view=gcp', async take(page, shot) {
    await page.sleep(2600); await shot('overview');
    await click(page, '[data-t="class:A"]'); await page.sleep(900); await shot('class');
    await hover(page, '[data-t="ico:k-tiers:request"]'); await page.sleep(500); await shot('icon-hover');
    await click(page, '[data-t="ico:k-tiers:request"]'); await page.sleep(900); await shot('tier');
    await click(page, '[data-t="pod:request-1"]'); await page.sleep(900); await hover(page, '[data-t="ico:p-workers:python"]'); await page.sleep(500); await shot('pod-hover');
    await click(page, '[data-t="tier:cluster"]'); await page.sleep(900); await hover(page, '[data-t="ico:l-caps:plan-infrastructure"]'); await page.sleep(500); await shot('cap-hover');
    await page.goto(`${page.base}prototype.html?view=gcp&sel=tier:data&theme=${page.theme}`); await page.until(ready, 20000); await page.sleep(1600); await hover(page, '[data-t="ico:t-today:on"]'); await page.sleep(500); await shot('data-today');
    await page.goto(`${page.base}prototype.html?view=gcp&sel=tier:gateway&theme=${page.theme}`); await page.until(ready, 20000); await page.sleep(1600); await shot('gateway');
    await page.goto(`${page.base}prototype.html?view=gcp&sel=tier:vault&theme=${page.theme}`); await page.until(ready, 20000); await page.sleep(1600); await click(page, '[data-t="act:gcp-scale"]'); await page.sleep(900); await shot('vault-editor');
  } },
  { name: 'host', address: 'prototype.html', async take(page, shot) {
    await page.sleep(2600); await hover(page, '[data-t="host:host"]'); await page.sleep(500); await shot('host-row');
    await click(page, '[data-t="host:host"]'); await page.sleep(900); await hover(page, '[data-t="ico:h-kernels:node"]'); await page.sleep(500); await shot('kernels');
    await hover(page, '[data-t="area:sql"]'); await page.sleep(500); await shot('engineering');
    await page.goto(`${page.base}prototype.html?sel=host:store&theme=${page.theme}`); await page.until(ready, 20000); await page.sleep(1600); await shot('store');
  } },
  { name: 'estimate', address: 'prototype.html?view=estimate', async take(page, shot) {
    await page.sleep(2600); await shot('today');
    await click(page, '[data-t="est:basis:stage:5"]'); await page.sleep(500); await click(page, '[data-t="est:load:peak"]'); await page.sleep(500); await click(page, '[data-t="est:hours:4"]'); await page.sleep(900); await shot('stage-5');
    await hover(page, '[data-t="line:request-pods"]'); await page.sleep(500); await shot('line-hover');
    await click(page, '[data-t="est:basis:stage:6"]'); await page.sleep(700); await click(page, '[data-t="line:cloud-sql"]'); await page.sleep(900); await shot('cloud-sql');
    await page.goto(`${page.base}prototype.html?view=estimate&sel=tier:vault&theme=${page.theme}`); await page.until(ready, 20000); await page.sleep(1600);
    await click(page, '[data-t="what:vault:storage:filestore-zonal"]'); await page.sleep(900); await shot('vault-finding');
    await click(page, '[data-t="finding:key-race"]'); await page.sleep(900); await shot('vault-repaired');
  } },
  { name: 'panels', address: 'prototype.html', async take(page, shot) {
    // The lens handle hovered, then focused and raised by the arrow keys (the pipe driver moves the mouse with no button held, so it can't drag).
    await page.sleep(2600); const h = await where(page, '[data-panel="lens-catalogue"]'); await page.mouse('mouseMoved', h.x, h.y); await page.sleep(400); await shot('lens-handle');
    await page.evaluate(`document.querySelector('[data-panel="lens-catalogue"]').focus()`); for (let k = 0; k < 10; k += 1) { await page.key('keyDown', 'ArrowUp'); await page.key('keyUp', 'ArrowUp'); } await page.sleep(500); await shot('lens-raised');
  } },
  { name: 'sql', address: 'prototype.html?view=sql', async take(page, shot) {
    await page.sleep(2600); await shot('explorer');
  } },
  ...story.scenes.map((/** @type {string} */ id) => ({ name: `beats-${id}`, address: `prototype.html?scene=${id}&play=0&at=0`, async take(/** @type {Page} */ page, /** @type {any} */ shot) {
    const n = beatsOf(id).length;
    for (let k = 1; k <= n; k += 1) {
      await page.goto(`${page.base}prototype.html?scene=${id}&play=0&at=${k}&theme=${page.theme}`);
      await page.until(ready, 20000); await page.sleep(settle);
      await shot(String(k).padStart(2, '0'));
    }
  } })),
  ...story.scenes.map((/** @type {string} */ id) => ({ name: `play-${id}`, address: `prototype.html?scene=${id}`, async take(/** @type {Page} */ page, /** @type {any} */ shot) {
    await page.until(`!!document.querySelector('[data-pl="speed"]')`, 20000);
    await click(page, '[data-pl="speed"]'); await click(page, '[data-pl="speed"]');
    for (let i = 0; i < 60; i += 1) {
      await page.sleep(3000);
      await shot(String(i).padStart(2, '0'));
      if (await page.evaluate(`document.querySelector('.pl-say p')?.classList.contains('pl-end') && document.querySelector('[data-pl="play"]')?.getAttribute('aria-label') === ${JSON.stringify('Play')}`)) break;
    }
  } })),
];

const server = await start(0);
const browser = await launch();
let threw = false;
try {
  for (const look of LOOKS.filter((l) => !only || only.includes(l.name))) {
    for (const t of themes) {
      const page = /** @type {Page} */ (await browser.page({ width, height }));
      page.base = server.url;
      page.theme = t;
      const [file, query] = look.address.split('?');
      await page.goto(`${server.url}${file}?${query ? `${query}&` : ''}theme=${t}`);
      await page.until(ready, 20000);
      /** @param {string} [suffix] */
      const shot = async (suffix) => {
        const name = path.join(out, `${[look.name, suffix, t].filter(Boolean).join('-')}.png`);
        await page.screenshot(name);
        console.log(`${name}  ${await page.evaluate(SEEN)}`);
      };
      try { await look.take(page, shot); } catch (e) { threw = true; console.log(`${look.name} ${t}: ${/** @type {Error} */ (e).message}`); await shot('failed'); }
      if (page.errors.length) { threw = true; console.log(`${look.name} ${t} threw: ${page.errors.join(' | ')}`); }
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(threw ? 'A page threw.' : 'No page threw.');
process.exit(threw ? 1 : 0);

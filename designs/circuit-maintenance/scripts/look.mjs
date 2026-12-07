// @ts-check
/**
 * A look at the circuit maintenance design as a person sees it: the design's server (on a free port, closed when the look ends), Chrome (the
 * repository's own pipe driver, headless, closed when the look ends) and screenshots, written to the folder named (throwaway images, never the
 * design's). Clicks and hovers use the browser's own mouse, never events fired at an element. Prints each file with what the page shows then,
 * and anything the page threw. A walk, not a check: the owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/circuit-maintenance/scripts/look.mjs <out-dir> [--only review,workbench,play-troubleshoot,beats-compose,…] [--theme dark|light|both] [--width 1440] [--height 900]
 *     [--beats 24,33]          only these beats of a beats-<scene> look (counted from 1)
 *     [--down .xp-board,…]     after each beat's shot, each of these scrolled into view and shot too
 *     [--do 'click act:exp-panel;click pick:valuation']   after each beat loads, these clicks and hovers on parts (data-t), as a person makes them, before its shot
 *
 *   review              the review page, top and each section
 *   workbench           the free workbench: the estate, a chip hovered, a circuit opened by the mouse, a part, a tile hovered, the camera
 *   beats-<scene>       every beat of a scene, paused at it (the state the scene leaves there)
 *   play-<scene>        the scene played by its player at speed, a shot every few seconds
 *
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
const steps = (option('--do') ?? '').split(';').map((x) => x.trim()).filter(Boolean).map((x) => { const [verb, ...t] = x.split(' '); return { verb, t: t.join(' ') }; });
const beatsAt = option('--beats')?.split(',').map(Number), down = option('--down')?.split(',') ?? [];
const only = option('--only')?.split(','), themeArg = option('--theme') ?? 'dark', width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const out = args[0];
if (!out) { console.error('usage: node designs/circuit-maintenance/scripts/look.mjs <out-dir> [--only review,workbench,beats-<scene>,play-<scene>] [--theme dark|light|both]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg];
const story = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/story.json'), 'utf8'));
const beatsOf = (/** @type {string} */ id) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);

/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void>, screenshot: (f: string) => Promise<void>, errors: string[], close: () => Promise<void>, base: string, theme: string }} Page */

/** Where an element is on the screen. @param {Page} page @param {string} sel */
async function where(page, sel) {
  const at = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return ''; const r = el.getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`);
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
    await page.sleep(800);
    await shot('top');
    for (const sel of ['.cards', '.shots', '.parts', '.nexts']) { await page.evaluate(`document.querySelector('${sel}').scrollIntoView({ block: 'start' }); scrollBy(0, -70)`); await page.sleep(400); await shot(sel.slice(1)); }
  } },
  { name: 'workbench', address: 'prototype.html', async take(page, shot) {
    await page.sleep(2600); await shot('estate');
    await hover(page, '[data-t="chip:ask-model"] .chip-box'); await page.sleep(300); await shot('chip-hover');
    await click(page, '[data-t="chip:generate-executive-financial-report"] .chip-box'); await page.sleep(900); await shot('circuit');
    await click(page, '[data-t="operation:model"] .box'); await page.sleep(900); await shot('operation');
    await hover(page, '[data-t="tile:op-binding"]'); await page.sleep(300); await shot('tile-hover');
    await hover(page, '[data-t="provider:ask-model"] .box'); await page.sleep(300); await shot('part-hover');
    await click(page, '[data-t="top:run"]'); await page.sleep(300);
    await click(page, '[data-t="input:in-ticker"]'); await page.evaluate(`(() => { const el = document.querySelector('[data-t="input:in-ticker"]'); el.value = 'MSFT'; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click(page, '[data-t="run:go"]'); await page.sleep(2500); await shot('running'); await page.sleep(9000); await shot('ran');
  } },
  { name: 'mcp', address: 'prototype.html?view=mcp', async take(page, shot) {
    await page.sleep(2600); await shot('catalogue');
    await click(page, '[data-t="server:mcp-registry/io.github.cyanheads/nws-weather-mcp-server/remote-0"] .chip-box'); await page.sleep(900); await shot('server');
    await click(page, '[data-t="crumb:mcp"]'); await page.sleep(900);
    await click(page, '[data-t="tool:mcp-registry/com.datakoot/us-weather-forecast-alerts/remote-0#geocode"] .pip-box'); await page.sleep(900); await shot('tool');
    await click(page, '[data-t="crumb:mcp"]'); await page.sleep(900);
    await click(page, '[data-t="entry:call-mcp-tool"]'); await page.sleep(900); await shot('entry');
    await click(page, '[data-t="crumb:mcp"]'); await page.sleep(900);
    await click(page, '[data-t="model:objective-selection"] .chip-box'); await page.sleep(900);
    await click(page, '[data-t="input:objective"]'); await page.evaluate(`(() => { const el = document.querySelector('[data-t="input:objective"]'); el.value = 'weather forecast for Washington, DC'; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await page.sleep(900); await shot('try');
    await hover(page, '[data-t="tile:md-servers"]'); await page.sleep(300); await shot('tile-hover');
  } },
  ...story.scenes.map((/** @type {string} */ id) => ({ name: `beats-${id}`, address: `prototype.html?scene=${id}&play=0&at=0`, async take(/** @type {Page} */ page, /** @type {any} */ shot) {
    const n = beatsOf(id).length;
    for (let k = 1; k <= n; k += 1) {
      if (beatsAt && !beatsAt.includes(k)) continue;
      await page.goto(`${page.base}prototype.html?scene=${id}&play=0&at=${k}&theme=${page.theme}`);
      await page.until(ready, 20000); await page.sleep(900);
      for (const st of steps) { const sel = `[data-t=${JSON.stringify(st.t)}]`; await (st.verb === 'hover' ? hover(page, sel) : click(page, sel)); await page.sleep(900); }
      await shot(String(k).padStart(2, '0'));
      for (const [i, sel] of down.entries()) {
        if (!(await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.scrollIntoView({ block: 'start' }); return true; })()`))) continue;
        await page.sleep(500); await shot(`${String(k).padStart(2, '0')}-${i + 1}`);
      }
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

// @ts-check
/**
 * A look at the frontend kernel design as a person sees it: the design's server (on a free port, closed when the look ends, with the sibling
 * designs' servers it starts), Chrome (the repository's own pipe driver, headless, closed when the look ends) and screenshots, written to the
 * folder named (throwaway images, never the design's). Prints each file with what the page shows then: the screen, the file and the live frame, the
 * line said and what the dock lists. A walk, not a check: the owner's eye judges it. At a beat that works on a verification board, it measures
 * the board: whole in view and nothing on it cut off, since everything a verification needs stands on one screen (docs/sdlc.md). Exit 1 when a
 * page threw or such a board doesn't fit.
 *
 *   node designs/frontend-kernel/scripts/look.mjs <out-dir> [--only review,beats-navigation,play-playback-clock,…] [--theme dark|light|both]
 *     [--beats 4,9]     only these beats of a beats-<scene> look (counted from 1)
 *     [--width 1440] [--height 900]
 *     [--probe '<expression>']   printed after each shot, evaluated in the page (a layout measured, a value read)
 *
 *   review              the review page, top and its sections
 *   beats-<scene>       every beat of a scene, paused at it (the state the scene leaves there)
 *   play-<scene>        the scene played by its player at speed, a shot every few seconds, until it ends or the page throws
 *
 *   CHROME    the Chrome executable (default: the pipe driver's own search)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { start } from './serve.mjs';
import { DESIGN } from './compose.mjs';

const ROOT = path.resolve(DESIGN, '../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const beatsAt = option('--beats')?.split(',').map(Number), probe = option('--probe');
const only = option('--only')?.split(','), themeArg = option('--theme') ?? 'dark', width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const out = args[0];
if (!out) { console.error('usage: node designs/frontend-kernel/scripts/look.mjs <out-dir> [--only review,beats-<scene>,play-<scene>] [--theme dark|light|both]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg];
// Every scene the design keeps: those of the use cases, then any other (a scene that loads converted files).
const scenes = [...new Set([...JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/uses.json'), 'utf8')).uses.map((/** @type {any} */ u) => u.scene).filter(Boolean), ...fs.readdirSync(path.join(DESIGN, 'data/scenes')).map((f) => f.replace(/\.json$/, ''))])];
const beatsOf = (/** @type {string} */ id) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);

/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void>, screenshot: (f: string) => Promise<void>, errors: string[], close: () => Promise<void>, base: string, theme: string }} Page */

const SEEN = `JSON.stringify({
  screen: document.querySelector('.viewbar .seg-b.on')?.textContent ?? '',
  live: (() => { const f = document.querySelector('.fk-frame'); return f && !f.hidden && f.getAttribute('src') ? f.getAttribute('src') : ''; })(),
  step: document.querySelector('.pl-badge small')?.textContent ?? '',
  say: document.querySelector('.pl-say p')?.textContent?.slice(0, 90) ?? '',
  dock: [...document.querySelectorAll('.fk-dock [data-t]')].map((e) => e.getAttribute('data-t')).filter((t) => /^(need|approve)/.test(t)).join(' '),
  overflow: document.documentElement.scrollWidth > innerWidth })`;
// A beat that works on a verification board: the board whole in the page's view, and no pane or block on it cut off.
const FIT = (/** @type {string[]} */ ts) => `(() => {
  const on = ${JSON.stringify(ts)}.some((t) => document.querySelector('[data-t="' + CSS.escape(t) + '"]')?.closest('.fk-board'));
  const b = on && document.querySelector('.fk-board');
  if (!b) return null;
  const r = b.getBoundingClientRect(), pg = b.closest('.fk-page').getBoundingClientRect();
  const cut = [...b.querySelectorAll('.fk-bp, pre')].filter((x) => x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1).map((x) => x.style.gridArea || x.className);
  return { whole: r.top >= pg.top - 1 && r.bottom <= pg.bottom + 1, cut };
})()`;
const ready = `!!document.querySelector('#fk .viewbar') || !!document.querySelector('#review h1')`;

/** @type {{ name: string, address: string, take: (page: Page, shot: (suffix?: string) => Promise<void>) => Promise<void> }[]} */
const LOOKS = [
  { name: 'review', address: '', async take(page, shot) {
    await page.sleep(800); await shot('top');
    const n = await page.evaluate(`document.querySelectorAll('#review h2').length`);
    for (let i = 0; i < n; i += 1) { await page.evaluate(`document.querySelectorAll('#review h2')[${i}].scrollIntoView({ block: 'start' }); scrollBy(0, -40)`); await page.sleep(400); await shot(`s${i + 1}`); }
  } },
  ...scenes.map((/** @type {string} */ id) => ({ name: `beats-${id}`, address: `prototype.html?scene=${id}&play=0&at=0`, async take(/** @type {Page} */ page, /** @type {any} */ shot) {
    const n = beatsOf(id).length;
    for (let k = 1; k <= n; k += 1) {
      if (beatsAt && !beatsAt.includes(k)) continue;
      await page.goto(`${page.base}prototype.html?scene=${id}&play=0&at=${k}&theme=${page.theme}`);
      await page.until(ready, 20000); await page.sleep(3500);
      await shot(String(k).padStart(2, '0'));
      const ts = beatsOf(id)[k - 1].do.map((/** @type {any} */ a) => a.click ?? a.hover ?? a.type).filter(Boolean);
      const fit = await page.evaluate(FIT(ts));
      if (fit) { console.log(`  board: ${JSON.stringify(fit)}`); if (!fit.whole || fit.cut.length) unfit = true; }
    }
  } })),
  ...scenes.map((/** @type {string} */ id) => ({ name: `play-${id}`, address: `prototype.html?scene=${id}`, async take(/** @type {Page} */ page, /** @type {any} */ shot) {
    await page.until(`!!document.querySelector('[data-pl="speed"]')`, 20000);
    for (const _ of [0, 1]) await page.evaluate(`document.querySelector('[data-pl="speed"]').click()`);
    for (let i = 0; i < 80; i += 1) {
      await page.sleep(3000);
      await shot(String(i).padStart(2, '0'));
      if (page.errors.length || await page.evaluate(`!!document.querySelector('.pl-say p.pl-end')`)) break;
    }
  } })),
];

const server = await start(0);
const browser = await launch();
let threw = false, unfit = false;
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
        if (probe) console.log(`  probe: ${JSON.stringify(await page.evaluate(probe))}`);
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
if (unfit) console.log('A verification board doesn\'t fit its view.');
process.exit(threw || unfit ? 1 : 0);

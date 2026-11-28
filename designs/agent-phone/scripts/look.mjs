// @ts-check
/**
 * A look at the agent phone design as a person sees it: the design's server (on a free port, closed when the look ends), Chrome (the repository's
 * own pipe driver, headless, closed when the look ends) and a screenshot of each page and state, written to the folder named (throwaway images, never
 * the design's). Taps use the browser's own mouse, never events fired at an element. Prints each file with what the page shows then, and anything
 * the page threw. A walk, not a check: the owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/agent-phone/scripts/look.mjs <out-dir> [--only review,kinds,scenes,walk,text,phone] [--theme light|dark|both] [--width 1440] [--height 900]
 *
 *   CHROME    the Chrome executable (default: Google Chrome in /Applications on a Mac)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, start } from './serve.mjs';

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!process.env.CHROME && fs.existsSync(MAC)) process.env.CHROME = MAC;
const ROOT = path.resolve(DESIGN, '../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const only = option('--only')?.split(','), themeArg = option('--theme') ?? 'light', width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const out = args[0];
if (!out) { console.error('usage: node designs/agent-phone/scripts/look.mjs <out-dir> [--only review,kinds,scenes,walk,text,phone] [--theme light|dark|both] [--width 1440] [--height 900]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const themes = themeArg === 'both' ? ['light', 'dark'] : [themeArg];
const scenes = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/story.json'), 'utf8')).scenes;

/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void>, screenshot: (f: string) => Promise<void>, errors: string[], close: () => Promise<void> }} Page */

/** Tap an element as a person does: move onto it, press, release. @param {Page} page @param {string} sel */
async function tap(page, sel) {
  const at = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return ''; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`);
  if (!at) throw new Error(`nothing to tap at ${sel}`);
  const { x, y } = JSON.parse(at);
  await page.mouse('mouseMoved', x, y);
  await page.mouse('mousePressed', x, y);
  await page.mouse('mouseReleased', x, y);
}
/** Wait until the prototype says it is the person's turn, or the scene has ended. @param {Page} page */
const turn = (page, ms = 30000) => page.until(`/is-(waiting|ended)/.test(document.querySelector('.ap-say')?.className ?? '')`, ms);
const SEEN = `JSON.stringify({ say: document.querySelector('.ap-say')?.textContent ?? '', cue: document.querySelector('.is-cue')?.textContent?.trim() ?? '', replies: document.querySelectorAll('.ap-device .ap-card').length, overflow: document.documentElement.scrollWidth > innerWidth })`;

/** @type {{ name: string, w?: number, h?: number, address: string, take: (page: Page, shot: (suffix?: string) => Promise<void>) => Promise<void> }[]} */
const LOOKS = [
  { name: 'review', address: '', async take(page, shot) {
    await shot('top');
    for (const id of scenes) { await page.evaluate(`document.getElementById('scene-${id}').scrollIntoView({ block: 'start' })`); await page.sleep(250); await shot(id); }
  } },
  { name: 'kinds', address: '', async take(page, shot) {
    const n = await page.evaluate(`document.querySelectorAll('.ap-tile').length`);
    for (let i = 0; i < n; i += 3) { await page.evaluate(`document.querySelectorAll('.ap-tile')[${i}].scrollIntoView({ block: 'start' })`); await page.sleep(200); await shot(String(i + 1)); }
  } },
  ...scenes.map((/** @type {string} */ id) => ({ name: `scenes-${id}`, address: `prototype.html?scene=${id}&play=0&at=`, async take(/** @type {Page} */ page, /** @type {any} */ shot) {
    const review = await page.evaluate(`fetch('data/scenes/${id}.json').then((r) => r.json()).then((s) => s.review)`);
    await page.goto(`${page.base}prototype.html?scene=${id}&play=0&at=${review}&theme=${page.theme}`);
    await page.until(`!!document.querySelector('.ap-device .ap-screen')`);
    await page.sleep(700);
    await shot();
  } })),
  { name: 'walk-renewals', address: 'prototype.html?scene=renewals&at=sheet', async take(page, shot) {
    await turn(page); await page.sleep(300); await shot('cued');
    await tap(page, '.is-cue'); await page.sleep(500); await shot('sorted');
    await tap(page, '[data-block="q3"] [data-action="open"]'); await page.sleep(600); await shot('open');
    await tap(page, '.ap-full-head .ap-btn'); await page.sleep(400);
    await turn(page); await page.sleep(600);
    await tap(page, '[data-action="pick"][data-option="maya"]'); await page.sleep(400); await shot('bars');
  } },
  { name: 'walk-vendor', address: 'prototype.html?scene=vendor&at=check', async take(page, shot) {
    await turn(page); await shot('cued');
    await tap(page, '.is-cue'); await page.sleep(2600); await shot('asked');
    await turn(page); await page.sleep(300); await shot('pay-cued');
    await tap(page, '.is-cue'); await page.sleep(1600); await shot('paid');
    await turn(page); await page.sleep(400); await shot('end');
  } },
  { name: 'walk-call', address: 'prototype.html?scene=call', async take(page, shot) {
    await page.sleep(6500); await shot('talking');
    await turn(page); await shot('cued');
    await tap(page, '.is-cue'); await turn(page); await page.sleep(400); await shot('ended');
    await tap(page, '.is-cue'); await page.sleep(500); await shot('shared');
  } },
  { name: 'walk-dinner', address: 'prototype.html?scene=dinner&at=voted', async take(page, shot) {
    await turn(page); await shot('cued');
    await tap(page, '[data-action="vote"][data-option="dec-5"]'); await turn(page); await page.sleep(500); await shot('booked');
    await tap(page, '.is-cue'); await turn(page); await page.sleep(500); await shot('going');
  } },
  { name: 'walk-route', address: 'prototype.html?scene=route&at=way', async take(page, shot) {
    await turn(page); await page.sleep(1500); await shot('cued');
    await tap(page, '[data-action="remind"]'); await page.sleep(200);
    await tap(page, '.is-cue'); await turn(page); await page.sleep(600); await shot('sharing');
  } },
  { name: 'text', address: 'prototype.html?scene=vendor&text=1&play=0&at=approved', async take(page, shot) { await shot('vendor'); } },
  { name: 'phone', w: 390, h: 844, address: '', async take(page, shot) {
    await shot('review');
    await page.goto(`${page.base}prototype.html?scene=vendor&play=0&at=check&theme=${page.theme}`);
    await page.until(`!!document.querySelector('.ap-device .ap-screen')`); await page.sleep(600);
    await shot('prototype');
  } },
];

const server = await start(0);
const browser = await launch();
let threw = false;
try {
  for (const look of LOOKS.filter((l) => !only || only.some((o) => l.name === o || l.name.startsWith(`${o}-`)))) {
    for (const t of themes) {
      const w = look.w ?? width, ht = look.h ?? height;
      const page = /** @type {Page & {base: string, theme: string}} */ (await browser.page({ width: w, height: ht }));
      page.base = server.url;
      page.theme = t;
      const [file, query] = look.address.split('?');
      await page.goto(`${server.url}${file}?${query ? `${query}&` : ''}theme=${t}`);
      await page.until(`!!document.querySelector('.ap-device .ap-screen')`, 20000);
      await page.sleep(500);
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

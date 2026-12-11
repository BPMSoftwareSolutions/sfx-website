// @ts-check
/**
 * A look at the run analysis design as a person sees it: the design's server (on a free port, closed when the look ends), Chrome (the
 * repository's own pipe driver, headless, closed when the look ends) and screenshots at 1600 × 1000, written to the folder named (throwaway
 * images, never the design's). Clicks use the browser's own mouse, never events fired at an element. Prints each file with what the page
 * shows, and anything the page threw. A walk, not a check: the owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/run-analysis/scripts/look.mjs <out-dir> [--only explorer,run,…] [--theme dark|light|both] [--width 1600] [--height 1000]
 *     [--do 'click grain:requests;type input:search:t1=d58e2b30;key F5']   after the look loads, these as a person does them, a shot after each;
 *                                                                             scroll <css selector> brings that part to the top;
 *                                                                             hover <css selector> rests the mouse on it; press <css selector> clicks it (a handle takes the focus);
 *                                                                             key presses a key with the browser's own keyboard, where the focus is
 *
 *   review      the review page
 *   explorer    All history, as the workspace opens
 *   run         run d58e2b30 (R104) on its circuit, a part picked
 *   live        the report OV3 is still running, followed live
 *   sql         a query tab with the required join, executed
 *   claim       the claim about R104, checked
 *   session     the authoring agent's session, a round opened
 *   newrun      a fork of R103, submitted with its response lost
 *   beats-<id>  every beat of a scene, paused at it, the beat's last target scrolled into view as the player scrolls it
 *               (--at 4,8 shoots only those beats)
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
const atBeats = option('--at')?.split(',').map(Number);
const only = option('--only')?.split(','), themeArg = option('--theme') ?? 'dark', width = Number(option('--width') ?? 1600), height = Number(option('--height') ?? 1000);
const out = args[0];
if (!out) { console.error('usage: node designs/run-analysis/scripts/look.mjs <out-dir> [--only explorer,run,…] [--theme dark|light|both]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg];
const doc = (/** @type {any} */ d) => `prototype.html?doc=${encodeURIComponent(JSON.stringify(d))}`;
const R104 = 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14', R103 = 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93', LIVE = 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63';

/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void>, key?: (k: string) => Promise<void>, screenshot: (f: string) => Promise<void>, errors: string[], close: () => Promise<void>, base: string, theme: string }} Page */

/** Where an element is on the screen. @param {Page} page @param {string} sel */
async function where(page, sel) {
  const at = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return ''; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return JSON.stringify({ x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }); })()`);
  if (!at) throw new Error(`nothing at ${sel}`);
  return JSON.parse(at);
}
/** Click as a person does. @param {Page} page @param {string} t a part's name (data-t) */
async function click(page, t) { const { x, y } = await where(page, `[data-t=${JSON.stringify(t)}]`); await page.mouse('mouseMoved', x, y); await page.mouse('mousePressed', x, y); await page.mouse('mouseReleased', x, y); await page.sleep(500); }
/** Type into a field: its value set and its input sent, as a keystroke's is. @param {Page} page @param {string} spec name=value */
async function type(page, spec) {
  const [t, ...v] = spec.split('=');
  await click(page, t);
  await page.evaluate(`(() => { const el = document.querySelector('[data-t=${JSON.stringify(t)}]'); el.value = ${JSON.stringify(v.join('='))}; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await page.sleep(300);
}
const SEEN = `JSON.stringify({ tabs: [...document.querySelectorAll('.tab-t')].map((e) => e.textContent).join(' | '), status: document.querySelector('.status')?.textContent?.replace(/\\s+/g, ' ').trim().slice(0, 160), overflow: document.documentElement.scrollWidth > innerWidth })`;
const ready = `!!document.querySelector('.ra .status') || !!document.querySelector('.rv h1')`;

/** @type {{ name: string, address: string, take: (page: Page, shot: (suffix?: string) => Promise<void>) => Promise<void> }[]} */
const LOOKS = [
  { name: 'review', address: 'index.html', async take(page, shot) { await page.sleep(600); await shot(); } },
  { name: 'explorer', address: 'prototype.html', async take(page, shot) { await page.sleep(600); await shot(); } },
  { name: 'run', address: doc({ kind: 'run', run: R104 }), async take(page, shot) { await page.sleep(800); await shot(); await click(page, 'operation:scrape-balance-sheet'); await shot('part'); } },
  { name: 'live', address: doc({ kind: 'run', run: LIVE }), async take(page, shot) { await page.sleep(800); await shot(); await page.sleep(6000); await shot('later'); } },
  { name: 'sql', address: 'prototype.html', async take(page, shot) { await click(page, 'new'); await click(page, 'new:sql'); await page.evaluate(`document.querySelector('[data-cmd-select="snippet"]').value = 'join'; document.querySelector('[data-cmd-select="snippet"]').dispatchEvent(new Event('change', { bubbles: true }))`); await page.sleep(300); await click(page, 'cmd:execute'); await shot(); } },
  { name: 'claim', address: doc({ kind: 'claim' }), async take(page, shot) { await page.sleep(500); await shot(); await click(page, 'pick:c0a1e5d2-7b3f-4e68-9a14-2c5d8f0b6e73'); await shot('checked'); } },
  { name: 'session', address: doc({ kind: 'session', session: 'assess-dividend-safety' }), async take(page, shot) { await page.sleep(500); await shot(); await click(page, 'round:3'); await shot('round'); } },
  { name: 'newrun', address: doc({ kind: 'newrun', source: R103 }), async take(page, shot) { await page.sleep(500); await shot(); await click(page, 'nr:lose'); await click(page, 'nr:submit'); await shot('lost'); await click(page, 'nr:recover'); await shot('recovered'); } },
];
for (const f of fs.existsSync(path.join(DESIGN, 'data/scenes')) ? fs.readdirSync(path.join(DESIGN, 'data/scenes')) : []) {
  const id = f.replace(/\.json$/, '');
  const beats = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/scenes', f), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);
  LOOKS.push({ name: `beats-${id}`, address: '', async take(page, shot) {
    for (let k = 1; k <= beats.length; k += 1) {
      if (atBeats && !atBeats.includes(k)) continue;
      await page.goto(`${page.base}prototype.html?scene=${id}&play=0&at=${k}&theme=${page.theme}`); await page.until(ready, 20000); await page.sleep(700);
      // The beat's last target, brought into view the way the player brings it when it acts.
      const last = [...beats[k - 1].do].reverse().map((/** @type {any} */ a) => a.hover ?? a.click ?? a.type ?? a.select ?? a.choose).find(Boolean);
      if (last) { await page.evaluate(`document.querySelector('[data-t="' + CSS.escape(${JSON.stringify(last)}) + '"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })`); await page.sleep(200); }
      await shot(String(k).padStart(2, '0'));
    }
  } });
}

const server = await start(0);
const browser = await launch();
let threw = false;
try {
  for (const look of LOOKS.filter((l) => !only || only.includes(l.name))) {
    for (const t of themes) {
      const page = /** @type {Page} */ (await browser.page({ width, height }));
      page.base = server.url;
      page.theme = t;
      if (look.address) { const sep = look.address.includes('?') ? '&' : '?'; await page.goto(`${server.url}${look.address}${sep}theme=${t}`); await page.until(ready, 20000); }
      let n = 0;
      /** @param {string} [suffix] */
      const shot = async (suffix) => {
        const name = path.join(out, `${[look.name, suffix, t].filter(Boolean).join('-')}.png`);
        await page.screenshot(name);
        console.log(`${name}  ${await page.evaluate(SEEN)}`);
      };
      try {
        await look.take(page, shot);
        for (const s of steps) {
          if (s.verb === 'click') await click(page, s.t);
          else if (s.verb === 'type') await type(page, s.t);
          else if (s.verb === 'wait') await page.sleep(Number(s.t));
          else if (s.verb === 'key') { await page.key('keyDown', s.t); await page.key('keyUp', s.t); await page.sleep(300); }
          else if (s.verb === 'hover') { const { x, y } = await where(page, s.t); await page.mouse('mouseMoved', x, y); await page.sleep(300); }
          else if (s.verb === 'press') { const { x, y } = await where(page, s.t); await page.mouse('mouseMoved', x, y); await page.mouse('mousePressed', x, y); await page.mouse('mouseReleased', x, y); await page.sleep(300); }
          else if (s.verb === 'scroll') { await page.evaluate(`document.querySelector(${JSON.stringify(s.t)})?.scrollIntoView({ block: 'start' })`); await page.sleep(300); }
          await shot(`do${++n}`);
        }
      } catch (e) { threw = true; console.log(`${look.name} ${t}: ${/** @type {Error} */ (e).message}`); await shot('failed'); }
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

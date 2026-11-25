// @ts-check
/**
 * A look at the SRE coach design as a person sees it, for the person who changes it: both servers (serve.mjs, on free ports, closed when the look ends),
 * Chrome (the repository's own pipe driver, headless, closed when the look ends), and a screenshot of each page and state written to the folder named
 * (throwaway images, never the design's). The walk clicks through reach-90, turn 1, as a learner would: ask, read the answer, run the experiment, read the
 * explanation. The others open their address: reach-90 turn 4 explained, the limits session explained, the refused state, the review page and its runs.
 * Prints each file with what the page shows then, and anything the page threw (a console error or an uncaught exception). A walk, not a check: the
 * owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/sre-coach/scripts/look.mjs <out-dir> [--only walk,turn4,limits,refused,review] [--theme dark|light|both] [--width 1440] [--height 900]
 *
 *   --only    the looks to take, by name (default: all)
 *   --theme   the theme to take them in (default: Dark for each, and Light for the walk and the review page too)
 *   CHROME    the Chrome executable (default: Google Chrome in /Applications on a Mac)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, say } from './evaluate.mjs';
import { start } from './serve.mjs';

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!process.env.CHROME && fs.existsSync(MAC)) process.env.CHROME = MAC;
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const only = option('--only')?.split(','), theme = option('--theme'), width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const out = args[0];
if (!out) { console.error(say('lookUsage')); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

/** The frame of the dashboard has drawn what the page asked it to. */
const FRAMED = `(() => { const f = document.getElementById('sc-frame'); return !!f && f.dataset.loaded === f.dataset.src; })()`;
const has = (/** @type {string} */ id) => `!!document.getElementById(${JSON.stringify(id)})`;
/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void> }} Page */

/** @type {{ name: string, themes: string[], address: string, take: (page: Page, shot: (suffix?: string) => Promise<void>) => Promise<void> }[]} */
const LOOKS = [
  { name: 'walk', themes: ['dark', 'light'], address: 'prototype.html?session=reach-90', async take(page, shot) {
    await page.until(`${has('sc-ask')} && ${FRAMED}`, 30000);
    await page.evaluate(`document.querySelector('[data-act="ask"]').click()`);
    await page.until(has('answer-1'), 30000);
    await page.sleep(900);
    await shot('answer');
    await page.evaluate(`document.querySelector('[data-act="run"]').click()`);
    await page.until(has('explanation-1'), 40000);
    await page.until(FRAMED, 30000);
    await page.sleep(1200);
    await shot('explained');
  } },
  { name: 'turn4', themes: ['dark'], address: 'prototype.html?session=reach-90&turn=4&step=explained', async take(page, shot) {
    await page.until(`${has('explanation-4')} && ${FRAMED}`, 40000);
    await page.sleep(600);
    await shot();
  } },
  { name: 'limits', themes: ['dark'], address: 'prototype.html?session=limits&step=explained', async take(page, shot) {
    await page.until(`${has('explanation-1')} && ${FRAMED}`, 40000);
    await page.sleep(600);
    await shot();
  } },
  { name: 'refused', themes: ['dark'], address: 'prototype.html?state=refused', async take(page, shot) {
    await page.until(`!!document.querySelector('.sc-turn-state .sc-banner') && ${FRAMED}`, 30000);
    await page.sleep(400);
    await shot();
  } },
  { name: 'review', themes: ['dark', 'light'], address: 'index.html', async take(page, shot) {
    await page.until(has('coach'), 30000);
    await page.sleep(400);
    await shot();
    await page.evaluate(`document.getElementById('runs').scrollIntoView()`);
    await page.sleep(300);
    await shot('runs');
  } },
];

const server = await start({ port: 0 });
const browser = await launch({ webgl: true });
let threw = false;
try {
  for (const look of LOOKS.filter((l) => !only || only.includes(l.name))) {
    for (const t of theme && theme !== 'both' ? [theme] : look.themes) {
      const page = await browser.page({ width, height });
      const address = `${server.url}${look.address}${look.address.includes('?') ? '&' : '?'}theme=${t}`;
      await page.goto(address);
      /** @param {string} [suffix] */
      const shot = async (suffix) => {
        const file = path.join(out, `${[look.name, suffix, t].filter(Boolean).join('-')}-${width}x${height}.png`);
        await page.screenshot(file);
        const seen = await page.evaluate(`JSON.stringify({ title: document.title, theme: document.documentElement.getAttribute('data-theme'), cards: document.querySelectorAll('.sc-card').length, panelTop: Math.round((document.getElementById('sc-panel') || {}).scrollTop || 0) })`);
        console.log(say('lookShot', { file, seen }));
      };
      await look.take(page, shot);
      if (page.errors.length) { threw = true; console.log(say('lookErrors', { look: `${look.name} ${t}`, errors: page.errors.join(' | ') })); }
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(say(threw ? 'lookThrew' : 'lookClean'));
process.exit(threw ? 1 : 0);

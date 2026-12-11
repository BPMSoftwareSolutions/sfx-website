// @ts-check
/**
 * A look at the coding agent design as a person sees it: the design's server (on a free port, with the destinations' own servers beside it,
 * all closed when the look ends), Chrome (the repository's own pipe driver, headless, closed when the look ends) and screenshots, written to
 * the folder named (throwaway images, never the design's). Clicks and keys use the browser's own mouse and keyboard, never events fired at an
 * element; typing sets the composer's value and sends its input, as a keystroke does. Prints each file with what the page shows (turns, open
 * lines, the live line, whether Latest is offered, horizontal overflow) and anything the page threw. A walk, not a check: the owner's eye
 * judges it. Exit 1 when a page threw or a walk couldn't be done.
 *
 *   node designs/coding-agent/scripts/look.mjs <out-dir> [--only review,live,…] [--width 1280] [--height 860]
 *
 *   review      the review page
 *   empty       a new conversation
 *   live        the pickup request sent and followed in real time: the earlier edit opened while the work goes on (the opened line must
 *               stay where it is on the screen), Latest, the finish, a follow-up typed around the customer preview, Escape on a running turn
 *   restore     the page reloaded after the live walk: the conversation comes back as it was
 *   phone       the finished pickup conversation at 390 wide, and its navigation drawer
 *   away        Run Analysis laid over the conversation, and back
 *   player      the correction scene playing on the conversation
 *   beats-<id>  every beat of a scene, paused at it
 *   screens-<id> each screen of a scene the review page shows (data/story.json screens), paused at its beat and scrolled to what is open,
 *               as the review page scrolls it
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, start } from './serve.mjs';

const ROOT = path.resolve(DESIGN, '../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const { bundle } = await import(pathToFileURL(path.join(DESIGN, 'scripts/bundle.mjs')).href);
const { beatsOf, replay } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
const { threadOf } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const only = option('--only')?.split(','), width = Number(option('--width') ?? 1280), height = Number(option('--height') ?? 860);
const out = args[0];
if (!out) { console.error('usage: node designs/coding-agent/scripts/look.mjs <out-dir> [--only review,live,…]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const D = bundle();
/** The address of a scene paused after a beat. @param {string} id @param {string} beat */
const sceneAt = (id, beat) => `prototype.html?scene=${id}&play=0&at=${beatsOf(D.scenes[id]).findIndex((/** @type {any} */ b) => b.id === beat) + 1}`;

/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void>, key: (kind: string, k: string) => Promise<void>, screenshot: (f: string) => Promise<void>, errors: string[], close: () => Promise<void>, base: string }} Page */

/** Where an element is on the screen. @param {Page} page @param {string} sel */
async function where(page, sel) {
  const at = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return ''; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return JSON.stringify({ x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }); })()`);
  if (!at) throw new Error(`nothing at ${sel}`);
  return JSON.parse(at);
}
const sel = (/** @type {string} */ t) => (t.startsWith('[') ? t : `[data-t=${JSON.stringify(t)}]`);
const sleep = (/** @type {number} */ ms) => new Promise((done) => setTimeout(done, ms));
/** Click as a person does. @param {Page} page @param {string} t a part's name (data-t) */
async function click(page, t) { const { x, y } = await where(page, sel(t)); await page.mouse('mouseMoved', x, y); await page.mouse('mousePressed', x, y); await page.mouse('mouseReleased', x, y); await sleep(350); }
/** Type into the composer: its value set and its input sent, as a keystroke's is. @param {Page} page @param {string} text @param {boolean} [append] */
async function type(page, text, append = false) {
  await click(page, 'input:prompt');
  await page.evaluate(`(() => { const el = document.querySelector('[data-t="input:prompt"]'); el.value = ${append ? 'el.value + ' : ''}${JSON.stringify(text)}; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(200);
}
/** A key pressed and let go, to whatever has the focus. @param {Page} page @param {string} k */
async function key(page, k) { await page.key('keyDown', k); await page.key('keyUp', k); await sleep(300); }
/** Where a part is, from the top of the screen. @param {Page} page @param {string} t */
const topOf = (page, t) => page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel(t))}); return el ? el.getBoundingClientRect().top : null; })()`);
const SEEN = `JSON.stringify({ turns: document.querySelectorAll('.wb-turn').length, open: document.querySelectorAll('details[open]').length, live: [...document.querySelectorAll('.ca-live')].at(-1)?.textContent?.replace(/\\s+/g, ' ').trim() ?? '', latest: !!document.querySelector('[data-t="act:latest"]'), overflow: document.documentElement.scrollWidth > innerWidth })`;
const ready = `!!document.querySelector('.wb-app') || !!document.querySelector('.rv h1')`;

/** @type {{ name: string, address: string, width?: number, take: (page: Page, shot: (suffix?: string) => Promise<void>, note: (s: string) => void) => Promise<void> }[]} */
const LOOKS = [
  {
    name: 'review',
    address: 'index.html',
    async take(page, shot) {
      await sleep(1200);
      await shot();
      for (const [part, at] of [['screens', '.shots'], ['acceptance', '.parts'], ['needs', '.needs']]) { await page.evaluate(`document.querySelector(${JSON.stringify(at)}).scrollIntoView({ block: 'start' })`); await sleep(300); await shot(part); }
    },
  },
  { name: 'empty', address: 'prototype.html?fresh=1', async take(page, shot) { await sleep(500); await shot(); await click(page, 'act:plus'); await shot('plus'); } },
  {
    name: 'live',
    address: 'prototype.html?fresh=1',
    async take(page, shot, note) {
      await click(page, 'example:pickup#build');
      await click(page, 'act:send');
      await sleep(5000);
      await shot('working');
      await page.until(`!!document.querySelector('[data-t="open:c1.1/edited"]')`, 30000);
      await click(page, 'open:c1.1/edited');
      const before = await topOf(page, 'd:c1.1/edited');
      await shot('open');
      await sleep(6000);
      const after = await topOf(page, 'd:c1.1/edited');
      note(`the opened edit moved ${Math.abs((after ?? 0) - (before ?? 0)).toFixed(1)}px while the work went on`);
      await shot('later');
      await click(page, 'act:latest');
      await page.until(`[...document.querySelectorAll('.ca-live')].at(-1)?.classList.contains('is-done')`, 30000);
      await shot('finished');
      await type(page, 'Run it on');
      await click(page, 'open:c1.1/message');
      await click(page, 'value:c1.1/message/headline');
      await click(page, 'open:c1.1/message/headline/source');
      await shot('source');
      await click(page, 'open:c1.1/message');
      await type(page, ' Python', true);
      note(`the draft reads “${await page.evaluate(`document.querySelector('[data-t="input:prompt"]').value`)}”`);
      await key(page, 'Enter');
      await sleep(1200);
      await key(page, 'Escape');
      await shot('stopping');
      await sleep(3500);
      await shot('ran');
    },
  },
  { name: 'restore', address: 'prototype.html', async take(page, shot) { await sleep(800); await shot(); } },
  { name: 'phone', address: sceneAt('pickup', 'finished'), width: 390, async take(page, shot) { await sleep(800); await click(page, '[data-pl="close"]'); await shot(); await click(page, 'side:open'); await shot('drawer'); } },
  { name: 'away', address: sceneAt('blocked', 'draft'), async take(page, shot) { await sleep(800); await click(page, 'go:c1.1/claim'); await sleep(4000); await shot(); await click(page, 'act:back'); await shot('back'); } },
  // No frozen panels: the conversations' handle given the focus (as Tab gives it) and moved by the browser's own arrow keys (the pipe's mouse
  // moves carry no held button, so a drag is the owner's to try), then the player's handle hovered with the browser's own mouse.
  { name: 'panels', address: sceneAt('pickup', 'finished'), async take(page, shot, note) {
    await sleep(800);
    await page.evaluate(`document.querySelector('.wb-side > .split-handle').focus()`);
    for (let k = 0; k < 6; k += 1) await key(page, 'ArrowRight');
    note(`the conversations are ${await page.evaluate(`document.querySelector('.wb-side').getBoundingClientRect().width`)}px wide after six arrow keys`);
    await shot('dragged');
    const h = await where(page, '.player > .split-handle');
    await page.mouse('mouseMoved', h.x, h.y); await sleep(300);
    await shot('hover');
  } },
  { name: 'player', address: 'prototype.html?scene=correction', async take(page, shot) { await sleep(9000); await shot(); await sleep(9000); await shot('later'); } },
];
for (const id of Object.keys(D.scenes)) {
  const n = beatsOf(D.scenes[id]).length;
  LOOKS.push({ name: `beats-${id}`, address: '', async take(page, shot) {
    for (let k = 1; k <= n; k += 1) { await page.goto(`${page.base}prototype.html?scene=${id}&play=0&at=${k}`); await page.until(ready, 20000); await sleep(600); await shot(String(k).padStart(2, '0')); }
  } });
}

for (const id of Object.keys(D.scenes)) {
  const screens = D.story.screens.filter((/** @type {any} */ x) => x.scene === id);
  if (!screens.length) continue;
  LOOKS.push({ name: `screens-${id}`, address: '', async take(page, shot) {
    for (const x of screens) {
      await page.goto(`${page.base}${sceneAt(id, x.after)}`);
      // The player comes after the app, and redraws as it settles: wait for its close, and click it again if a redraw took it first.
      for (let tries = 3; tries > 0; tries -= 1) {
        await page.until(`${ready} && !!document.querySelector('[data-pl="close"]')`, 20000);
        try { await click(page, '[data-pl="close"]'); break; } catch (e) { if (tries === 1) throw e; await sleep(400); }
      }
      // Where the review page scrolls it: the thread's anchor, or the end when the thread follows.
      const th = threadOf(replay(D, D.scenes[id], beatsOf(D.scenes[id]).findIndex((/** @type {any} */ b) => b.id === x.after) + 1));
      await page.evaluate(`(() => { const v = document.querySelector('.wb-view'), a = ${JSON.stringify(th.follow || !th.anchor ? null : `d:${th.anchor}`)}; const el = a && document.querySelector('[data-t="' + CSS.escape(a) + '"]'); if (v) v.scrollTop = el ? v.scrollTop + el.getBoundingClientRect().top - v.getBoundingClientRect().top - 120 : v.scrollHeight; })()`);
      await sleep(500);
      await shot(x.after);
    }
  } });
}

const server = await start(0);
const browser = await launch();
let threw = false;
// The live walk and the reload after it share a browser profile, so the conversation kept in it is the live walk's.
const wanted = LOOKS.filter((l) => (only ? only.includes(l.name) : !l.name.startsWith('beats-') && !l.name.startsWith('screens-')));
try {
  for (const look of wanted) {
    const page = /** @type {Page} */ (await browser.page({ width: look.width ?? width, height }));
    page.base = server.url;
    if (look.address) { await page.goto(`${server.url}${look.address}`); await page.until(ready, 20000); }
    /** @param {string} [suffix] */
    const shot = async (suffix) => {
      const name = path.join(out, `${[look.name, suffix].filter(Boolean).join('-')}.png`);
      await page.screenshot(name);
      console.log(`${name}  ${await page.evaluate(SEEN)}`);
    };
    try { await look.take(page, shot, (s) => console.log(`  ${look.name}: ${s}`)); }
    catch (e) { threw = true; console.log(`${look.name}: ${/** @type {Error} */ (e).message}`); await shot('failed'); }
    if (page.errors.length) { threw = true; console.log(`${look.name} threw: ${page.errors.join(' | ')}`); }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(threw ? 'A page threw.' : 'No page threw.');
process.exit(threw ? 1 : 0);

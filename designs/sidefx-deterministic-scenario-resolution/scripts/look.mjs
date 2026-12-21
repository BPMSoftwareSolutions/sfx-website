// @ts-check
/**
 * A look at deterministic scenario resolution as a person sees it: the design's server (on a free port, closed when the look ends), Chrome (the repository's own pipe driver, headless, closed when the look ends) and screenshots, written to the
 * folder named (throwaway images, never the design's). Prints each file with what the page shows then: the view, the client held in the
 * frame (its state and the revision it reads), the line said and the turns the dock shows. A walk, not a check: the owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/look.mjs <out-dir> [--only review,beats-resolve,play-resolve,…] [--theme dark|light|both]
 *     [--beats 4,9]     only these beats of a beats-<scene> look (counted from 1)
 *     [--width 1440] [--height 900]
 *     [--probe '<expression>']   printed after each shot, evaluated in the page (a layout measured, a value read)
 *     [--press 'cam:zoom-in,drag|.sr-canvas|-120|0,key|ctrl+s,type|x,…']   after each beat's shot, each step with the browser's own mouse
 *                       and keyboard, a shot after each: a target (data-t) pressed at its middle, drag|<selector>|dx|dy (pressed, moved
 *                       held, released), key|<chord> (ctrl, shift, alt and meta held while the key goes down and up, where the focus is)
 *                       or type|<text> (typed where the focus is)
 *     [--bleed]         after each shot, every run of words that leaves the box that holds it (the nearest ancestor with a border or a
 *                       background): spilling over its edge, or cut by it with no ellipsis; and whether the circuit stands whole in its
 *                       canvas (its viewBox holds the whole drawing) with no scroll; and a column or panel pushed sideways by what it holds. Words a
 *                       scroll down, in a code block or table that scrolls in its own box, in a popup or in the frame aren't counted.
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
import { DESIGN } from './bundle.mjs';

const ROOT = path.resolve(DESIGN, '../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const bleed = args.includes('--bleed'); if (bleed) args.splice(args.indexOf('--bleed'), 1);
const press = option('--press')?.split(',');
const beatsAt = option('--beats')?.split(',').map(Number), probe = option('--probe');
const only = option('--only')?.split(','), themeArg = option('--theme') ?? 'dark', width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const out = args[0];
if (!out) { console.error('usage: node designs/sidefx-deterministic-scenario-resolution/scripts/look.mjs <out-dir> [--only review,beats-<scene>,play-<scene>] [--theme dark|light|both]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg];
const scenes = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/uses.json'), 'utf8')).uses.map((/** @type {any} */ u) => u.scene).filter(Boolean);
const beatsOf = (/** @type {string} */ id) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);

/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void>, key: (kind: string, key: string, modifiers?: number) => Promise<void>, type: (text: string) => Promise<void>, screenshot: (f: string) => Promise<void>, errors: string[], close: () => Promise<void>, base: string, theme: string }} Page */

const SEEN = `JSON.stringify({
  view: document.querySelector('.viewbar .seg .seg-b.on[data-t^="view:"]')?.getAttribute('data-t') ?? '',
  lens: [...document.querySelectorAll('#fy .lens-title h2')].map((h) => h.textContent).join(' | ').slice(0, 160),
  open: document.querySelector('#fy .chip.on, #fy .on[data-t]')?.getAttribute('data-t') ?? '',
  step: document.querySelector('.pl-badge small')?.textContent ?? '',
  say: document.querySelector('.pl-say p')?.textContent?.slice(0, 90) ?? '',
  turns: document.querySelectorAll('.sr-dock .rp-item').length,
  sel: document.querySelector('.sr-ev-h b')?.textContent ?? '',
  overflow: document.documentElement.scrollWidth > innerWidth })`;
// Words that leave their box, and the circuit's framing. A box is the nearest ancestor drawn as one (a border or a background); a scroller on
// the way means the words are a scroll away by design, and aren't counted.
const BLEED = `JSON.stringify((() => {
  const drawn = (/** @type {CSSStyleDeclaration} */ c) => (parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== 'none') || (parseFloat(c.borderLeftWidth) > 0 && c.borderLeftStyle !== 'none') || !/^(transparent|rgba\\(0, 0, 0, 0\\))$/.test(c.backgroundColor);
  const found = new Map();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (!el || !n.textContent.trim() || el.closest('svg, iframe, script, style, .pop, [hidden]')) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const t = r.getBoundingClientRect();
    if (t.width < 1 || t.height < 1) continue;
    const own = el.getBoundingClientRect();
    if (own.width <= 1 || own.height <= 1) continue;
    let box = el, ellipsis = false, clipped = null, scroller = false;
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const c = getComputedStyle(a);
      if (c.textOverflow === 'ellipsis') ellipsis = true;
      if (/(auto|scroll)/.test(c.overflowX + c.overflowY) && a !== el) {
        // A column, a panel or a lens pushed sideways is words out of sight; a code block or a table may scroll sideways in its own box.
        if (a.scrollWidth > a.clientWidth + 1 && !a.matches('pre, table, textarea, .sej-out')) { const key = 'sideways|' + (a.className || a.tagName); if (!found.has(key)) found.set(key, { how: 'sideways', by: a.scrollWidth - a.clientWidth, box: String(a.className || a.tagName).slice(0, 60), text: n.textContent.trim().slice(0, 50) }); }
        scroller = true; break;
      }
      if (/(hidden|clip)/.test(c.overflowX + c.overflowY) && !clipped) clipped = a;
      if (drawn(c)) { box = a; break; }
      box = null;
    }
    if (scroller || !box) continue;
    const b = box.getBoundingClientRect(), c = getComputedStyle(box);
    const x0 = b.left + parseFloat(c.borderLeftWidth), x1 = b.right - parseFloat(c.borderRightWidth), y0 = b.top + parseFloat(c.borderTopWidth), y1 = b.bottom - parseFloat(c.borderBottomWidth);
    const over = Math.max(x0 - t.left, t.right - x1, y0 - t.top, t.bottom - y1);
    if (over <= 1.5) continue;
    if (clipped && ellipsis) continue;
    const how = clipped ? 'cut' : 'spills';
    const key = how + '|' + (box.className || box.tagName) + '|' + n.textContent.trim().slice(0, 40);
    if (!found.has(key)) found.set(key, { how, by: Math.round(over), box: String(box.className || box.tagName).slice(0, 60), text: n.textContent.trim().slice(0, 50) });
  }
  // A box (a button, a chip, a table, a tile) that runs out of the box that holds it. Laid-over things (popups, the frame, the expanded run) are their own.
  for (const e of document.querySelectorAll('#fy *, #review *')) {
    const c = getComputedStyle(e);
    if (!drawn(c) || /(absolute|fixed)/.test(c.position) || e.closest('svg, .pop, [hidden], .sr') || c.display === 'none') continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    let up = null, cut = false;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const ac = getComputedStyle(a);
      if (/(auto|scroll)/.test(ac.overflowX + ac.overflowY)) { up = null; break; }
      if (/(hidden|clip)/.test(ac.overflowX + ac.overflowY)) cut = true;
      if (drawn(ac) || /(absolute|fixed)/.test(ac.position)) { up = drawn(ac) ? a : null; break; }
    }
    if (!up) continue;
    const b = up.getBoundingClientRect(), bc = getComputedStyle(up);
    const over = Math.max(b.left + parseFloat(bc.borderLeftWidth) - r.left, r.right - b.right + parseFloat(bc.borderRightWidth), b.top + parseFloat(bc.borderTopWidth) - r.top, r.bottom - b.bottom + parseFloat(bc.borderBottomWidth));
    if (over <= 1.5) continue;
    const how = cut ? 'box cut' : 'box spills', key = how + '|' + (e.className || e.tagName) + '|' + (up.className || up.tagName);
    if (!found.has(key)) found.set(key, { how, by: Math.round(over), box: String(up.className || up.tagName).slice(0, 40) + ' > ' + String(e.className || e.tagName).slice(0, 40), text: (e.textContent || '').trim().slice(0, 40) });
  }
  const svg = document.querySelector('.sr-canvas > svg'), cv = document.querySelector('.sr-canvas');
  let circuit = null;
  if (svg && cv) {
    const v = svg.viewBox.baseVal, w = Number(svg.getAttribute('width')), h = Number(svg.getAttribute('height'));
    circuit = { whole: v.x <= 0.5 && v.y <= 0.5 && v.x + v.width >= w - 0.5 && v.y + v.height >= h - 0.5, canvas: [Math.round(cv.clientWidth), Math.round(cv.clientHeight)], scrolls: cv.scrollHeight > cv.clientHeight + 1 || cv.scrollWidth > cv.clientWidth + 1 };
  }
  return { bleeds: [...found.values()], circuit };
})())`;
const ready = `!!document.querySelector('#fy .viewbar') || !!document.querySelector('#review h1')`;

/** A step with the browser's own mouse and keyboard: a target pressed at its middle, a drag by dx, dy, a chord, or text typed. @param {Page} page @param {string} step */
async function act(page, step) {
  if (step.startsWith('key|')) {
    const parts = step.slice(4).split('+'), key = /** @type {string} */ (parts.pop()), mods = parts.reduce((m, p) => m | ({ alt: 1, ctrl: 2, meta: 4, shift: 8 })[/** @type {'alt'} */ (p.toLowerCase())], 0);
    await page.key('keyDown', key, mods); await page.key('keyUp', key, mods);
    return;
  }
  if (step.startsWith('type|')) { await page.type(step.slice(5)); return; }
  const [kind, sel, dx, dy] = step.startsWith('drag|') ? step.split('|') : ['press', `[data-t="${step}"]`, '0', '0'];
  const at = await page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  if (!at) { console.log(`  ${step}: nothing to press`); return; }
  const [x, y] = at;
  await page.sleep(150);
  await page.mouse('mouseMoved', x, y); await page.mouse('mousePressed', x, y);
  if (kind === 'drag') for (let i = 1; i <= 8; i += 1) { await page.mouse('mouseMoved', x + (Number(dx) * i) / 8, y + (Number(dy) * i) / 8, true); await page.sleep(30); }
  await page.mouse('mouseReleased', x + Number(dx), y + Number(dy));
}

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
      for (const [i, step] of (press ?? []).entries()) { await act(page, step); await page.sleep(700); await shot(`${String(k).padStart(2, '0')}-p${i + 1}`); }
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
        if (probe) console.log(`  probe: ${JSON.stringify(await page.evaluate(probe))}`);
        if (bleed) { const m = JSON.parse(await page.evaluate(BLEED)); if (m.circuit) console.log(`  circuit: ${JSON.stringify(m.circuit)}`); for (const x of m.bleeds) console.log(`  ${x.how} ${x.by}px  [${x.box}]  ${x.text}`); }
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

// @ts-check
/**
 * A look at a workspace as a person sees it: its page, built when asked for by a server of the look's own on a free port of this machine
 * (scripts/serve.mjs, closed when the look ends), opened in Chrome, and a screenshot written to the folder named (throwaway images, never the design's)
 * with what the page shows then printed beside it: its title and theme, how many sections, disclosures (and how many open) and figures it has, how many
 * figures' runtimes are ready, where it is scrolled to, and anything the page threw. A walk, not a check: it shows the page drawing, and the owner's eye
 * judges it. A page that plays on a clock (an SVG's animations) also says how far its clock has run (clock, in seconds). Exit 1 when the page throws.
 *
 *   node designs/workspace-layer/scripts/look.mjs <workspace-id | review> <out-dir> [--theme dark|light] [--at <id>] [--open <id>,...] [--settle <ms>]
 *                                                  [--width <px>] [--height <px>]
 *
 *   --theme    opens the page in that theme (data/layer.json themes)
 *   --at       scrolls to the element with that id (a section's), or the first the selector finds, before the screenshot, and waits for a figure
 *              there to be ready
 *   --open     opens the disclosures with those ids, or the first each selector finds, first (invariant-admission, details.dg-reveal)
 *   --settle   milliseconds the page is left after loading, so the figures' runtimes take their figures (default 2500)
 *   --inputs   the situation to open the page at, as its address carries it (stores=5000&regions=3)
 *   --drag     drags a panel's splitter by so many pixels before the screenshot (left:-120, right:80), and prints the panel's width before and after
 *   --design   another design built on this layer, by its folder under designs/ (sre-dashboard): its workspaces, its review
 *   --click    clicks the first element the selector finds, in the page or inside an embedded figure (an icon on the map, a figure's Spatial:
 *              "#flow-scenarios >> [data-ig-view=spatial]" looks inside that tile's figure), waits up to ten seconds for something to light, and
 *              prints where it landed
 *   --swipe    drags by pointer across the first element the selector finds, in the page or inside a figure ("#flow-scenarios >> canvas"), 120 px to
 *              the right: a person moving a scene's camera
 *   --read     prints the elements the selector finds (page or figures): their pressed state and words, so a walk sees what a control says
 *   --focus    focuses the first element the selector finds (a tile), so what shows on focus shows (its tooltip of key drivers)
 *   --hover    once the page has settled, scrolls the first element the selector finds into view and moves the browser's own mouse onto its middle, so what shows on hover
 *              shows (a part's popup), and prints where the mouse rests
 *   --press    once the page has settled, presses and lets go of the browser's own mouse on the first element the selector finds, as a person clicks it (an SVG link
 *              included), waits for the page it opens, and prints its address and title
 *   --change   changes a control (stores=3000, protocol=files, choose-store=spanner) as a person would, waits for the page to redraw and for what
 *              the control reaches to light, and prints what lit
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './layer.mjs';
import { start, rootOf } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2), root = rootOf(args);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
option('--design');
const theme = option('--theme'), at = option('--at'), open = option('--open'), settle = Number(option('--settle') ?? 2500), inputs = option('--inputs'), drag = option('--drag'), change = option('--change'), focus = option('--focus'), click = option('--click'), swipe = option('--swipe'), read = option('--read'), hover = option('--hover'), press = option('--press');
const width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const [id, out] = args;
if (!id || !out) { console.error('usage: look.mjs <workspace-id | review> <out-dir> [--theme dark|light] [--at <id>] [--open <id>,...] [--settle <ms>]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const server = await start(0, root);
const browser = await launch({ webgl: true });
const page = await browser.page({ width, height });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** What the page shows now. */
const STATE = `(() => {
  const sections = document.querySelectorAll('.wb-page section').length, details = [...document.querySelectorAll('.wb-page details')], frames = [...document.querySelectorAll('iframe.ws-figure-embed, iframe.ws-pane-frame')];
  const ready = frames.filter((f) => { try { return !!(f.contentDocument && (f.contentDocument.querySelector('[data-ig-figure][data-ig-ready]') || f.contentDocument.querySelector('.wb-page'))); } catch { return false; } }).length;
  return JSON.stringify({ title: document.title, theme: document.documentElement.getAttribute('data-theme'), sections, details: details.length, open: details.filter((d) => d.open).length, figures: frames.length, figuresReady: ready, scrollY: Math.round(scrollY), clock: (() => { const svg = [...document.querySelectorAll('svg')].find((el) => el.querySelector('animate')); return svg ? Math.round(svg.getCurrentTime() * 10) / 10 : null; })() });
})()`;
const where = id === 'review' ? '' : `workspaces/${encodeURIComponent(id)}`;
const query = [theme ? `theme=${encodeURIComponent(theme)}` : '', inputs ?? ''].filter(Boolean).join('&');
await page.goto(`${server.url}${where}${query ? `?${query}` : ''}`);
for (const d of open ? open.split(',') : []) await page.evaluate(`(() => { const d = document.getElementById(${JSON.stringify(d)}) || document.querySelector(${JSON.stringify(d)}); if (d) d.open = true; return !!d; })()`);
if (at) {
  const find = `(document.getElementById(${JSON.stringify(at)}) || document.querySelector(${JSON.stringify(at)}))`;
  await page.evaluate(`(() => { const el = ${find}; if (el) el.scrollIntoView({ block: 'start' }); return !!el; })()`);
  await page.until(`(() => { const el = ${find}; const f = el && el.querySelector('iframe'); if (!f) return true; try { return !!(f.contentDocument && f.contentDocument.querySelector('[data-ig-figure][data-ig-ready]')); } catch { return false; } })()`, 20000).catch(() => null);
}
if (change) {
  const [name, value] = change.split('=');
  const done = await page.evaluate(`(() => {
    const c = [...document.querySelectorAll('[data-ws-input]')].find((i) => i.getAttribute('name') === ${JSON.stringify(name)} && (i.type !== 'radio' || i.value === ${JSON.stringify(value)}));
    if (!c) return JSON.stringify({ name: ${JSON.stringify(name)}, found: false });
    if (c.type === 'radio') c.checked = true; else c.value = ${JSON.stringify(value)};
    c.dispatchEvent(new Event('input', { bubbles: true }));
    c.dispatchEvent(new Event('change', { bubbles: true }));
    return JSON.stringify({ name: ${JSON.stringify(name)}, value: c.value, found: true });
  })()`);
  await page.until(`(() => { const s = document.querySelector('[data-ws-split]'); return !!s && s.getAttribute('aria-busy') !== 'true' && !!document.querySelector('[data-ws-impact].is-lit'); })()`, 20000).catch(() => null);
  const litNow = await page.evaluate(`JSON.stringify([...document.querySelectorAll('[data-ws-impact].is-lit')].map((el) => ((el.querySelector('h3, h2, figcaption') || el).textContent || '').trim().slice(0, 40)))`);
  console.log(`  changed ${done}\n  lit ${litNow}`);
}
if (click) {
  const clicked = await page.evaluate(`(() => { const [outer, inner] = ${JSON.stringify(click)}.split('>>').map((x) => x.trim()); const frames = inner ? [...document.querySelectorAll(outer)].flatMap((o) => (o.tagName === 'IFRAME' ? [o] : [...o.querySelectorAll('iframe')])) : [...document.querySelectorAll('iframe')]; const sel = inner || outer; const el = (inner ? null : document.querySelector(sel)) || frames.map((f) => { try { return f.contentDocument && f.contentDocument.querySelector(sel); } catch { return null; } }).find(Boolean); if (!el) return 'nothing'; el.click(); return el.getAttribute('href') || el.textContent.trim().slice(0, 30) || el.tagName; })()`);
  await page.until(`!!document.querySelector('.is-lit')`, 10000).catch(() => null);
  const landed = await page.evaluate(`JSON.stringify({ hash: location.hash, lit: [...document.querySelectorAll('.is-lit')].map((el) => el.id || el.className) })`);
  console.log(`  clicked ${clicked}\n  landed ${landed}`);
}
/** The elements a selector finds, in the page or inside its figures ("frame >> inner" looks inside one). */
const FIND = (/** @type {string} */ sel) => `((() => { const [outer, inner] = ${JSON.stringify(sel)}.split('>>').map((x) => x.trim()); const frames = inner ? [...document.querySelectorAll(outer)].flatMap((o) => (o.tagName === 'IFRAME' ? [o] : [...o.querySelectorAll('iframe')])) : [...document.querySelectorAll('iframe')]; const s = inner || outer; const own = inner ? [] : [...document.querySelectorAll(s)]; return own.length ? own : frames.flatMap((f) => { try { return f.contentDocument ? [...f.contentDocument.querySelectorAll(s)] : []; } catch { return []; } }); })())`;
if (swipe) {
  const swiped = await page.evaluate(`(() => { const el = ${FIND(swipe)}[0]; if (!el) return 'nothing'; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; const at = (type, cx) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: cx, clientY: y, pointerId: 1, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 })); at('pointerdown', x); at('pointermove', x + 40); at('pointermove', x + 120); at('pointerup', x + 120); return el.tagName + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); })()`);
  console.log(`  swiped ${swiped}`);
}
if (focus) {
  const focused = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(focus)}); if (!el) return 'nothing'; el.focus(); const tip = el.querySelector('[role="tooltip"]'); return tip ? tip.textContent.trim().slice(0, 160) : 'focused, no tooltip'; })()`);
  console.log(`  focused ${focused}`);
}
// The browser's own mouse on an element: scrolled into view, then moved onto its middle (and pressed, for --press). Never an event fired at it.
// A page that plays on a clock shows a part only once its moment comes: the mouse acts after the settle, which is then spent.
let settled = false;
const settleOnce = async () => { if (!settled) { settled = true; await sleep(settle); } };
const middleOf = async (/** @type {string} */ sel) => JSON.parse(await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'null'; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return JSON.stringify({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }); })()`));
if (hover) {
  await settleOnce();
  const m = await middleOf(hover);
  if (m) { await page.mouse('mouseMoved', m.x, m.y); await new Promise((done) => setTimeout(done, 600)); }
  console.log(`  hovered ${m ? `${m.x},${m.y}` : 'nothing'}`);
}
if (press) {
  await settleOnce();
  const m = await middleOf(press);
  const was = await page.evaluate('location.href');
  const under = m ? await page.evaluate(`(() => { const el = document.elementFromPoint(${m.x}, ${m.y}); const a = el && el.closest('a'); return (el ? el.tagName + '.' + (el.getAttribute('class') || '') : 'nothing') + (a ? ' in a link to ' + a.getAttribute('href') : ''); })()`) : 'nothing';
  if (m) { await page.mouse('mouseMoved', m.x, m.y); await page.mouse('mousePressed', m.x, m.y); await page.mouse('mouseReleased', m.x, m.y); for (let i = 0; i < 50; i++) { await new Promise((done) => setTimeout(done, 300)); const now = await page.evaluate(`location.href + ' ' + document.readyState`).catch(() => ''); if (now && !now.startsWith(was + ' ') && now.endsWith(' complete')) break; } }
  console.log(`  pressed ${m ? `${m.x},${m.y}` : 'nothing'} on ${under}, landed ${await page.evaluate('JSON.stringify({ at: location.pathname + location.search, title: document.title })')}`);
}
if (drag) {
  const [side, px] = drag.split(':');
  const dragged = await page.evaluate(`(() => {
    const bar = [...document.querySelectorAll('[data-ws-splitter]')].find((b) => b.getAttribute('data-ws-splitter') === ${JSON.stringify(side)});
    const panel = [...document.querySelectorAll('[data-ws-panel]')].find((p) => p.getAttribute('data-ws-panel') === ${JSON.stringify(side)});
    if (!bar || !panel) return JSON.stringify({ side: ${JSON.stringify(side)}, found: false });
    const r = bar.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 200, before = panel.getBoundingClientRect().width;
    const at = (type, cx) => bar.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: cx, clientY: y, pointerId: 1, isPrimary: true }));
    at('pointerdown', x); at('pointermove', x + ${Number(px)}); at('pointerup', x + ${Number(px)});
    return JSON.stringify({ side: ${JSON.stringify(side)}, before: Math.round(before), after: Math.round(panel.getBoundingClientRect().width), live: !!document.querySelector('[data-ws-split].is-live') });
  })()`);
  console.log(`  dragged ${dragged}`);
}
await settleOnce();
if (read) console.log(`  read ${await page.evaluate(`JSON.stringify(${FIND(read)}.map((el) => ({ pressed: el.getAttribute('aria-pressed'), words: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40) })))`)}`);
const file = path.join(out, `${id}${theme ? `-${theme}` : ''}${at ? `-${at.replace(/[^a-z0-9-]+/gi, '_')}` : ''}${drag ? `-drag-${drag.replace(/[^a-z0-9-]+/gi, '_')}` : ''}${change ? `-change-${change.replace(/[^a-z0-9-]+/gi, '_')}` : ''}-${width}.png`);
await page.screenshot(file);
console.log(`${file}\n  ${await page.evaluate(STATE)}`);
const failed = page.errors.length > 0;
if (failed) console.log(`  errors: ${page.errors.join(' | ')}`);
await page.close();
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);

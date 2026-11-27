// @ts-check
/**
 * A look at an infographic as a person sees it: its page, built when asked for by a server of the look's own on a free port of this machine
 * (scripts/serve.mjs, closed when the look ends), opened in Chrome, and a screenshot written to the folder named (throwaway images, never the design's)
 * with what the page shows then printed beside it: the clock, the trace, the step, the caption, how many dots are out, the camera's view, and anything
 * the page threw. A walk, not a check: it shows the page drawing, and the owner's eye judges it. Exit 1 when the page throws.
 *
 *   node designs/infographic-layer/scripts/look.mjs <infographic-or-sheet-id> <out-dir> [seconds ... | --live <ms>] [--trace <id>] [--press <control>,...]
 *                                                    [--hover <thing>,...] [--open <thing>,...] [--hold <thing>,...] [--enter <thing>,...]
 *                                                    [--every <ms>] [--width <px>] [--height <px>] [--reduced] [--spatial <ms>] [--parity]
 *                                                    [--theme <id>] [--stand <id>] [--flows one|all]
 *
 *   seconds    moments of the picked trace's path to look at; each opens the page at ?t=<seconds>, paused there
 *   --live     opens the page as a person does and looks after that many milliseconds of play
 *   --trace    opens on that trace
 *   --hover    moves the pointer over each thing named in turn (comma-separated), a screenshot after each, and prints what it found there: the
 *              pointer's cursor, the trace it opens, how many parts lit, the glow a lit part wears and how long a lit body's dots take to march
 *              a beat; --open prints the trace it picked and how many parts dimmed
 *   --open     hovers and presses each thing named in turn, a screenshot --every milliseconds after each (a presentation's button plays its trace)
 *   --hold     presses each thing named and holds it: prints its joints as they stand under the pointer, a screenshot; then lets go, prints
 *              them again and a screenshot --every milliseconds later (a presentation's button sinks, then plays its trace)
 *   --enter    the same from the keyboard: focuses each thing's button and holds Enter down, then lets it go
 *   --press    presses the page's controls in turn, a screenshot after each, --every milliseconds apart (default 1200): a time or camera control
 *              of the view that shows, by the id its layer's data gives it (next, play, captions, zoom-in, fit ...), a trace by its id (04-4), or a
 *              view (flat, spatial); a name no
 *              control has (wait) only waits and looks again. --press 04-4,spatial,wait,flat walks what a person does: pick a trace, switch to
 *              Spatial in place, watch, and switch back
 *   --settle   milliseconds a page opened at a moment is left before the screenshot, so the camera's glide ends (default 1300)
 *   --reduced  asks for less motion, as a person's device can
 *   --theme    opens the page in that theme (dark, light: data/layer.json themes)
 *   --stand    opens the page with its Spatial view standing as that stand says (relief: its own Flat drawing in relief), whatever its data says
 *   --flows    opens the page playing its flows that way (one: One at a time, all: All at once), as its switch does
 *   --layout   opens the Reveal flow of the diagram named, in that layout (data/layer.json layouts); --press layout=<id> picks one from its
 *              drop-down. The id studio opens the Learning Studio's Reveal flows with their Layout drop-downs
 *   --spatial-open  opens the page on its Spatial view and, with the browser's own mouse, moves onto each thing named (a button that opens a
 *              trace) on the canvas until the scene says the pointer is over it (data-sl-hot), presses and holds it, then lets it go; prints the
 *              cursor, the trace picked and the clock, with a screenshot over it, held and let go (--every milliseconds after)
 *   --spatial  opens the infographic's page on its Spatial view and looks after that many milliseconds; with --trace, on that trace, and with a
 *              moment, paused there
 *   --at       with --spatial, shows the scene at that second of its play as its page asks it to (sl-show): a world's run at that moment
 *              (Retail closing hour: 300 is 18:00 simulated), paused there
 *   --camera   with --spatial, then moves the camera and looks again after each step (semicolon-separated): tool:<id> presses a camera control with
 *              the browser's own mouse (top, tilted, fit ...), <x>,<y>,<n> turns the wheel n notches toward that point of the page (negative: out),
 *              pick:<x>,<y> presses the mouse there; each look prints the card a pick opens. --camera "tool:top;950,430,4;pick:632,553" looks
 *              down, closes in on a part of the world and picks what stands there
 *   a gallery  a recipe set's own page by its name (data/layer.json photocraft sets, emblems): opened and looked at, with how many of its pieces
 *              are drawn
 *   --parity   draws the diagram it reads twice at rest, by the studio's renderer and by this layer, each onto a canvas in Chrome, and prints how
 *              many pixels differ (a look at the renderer, once per change to it: docs/testing.md rule 9)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadLayer } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const flag = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const hover = option('--hover'), opens = option('--open'), held = option('--hold'), entered = option('--enter');
const spatialOpen = option('--spatial-open');
const live = option('--live'), trace = option('--trace'), press = option('--press'), every = Number(option('--every') ?? 1200), theme = option('--theme'), layout = option('--layout'), stand = option('--stand'), flows = option('--flows');
const width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900), spatial = option('--spatial'), at = option('--at'), camera = option('--camera');
const reduced = flag('--reduced'), parity = flag('--parity'), settle = Number(option('--settle') ?? 1300);
const [id, out, ...moments] = args;
if (!id || !out) { console.error('usage: look.mjs <infographic-or-sheet-id> <out-dir> [seconds ... | --live <ms>] [--trace <id>] [--press ids] [--parity] [--spatial <ms>]'); process.exit(2); }
/** Where its page is served: a sheet's under sheets/, an infographic's under infographics/; a sheet's panels say their steps on this face. */
const LAYER = loadLayer(), kind = layout ? 'flows' : Object.hasOwn(LAYER.sheets, id) ? 'sheets' : 'infographics';
/** The page's address under the layer: the Learning Studio's (studio), a Reveal flow's in a layout (--layout), a sheet's or an infographic's. */
const gallery = (LAYER.layer.photocraft.sets ?? []).some((/** @type {any} */ s) => s.gallery === id);
const where = id === 'studio' || gallery ? id : `${kind}/${encodeURIComponent(id)}`;
const saidFace = LAYER.types[LAYER.layer.sheet.types.caption].faces[0].id;
fs.mkdirSync(out, { recursive: true });

const server = await start(0);
const browser = await launch(spatial || spatialOpen || (press ?? '').split(',').includes('spatial') ? { webgl: true } : {});
const page = await browser.page({ width, height, reducedMotion: reduced });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** What the page shows now, in the view that shows: Flat's clock, step, caption, dots and camera, or the Spatial scene's clock, chapter and caption. */
const STATE = `(() => {
  const f = document.querySelector('[data-ig-figure]'); if (!f) return JSON.stringify({ page: document.title, figure: false, theme: document.documentElement.getAttribute('data-theme'), images: [...document.images].filter((i) => i.complete && i.naturalWidth).length + ' of ' + document.images.length + ' drawn' });
  const cur = f.querySelector('[data-ig-trace][aria-current]'), trace = cur ? cur.textContent : null, sp = f.querySelector('[data-ig-spatial]'), theme = document.documentElement.getAttribute('data-theme');
  const text = (el) => (el && !el.hidden ? el.textContent : null);
  if (sp && !sp.hidden) {
    const sl = sp.querySelector('[data-sl-figure]');
    return JSON.stringify({ theme, shown: 'spatial', trace, ready: !!(sl && sl.hasAttribute('data-sl-ready')), failed: !!(sl && sl.hasAttribute('data-sl-failed')), refused: !!sp.querySelector('.ig-found'),
      clock: text(sp.querySelector('[data-sl-clock]')), chapter: text(sp.querySelector('[data-sl-chapter]')), caption: text(sp.querySelector('[data-sl-caption]')), playing: (sp.querySelector('[data-sl-time="play"]') || {}).ariaPressed,
      captions: (sp.querySelector('[data-sl-time="captions"]') || {}).ariaPressed });
  }
  const svg = f.querySelector('[data-ig-svg]'), dots = [...svg.querySelectorAll('[data-ig-dot][data-ig-trail="0"]')].filter((d) => d.getAttribute('opacity') !== '0').length;
  const said = [...svg.querySelectorAll('[data-ig-face="${saidFace}"]')];
  return JSON.stringify({ theme, layout: (f.querySelector('[data-ig-layout]') || {}).value || null, expanded: f.classList.contains('is-expanded'), shown: 'flat', trace, step: f.querySelector('[data-ig-step]').textContent, caption: text(f.querySelector('[data-ig-caption]')), ...(said.length ? { panelsSaying: said.filter((e) => e.textContent).length + ' of ' + said.length } : {}),
    dots, view: svg.getAttribute('viewBox'), off: svg.querySelectorAll('.is-off').length, playing: (f.querySelector('[data-ig-time="play"]') || {}).ariaPressed,
    captions: (f.querySelector('[data-ig-time="captions"]') || {}).ariaPressed });
})()`;
let failed = false;
const shoot = async (/** @type {string} */ name) => {
  const file = path.join(out, `${name}-${width}.png`);
  await page.screenshot(file);
  const state = await page.evaluate(STATE);
  console.log(`${file}\n  ${state}`);
  if (page.errors.length) { console.log(`  errors: ${page.errors.join(' | ')}`); failed = true; }
};

if (parity) {
  // Both drawings at rest, each onto a canvas the size of its own units, and the pixels that differ by more than a little in any channel counted.
  await page.goto(`${server.url}`);
  const result = await page.evaluate(`(async () => {
    const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
    const [a, b] = await Promise.all([load(${JSON.stringify(`${server.url}today/${id}.svg`)}), load(${JSON.stringify(`${server.url}stills/${id}.svg`)})]);
    const w = a.naturalWidth, h = a.naturalHeight, px = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
    const pa = px(a), pb = px(b); let differ = 0, most = 0;
    for (let i = 0; i < pa.length; i += 4) { const d = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])); if (d > 24) differ += 1; most = Math.max(most, d); }
    return JSON.stringify({ size: [w, h, b.naturalWidth, b.naturalHeight], pixels: w * h, differ, share: differ / (w * h), most });
  })()`);
  console.log(`${id} parity: ${result}`);
  await page.goto(`${server.url}today/${id}.svg`); await page.screenshot(path.join(out, `${id}-today.png`));
  await page.goto(`${server.url}stills/${id}.svg`); await page.screenshot(path.join(out, `${id}-layer.png`));
} else if (spatialOpen) {
  // A Spatial button walked as a person does: the mouse moved onto the thing on the canvas (from its label's place down its face, until the scene says
  // the pointer is over a button), pressed and held, then let go; what the page shows at each.
  await page.goto(`${server.url}${where}?${['view=spatial', theme ? `theme=${encodeURIComponent(theme)}` : '', stand ? `stand=${encodeURIComponent(stand)}` : '', flows ? `flows=${encodeURIComponent(flows)}` : ''].filter(Boolean).join('&')}`);
  await page.until('document.querySelector("[data-sl-figure][data-sl-ready]") || document.querySelector("[data-sl-failed]")', 30000).catch(() => null);
  await sleep(1500);
  const state = async () => JSON.parse(await page.until(`JSON.stringify({ hot: !!document.querySelector('[data-sl-host][data-sl-hot]'), cursor: getComputedStyle(document.querySelector('[data-sl-host]')).cursor, trace: document.querySelector('[data-ig-trace][aria-current]')?.textContent ?? null, clock: document.querySelector('[data-sl-clock]')?.textContent ?? null })`, 5000));
  for (const thing of spatialOpen.split(',')) {
    const at = JSON.parse(await page.until(`(() => { const el = document.querySelector('[data-sl-label="${thing}"]'); if (!el) return 'null'; const r = el.getBoundingClientRect(); return JSON.stringify([r.left + r.width / 2, r.bottom]); })()`, 5000));
    if (!at) { console.log(`${thing}: no label on the canvas`); continue; }
    let over = null;
    for (let dy = 0; dy <= 240 && !over; dy += 6) { await page.mouse('mouseMoved', at[0], at[1] + dy); await sleep(40); if ((await state()).hot) over = [at[0], at[1] + dy]; }
    if (!over) { console.log(`${thing}: the pointer found no button below its label`); continue; }
    console.log(`${thing}: over it at ${over.map(Math.round).join(', ')}`, JSON.stringify(await state()));
    await shoot(`${id}-spatial-${thing}-hover`);
    await page.mouse('mousePressed', over[0], over[1]); await sleep(300);
    console.log(`${thing}: held`, JSON.stringify(await state()));
    await shoot(`${id}-spatial-${thing}-held`);
    await page.mouse('mouseReleased', over[0], over[1]); await sleep(every);
    console.log(`${thing}: let go`, JSON.stringify(await state()));
    await shoot(`${id}-spatial-${thing}-open`);
  }
} else if (spatial) {
  const q = ['view=spatial', trace ? `trace=${encodeURIComponent(trace)}` : '', moments.length ? `t=${moments[0]}` : '', theme ? `theme=${encodeURIComponent(theme)}` : '', stand ? `stand=${encodeURIComponent(stand)}` : '', flows ? `flows=${encodeURIComponent(flows)}` : ''].filter(Boolean).join('&');
  await page.goto(`${server.url}${where}?${q}${layout ? `&layout=${encodeURIComponent(layout)}` : ''}`);
  await page.until('document.querySelector("[data-sl-figure][data-sl-ready]") || document.querySelector("[data-sl-failed]") || document.querySelector("[data-ig-spatial] .ig-found")', 30000).catch(() => null);
  await sleep(Number(spatial));
  if (at !== undefined) { await page.evaluate(`document.querySelector('[data-sl-figure]').dispatchEvent(new CustomEvent('sl-show', { detail: { at: ${Number(at)} } }))`); await sleep(settle); }
  await shoot(`${id}${trace ? `-${trace}` : ''}-spatial${moments.length ? `-t${moments[0]}` : ''}${at !== undefined ? `-at${at}` : ''}`);
  for (const [k, step] of (camera ? camera.split(';').filter(Boolean) : []).entries()) {
    const [verb, rest] = step.includes(':') ? step.split(':') : ['wheel', step];
    if (verb === 'tool') {
      const xy = JSON.parse(await page.evaluate(`JSON.stringify((() => { const b = document.querySelector('[data-sl-tool="${rest}"]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())`));
      if (!xy) { console.log(`${step}: the scene has no such control`); continue; }
      await page.mouse('mouseMoved', xy[0], xy[1]); await page.mouse('mousePressed', xy[0], xy[1]); await page.mouse('mouseReleased', xy[0], xy[1]);
    } else if (verb === 'pick') {
      const [x, y] = rest.split(',').map(Number);
      await page.mouse('mouseMoved', x, y); await sleep(150); await page.mouse('mousePressed', x, y); await page.mouse('mouseReleased', x, y);
    } else {
      const [x, y, n] = rest.split(',').map(Number);
      await page.evaluate(`(() => { const c = document.elementFromPoint(${x}, ${y}); for (let k = 0; k < ${Math.abs(n)}; k++) c.dispatchEvent(new WheelEvent('wheel', { clientX: ${x}, clientY: ${y}, deltaY: ${n > 0 ? -120 : 120}, bubbles: true, cancelable: true })); })()`);
    }
    await sleep(settle);
    await shoot(`${id}-spatial-camera-${k + 1}`);
    console.log(`  card: ${await page.evaluate(`(() => { const c = document.querySelector('[data-sl-card]:not([hidden])'); return c ? c.innerText.replace(/\\s+/g, ' ').trim() : null; })()`)}`);
  }
} else {
  const base = `${server.url}${where}`, q = [trace ? `trace=${encodeURIComponent(trace)}` : '', theme ? `theme=${encodeURIComponent(theme)}` : '', layout ? `layout=${encodeURIComponent(layout)}` : '', stand ? `stand=${encodeURIComponent(stand)}` : '', flows ? `flows=${encodeURIComponent(flows)}` : ''].filter(Boolean).join('&');
  const shots = live !== undefined ? [null] : moments.length ? moments.map(Number) : [null];
  for (const t of shots) {
    await page.goto(t === null ? `${base}${q ? `?${q}` : ''}` : `${base}?${[q, `t=${t}`].filter(Boolean).join('&')}`);
    await page.until('document.querySelector("[data-ig-figure][data-ig-ready]") || document.querySelector(".ig-found") || document.querySelector(".ig-lesson")', 30000).catch(() => null);
    await sleep(t === null ? Number(live ?? 600) : settle);
    await shoot(`${id}${trace ? `-${trace}` : ''}${t === null ? '-live' : `-t${t}`}`);
    for (const [k, control] of (press ? press.split(',') : []).entries()) {
      await page.evaluate(`(() => {
        const pick = document.querySelector('[data-ig-layout]');
        if (${JSON.stringify(control)}.startsWith('layout=') && pick) { pick.value = ${JSON.stringify(control.slice('layout='.length))}; pick.dispatchEvent(new Event('change', { bubbles: true })); return; }
        const sp = document.querySelector('[data-ig-spatial]'), view = sp && !sp.hidden ? ['data-sl-time', 'data-sl-tool'] : ['data-ig-time', 'data-ig-tool'];
        const el = [...view, 'data-ig-trace', 'data-ig-view', 'data-ig-theme'].map((a) => document.querySelector('[' + a + '="${control}"]')).find(Boolean);
        if (el) el.click();
      })()`);
      await sleep(every);
      await shoot(`${id}${trace ? `-${trace}` : ''}-press${k + 1}-${control}`);
    }
    // The pointer over a thing, and a press of it, as a person's mouse gives them: the browser's own mouse, moved to the middle of the thing's
    // button (the group the keyboard reaches, else its first), hit-tested and held by the drawing as a real press is. Each line says which thing
    // the mouse is over, so a walk never passes on events a person's mouse would not give.
    const point = async (/** @type {string} */ thing, /** @type {string[]} */ kinds) => {
      const at = await page.evaluate(`(() => {
        const g = document.querySelector('[data-ig-thing="' + ${JSON.stringify(thing)} + '"][tabindex]') || document.querySelector('[data-ig-thing="' + ${JSON.stringify(thing)} + '"]');
        if (!g) return null;
        const r = g.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (!at) return null;
      for (const kind of kinds) await page.mouse(kind, at.x, at.y);
      return page.evaluate(`(() => {
        const el = document.elementFromPoint(${at.x}, ${at.y}), g = el && el.closest('[data-ig-thing]');
        const hot = document.querySelector('[data-ig-thing].is-hot'), body = document.querySelector('[data-ig-link].is-hot [data-ig-body] path');
        return { over: g ? g.getAttribute('data-ig-thing') : 'nothing', cursor: el ? getComputedStyle(el).cursor : 'none', opens: g && g.getAttribute('data-ig-opens'), lit: document.querySelectorAll('.is-hot').length, dimmed: document.querySelectorAll('.is-off').length, trace: new URL(location.href).searchParams.get('trace'),
          glow: hot ? getComputedStyle(hot).filter : 'none', march: body ? getComputedStyle(body).animationDuration : 'none' };
      })()`);
    };
    for (const thing of hover ? hover.split(',') : []) {
      const found = await point(thing, ['mouseMoved']);
      console.log(`${thing}: ${found ? `the mouse over ${found.over}, cursor ${found.cursor}, opens ${found.opens ?? 'nothing'}, ${found.lit} parts lit, glowing ${found.glow}, dots marching a beat in ${found.march}` : 'no such thing drawn'}`);
      await sleep(400);
      await shoot(`${id}-hover-${thing}`);
    }
    for (const thing of opens ? opens.split(',') : []) {
      const found = await point(thing, ['mouseMoved', 'mousePressed', 'mouseReleased']);
      console.log(`${thing} clicked: ${found ? `the mouse over ${found.over}, its trace ${found.trace ?? 'none'} picked, ${found.dimmed} parts off it dimmed` : 'no such thing drawn'}`);
      await sleep(every);
      await shoot(`${id}-open-${thing}`);
    }
    // A press held: the pointer down on the thing and kept there, the thing's joints as they stand under it, then let go.
    const joints = (/** @type {string} */ thing) => page.evaluate(`(() => [...document.querySelectorAll('[data-ig-thing="' + ${JSON.stringify(thing)} + '"] [data-ig-joint]')]
      .map((j) => j.getAttribute('data-ig-joint') + ' ' + (j.getAttribute('transform') || 'opacity ' + (j.getAttribute('opacity') ?? 1)))
      .filter((v, i, all) => all.indexOf(v) === i).join('; '))()`);
    for (const thing of held ? held.split(',') : []) {
      const found = await point(thing, ['mouseMoved', 'mousePressed']);
      if (!found) { console.log(`${thing}: no such thing drawn`); continue; }
      await sleep(400);
      console.log(`${thing} held, the mouse over ${found.over}: ${await joints(thing)}`);
      await shoot(`${id}-hold-${thing}`);
      await point(thing, ['mouseReleased']);
      await sleep(every);
      console.log(`${thing} let go: ${await joints(thing)}`);
      await shoot(`${id}-release-${thing}`);
    }
    // Enter held on a thing's button and let go, as a keyboard gives it: the button the page made focusable takes the focus, and the browser's own
    // key goes to it.
    const key = async (/** @type {string} */ thing, /** @type {string} */ kind) => {
      const focused = kind === 'keyDown' ? await page.evaluate(`(() => { const g = document.querySelector('[data-ig-thing="' + ${JSON.stringify(thing)} + '"][tabindex]'); if (!g) return false; g.focus(); return true; })()`) : true;
      if (focused) await page.key(kind, 'Enter');
      return focused;
    };
    for (const thing of entered ? entered.split(',') : []) {
      if (!(await key(thing, 'keyDown'))) { console.log(`${thing}: no button the keyboard reaches`); continue; }
      await sleep(400);
      console.log(`${thing} Enter held: ${await joints(thing)}`);
      await key(thing, 'keyUp');
      await sleep(every);
      const trace = await page.evaluate(`new URL(location.href).searchParams.get('trace')`);
      console.log(`${thing} Enter let go: ${await joints(thing)}; trace ${trace ?? 'none'}`);
      await shoot(`${id}-enter-${thing}`);
    }
  }
}
await page.close();
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);

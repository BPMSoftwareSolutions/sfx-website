// @ts-check
/**
 * The screens in the browser: they read bundle.json and the app's icon sprite, draw each state with js/app.js, and send every click,
 * keystroke and key to the one step (js/app.js step), as the scenes do. They add only what a page adds: the camera over the drawing (the
 * circuit maintenance design's js/camera.js), the popup a part opens on hover or focus, the theme, and a try's dot travelling the command's
 * circuit along its own wires (that design's js/lights.js routeOf), lighting each part as it passes and leaving it lit. With ?scene=<id> they
 * hand the page to the scene player (js/player.js). Framed (&framed=1), they stand inside another page's shell and take its theme. An
 * engineering object opened whose source the screens don't hold is read once where the estate keeps it (the server's source/), and kept for
 * the page's life. SQL's page is SSMS's: its keys are kinds.json `sql.commands` (chords too), its splitters and a grid's column edges are
 * dragged, a grid's cells are selected by click, drag, Shift and Ctrl and by the keys, a right-click opens the menu a part names, tabs are
 * dragged to reorder and closed by a middle click, an object is dragged into the editor as its name, Ctrl+wheel zooms; a query runs on the
 * page's clock (look.json `sql.tickMs`); what a command asks of the page (`fx`: the clipboard, a download, a file to open, an edit through the
 * text box's own undo, a selection, a focus) is done here; and the layout a person leaves is kept in the browser.
 *
 *   prototype.html[?scene=<id>][&at=<beat>][&play=0][&guided=1][&theme=light|dark][&open=<command>][&sel=<part>][&framed=1]
 */
import { initial, step, view, popupOf } from './app.js';
import { cmdOf, enabledOf, runningOf, tabOf, uiOf } from './sql.js';
import { widthsOf } from './sql-grid.js';
import { posOf } from './sql-text.js';
import { routeOf } from '../../circuit-maintenance/js/lights.js';
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from '../../circuit-maintenance/js/camera.js';
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';

const q = new URLSearchParams(location.search);
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('icons.svg').then((r) => r.text());
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('cm-theme') ?? 'dark';
const framed = q.get('framed') === '1';
const holder = (() => { try { return framed && window.parent !== window ? window.parent.document.documentElement : null; } catch { return null; } })();
if (holder) {
  const follow = () => { root.dataset.theme = holder.getAttribute('data-theme') ?? root.dataset.theme; };
  follow();
  new MutationObserver(follow).observe(holder, { attributes: true, attributeFilter: ['data-theme'] });
}

const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const popEl = /** @type {HTMLElement} */ (document.getElementById('pop'));
const CAM = D.look.camera, RUN = D.look.run;
const LIGHTS = Object.keys(D.engine.surface.lights);

/** SQL's layout as the person left it (never in a scene, which starts as its data says). */
const UI = 'acm-sql-ui';
const keptUi = (() => { if (q.get('scene')) return undefined; try { return JSON.parse(localStorage.getItem(UI) ?? 'null') ?? undefined; } catch { return undefined; } })();
/** @type {any} */
let S = initial(D, { ...(q.get('open') ? { cap: q.get('open') } : {}), ...(q.get('sel') ? { sel: q.get('sel') } : {}), ...(q.get('view') === 'sql' ? { sql: q.get('db') ?? true } : {}), ...(q.get('view') === 'gcp' || q.get('view') === 'estimate' ? { area: q.get('view') } : {}), ...(q.get('view') === 'ready' ? { ready: true } : {}), framed, ui: keptUi });
/** The camera: which drawing and framing it holds, its box, whether it follows what is open. */
const cam = { drawing: '', key: '', /** @type {any} */ box: null, follow: true, glide: 0 };
let runTok = 0;
/** What the lens last lit on a circuit, so a part that comes into view does so once. */
let litWas = '';
/** @type {Promise<void>} */
let running = Promise.resolve();

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const svgOf = () => /** @type {SVGSVGElement | null} */ (app.querySelector('.canvas > svg'));
const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.canvas'));

// ------------------------------------------------------------------ drawing

/** Draw the state in place: only what differs changes, so typing never redraws the screen; keep the field typed into and the lens's scroll. @param {{ glide?: boolean }} [o] */
function render(o = {}) {
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  const belowWas = app.querySelector('.below');
  const scrollKey = `${S.view}|${S.cap}|${S.sel}|${S.panel}|${S.editor?.id ?? ''}|${S.P?.open ?? ''}|${S.Y?.gain ?? ''}`;
  const scroll = belowWas && belowWas.getAttribute('data-key') === scrollKey ? belowWas.scrollTop : null;
  // An editor opened scrolls into view; one that is always part of its lens (data-inline: the estimate's choices and settings) does not.
  const editorWas = !!app.querySelector('.editor:not([data-inline])');
  morph(app, view(S, D, hooks.strip));
  // Every panel is the person's to size, hide and bring back (data/look.json panels, the splitter the designs share); SQL keeps its own.
  resizable(app, D.look.panels, { key: 'ac-panels', words: D.surface.panels });
  const below = app.querySelector('.below');
  if (below) { below.setAttribute('data-key', scrollKey); if (scroll != null) below.scrollTop = scroll; else below.scrollTop = 0; }
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* a field without a caret */ } }
  }
  const ed = app.querySelector('.editor:not([data-inline])');
  if (ed && !editorWas) ed.scrollIntoView({ block: 'nearest' });
  // What an expression just created is lit on the circuit it resolves into: when that changes, the part comes into view, so the person sees
  // the circuit the expression made, not the emptied field it was pasted into.
  const lit = [...app.querySelectorAll(`.below .${D.flow.lit}`)], litNow = lit.map((e) => e.getAttribute('data-t')).join(' ');
  if (lit.length && litNow !== litWas) lit[0].scrollIntoView({ block: 'center' });
  litWas = litNow;
  camera(o.glide !== false);
  for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
  for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', document.body.classList.contains('is-expanded'));
  readSource();
  if (S.view === 'sql') afterSql();
}

/** Sources read here, by key, for the page's life. @type {Map<string, any>} */
const got = new Map();
const reading = new Set();
/** The object open in an area, read where the estate keeps it when the screens don't hold its source. */
function readSource() {
  const open = S.view === 'sql' ? S.Q.tabs.find((/** @type {any} */ x) => x.id === S.Q.at) : null;
  const t = open ? (open.key && open.text == null ? open.key : null) : S.view === 'area' && typeof S.sel === 'string' && S.sel.startsWith('obj:') ? S.sel.slice(4) : null;
  if (!t || S.X.src[t] || D.sources[t] || S.X.installed[t]?.source) return;
  const db = t.slice(0, t.indexOf(':')), name = t.slice(t.indexOf(':') + 1);
  if (D.engineering.databases.find((/** @type {any} */ d) => d.id === db)?.objects.some((/** @type {any[]} */ o) => o[2] === 'U' && `${o[0]}.${o[1]}` === name)) return;
  const keep = (/** @type {any} */ v) => { got.set(t, v); S = step(S, { loaded: { ...v, key: t } }, D); render({ glide: false }); };
  if (got.has(t)) { keep(got.get(t)); return; }
  if (reading.has(t)) return;
  reading.add(t);
  fetch(`source/${db}/${name}`).then((r) => r.json()).then(keep, (e) => keep({ key: t, error: String(e) })).finally(() => reading.delete(t));
}

// ------------------------------------------------------------------ camera

/** Frame the drawing: what is open while following (gliding when it changes), otherwise where the person left it. @param {boolean} glide */
function camera(glide) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
  const drawing = S.view === 'circuit' ? `circuit:${S.cap}` : S.view === 'area' ? `area:${S.area}` : S.view === 'consumer' ? `consumer:${S.consumer}` : 'catalogue';
  const key = `${drawing}|${S.sel ?? ''}`;
  const cw = cv.clientWidth, ch = cv.clientHeight;
  const same = drawing === cam.drawing && !!cam.box;
  cam.drawing = drawing;
  if (!cam.follow) {
    if (!same) cam.box = frameOf(wholeOf(svg), wholeOf(svg), cw, ch, 99);
    const s = Math.min(cw / cam.box.w, ch / cam.box.h);
    cam.box = { x: cam.box.x + cam.box.w / 2 - cw / s / 2, y: cam.box.y + cam.box.h / 2 - ch / s / 2, w: cw / s, h: ch / s };
    setBox(svg, cam.box);
    return;
  }
  const want = framing(svg, cw, ch, CAM);
  const changed = key !== cam.key;
  cam.key = key;
  if (same && changed && glide) { setBox(svg, cam.box); glideTo(want); return; }
  if (same && cam.glide) { setBox(svg, cam.box); return; }
  cam.glide = 0;
  cam.box = want;
  setBox(svg, want);
}

/** Glide the camera to a box. @param {any} to @param {number} [ms] */
function glideTo(to, ms = CAM.glide) {
  const from = cam.box ?? to;
  const id = ++cam.glide;
  const t0 = performance.now();
  return new Promise((done) => {
    const tick = (/** @type {number} */ now) => {
      if (id !== cam.glide) return done(undefined);
      const k = Math.min(1, (now - t0) / Math.max(1, ms / speed()));
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      cam.box = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
      const svg = svgOf();
      if (svg) setBox(svg, cam.box);
      if (k < 1) requestAnimationFrame(tick); else { cam.glide = 0; done(undefined); }
    };
    requestAnimationFrame(tick);
  });
}

/** The person takes the camera, and keeps it until they ask it to follow again. */
function takeOver() { cam.follow = false; cam.glide = 0; for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.remove('on'); }

/** A camera control. @param {string} k */
function camCommand(k) {
  const svg = svgOf();
  if (!svg) return;
  if (k === 'fit') { cam.follow = true; cam.key = ''; render(); return; }
  if (k === 'expand') { document.body.classList.toggle('is-expanded'); cam.key = ''; render({ glide: false }); return; }
  const f = k === 'zoom-in' ? 0.78 : 1.28;
  const b = cam.box ?? wholeOf(svg);
  takeOver();
  glideTo({ x: b.x + (b.w * (1 - f)) / 2, y: b.y + (b.h * (1 - f)) / 2, w: b.w * f, h: b.h * f }, 220);
}

/** Bring a part of the drawing into view, at the same scale, for the scene's cursor. @param {string} t */
function reveal(t) {
  const svg = svgOf(), cv = canvasOf();
  const el = document.querySelector(`[data-t="${CSS.escape(t)}"]`);
  if (!el) return Promise.resolve();
  if (!svg || !svg.contains(el)) { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return sleep(260); }
  const [b] = boxesOf(svg, [t]);
  const v = cam.box ?? wholeOf(svg);
  if (!b || (b.x >= v.x && b.y >= v.y && b.x + b.w <= v.x + v.w && b.y + b.h <= v.y + v.h)) return Promise.resolve();
  const whole = wholeOf(svg);
  const want = b.w > v.w * 0.9 || b.h > v.h * 0.9 ? frameOf(unionOf([b], CAM.margin) ?? b, whole, cv?.clientWidth ?? 1, cv?.clientHeight ?? 1, CAM.most) : { ...v, x: b.x + b.w / 2 - v.w / 2, y: b.y + b.h / 2 - v.h / 2 };
  return glideTo(want, CAM.glide);
}

// ------------------------------------------------------------------ popups

/** Show a part's popup beside it, kept inside the window: a canvas part's from its data, an icon's of a lens row from its own markup. @param {string} t */
function pop(t) {
  const el = document.querySelector(`.canvas [data-t="${CSS.escape(t)}"], .gp-ico[data-t="${CSS.escape(t)}"]`);
  if (!el) return;
  const html = el.classList.contains('gp-ico') ? el.querySelector('.pop')?.innerHTML ?? '' : popupOf(S, D, t);
  if (!html) { unpop(); return; }
  popEl.innerHTML = html;
  popEl.hidden = false;
  const r = el.getBoundingClientRect(), p = popEl.getBoundingClientRect();
  let x = r.right + 12, y = r.top;
  if (el.classList.contains('gp-ico')) {
    // An icon of a row: above it (below when there is no room), so it never covers the icons beside it.
    x = Math.min(Math.max(8, r.left), innerWidth - p.width - 8);
    y = r.top - p.height - 10;
    if (y < 8) y = r.bottom + 10;
  } else {
    if (x + p.width > innerWidth - 8) x = Math.max(8, r.left - p.width - 12);
    if (y + p.height > innerHeight - 8) y = Math.max(8, innerHeight - p.height - 8);
  }
  popEl.style.left = `${x}px`;
  popEl.style.top = `${Math.max(8, y)}px`;
}
const unpop = () => { popEl.hidden = true; };

// ------------------------------------------------------------------ commands

/** @type {{ speed: number, guard: ((el: Element) => boolean) | null, onDispatch: ((t: string) => void) | null }} */
const hooks = { speed: 1, guard: null, onDispatch: null, strip: '' };
const speed = () => hooks.speed || 1;

/** One command, as a click or a scene sends it. Returns when what it starts (a try's dot) has finished. @param {any} c @param {string} [t] */
function dispatch(c, t) {
  if (c.theme) { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('cm-theme', root.dataset.theme); hooks.onDispatch?.(t ?? ''); return Promise.resolve(); }
  if (c.cam) { camCommand(c.cam); hooks.onDispatch?.(t ?? ''); return Promise.resolve(); }
  const was = S;
  S = step(S, c, D);
  sqlFx('before');
  unpop();
  runTok += 1;
  render();
  sqlFx('after');
  if (was.view !== S.view) intro();
  if (S.run && S.run !== was.run) running = playRun(runTok);
  clockRun();
  hooks.onDispatch?.(t ?? '');
  return S.view === 'sql' ? sqlDone() : running;
}

/** Type into a field, as a person's keystroke does. @param {string} name @param {string} value */
function type(name, value) { S = step(S, { form: { [name]: value } }, D); render({ glide: false }); }

/** Set the state outright (the player's step back and forward). @param {any} next */
function setState(next) { runTok += 1; unpop(); S = next; cam.key = ''; lastTab = null; render({ glide: false }); if (runningOf(S)) clockRun(); else settle(); }

function intro() { document.body.classList.add('estate-intro'); setTimeout(() => document.body.classList.remove('estate-intro'), 2600); }

/** A try's dot along its route, lighting each part as it passes and leaving it lit, the camera following while it may. @param {number} tok */
async function playRun(tok) {
  const svg = svgOf();
  if (!svg || !S.run || S.view !== 'circuit') return;
  const r = S.run.result, cap = S.run.cap;
  const route = routeOf({ ...S.E, roles: [] }, D.engine, cap, r);
  const parts = new Map([...svg.querySelectorAll('.part[data-t]')].map((e) => [/** @type {any} */ (e).dataset.t, e]));
  for (const p of parts.values()) p.classList.remove(...LIGHTS);
  for (const w of svg.querySelectorAll('.w-lit')) w.classList.remove('w-lit');
  const strip = app.querySelector('.strip');
  strip?.classList.add('is-playing');
  const stripItems = strip ? [...strip.querySelectorAll('li')] : [];
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('r', '6'); dot.setAttribute('class', 'dot');
  svg.appendChild(dot);
  const centre = (/** @type {string} */ t) => { const b = boxesOf(svg, [t])[0]; return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null; };
  const wireOf = (/** @type {string} */ a, /** @type {string} */ b) => {
    for (const w of svg.querySelectorAll('path.w')) {
      const f = w.getAttribute('data-from'), to = w.getAttribute('data-to');
      if (f === a && to === b) return { w: /** @type {SVGPathElement} */ (w), back: false };
      if (f === b && to === a) return { w: /** @type {SVGPathElement} */ (w), back: true };
    }
    return null;
  };
  let prev = /** @type {string | null} */ (null), stepN = 0;
  const live = () => tok === runTok && svg.isConnected;
  try {
    for (let i = 0; i < route.length; i += 1) {
      const s = route[i];
      if (!live()) return;
      const el = parts.get(s.t);
      const to = el ? centre(s.t) : null;
      if (!el || !to) continue;
      const ms = RUN.hop / speed();
      const wire = prev ? wireOf(prev, s.t) : null;
      if (wire) {
        const L = wire.w.getTotalLength(), t0 = performance.now();
        await new Promise((done) => {
          const tick = (/** @type {number} */ now) => {
            if (!live()) return done(undefined);
            const k = Math.min(1, (now - t0) / ms);
            const pt = wire.w.getPointAtLength((wire.back ? 1 - k : k) * L);
            dot.setAttribute('cx', String(pt.x)); dot.setAttribute('cy', String(pt.y));
            if (k < 1) requestAnimationFrame(tick); else done(undefined);
          };
          requestAnimationFrame(tick);
        });
        wire.w.classList.add('w-lit');
      } else {
        dot.setAttribute('cx', String(to.x)); dot.setAttribute('cy', String(to.y));
        if (prev) await sleep(ms / 2);
      }
      if (!live()) return;
      if (s.cls) { el.classList.remove(...LIGHTS); el.classList.add(s.cls); }
      if (s.t.startsWith('operation:') && s.cls === 'lt-current') {
        if (cam.follow) {
          const group = [s.t];
          for (let j = i + 1; j < route.length && route[j].t !== s.t; j += 1) group.push(route[j].t);
          const want = unionOf(boxesOf(svg, group), CAM.margin * 2);
          const cv = canvasOf();
          if (want && cv) glideTo(frameOf(want, wholeOf(svg), cv.clientWidth, cv.clientHeight, CAM.most * 0.8), RUN.hop * 2);
        }
        await sleep(RUN.step / speed());
      }
      if (s.t.startsWith('operation:') && (s.cls === 'lt-ok' || s.cls === 'lt-fail')) { stripItems[stepN]?.classList.add('is-shown'); stepN += 1; }
      if (s.t === 'then' || s.t.startsWith('variant:') || s.t === 'unmatched') stripItems[stripItems.length - 1]?.classList.add('is-shown');
      prev = s.t;
    }
    await sleep(RUN.end / speed());
  } finally {
    dot.remove();
    if (tok === runTok) {
      strip?.classList.remove('is-playing');
      for (const li of stripItems) li.classList.add('is-shown');
      if (cam.follow) { const svg2 = svgOf(), cv = canvasOf(); if (svg2 && cv) glideTo(framing(svg2, cv.clientWidth, cv.clientHeight, CAM)); }
    }
  }
}

// ------------------------------------------------------------------ the person's hands

let drag = /** @type {{ x: number, y: number, box: any, moved: boolean } | null} */ (null);
let swallowClick = false;
app.addEventListener('pointerdown', (ev) => {
  const cv = /** @type {HTMLElement} */ (ev.target).closest('.canvas');
  if (!cv || ev.button !== 0 || S.view === 'sql') return;
  const svg = svgOf();
  drag = { x: ev.clientX, y: ev.clientY, box: cam.box ?? (svg ? wholeOf(svg) : null), moved: false };
});
addEventListener('pointermove', (ev) => {
  if (!drag || !drag.box) return;
  const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < CAM.drag) return;
  if (!drag.moved) { drag.moved = true; takeOver(); canvasOf()?.classList.add('is-dragging'); unpop(); }
  const cv = canvasOf(), svg = svgOf();
  if (!cv || !svg) return;
  const k = drag.box.w / cv.clientWidth;
  cam.box = { ...drag.box, x: drag.box.x - dx * k, y: drag.box.y - dy * k };
  setBox(svg, cam.box);
});
addEventListener('pointerup', () => { if (drag?.moved) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 0); } drag = null; canvasOf()?.classList.remove('is-dragging'); });
app.addEventListener('wheel', (ev) => {
  const cv = /** @type {HTMLElement} */ (ev.target).closest('.canvas'), svg = svgOf();
  if (!cv || !svg) return;
  ev.preventDefault();
  takeOver();
  const b = cam.box ?? wholeOf(svg), r = cv.getBoundingClientRect();
  const f = Math.exp(ev.deltaY * CAM.wheel);
  const px = b.x + ((ev.clientX - r.left) / r.width) * b.w, py = b.y + ((ev.clientY - r.top) / r.height) * b.h;
  cam.box = { x: px - (px - b.x) * f, y: py - (py - b.y) * f, w: b.w * f, h: b.h * f };
  setBox(svg, cam.box);
}, { passive: false });

document.addEventListener('click', (ev) => {
  if (swallowClick) { ev.preventDefault(); return; }
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-cmd]'));
  if (!el || /** @type {any} */ (el).disabled || !app.contains(el)) return;
  if (hooks.guard && !hooks.guard(el)) { ev.preventDefault(); ev.stopPropagation(); return; }
  // A grid's headers and corner are pressed on pointerdown (with Shift, Ctrl and a drag); their click is the keyboard's, or a guided turn's.
  if (S.view === 'sql' && ev.detail > 0 && el.closest('.sx-grid') && !hooks.guard) return;
  let c = JSON.parse(el.dataset.cmd ?? '{}');
  if (c.pick && (ev.shiftKey || ev.ctrlKey || ev.metaKey)) c = { ...c, pick: { ...c.pick, shift: ev.shiftKey, ctrl: ev.ctrlKey || ev.metaKey } };
  if (S.view === 'sql') syncCaret();
  dispatch(c, el.dataset.t);
}, true);
document.addEventListener('keydown', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  if ((ev.key === 'Enter' || ev.key === ' ') && el.matches?.('[role="button"][data-cmd]:not(button)')) {
    ev.preventDefault();
    if (hooks.guard && !hooks.guard(el)) return;
    dispatch(JSON.parse(el.dataset.cmd ?? '{}'), el.dataset.t);
    return;
  }
  if (S.view === 'sql' && !hooks.guard && sqlKey(ev)) return;
  if (ev.key === 'Escape' && !hooks.guard) dispatch({ up: true });
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (muted) return;
  if (el.dataset.ui) { dispatch({ ui: { [el.dataset.ui]: Number(el.value) } }); return; }
  if (!el.dataset.form || (hooks.guard && !hooks.guard(el))) return;
  if (el.matches('.sx-ta')) { typeSql(/** @type {any} */ (el), /** @type {InputEvent} */ (ev)); return; }
  type(el.dataset.form, el.value);
});
/** A part's popup: in SQL only an object's, in Object Explorer. @param {Element | null} el */
const popFor = (el) => { const t = /** @type {HTMLElement | null} */ (el)?.dataset.t; if (t && (S.view !== 'sql' || t.startsWith('obj:'))) pop(t); };
app.addEventListener('pointerover', (ev) => {
  if (drag?.moved) return;
  popFor(/** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t], .gp-ico[data-t]'));
});
app.addEventListener('pointerout', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t], .gp-ico[data-t]');
  if (el && !el.contains(/** @type {Node | null} */ (ev.relatedTarget))) unpop();
});
app.addEventListener('focusin', (ev) => popFor(/** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t], .gp-ico[data-t]')));
app.addEventListener('focusout', () => unpop());
addEventListener('resize', () => { cam.key = ''; render({ glide: false }); });

// ------------------------------------------------------------------ SQL: the clock, what a command asks of the page, and the person's hands

const L = D.look.sql, KS = D.kinds.sql;
const inScene = () => new URLSearchParams(location.search).has('scene');
/** A scene playing on its own touches nothing outside the page (the clipboard, downloads, files) and takes no focus; a guided turn is the person's. */
const quiet = () => inScene() && !hooks.guard;
const taOf = () => /** @type {HTMLTextAreaElement | null} */ (app.querySelector('.sx-ta'));
/** A point in the page, where it is in SQL's workspace (a right-click menu stands there). @param {number} x @param {number} y @returns {[number, number]} */
const atOf = (x, y) => { const r = app.querySelector('.sx')?.getBoundingClientRect(); return r ? [x - r.left, y - r.top] : [x, y]; };
const clampTo = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.round(Math.max(lo, Math.min(hi, v)));

// The clock: a running query moves on in real time (at the player's speed), each batch ending when its time comes.
/** @type {(() => void)[]} */
let waiters = [];
let clockId = 0, clockAt = 0;
const settle = () => { const w = waiters; waiters = []; for (const f of w) f(); };
/** A promise kept when no query runs (what a scene's click waits for). */
const sqlDone = () => (runningOf(S) ? new Promise((r) => { waiters.push(() => r(undefined)); }) : Promise.resolve());
function clockRun() {
  if (clockId || !runningOf(S)) return;
  clockAt = performance.now();
  clockId = window.setTimeout(clockTick, L.tickMs);
}
function clockTick() {
  clockId = 0;
  if (!runningOf(S)) { settle(); return; }
  const now = performance.now(), ms = (now - clockAt) * speed();
  clockAt = now;
  S = step(S, { tick: ms }, D);
  sqlFx('before');
  render({ glide: false });
  sqlFx('after');
  if (runningOf(S)) clockId = window.setTimeout(clockTick, L.tickMs); else settle();
}

// What a command asks of the page.
let muted = false;
/** An edit made through the text box's own undo: only the part that differs is replaced, so Ctrl+Z takes it back. @param {HTMLTextAreaElement} ta @param {string} b */
function editThrough(ta, b) {
  const a = ta.value;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j += 1;
  const top = ta.scrollTop, left = ta.scrollLeft, put = b.slice(i, b.length - j);
  muted = true;
  try {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(i, a.length - j);
    if (!document.execCommand(put ? 'insertText' : 'delete', false, put) || ta.value !== b) ta.value = b;
  } finally { muted = false; }
  ta.scrollTop = top; ta.scrollLeft = left;
}
/** Scroll the editor so a place in it shows. @param {HTMLTextAreaElement} ta @param {number} at */
function revealCaret(ta, at) {
  const cs = getComputedStyle(ta), lh = parseFloat(cs.lineHeight) || L.line, pad = parseFloat(cs.paddingTop) || 0;
  const y = pad + (posOf(ta.value, at).ln - 1) * lh;
  if (y < ta.scrollTop || y + lh > ta.scrollTop + ta.clientHeight) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
  syncCode();
}
const FOCUS = /** @type {Record<string, string>} */ ({ find: '[data-t="input:find"]', goto: '[data-t="input:line"]', editor: '.sx-ta', db: '.sx-db-b.on' });
/** @param {string} text */
function copyText(text) {
  const by = () => { const was = /** @type {HTMLElement | null} */ (document.activeElement); const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-9999px;opacity:0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); was?.focus?.({ preventScroll: true }); };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(by); else by();
}
/** @param {{ name: string, type: string, text: string }} f */
function download(f) {
  const u = URL.createObjectURL(new Blob([f.text], { type: f.type }));
  const a = Object.assign(document.createElement('a'), { href: u, download: f.name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
/** The text box's own command: undo, redo, cut, copy, paste, select all. @param {HTMLTextAreaElement} ta @param {string} op */
function nativeOp(ta, op) {
  ta.focus({ preventScroll: true });
  if (op === 'selectAll') { ta.select(); return; }
  if (op === 'paste') { navigator.clipboard?.readText?.().then((t) => { ta.focus({ preventScroll: true }); document.execCommand('insertText', false, t); }, () => {}); return; }
  document.execCommand(op);
}
const fileIn = Object.assign(document.createElement('input'), { type: 'file', accept: '.sql,.txt,text/plain', hidden: true });
document.body.appendChild(fileIn);
fileIn.addEventListener('change', async () => { const f = fileIn.files?.[0]; fileIn.value = ''; if (f) dispatch({ opened: { name: f.name, text: await f.text() } }); });

/** Before drawing, an edit through the text box's undo; after, the selection, the focus, the clipboard, a download, a file to open, the text box's own command. @param {'before' | 'after'} phase */
function sqlFx(phase) {
  const fx = S.fx;
  if (!fx) return;
  const ta = taOf();
  if (phase === 'before') { if (fx.text != null && ta && ta.value !== fx.text && !quiet()) editThrough(ta, fx.text); return; }
  S = { ...S, fx: null };
  const sel = fx.sel ?? fx.select;
  if (sel && ta) { try { ta.setSelectionRange(sel[0], sel[1]); } catch { /* not a text box now */ } if (!quiet() && !fx.keep) ta.focus({ preventScroll: true }); revealCaret(ta, sel[0]); }
  if (quiet()) return;
  if (fx.focus) { const el = /** @type {HTMLElement | null} */ (app.querySelector(FOCUS[fx.focus] ?? '')); el?.focus({ preventScroll: true }); if (el instanceof HTMLInputElement) el.select(); }
  if (fx.copy != null) copyText(fx.copy);
  if (fx.download) download(fx.download);
  if (fx.open) fileIn.click();
  if (fx.native && ta) nativeOp(ta, fx.native);
}

// The editor: the source under it follows its scroll (and IntelliSense's list with it); the caret is kept in the state; each tab keeps its place.
/** Each tab's scroll, for the page's life. @type {Map<string, [number, number]>} */
const scrolls = new Map();
let lastTab = /** @type {string | null} */ (null);
function syncCode() {
  const ta = taOf(), hl = /** @type {HTMLElement | null} */ (app.querySelector('.sx-hl'));
  if (!ta || !hl) return;
  hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft;
  const code = /** @type {HTMLElement} */ (ta.parentElement);
  code.style.setProperty('--st', `${ta.scrollTop}px`); code.style.setProperty('--sl', `${ta.scrollLeft}px`);
  if (S.Q.at && lastTab === S.Q.at) scrolls.set(S.Q.at, [ta.scrollTop, ta.scrollLeft]);
}
app.addEventListener('scroll', (ev) => { if (/** @type {HTMLElement} */ (ev.target).matches?.('.sx-ta')) syncCode(); }, true);
/** The caret and selection the person left, into the state. Returns whether they moved. */
function syncCaret() {
  const ta = taOf(), tab = S.view === 'sql' ? tabOf(S) : null;
  if (!ta || !tab || tab.text == null || ta.value !== tab.text) return false;
  const c = [ta.selectionStart, ta.selectionEnd];
  if (tab.sel?.[0] === c[0] && tab.sel?.[1] === c[1]) return false;
  S = step(S, { caret: c }, D);
  return true;
}
let caretFrame = 0;
document.addEventListener('selectionchange', () => {
  if (muted || caretFrame || document.activeElement !== taOf()) return;
  caretFrame = requestAnimationFrame(() => { caretFrame = 0; if (syncCaret()) render({ glide: false }); });
});
/** A keystroke in the editor: the text and the caret, and IntelliSense's list as a word is typed. @param {HTMLTextAreaElement} ta @param {InputEvent} ev */
function typeSql(ta, ev) {
  S = step(S, { form: { sql: ta.value } }, D);
  S = step(S, { caret: [ta.selectionStart, ta.selectionEnd] }, D);
  const how = ev.inputType ?? '';
  if ((how === 'insertText' && /[\w.[]$/.test(ev.data ?? '')) || (S.Q.suggest && how.startsWith('delete'))) S = step(S, { suggest: 'auto' }, D);
  render({ glide: false });
}

let revealAt = false;
/** After SQL is drawn: a tab switched to gets back its caret and scroll, the grid's active cell shows, a right-click menu stays on the screen, and the layout is kept. */
function afterSql() {
  const ta = taOf(), tab = tabOf(S);
  // An empty text box has no text node, so the next drawing's would be moved into it, leaving the drawn box empty and its value with it:
  // the text box keeps a text node of its own, which the drawing's is patched into.
  if (ta && !ta.firstChild) ta.appendChild(document.createTextNode(''));
  if (ta && tab && tab.id !== lastTab) {
    const sel = tab.sel ?? [0, 0];
    try { ta.setSelectionRange(sel[0], sel[1]); } catch { /* not a text box now */ }
    const sc = scrolls.get(tab.id) ?? [0, 0];
    ta.scrollTop = sc[0]; ta.scrollLeft = sc[1];
  }
  lastTab = tab?.id ?? null;
  syncCode();
  if (revealAt) { revealAt = false; app.querySelector('.sx-gw:focus-within td.at, .sx-gw:focus td.at')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  const ctx = /** @type {HTMLElement | null} */ (app.querySelector('.sx-ctx:not(.at-default)')), box = app.querySelector('.sx')?.getBoundingClientRect();
  if (ctx && box) {
    const r = ctx.getBoundingClientRect();
    if (r.right > box.right - 4) ctx.style.left = `${Math.max(4, box.width - r.width - 4)}px`;
    if (r.bottom > box.bottom - 4) ctx.style.top = `${Math.max(4, box.height - r.height - 4)}px`;
  }
  if (!inScene()) {
    const { full, ...keep } = S.Q.ui;
    const j = JSON.stringify(keep);
    if (j !== keptJson) { keptJson = j; try { localStorage.setItem(UI, j); } catch { /* the browser keeps nothing */ } }
  }
}
let keptJson = JSON.stringify(keptUi ?? null);

// The keys: kinds.json `sql.commands`, as SSMS has them, chords too; a key the text box owns (native) is left to it.
/** A key as the commands name it: Ctrl, Shift, Alt, then the key. @param {string} spec */
const normKey = (spec) => { const p = spec.split('+'); const k = /** @type {string} */ (p.pop()); return `${p.includes('Ctrl') ? 'Ctrl+' : ''}${p.includes('Shift') ? 'Shift+' : ''}${p.includes('Alt') ? 'Alt+' : ''}${k}`; };
/** @param {KeyboardEvent} ev */
const strokeOf = (ev) => {
  const c = ev.code;
  const k = /^Key[A-Z]$/.test(c) ? c.slice(3) : /^Digit\d$/.test(c) ? c.slice(5) : c === 'Period' ? '.' : c === 'Comma' ? ',' : c === 'Space' ? 'Space' : c === 'Pause' ? 'Pause' : ev.key;
  return `${ev.ctrlKey || ev.metaKey ? 'Ctrl+' : ''}${ev.shiftKey ? 'Shift+' : ''}${ev.altKey ? 'Alt+' : ''}${k}`;
};
const KEYMAP = Object.entries(KS.commands).flatMap(([id, c]) => (/** @type {any} */ (c).keys ?? []).map((/** @type {string} */ k) => ({ id, strokes: k.split(' ').map(normKey), native: !!(/** @type {any} */ (c).native), in: /** @type {any} */ (c).in ?? null })));
let chord = /** @type {string | null} */ (null);

/** One of SQL's keys, as SSMS answers it. Returns whether it was SQL's. @param {KeyboardEvent} ev */
function sqlKey(ev) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(ev.key)) return false;
  const el = /** @type {HTMLElement} */ (ev.target);
  const gw = /** @type {HTMLElement | null} */ (el.closest?.('.sx-gw'));
  const where = el.matches?.('.sx-ta') ? 'editor' : gw ? 'grid' : null;
  const g = gw ? Number(gw.dataset.g) : undefined;
  const run = (/** @type {string} */ id) => { ev.preventDefault(); syncCaret(); if (enabledOf(S, D, id, { g })) dispatch(cmdOf(S, D, id, { g }), `key:${id}`); return true; };
  // A dialog takes its own keys.
  if (S.Q.dialog) {
    if (ev.key === 'Enter' && el.matches?.('[data-form="line"]')) { ev.preventDefault(); dispatch({ gotoLine: true }); return true; }
    return false;
  }
  // A menu open: up and down through its items, left and right through the menu bar.
  if (S.Q.menu && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
    ev.preventDefault();
    const items = /** @type {HTMLElement[]} */ ([...app.querySelectorAll('.sx-menu .sx-mi:not(:disabled)')]);
    const i = items.indexOf(/** @type {HTMLElement} */ (document.activeElement)), d = ev.key === 'ArrowDown' ? 1 : -1;
    items[i < 0 ? (d > 0 ? 0 : items.length - 1) : (i + d + items.length) % items.length]?.focus();
    return true;
  }
  if (S.Q.menu?.bar && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
    ev.preventDefault();
    const bars = KS.menus.map((/** @type {any} */ m) => m.id), i = bars.indexOf(S.Q.menu.bar);
    const next = bars[(i + (ev.key === 'ArrowRight' ? 1 : -1) + bars.length) % bars.length];
    dispatch({ menu: { bar: next, hover: true } });
    /** @type {HTMLElement | null} */ (app.querySelector(`.sx-mbb[data-bar="${CSS.escape(next)}"]`))?.focus();
    return true;
  }
  // IntelliSense's list, while it is open.
  const sg = S.Q.suggest;
  if (sg && where === 'editor') {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); dispatch({ suggestMove: ev.key === 'ArrowDown' ? 1 : -1 }); return true; }
    if (ev.key === 'PageDown' || ev.key === 'PageUp') { ev.preventDefault(); dispatch({ suggestMove: (ev.key === 'PageDown' ? 1 : -1) * L.suggestRows }); return true; }
    if ((ev.key === 'Enter' || ev.key === 'Tab') && !ev.shiftKey && !ev.ctrlKey) { ev.preventDefault(); dispatch({ suggestPick: sg.i }); return true; }
  }
  // A splitter, moved by the arrow keys.
  const split = /** @type {HTMLElement | null} */ (el.closest?.('[data-split]'));
  if (split && /^Arrow/.test(ev.key)) {
    const id = /** @type {string} */ (split.dataset.split), u = S.Q.ui;
    const d = id === 'pane' ? (ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowDown' ? -1 : 0) : (ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0) * (id === 'props' ? -1 : 1);
    if (!d) return false;
    ev.preventDefault();
    const key = id === 'explorer' ? 'explorerW' : id === 'props' ? 'propsW' : 'paneH';
    dispatch({ ui: { [key]: u[key] + d * L.splitStep } });
    /** @type {HTMLElement | null} */ (app.querySelector(`[data-split="${id}"]`))?.focus();
    return true;
  }
  // A grid's active cell, moved by the keys (Shift grows the selection).
  if (where === 'grid' && el === gw && !ev.altKey) {
    const big = 1e6, pg = L.page;
    const mv = /** @type {Record<string, [number, number]>} */ ({ ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1], PageDown: [pg, 0], PageUp: [-pg, 0], Home: ev.ctrlKey ? [-big, -big] : [0, -big], End: ev.ctrlKey ? [big, big] : [0, big] })[ev.key];
    if (mv) { ev.preventDefault(); revealAt = true; dispatch({ pick: { g, move: mv, shift: ev.shiftKey } }); return true; }
  }
  // The fields' Enter: the filter opens its first match, Find finds the next (Shift the one before), Replace replaces.
  if (ev.key === 'Enter') {
    if (el.matches?.('[data-form="filter"]')) { ev.preventDefault(); /** @type {HTMLElement | null} */ (app.querySelector('.sx-tree [data-first]'))?.click(); return true; }
    if (el.matches?.('[data-form="find"]')) { ev.preventDefault(); dispatch({ findNext: ev.shiftKey ? -1 : 1 }); /** @type {HTMLElement | null} */ (app.querySelector('[data-t="input:find"]'))?.focus(); return true; }
    if (el.matches?.('[data-form="with"]')) { ev.preventDefault(); dispatch({ replaceOne: true }); /** @type {HTMLElement | null} */ (app.querySelector('[data-t="input:with"]'))?.focus(); return true; }
  }
  // The commands' keys: a chord's second key, a chord begun, or a key of its own (the one for where the focus is, first).
  const s = strokeOf(ev);
  const fits = (/** @type {any} */ b) => !b.in || b.in === where;
  if (chord) {
    const first = chord;
    chord = null;
    const b = KEYMAP.find((x) => x.strokes.length === 2 && x.strokes[0] === first && x.strokes[1] === s && fits(x));
    if (b) return run(b.id);
  }
  if (KEYMAP.some((x) => x.strokes.length === 2 && x.strokes[0] === s && fits(x))) { ev.preventDefault(); chord = s; return true; }
  const hits = KEYMAP.filter((x) => x.strokes.length === 1 && x.strokes[0] === s && fits(x));
  const b = hits.find((x) => x.in) ?? hits[0];
  if (!b || b.native) return false;
  return run(b.id);
}

// The pointer: splitters and a grid's column edges dragged, a grid's cells selected by press and drag, a menu closed by a press outside it.
/** @type {any} */
let sx = null;
const VAR = /** @type {Record<string, string>} */ ({ explorer: '--sx-ew', props: '--sx-pw', pane: '--sx-ph' });
const UIKEY = /** @type {Record<string, string>} */ ({ explorer: 'explorerW', props: 'propsW', pane: 'paneH' });
/** What a press in a grid picks: a cell, a row's number, a column's header, or the corner. @param {Element} el */
function gridPart(el) {
  const p = /** @type {HTMLElement | null} */ (el.closest('.sx-grid td[data-cell], .sx-grid th[data-rowh], .sx-grid th[data-colh], .sx-grid th.sx-corner'));
  if (!p) return null;
  const gw = /** @type {HTMLElement} */ (p.closest('.sx-gw')), g = Number(gw.dataset.g);
  if (p.dataset.cell) { const [, r, c] = p.dataset.cell.split(':').map(Number); return { gw, g, kind: 'cell', r, c }; }
  if (p.dataset.rowh) return { gw, g, kind: 'row', r: Number(p.dataset.rowh.split(':')[1]), c: 0 };
  if (p.dataset.colh) return { gw, g, kind: 'col', r: 0, c: Number(p.dataset.colh.split(':')[1]) };
  return { gw, g, kind: 'all', r: 0, c: 0 };
}
app.addEventListener('pointerdown', (ev) => {
  if (S.view !== 'sql' || hooks.guard) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  if (ev.button === 1 && el.closest('.sx-tab')) { ev.preventDefault(); return; }
  if (S.Q.menu && !el.closest('.sx-menu, .sx-mbb, [data-cmd]')) dispatch({ menu: null });
  if (ev.button !== 0) return;
  const split = /** @type {HTMLElement | null} */ (el.closest('[data-split]'));
  if (split) {
    const id = /** @type {string} */ (split.dataset.split), u = S.Q.ui;
    const main = app.querySelector('.sx-main');
    const hiPane = main ? main.clientHeight - L.editorMin - [...main.querySelectorAll(':scope > .sx-tabs, :scope > .sx-info')].reduce((a, x) => a + /** @type {HTMLElement} */ (x).offsetHeight, 0) - L.split : u.paneH;
    sx = { kind: 'split', id, x: ev.clientX, y: ev.clientY, from: u[UIKEY[id]], v: null, lo: id === 'explorer' ? L.explorerMin : id === 'props' ? L.propsMin : L.paneMin, hi: id === 'explorer' ? L.explorerMax : id === 'props' ? L.propsMax : Math.max(L.paneMin, hiPane) };
    split.classList.add('is-dragging');
    document.body.classList.add('sx-dragging', id === 'pane' ? 'sx-row' : 'sx-col');
    ev.preventDefault();
    return;
  }
  const cr = /** @type {HTMLElement | null} */ (el.closest('[data-colw]'));
  if (cr) {
    const [g, c] = /** @type {string} */ (cr.dataset.colw).split(':').map(Number);
    const tab = tabOf(S), grid = tab?.out?.grids?.[g];
    if (!grid) return;
    const w = tab.colw?.[g] ?? widthsOf(D, grid);
    sx = { kind: 'col', g, c, x: ev.clientX, from: w[c], sum: L.rowHead + w.reduce((/** @type {number} */ a, /** @type {number} */ x) => a + x, 0), table: cr.closest('table'), v: null };
    document.body.classList.add('sx-dragging', 'sx-col');
    ev.preventDefault(); ev.stopPropagation();
    return;
  }
  const p = gridPart(el);
  if (p) {
    const mods = { shift: ev.shiftKey, ctrl: ev.ctrlKey || ev.metaKey };
    const pick = p.kind === 'all' ? { g: p.g, all: true } : p.kind === 'row' ? { g: p.g, r: p.r, row: true, ...mods } : p.kind === 'col' ? { g: p.g, c: p.c, col: true, ...mods } : { g: p.g, r: p.r, c: p.c, ...mods };
    ev.preventDefault();
    p.gw.focus({ preventScroll: true });
    dispatch({ pick }, `grid:${p.g}`);
    sx = p.kind === 'all' ? null : { kind: 'pick', g: p.g, what: p.kind, last: `${p.r}:${p.c}`, next: null, frame: 0 };
  }
}, true);
addEventListener('pointermove', (ev) => {
  if (!sx) return;
  if (sx.kind === 'split') {
    const d = sx.id === 'explorer' ? ev.clientX - sx.x : sx.id === 'props' ? sx.x - ev.clientX : sx.y - ev.clientY;
    sx.v = clampTo(sx.from + d, sx.lo, sx.hi);
    /** @type {HTMLElement | null} */ (app.querySelector('.sx'))?.style.setProperty(VAR[sx.id], `${sx.v}px`);
  } else if (sx.kind === 'col') {
    const gz = S.Q.ui.gridZoom / 100;
    sx.v = clampTo(sx.from + (ev.clientX - sx.x) / gz, L.colMin, L.colMax);
    const col = /** @type {HTMLElement | undefined} */ (sx.table?.querySelectorAll('col')[sx.c + 1]);
    if (col) col.style.width = `calc(${sx.v}px * var(--sx-gz))`;
    if (sx.table) sx.table.style.width = `calc(${sx.sum - sx.from + sx.v}px * var(--sx-gz))`;
  } else if (sx.kind === 'pick' && ev.buttons & 1) {
    const under = document.elementFromPoint(ev.clientX, ev.clientY);
    const p = under ? gridPart(under) : null;
    if (!p || p.g !== sx.g || p.kind === 'all') return;
    const k = sx.what === 'row' ? `${p.r}:0` : sx.what === 'col' ? `0:${p.c}` : `${p.r}:${p.c}`;
    if (k === sx.last) return;
    sx.last = k;
    sx.next = { g: sx.g, r: p.r, c: p.c, drag: true, ...(sx.what === 'row' ? { row: true } : sx.what === 'col' ? { col: true } : {}) };
    if (!sx.frame) sx.frame = requestAnimationFrame(() => { if (!sx || sx.kind !== 'pick') return; sx.frame = 0; if (sx.next) dispatch({ pick: sx.next }); sx.next = null; });
  }
});
addEventListener('pointerup', () => {
  if (!sx) return;
  const was = sx;
  sx = null;
  document.body.classList.remove('sx-dragging', 'sx-row', 'sx-col');
  for (const x of app.querySelectorAll('.sx-split.is-dragging')) x.classList.remove('is-dragging');
  if (was.kind === 'split' && was.v != null) dispatch({ ui: { [UIKEY[was.id]]: was.v } });
  if (was.kind === 'col' && was.v != null) dispatch({ colw: { g: was.g, c: was.c, w: was.v } });
  if (was.kind === 'pick' && was.next) { cancelAnimationFrame(was.frame); dispatch({ pick: was.next }); }
});
app.addEventListener('dblclick', (ev) => {
  if (S.view !== 'sql' || hooks.guard) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  const split = /** @type {HTMLElement | null} */ (el.closest('[data-split]'));
  if (split) { const k = UIKEY[/** @type {string} */ (split.dataset.split)]; dispatch({ ui: { [k]: uiOf(D)[k] } }); return; }
  const cr = /** @type {HTMLElement | null} */ (el.closest('[data-colw]'));
  if (cr) { const [g, c] = /** @type {string} */ (cr.dataset.colw).split(':').map(Number); dispatch({ colw: { g, c, fit: true } }); }
});

// A right-click opens the menu the part names, where it was pressed; the menu bar's menus follow the pointer once one is open.
app.addEventListener('contextmenu', (ev) => {
  if (S.view !== 'sql' || hooks.guard) return;
  const t = /** @type {HTMLElement} */ (ev.target), el = /** @type {HTMLElement | null} */ (t.closest('[data-menu]'));
  if (!el) return;
  ev.preventDefault();
  const m = { ...JSON.parse(el.dataset.menu ?? '{}').menu, at: atOf(ev.clientX, ev.clientY) };
  const td = /** @type {HTMLElement | null} */ (t.closest('td[data-cell]'));
  if (td) { const [, r, c] = /** @type {string} */ (td.dataset.cell).split(':').map(Number); m.r = r; m.c = c; }
  syncCaret();
  dispatch({ menu: m });
});
app.addEventListener('pointerover', (ev) => {
  if (S.view !== 'sql' || !S.Q.menu?.bar) return;
  const b = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.sx-mbb'));
  if (b && b.dataset.bar !== S.Q.menu.bar) dispatch({ menu: { bar: b.dataset.bar, hover: true } });
});

// Tabs: a middle click closes one; a tab dragged along the strip moves. An object dragged from Object Explorer drops its name into the editor.
app.addEventListener('auxclick', (ev) => {
  if (ev.button !== 1 || S.view !== 'sql' || hooks.guard) return;
  const t = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.sx-tab[data-tab]'));
  if (t) { ev.preventDefault(); dispatch({ close: t.dataset.tab }); }
});
const TABMIME = 'application/x-sql-tab';
app.addEventListener('dragstart', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  const t = /** @type {HTMLElement | null} */ (el.closest?.('.sx-tab[data-tab]'));
  if (t && ev.dataTransfer) { ev.dataTransfer.setData(TABMIME, /** @type {string} */ (t.dataset.tab)); ev.dataTransfer.effectAllowed = 'move'; t.classList.add('is-dragged'); return; }
  const o = /** @type {HTMLElement | null} */ (el.closest?.('.sx-obj[data-drag]'));
  if (o && ev.dataTransfer) { ev.dataTransfer.setData('text/plain', /** @type {string} */ (o.dataset.drag)); ev.dataTransfer.effectAllowed = 'copy'; unpop(); }
});
app.addEventListener('dragover', (ev) => {
  if (!ev.dataTransfer?.types.includes(TABMIME)) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  if (!el.closest('.sx-tabs')) return;
  ev.preventDefault();
  const t = el.closest('.sx-tab[data-tab]');
  for (const x of app.querySelectorAll('.sx-tab.drop-before')) if (x !== t) x.classList.remove('drop-before');
  t?.classList.add('drop-before');
});
app.addEventListener('drop', (ev) => {
  const id = ev.dataTransfer?.getData(TABMIME);
  if (!id) return;
  ev.preventDefault();
  const t = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.sx-tab[data-tab]'));
  dispatch({ moveTab: { id, before: t?.dataset.tab ?? null } });
});
app.addEventListener('dragend', () => { for (const x of app.querySelectorAll('.is-dragged, .drop-before')) x.classList.remove('is-dragged', 'drop-before'); });

// Ctrl+wheel zooms the editor, or the results under the pointer.
let wheelSum = 0;
app.addEventListener('wheel', (ev) => {
  if (S.view !== 'sql' || !(ev.ctrlKey || ev.metaKey)) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  const k = el.closest('.sx-code') ? 'zoom' : el.closest('.sx-gw, .sx-text') ? 'gridZoom' : null;
  if (!k) return;
  ev.preventDefault();
  wheelSum += ev.deltaY;
  if (Math.abs(wheelSum) < 50) return;
  dispatch({ ui: { [k]: wheelSum < 0 ? '+' : '-' } });
  wheelSum = 0;
}, { passive: false });

// ------------------------------------------------------------------ start

render({ glide: false });
intro();

/** What the scene player drives: the same commands a person's hands send. */
const cm = {
  D,
  get S() { return S; },
  dispatch, type, setState, render, reveal, pop, unpop, hooks,
  /** Where a part's centre is in SQL's workspace, for a right-click a scene makes there. @param {Element} el */
  at: (el) => { const r = el.getBoundingClientRect(); return atOf(r.left + r.width / 2, r.top + r.height / 2); },
  get running() { return running; },
  /** @param {string} t */
  el: (t) => /** @type {HTMLElement | null} */ (document.querySelector(`#app [data-t="${CSS.escape(t)}"]`)),
  /** Give the camera back to following (a scene starts framed). */
  follow() { cam.follow = true; cam.key = ''; },
};
/** @type {any} */ (window).cm = cm;
if (q.get('scene')) {
  const { mount } = await import('./player.js');
  mount(cm, q);
}

// @ts-check
/**
 * The workbench in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/app.js, and sends every click,
 * keystroke and key to the one step (js/app.js step), as the scenes do. It adds only what a page adds: the camera over the drawing
 * (js/camera.js), the popup a part opens on hover or focus, the theme, and the run's dot travelling the route (js/lights.js routeOf) along the
 * drawing's own wires, lighting each part as it passes. With ?scene=<id> it hands the page to the scene player (js/player.js).
 * Framed (&framed=1), it stands inside another page's shell: it draws no brand, theme control or switch between the estate, the review and the
 * MCP catalogue of its own (the shell draws that switch), and takes the theme of the page that holds it, as that page changes it.
 *
 *   prototype.html[?scene=<id>][&at=<beat>][&play=0][&guided=1][&theme=light|dark][&open=<capability>][&view=review|mcp|providers|agent][&session=<id>][&framed=1]
 */
import { initial, step, view, popupOf } from './app.js';
import { drawEstate } from './estate.js';
import { resizable } from './splitter.js';
import { routeOf } from './lights.js';
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from './camera.js';
import { morph } from './morph.js';
import { loadEngine } from './panels.js';
import { agentDrawingOf } from './agentview.js';

const q = new URLSearchParams(location.search);
const D = await fetch('bundle.json').then((r) => r.json());
// The capability experience's chart and document engines the UI/UX contract's panels are drawn with, read where that design keeps them.
await loadEngine(D);
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('icons.svg').then((r) => r.text());
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('cm-theme') ?? 'dark';
// Framed: the theme is the holding page's, followed as it changes (the same origin serves both).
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
const LIGHTS = Object.keys(D.surface.lights);

/** @type {any} */
let S = initial(D, { ...(q.get('open') ? { cap: q.get('open') } : {}), ...(['review', 'mcp', 'providers', 'agent'].includes(q.get('view') ?? '') ? { view: q.get('view') } : {}), ...(q.get('session') ? { session: q.get('session') } : {}), framed });
/** @type {{ E: any, v: any }} */
let est = { E: null, v: null };
/** The camera: which drawing and framing it holds, its box, whether it follows what is open. */
const cam = { drawing: '', key: '', /** @type {any} */ box: null, follow: true, glide: 0 };
let runTok = 0;
/** @type {Promise<void>} */
let running = Promise.resolve();

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const svgOf = () => /** @type {SVGSVGElement | null} */ (app.querySelector('.canvas > svg'));
const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.canvas'));

// ------------------------------------------------------------------ drawing

/** Draw the state in place (js/morph.js): only what differs changes, so typing never redraws the workbench; keep what the person was typing into and where the lens was scrolled. @param {{ glide?: boolean }} [o] */
function render(o = {}) {
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  const belowWas = app.querySelector('.below');
  const scrollKey = `${S.cap}|${S.sel}|${S.panel}|${S.editor?.id ?? ''}`;
  const scroll = belowWas && belowWas.getAttribute('data-key') === scrollKey ? belowWas.scrollTop : null;
  const editorWas = !!app.querySelector('.editor');
  if (S.view === 'estate' && est.E !== S.E) est = { E: S.E, v: drawEstate(S, D) };
  morph(app, view(S, D, { estate: S.view === 'estate' ? est.v : undefined }));
  const below = app.querySelector('.below');
  if (below) { below.setAttribute('data-key', scrollKey); if (scroll != null) below.scrollTop = scroll; }
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* a field without a caret */ } }
  }
  const ed = app.querySelector('.editor');
  if (ed && !editorWas) ed.scrollIntoView({ block: 'nearest' });
  if (S.panel && !ed && below && scroll == null) below.scrollTop = 0;
  camera(o.glide !== false);
  for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
  for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', document.body.classList.contains('is-expanded'));
  // Every panel and sidebar the workbench draws can be resized, hidden and brought back (data/look.json panels, js/splitter.js).
  resizable(app, D.look.panels.workbench, { key: 'cm-panels', words: D.surface.split });
}

// ------------------------------------------------------------------ camera

/** Frame the drawing: what is open while following (gliding when what is open changes), otherwise the box the person left it at. @param {boolean} glide */
function camera(glide) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
  const drawing = S.view === 'agent' ? agentDrawingOf(S, D) : S.view === 'estate' || S.view === 'review' || S.view === 'mcp' || S.view === 'providers' ? S.view : `${S.view}:${S.cap}`;
  const key = `${drawing}|${S.sel ?? ''}|${S.check ?? ''}`;
  const cw = cv.clientWidth, ch = cv.clientHeight;
  const same = drawing === cam.drawing && !!cam.box;
  cam.drawing = drawing;
  if (!cam.follow) {
    if (!same) cam.box = frameOf(wholeOf(svg), wholeOf(svg), cw, ch, 99);
    cam.box = fitAspect(cam.box, cw, ch);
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

/** Keep a box's centre and scale, at the canvas's shape. @param {any} b @param {number} cw @param {number} ch */
function fitAspect(b, cw, ch) {
  const s = Math.min(cw / b.w, ch / b.h);
  const w = cw / s, h = ch / s;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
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

/** The person takes the camera. */
function takeOver() { cam.follow = false; cam.glide = 0; for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.remove('on'); }

/** A camera control. @param {string} k */
function camCommand(k) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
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

/** Show a part's popup beside it. @param {string} t */
function pop(t) {
  const el = document.querySelector(`.canvas [data-t="${CSS.escape(t)}"]`);
  if (!el) return;
  popEl.innerHTML = popupOf(S, D, t);
  popEl.hidden = false;
  const r = el.getBoundingClientRect(), p = popEl.getBoundingClientRect();
  let x = r.right + 12, y = r.top;
  if (x + p.width > innerWidth - 8) x = Math.max(8, r.left - p.width - 12);
  if (y + p.height > innerHeight - 8) y = Math.max(8, innerHeight - p.height - 8);
  popEl.style.left = `${x}px`;
  popEl.style.top = `${Math.max(8, y)}px`;
}
const unpop = () => { popEl.hidden = true; };

// ------------------------------------------------------------------ commands

/** @type {{ speed: number, guard: ((el: Element) => boolean) | null, onDispatch: ((t: string) => void) | null }} */
const hooks = { speed: 1, guard: null, onDispatch: null };
const speed = () => hooks.speed || 1;

/**
 * One command, as a click or a scene sends it. Returns when what it starts (the run's dot) has finished.
 * @param {any} c @param {string} [t] the target it came from
 */
function dispatch(c, t) {
  if (c.theme) { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('cm-theme', root.dataset.theme); hooks.onDispatch?.(t ?? ''); return Promise.resolve(); }
  if (c.cam) { camCommand(c.cam); hooks.onDispatch?.(t ?? ''); return Promise.resolve(); }
  const was = S;
  S = step(S, c, D);
  unpop();
  runTok += 1;
  render();
  if ((S.view === 'estate' || S.view === 'review' || S.view === 'mcp' || S.view === 'providers' || S.view === 'agent' || S.view === 'versions' || S.view === 'around') && was.view !== S.view) intro();
  if (c.run && S.run) running = playRun(runTok);
  hooks.onDispatch?.(t ?? '');
  return running;
}

/** Type into a field, as a person's keystroke does. @param {string} name @param {string} value */
function type(name, value) { S = step(S, { form: { [name]: value } }, D); render({ glide: false }); }

/** Set the state outright (the player's step back and forward). @param {any} next */
function setState(next) { runTok += 1; unpop(); S = next; cam.key = ''; render({ glide: false }); }

function intro() { document.body.classList.add('estate-intro'); setTimeout(() => document.body.classList.remove('estate-intro'), 2600); }

/** The run's dot along its route, lighting each part as it passes, the camera following while it may. @param {number} tok */
async function playRun(tok) {
  const svg = svgOf();
  if (!svg || !S.run) return;
  const r = S.run.result, cap = S.run.cap;
  const route = routeOf(S.E, D, cap, r);
  const parts = new Map([...svg.querySelectorAll('.part[data-t]')].map((e) => [/** @type {any} */ (e).dataset.t, e]));
  for (const p of parts.values()) p.classList.remove(...LIGHTS);
  for (const w of svg.querySelectorAll('.w-lit')) w.classList.remove('w-lit');
  const strip = app.querySelector('.strip');
  strip?.classList.add('is-playing');
  const stripItems = strip ? [...strip.querySelectorAll('li')] : [];
  // The capability's own microfrontend, where its UI/UX contract is composed: its card and beats wait, then each lights as the dot reaches the
  // step it shows; the run calls light as the run makes them, and the outcome's view shows when the run ends there.
  const xp = app.querySelector('.xp-run');
  const STATES = ['is-wait', 'is-doing', 'is-done', 'is-failed'];
  const xpFinal = xp ? [...xp.querySelectorAll('.xp-step, .xp-step .cx-beat, .xp-run-card, .xp-stage, .xp-panel-part, .xp-src')].map((e) => /** @type {[Element, string]} */ ([e, e.getAttribute('class') ?? ''])) : [];
  /** @param {Element | null | undefined} e @param {string} st */
  const stateTo = (e, st) => { if (!e) return; for (const x of [e, ...e.querySelectorAll('.cx-beat')]) { x.classList.remove(...STATES); x.classList.add(`is-${st}`); } };
  const xpAt = (/** @type {string} */ t) => xp?.querySelector(`[data-xp="${CSS.escape(t)}"]`) ?? null;
  if (xp) { xp.classList.add('is-playing'); for (const [e] of xpFinal) { e.classList.remove(...STATES); e.classList.add('is-wait'); } for (const w of xp.querySelectorAll('.xp-wire')) w.classList.remove('is-lit'); }
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('r', '6'); dot.setAttribute('class', 'dot');
  svg.appendChild(dot);
  const centre = (/** @type {string} */ t) => { const b = boxesOf(svg, [t])[0]; return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null; };
  /** The wire between two parts, and whether the dot runs it backwards. @param {string} a @param {string} b */
  const wireOf = (a, b) => {
    for (const w of svg.querySelectorAll('path.w')) {
      const f = w.getAttribute('data-from'), to = w.getAttribute('data-to');
      if (f === a && to === b) return { w: /** @type {SVGPathElement} */ (w), back: false };
      if (f === b && to === a) return { w: /** @type {SVGPathElement} */ (w), back: true };
    }
    return null;
  };
  const passed = new Set();
  let prev = /** @type {string | null} */ (null), stepN = 0;
  const live = () => tok === runTok && svg.isConnected;
  try {
    for (let i = 0; i < route.length; i += 1) {
      const s = route[i];
      if (!live()) return;
      const el = parts.get(s.t);
      if (!el) continue;
      const to = centre(s.t);
      if (!to) continue;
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
      passed.add(s.t);
      if (xp) {
        if (s.t === 'given') xpAt('wire:admit')?.classList.add('is-lit');
        if (s.t === 'event' && s.cls === 'lt-busy') { stateTo(xp.querySelector('.xp-run-card'), 'doing'); xpAt('wire:events')?.classList.add('is-lit'); }
        if (s.t.startsWith('operation:') && s.cls) {
          const st = s.cls === 'lt-current' ? 'doing' : s.cls === 'lt-ok' ? 'done' : s.cls === 'lt-fail' ? 'failed' : 'doing';
          const step = xpAt(s.t)?.closest('.xp-step');
          stateTo(step, st);
          // The step's stage lights with it; its panels, and the sources it consulted with their panels, fill once it is done.
          const op = s.t.slice('operation:'.length), stage = step?.getAttribute('data-stage');
          if (stage) stateTo(xp.querySelector(`.xp-stage[data-xp="stage:${CSS.escape(stage)}"]`), st);
          const fills = st === 'done' ? 'done' : 'wait';
          for (const e of xp.querySelectorAll(`.xp-panel-part[data-xp^="panel:${CSS.escape(op)}:"], .xp-region[data-by="${CSS.escape(op)}"] :is(.xp-panel-part, .xp-src)`)) stateTo(e, fills);
        }
        if (s.t.startsWith('variant:') || s.t === 'unmatched') { xpAt('wire:output')?.classList.add('is-lit'); xpAt(s.t)?.classList.add('is-shown'); }
      }
      if (s.t.startsWith('operation:') && s.cls === 'lt-current') {
        if (cam.follow) {
          const group = [s.t];
          for (let j = i + 1; j < route.length && !route[j].t.startsWith('operation:') ; j += 1) group.push(route[j].t);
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
    if (xp && tok === runTok) { xp.classList.remove('is-playing'); for (const [e, cls] of xpFinal) e.setAttribute('class', cls); }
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
  if (!cv || ev.button !== 0) return;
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
  dispatch(JSON.parse(el.dataset.cmd ?? '{}'), el.dataset.t);
}, true);
document.addEventListener('keydown', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  if ((ev.key === 'Enter' || ev.key === ' ') && el.matches?.('[role="button"][data-cmd]:not(button)')) {
    ev.preventDefault();
    if (hooks.guard && !hooks.guard(el)) return;
    dispatch(JSON.parse(el.dataset.cmd ?? '{}'), el.dataset.t);
    return;
  }
  if (ev.key === 'Escape' && !hooks.guard) { dispatch({ up: true }); }
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (!el.dataset.form || (hooks.guard && !hooks.guard(el))) return;
  type(el.dataset.form, el.value);
});
app.addEventListener('pointerover', (ev) => {
  if (drag?.moved) return;
  const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]');
  if (el) pop(/** @type {string} */ (/** @type {HTMLElement} */ (el).dataset.t));
});
app.addEventListener('pointerout', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]');
  if (el && !el.contains(/** @type {Node | null} */ (ev.relatedTarget))) unpop();
});
app.addEventListener('focusin', (ev) => { const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]'); if (el) pop(/** @type {string} */ (/** @type {HTMLElement} */ (el).dataset.t)); });
app.addEventListener('focusout', () => unpop());
addEventListener('resize', () => { cam.key = ''; render({ glide: false }); });

// ------------------------------------------------------------------ start

render({ glide: false });
intro();

/** What the scene player drives: the same commands a person's hands send. */
const cm = {
  D,
  get S() { return S; },
  dispatch, type, setState, render, reveal, pop, unpop, hooks,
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
  // The scene player is a panel like any other: resized by its edge, hidden and brought back, its size kept (look.json panels.player).
  resizable(document.body, D.look.panels.player, { key: 'cm-player', words: D.surface.split });
}

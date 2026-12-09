// @ts-check
/**
 * The screens in the browser: they read bundle.json and the app's icon sprite, draw each state with js/app.js, and send every click,
 * keystroke and key to the one step (js/app.js step), as the scenes do. They add only what a page adds: the camera over the drawing (the
 * circuit maintenance design's js/camera.js), the popup a part opens on hover or focus, the theme, and a try's dot travelling the command's
 * circuit along its own wires (that design's js/lights.js routeOf), lighting each part as it passes and leaving it lit. With ?scene=<id> they
 * hand the page to the scene player (js/player.js). Framed (&framed=1), they stand inside another page's shell and take its theme. An
 * engineering object opened whose source the screens don't hold is read once where the estate keeps it (the server's source/), and kept for
 * the page's life.
 *
 *   prototype.html[?scene=<id>][&at=<beat>][&play=0][&guided=1][&theme=light|dark][&open=<command>][&sel=<part>][&framed=1]
 */
import { initial, step, view, popupOf } from './app.js';
import { routeOf } from '../../circuit-maintenance/js/lights.js';
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from '../../circuit-maintenance/js/camera.js';
import { morph } from '../../circuit-maintenance/js/morph.js';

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

/** @type {any} */
let S = initial(D, { ...(q.get('open') ? { cap: q.get('open') } : {}), ...(q.get('sel') ? { sel: q.get('sel') } : {}), ...(q.get('view') === 'sql' ? { sql: q.get('db') ?? true } : {}), framed });
/** The camera: which drawing and framing it holds, its box, whether it follows what is open. */
const cam = { drawing: '', key: '', /** @type {any} */ box: null, follow: true, glide: 0 };
let runTok = 0;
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
  const scrollKey = `${S.view}|${S.cap}|${S.sel}|${S.panel}|${S.editor?.id ?? ''}`;
  const scroll = belowWas && belowWas.getAttribute('data-key') === scrollKey ? belowWas.scrollTop : null;
  const editorWas = !!app.querySelector('.editor');
  morph(app, view(S, D));
  const below = app.querySelector('.below');
  if (below) { below.setAttribute('data-key', scrollKey); if (scroll != null) below.scrollTop = scroll; else below.scrollTop = 0; }
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* a field without a caret */ } }
  }
  const ed = app.querySelector('.editor');
  if (ed && !editorWas) ed.scrollIntoView({ block: 'nearest' });
  camera(o.glide !== false);
  for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
  for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', document.body.classList.contains('is-expanded'));
  readSource();
  syncCode();
}

/** The highlighted source under SQL's editor follows the editor's scroll. */
function syncCode() {
  const ta = /** @type {HTMLTextAreaElement | null} */ (app.querySelector('.sx-ta')), hl = /** @type {HTMLElement | null} */ (app.querySelector('.sx-hl'));
  if (ta && hl) { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; }
}
app.addEventListener('scroll', (ev) => { if (/** @type {HTMLElement} */ (ev.target).matches?.('.sx-ta')) syncCode(); }, true);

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
  const drawing = S.view === 'circuit' ? `circuit:${S.cap}` : 'catalogue';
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

/** Show a part's popup beside it. @param {string} t */
function pop(t) {
  const el = document.querySelector(`.canvas [data-t="${CSS.escape(t)}"]`);
  if (!el) return;
  const html = popupOf(S, D, t);
  if (!html) { unpop(); return; }
  popEl.innerHTML = html;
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

/** One command, as a click or a scene sends it. Returns when what it starts (a try's dot) has finished. @param {any} c @param {string} [t] */
function dispatch(c, t) {
  if (c.theme) { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('cm-theme', root.dataset.theme); hooks.onDispatch?.(t ?? ''); return Promise.resolve(); }
  if (c.cam) { camCommand(c.cam); hooks.onDispatch?.(t ?? ''); return Promise.resolve(); }
  const was = S;
  if (c.exec) { const ta = /** @type {HTMLTextAreaElement | null} */ (app.querySelector('.sx-ta')); if (ta && ta.selectionEnd > ta.selectionStart) c = { ...c, from: ta.selectionStart, to: ta.selectionEnd }; }
  S = step(S, c, D);
  unpop();
  runTok += 1;
  render();
  if (was.view !== S.view) intro();
  if (S.run && S.run !== was.run) running = playRun(runTok);
  hooks.onDispatch?.(t ?? '');
  return running;
}

/** Type into a field, as a person's keystroke does. @param {string} name @param {string} value */
function type(name, value) { S = step(S, { form: { [name]: value } }, D); render({ glide: false }); }

/** Set the state outright (the player's step back and forward). @param {any} next */
function setState(next) { runTok += 1; unpop(); S = next; cam.key = ''; render({ glide: false }); }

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
  // SQL's keys, as SSMS has them: F5, Ctrl+E or Alt+X executes; Alt+N a new query (a browser keeps Ctrl+N); Tab indents; Enter in the filter opens the first match.
  if (S.view === 'sql' && !hooks.guard) {
    if (ev.key === 'F5' || (ev.ctrlKey && ev.key.toLowerCase() === 'e') || (ev.altKey && ev.key.toLowerCase() === 'x')) { ev.preventDefault(); dispatch({ exec: true }, 'sql:exec'); return; }
    if (ev.altKey && ev.key.toLowerCase() === 'n') { ev.preventDefault(); /** @type {HTMLElement | null} */ (app.querySelector('[data-t="sql:new"]'))?.click(); return; }
    if (ev.key === 'Enter' && el.matches?.('[data-form="filter"]')) { ev.preventDefault(); /** @type {HTMLElement | null} */ (app.querySelector('.sx-tree [data-first]'))?.click(); return; }
    if (ev.key === 'Tab' && !ev.shiftKey && el.matches?.('.sx-ta')) { ev.preventDefault(); const ta = /** @type {HTMLTextAreaElement} */ (el); const a = ta.selectionStart; ta.setRangeText('    ', a, ta.selectionEnd, 'end'); type('sql', ta.value); return; }
  }
  if (ev.key === 'Escape' && !hooks.guard) dispatch({ up: true });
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
}

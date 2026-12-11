// @ts-check
/**
 * The workspace in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/app.js (in place, js/morph.js from
 * circuit maintenance), and sends every click, keystroke, choice and key to the one step, as the scenes do. It adds only what a page adds:
 * the theme, the splitters dragged, the clipboard, the circuit's camera (drag and wheel), a recording played at its pace, a live run followed
 * as the clock moves, and a document detached into a window of its own. With ?scene=<id> it hands the page to the scene player (js/player.js).
 *
 *   prototype.html[?scene=<id>][&at=<beat>][&play=0][&theme=light|dark][&doc=<the open command, JSON>][&narrow=1]
 */
import { initial, step, view, activeOf, selectCmd } from './app.js';
import { busyOf } from './sqlagent.js';
import { PER_S } from './time.js';
import { morph } from '../../circuit-maintenance/js/morph.js';
import { setBox, wholeOf, framing } from '../../circuit-maintenance/js/camera.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';

const q = new URLSearchParams(location.search);
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('icons.svg').then((r) => r.text());
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('ra-theme') ?? 'dark';
const app = /** @type {HTMLElement} */ (document.getElementById('app'));

const doc = (() => { try { return q.get('doc') ? JSON.parse(q.get('doc') ?? '') : null; } catch { return null; } })();
/** @type {any} */
let S = initial(D, doc ? { tabs: [doc] } : {});
if (q.get('narrow') === '1' || innerWidth < D.look.layout.narrowBelow) S = step(S, { narrow: true }, D);

/** The circuit's camera: the box the person left it at, or none (fit). */
const cam = { /** @type {any} */ box: null, key: '' };
/** @type {{ speed: number, scene: boolean, guard: ((el: Element) => boolean) | null, onDispatch: ((t: string) => void) | null }} */
const hooks = { speed: 1, scene: false, guard: null, onDispatch: null };

// ------------------------------------------------------------------ drawing

/** Draw the state in place; keep what the person was typing into, and the circuit where they left it. */
function render() {
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  app.querySelectorAll('.split-handle').forEach((h) => h.remove()); // the drawing has none: morph must not reuse one as a part
  morph(app, view(S, D));
  // Every panel inside a document resizes by the shared splitter (data/look.json panels), each handle titled with its own name.
  const P = D.surface.shell.panel;
  for (const p of D.look.panels) resizable(app, [p], { key: 'ra-panels', words: { handle: P.handle.replace('{panel}', P.names[p.id]), collapsed: P.collapsed } });
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el && document.activeElement !== el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* no caret */ } }
  }
  // The calendar's day under the keyboard keeps the focus as the arrow keys move it.
  if (dayKeys) { dayKeys = false; /** @type {HTMLElement | null} */ (app.querySelector('.dtp-d.focus'))?.focus({ preventScroll: true }); }
  const svg = /** @type {SVGSVGElement | null} */ (app.querySelector('.cx-canvas svg'));
  const t = activeOf(S);
  const key = t?.kind === 'run' ? `${t.run}|${t.exec}` : '';
  if (key !== cam.key) { cam.key = key; cam.box = null; }
  if (svg) { const cv = /** @type {HTMLElement} */ (svg.parentElement); setBox(svg, cam.box ?? framing(svg, cv.clientWidth, cv.clientHeight, D.cm.look.camera)); }
  pace();
}

// ------------------------------------------------------------------ commands

/** One command, as a click, a key or a scene sends it. @param {any} c @param {string} [t] */
function dispatch(c, t) {
  if (!c) return;
  if (c.theme) { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('ra-theme', root.dataset.theme); hooks.onDispatch?.(t ?? ''); return; }
  if (c.cam) { camCommand(c.cam); hooks.onDispatch?.(t ?? ''); return; }
  if (c.copy != null) navigator.clipboard?.writeText(String(c.copy)).catch(() => {});
  const was = S;
  S = step(S, c, D);
  if (c.detach) {
    const x = S.tabs.find((/** @type {any} */ y) => y.id === c.detach);
    if (x?.detached && !hooks.guard) window.open(`prototype.html?doc=${encodeURIComponent(JSON.stringify(docOf(x)))}`, `ra-${x.id}`, 'width=1200,height=800');
  }
  render();
  if (was.active !== S.active) app.querySelector('.main')?.scrollTo({ top: 0 });
  hooks.onDispatch?.(t ?? '');
}
/** What opens a document again, in another window. @param {any} x */
const docOf = (x) => (x.kind === 'run' ? { kind: 'run', run: x.run, view: x.view, cursor: x.cursor } : x.kind === 'sql' ? { kind: 'sql', text: S.form[`sql:${x.id}`] ?? '' } : x.kind === 'explorer' ? { kind: 'explorer', scope: x.q.scope, q: x.q } : x.kind === 'object' ? { kind: 'object', object: x.object } : x.kind === 'session' ? { kind: 'session', session: x.session } : x.kind === 'compare' ? { kind: 'compare', runs: x.runs } : { kind: x.kind });

/** Type into a field, as a person's keystroke does. @param {string} name @param {string} value */
function type(name, value) { S = step(S, { form: { [name]: value } }, D); render(); }
/** Set the state outright (the player's step back and forward). @param {any} next */
function setState(next) { S = next; cam.box = null; render(); }

// ------------------------------------------------------------------ the circuit's camera

/** @param {string} k */
function camCommand(k) {
  const svg = /** @type {SVGSVGElement | null} */ (app.querySelector('.cx-canvas svg'));
  if (!svg) return;
  if (k === 'fit') { cam.box = null; render(); return; }
  const b = cam.box ?? wholeOf(svg), f = k === 'zoom-in' ? 0.78 : 1.28;
  cam.box = { x: b.x + (b.w * (1 - f)) / 2, y: b.y + (b.h * (1 - f)) / 2, w: b.w * f, h: b.h * f };
  setBox(svg, cam.box);
}
let drag = /** @type {{ x: number, y: number, box: any, moved: boolean } | null} */ (null);
let swallow = false;
app.addEventListener('pointerdown', (ev) => {
  const cv = /** @type {HTMLElement} */ (ev.target).closest('.cx-canvas');
  const svg = cv?.querySelector('svg');
  if (!cv || !svg || ev.button !== 0) return;
  if (!svg.dataset.whole) svg.dataset.whole = svg.getAttribute('viewBox') ?? '';
  drag = { x: ev.clientX, y: ev.clientY, box: cam.box ?? wholeOf(/** @type {SVGSVGElement} */ (svg)), moved: false };
});
addEventListener('pointermove', (ev) => {
  if (split) return moveSplit(ev);
  if (!drag) return;
  const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  const cv = /** @type {HTMLElement | null} */ (app.querySelector('.cx-canvas')), svg = /** @type {SVGSVGElement | null} */ (cv?.querySelector('svg'));
  if (!cv || !svg) return;
  const k = drag.box.w / cv.clientWidth;
  cam.box = { ...drag.box, x: drag.box.x - dx * k, y: drag.box.y - dy * k };
  setBox(svg, cam.box);
});
addEventListener('pointerup', (ev) => {
  if (split) return endSplit(ev);
  if (drag?.moved) { swallow = true; setTimeout(() => { swallow = false; }, 0); }
  drag = null;
});
app.addEventListener('wheel', (ev) => {
  const cv = /** @type {HTMLElement} */ (ev.target).closest('.cx-canvas'), svg = /** @type {SVGSVGElement | null} */ (cv?.querySelector('svg'));
  if (!cv || !svg) return;
  ev.preventDefault();
  if (!svg.dataset.whole) svg.dataset.whole = svg.getAttribute('viewBox') ?? '';
  const b = cam.box ?? wholeOf(svg), r = cv.getBoundingClientRect(), f = Math.exp(ev.deltaY * 0.0012);
  const px = b.x + ((ev.clientX - r.left) / r.width) * b.w, py = b.y + ((ev.clientY - r.top) / r.height) * b.h;
  cam.box = { x: px - (px - b.x) * f, y: py - (py - b.y) * f, w: b.w * f, h: b.h * f };
  setBox(svg, cam.box);
}, { passive: false });

// ------------------------------------------------------------------ the splitters

let split = /** @type {{ side: string, x: number, y: number, at: number, el: HTMLElement } | null} */ (null);
app.addEventListener('pointerdown', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target).closest('[data-split]');
  if (!el) return;
  ev.preventDefault();
  const side = /** @type {string} */ (/** @type {HTMLElement} */ (el).dataset.split);
  split = { side, x: ev.clientX, y: ev.clientY, at: side === 'left' ? S.layout.left : side === 'right' ? S.layout.right : S.layout.results, el: /** @type {HTMLElement} */ (el) };
  document.body.classList.add('is-splitting');
});
/** @param {PointerEvent} ev */
function moveSplit(ev) {
  if (!split) return;
  const body = /** @type {HTMLElement | null} */ (app.querySelector('.ra-body'));
  if (split.side === 'results') {
    const host = /** @type {HTMLElement | null} */ (split.el.parentElement);
    if (!host) return;
    const r = host.getBoundingClientRect();
    host.style.setProperty('--res', String(Math.max(0.15, Math.min(0.85, 1 - (ev.clientY - r.top) / r.height))));
    return;
  }
  const w = split.side === 'left' ? split.at + (ev.clientX - split.x) : split.at - (ev.clientX - split.x);
  const min = split.side === 'left' ? D.look.layout.min.left : D.look.layout.min.right;
  if (body) body.style.setProperty(`--${split.side}`, `${Math.max(min, w)}px`);
}
/** @param {PointerEvent} ev */
function endSplit(ev) {
  if (!split) return;
  const s = split;
  split = null;
  document.body.classList.remove('is-splitting');
  if (s.side === 'results') {
    const host = /** @type {HTMLElement | null} */ (s.el.parentElement);
    const r = host?.getBoundingClientRect();
    if (r) dispatch({ layout: { results: 1 - (ev.clientY - r.top) / r.height } }, `split:${s.side}`);
    return;
  }
  dispatch({ layout: { [s.side]: Math.round(s.side === 'left' ? s.at + (ev.clientX - s.x) : s.at - (ev.clientX - s.x)) } }, `split:${s.side}`);
}

// ------------------------------------------------------------------ the person's hands

document.addEventListener('click', (ev) => {
  if (swallow) { ev.preventDefault(); return; }
  const at = /** @type {HTMLElement} */ (ev.target);
  const el = /** @type {HTMLElement | null} */ (at.closest('[data-cmd]'));
  if (!hooks.guard) {
    // The suggestions and the date picker close when the person clicks outside them; a click in a From or To field opens the picker there.
    if (app.querySelector('.sug') && !at.closest('.sug-host')) dispatch({ sugOff: true }, 'sug:outside');
    const side = /** @type {HTMLInputElement} */ (at).dataset?.form?.match(/^(from|to):/)?.[1];
    if (side && activeOf(S)?.pick?.side !== side) { dispatch({ pick: { side } }, `pick:${side}`); return; }
    if (!el && activeOf(S)?.pick && !at.closest('.dtp, .when')) { dispatch({ pick: null }, 'pick:outside'); return; }
  }
  if (!el || /** @type {any} */ (el).disabled || !app.contains(el)) return;
  if (hooks.guard && !hooks.guard(el)) { ev.preventDefault(); ev.stopPropagation(); return; }
  dispatch(JSON.parse(el.dataset.cmd ?? '{}'), el.dataset.t);
}, true);
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (!el.dataset.form || (hooks.guard && !hooks.guard(el))) return;
  type(el.dataset.form, el.value);
});
app.addEventListener('change', (ev) => {
  const el = /** @type {HTMLSelectElement} */ (ev.target);
  if (!el.dataset.cmdSelect || (hooks.guard && !hooks.guard(el))) return;
  dispatch(selectCmd(el.dataset.cmdSelect, el.value), el.dataset.t);
});
app.addEventListener('submit', (ev) => {
  const f = /** @type {HTMLFormElement} */ (ev.target);
  ev.preventDefault();
  if (f.dataset.submit) dispatch(JSON.parse(f.dataset.submit), f.dataset.t);
});
// A selection in the SQL editor: Execute runs only it.
const selection = () => {
  const el = /** @type {HTMLTextAreaElement | null} */ (document.activeElement);
  if (!el || el.tagName !== 'TEXTAREA' || !el.dataset.form?.startsWith('sql:')) return;
  const text = el.value.slice(el.selectionStart, el.selectionEnd);
  const t = activeOf(S);
  const had = !!t?.sel;
  if (text.trim() ? !(t?.sel && t.sel[0] === el.selectionStart && t.sel[1] === el.selectionEnd) : had) dispatch({ selectText: text.trim() ? text : null }, 'editor');
};
app.addEventListener('mouseup', selection);
app.addEventListener('keyup', (ev) => { if (ev.shiftKey || ev.key.startsWith('Arrow')) selection(); });

/** A key as the commands name it: Ctrl+Shift+E, F5, Alt+Break. @param {KeyboardEvent} ev */
const keyName = (ev) => [ev.ctrlKey || ev.metaKey ? 'Ctrl' : '', ev.altKey ? 'Alt' : '', ev.shiftKey ? 'Shift' : '', ev.key === ' ' ? 'Space' : ev.key === 'Pause' || ev.key === 'Cancel' ? 'Break' : ev.key.length === 1 ? ev.key.toUpperCase() : ev.key].filter(Boolean).join('+');
/** The calendar's keys: a day, a week, a month, the week's ends. */
const DAY_KEYS = /** @type {Record<string, any>} */ ({ ArrowLeft: { pickFocus: -1 }, ArrowRight: { pickFocus: 1 }, ArrowUp: { pickFocus: -7 }, ArrowDown: { pickFocus: 7 }, PageUp: { pickShift: -1 }, PageDown: { pickShift: 1 } });
let dayKeys = false;
/** The keys of the explorer's own controls: the suggestions, the From and To fields, the time's parts and the calendar. @param {KeyboardEvent} ev @param {string} k */
function controlKey(ev, k) {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  const form = el.dataset?.form ?? '';
  const pick = activeOf(S)?.pick;
  if (k === 'Escape' && pick) { dispatch({ pick: null }, 'pick:close'); return true; }
  if (k === 'Escape' && form.startsWith('search:') && app.querySelector('.sug')) { dispatch({ sugOff: true }, 'sug:close'); return true; }
  if (form.startsWith('search:') && (k === 'ArrowDown' || k === 'ArrowUp')) { dispatch({ sugMove: k === 'ArrowDown' ? 1 : -1 }, 'sug:move'); return true; }
  if (form.startsWith('search:') && k === 'Enter') { dispatch({ searchEnter: true }, 'search'); return true; }
  const side = form.match(/^(from|to)(?:-([hmsf]))?:/);
  if (side && k === 'Enter') { dispatch({ time: { typed: true } }, 'apply-time'); return true; }
  if (side && !side[2] && (k === 'ArrowDown' || k === 'Alt+ArrowDown') && !pick) { dispatch({ pick: { side: side[1] } }, `pick:${side[1]}`); return true; }
  if (side && side[2] && side[2] !== 'f' && (k === 'ArrowDown' || k === 'ArrowUp')) { dispatch({ pickTime: { side: side[1], part: side[2], by: k === 'ArrowUp' ? 1 : -1 } }, 'pick:step'); return true; }
  if (pick && el.closest?.('.dtp-days') && k === 'Enter') { dayKeys = true; dispatch({ pickDay: pick.focus }, `pick:day:${pick.focus}`); return true; }
  if (pick && el.closest?.('.dtp-days')) {
    const dow = (new Date(`${pick.focus}T00:00:00Z`).getUTCDay() - D.look.explorer.pick.weekStart + 7) % 7;
    const d = DAY_KEYS[k] ?? (k === 'Home' ? { pickFocus: -dow } : k === 'End' ? { pickFocus: 6 - dow } : null);
    if (d) { dayKeys = true; if (d.pickFocus === 0) render(); else dispatch(d, 'pick:key'); return true; }
  }
  return false;
}
document.addEventListener('keydown', (ev) => {
  if (hooks.guard || /** @type {HTMLElement} */ (ev.target).closest?.('.split-handle')) return; // a panel's handle keeps its own keys
  const k = keyName(ev);
  if (activeOf(S)?.kind === 'explorer' && controlKey(ev, ev.altKey && ev.key === 'ArrowDown' ? 'Alt+ArrowDown' : ev.key)) { ev.preventDefault(); return; }
  if (k === 'Ctrl+K') { ev.preventDefault(); dispatch({ palette: !S.palette }); return; }
  if (k === 'Escape' && (S.palette || S.menu)) { dispatch(S.palette ? { palette: false } : { menu: null }); return; }
  const kind = activeOf(S)?.kind ?? '';
  const c = D.commands.commands.find((/** @type {any} */ x) => (x.keys ?? [x.key]).includes(k) && (x.in.includes('*') || x.in.includes(kind)));
  if (c) { ev.preventDefault(); dispatch(c.cmd, `key:${c.id}`); return; }
  const el = /** @type {HTMLElement} */ (ev.target);
  if (el.dataset?.split && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
    ev.preventDefault();
    const side = el.dataset.split, d = (ev.key === 'ArrowRight' ? 1 : -1) * (side === 'left' ? 16 : -16);
    dispatch({ layout: { [side]: (side === 'left' ? S.layout.left : S.layout.right) + d } }, `split:${side}`);
  }
});
addEventListener('resize', () => { const narrow = innerWidth < D.look.layout.narrowBelow; if (narrow !== S.layout.narrow) dispatch({ narrow }); });

// ------------------------------------------------------------------ pace: a recording played, a live run followed

let timer = 0, timerKey = '';
function pace() {
  const t = activeOf(S);
  // While a scene plays, only the scene moves the clock and the cursor, so its every state is the one its replay draws.
  const playing = !hooks.scene && t?.kind === 'run' && t.playing;
  const live = !playing && !hooks.scene && t?.kind === 'run' && t.follow.connected && t.follow.freezeAt == null && S.tabs.length && app.querySelector('.ri-live');
  // While the SQL agent works, the clock moves on its own so its rounds arrive as they would.
  const agent = !playing && !hooks.scene && t?.kind === 'sql' && busyOf(t, (S.now - (t.agent?.at ?? S.now)) / PER_S);
  const key = playing ? `play:${t.id}` : live ? `live:${t.id}` : agent ? `agent:${t.id}` : '';
  if (key === timerKey) return;
  clearInterval(timer);
  timerKey = key;
  if (playing) timer = setInterval(() => { const x = activeOf(S); if (!x?.playing) return; dispatch({ cursor: 'next', keepPlaying: true }); if (activeOf(S)?.cursor == null) dispatch({ play: false }); }, D.look.clock.play / hooks.speed);
  else if (live) timer = setInterval(() => dispatch({ wait: D.look.clock.live }), D.look.clock.live * 1000);
  else if (agent) timer = setInterval(() => dispatch({ wait: D.look.clock.agent }), D.look.clock.agent * 1000);
}

render();

/** What the scene player drives: the same commands a person's hands send. */
/** The part a scene names. @param {string} t */
const el = (t) => app.querySelector(`[data-t="${CSS.escape(t)}"]`);
const ra = { D, get S() { return S; }, dispatch, type, setState, render, hooks, el };
/** @type {any} */ (window).ra = ra;
if (q.get('scene')) {
  const { mount } = await import('./player.js');
  mount(ra, q);
}

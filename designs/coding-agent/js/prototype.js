// @ts-check
/**
 * The conversation in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/app.js (in place, circuit
 * maintenance's morph), and sends every click, keystroke and key to the one step, as the scenes do. It adds only what a page adds: the
 * world's clock while a turn runs (look.json live), the view that follows the live end or keeps the line the person opened still, a file from
 * this computer, the conversation downloaded, the destination's own page laid over the conversation, and the conversation kept in this
 * browser so a reload restores it. With ?scene=<id> it hands the page to the scene player (js/player.js), and nothing moves the clock but
 * the scene.
 *
 *   prototype.html[?scene=<id>][&at=<beat>][&play=0][&closed=1][&guided=1]   ?fresh=1 forgets the kept conversation
 */
import { initial, step, view, threadOf, keyCmd, transcriptOf } from './app.js';
import { busyOf } from './stream.js';
import { morph } from '../../circuit-maintenance/js/morph.js';
import { reach } from './operators.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';

const q = new URLSearchParams(location.search);
const D = await fetch('bundle.json').then((r) => r.json());
reach(D.programs);
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('icons.svg').then((r) => r.text());
const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const KEPT = 'ca-conversation';

/** @type {{ speed: number, scene: boolean, guard: ((el: Element) => boolean) | null, onDispatch: ((t: string) => void) | null }} */
const hooks = { speed: 1, scene: !!q.get('scene'), guard: null, onDispatch: null };

/** The conversation kept in this browser, if it is one this design can draw. */
function restored() {
  if (hooks.scene || q.get('fresh') === '1') return null;
  try {
    const S = JSON.parse(localStorage.getItem(KEPT) ?? 'null');
    return S && Array.isArray(S.threads) && S.threads.every((/** @type {any} */ t) => t.turns.every((/** @type {any} */ x) => D.conversations[String(x.reply).split('#')[0]])) ? { ...S, away: null, menu: null, net: 'up' } : null;
  } catch { return null; }
}
/** @type {any} */
let S = restored() ?? initial(D, {});

// ------------------------------------------------------------------ drawing

const viewEl = () => /** @type {HTMLElement | null} */ (app.querySelector('.wb-view'));
/** The element the person's open line is drawn as. @param {string | null} k */
const anchorEl = (k) => (k ? /** @type {HTMLElement | null} */ (app.querySelector(`[data-t="${CSS.escape(`d:${k}`)}"]`)) : null);
let programmatic = false;
/** Scroll the conversation where the page means to, and don't take it for the person's own scrolling. @param {number} top */
function scrollTo(top) { const v = viewEl(); if (!v) return; programmatic = true; v.scrollTop = top; requestAnimationFrame(() => { programmatic = false; }); }
let shownThread = '', shownPage = '';
/** @type {Record<string, number>} */
const scrolls = {};

/** Draw the state in place: keep what the person was typing into, follow the live end, or keep the opened line where it was on the screen. */
function render() {
  const th = threadOf(S), v0 = viewEl();
  const a0 = th.anchor ? anchorEl(th.anchor)?.getBoundingClientRect().top ?? null : null;
  if (v0 && shownThread) scrolls[shownThread] = v0.scrollTop;
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  morph(app, view(S, D));
  // Every panel the shell draws can be resized, hidden and brought back (look.json panels, the designs' one splitter), again after each redraw.
  resizable(document.body, D.look.panels.app, { key: 'ca-panels', words: D.surface.split });
  if (focus) {
    const el = /** @type {HTMLTextAreaElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el && document.activeElement !== el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* no caret */ } }
  }
  const ta = /** @type {HTMLTextAreaElement | null} */ (app.querySelector('.wb-cmp-input'));
  if (ta) { ta.style.setProperty('--wb-ta-h', 'auto'); ta.style.setProperty('--wb-ta-h', `${ta.scrollHeight}px`); }
  const v = viewEl();
  if (!v) return;
  // A project's page (its conversation not started) opens at its top, as a page does.
  const page = !th.turns.length && th.project ? `${th.id}/${th.project}` : '';
  if (page) { if (page !== shownPage) { shownPage = page; shownThread = th.id; scrollTo(0); } pace(); return; }
  shownPage = '';
  if (th.id !== shownThread) { shownThread = th.id; scrollTo(th.follow || scrolls[th.id] == null ? v.scrollHeight : scrolls[th.id]); }
  else if (th.follow) scrollTo(v.scrollHeight);
  else if (a0 != null) { const a1 = anchorEl(th.anchor)?.getBoundingClientRect().top; if (a1 != null && Math.abs(a1 - a0) > 0.5) scrollTo(v.scrollTop + (a1 - a0)); }
  pace();
}

/** The conversation kept in this browser, as it is now. */
const keep = () => { if (!hooks.scene) try { localStorage.setItem(KEPT, JSON.stringify({ ...S, away: null, menu: null })); } catch { /* full or off */ } };

// ------------------------------------------------------------------ commands

/** One command, as a click, a key, the clock or a scene sends it. @param {any} c @param {string} [t] */
function dispatch(c, t) {
  if (!c) return;
  if (c.export) download();
  S = step(S, c, D);
  render();
  keep();
  hooks.onDispatch?.(t ?? '');
}
/** Type into a field, as a person's keystroke does. @param {string} name @param {string} value */
function type(name, value) { S = step(S, { form: { [name]: value } }, D); render(); keep(); }
/** Set the state outright (the player's step back and forward, and its exact end of a stretch of time). @param {any} next */
function setState(next) { S = next; render(); }

/** The open conversation, downloaded as words with every detail closed. */
function download() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([transcriptOf(S, D)], { type: 'text/markdown' }));
  a.download = D.surface.transcript.file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ------------------------------------------------------------------ the person's hands

document.addEventListener('click', (ev) => {
  const target = /** @type {HTMLElement} */ (ev.target);
  const el = /** @type {HTMLElement | null} */ (target.closest('[data-cmd]'));
  if (el && app.contains(el)) {
    if (el.tagName === 'SUMMARY') ev.preventDefault(); // the state opens and closes it, never the browser on its own
    if (/** @type {any} */ (el).disabled) return;
    if (hooks.guard && !hooks.guard(el)) { ev.preventDefault(); ev.stopPropagation(); return; }
    dispatch(JSON.parse(el.dataset.cmd ?? '{}'), el.dataset.t);
    return;
  }
  if (/^(plus|conv:)/.test(S.menu ?? '') && !target.closest('.ca-menu') && !hooks.guard) dispatch({ menu: null });
}, true);
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLTextAreaElement} */ (ev.target);
  if (!el.dataset.form || (hooks.guard && !hooks.guard(el))) return;
  type(el.dataset.form, el.value);
});
app.addEventListener('change', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.t !== 'input:file' || !el.files?.[0]) return;
  const f = el.files[0];
  dispatch({ attach: { id: 'local', name: f.name, size: f.size } }, 'input:file');
  el.value = '';
});
app.addEventListener('scroll', (ev) => {
  const v = /** @type {HTMLElement} */ (ev.target);
  if (programmatic || !v.classList?.contains('wb-view') || hooks.scene) return;
  const atEnd = v.scrollHeight - v.scrollTop - v.clientHeight < 48, th = threadOf(S);
  if (atEnd !== th.follow && th.turns.length) dispatch({ follow: atEnd }, 'scroll');
}, true);

/** A key as the bindings name it: Alt+Enter, Escape, Ctrl+Shift+O. @param {KeyboardEvent} ev */
const keyName = (ev) => [ev.ctrlKey || ev.metaKey ? 'Ctrl' : '', ev.altKey ? 'Alt' : '', ev.shiftKey ? 'Shift' : '', ev.key.length === 1 ? ev.key.toUpperCase() : ev.key].filter(Boolean).join('+');
document.addEventListener('keydown', (ev) => {
  if (hooks.guard || ev.isComposing) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  // A drawn button (a chip of a circuit group, an SVG element) answers Enter and Space as a button does.
  if ((ev.key === 'Enter' || ev.key === ' ') && el.dataset?.cmd && el.tagName !== 'BUTTON' && el.getAttribute('role') === 'button' && app.contains(el)) { ev.preventDefault(); dispatch(JSON.parse(el.dataset.cmd), el.dataset.t); return; }
  const where = el.dataset?.form === 'prompt' ? 'composer' : el.matches?.('input, textarea, select, .split-handle') ? null : 'page';
  if (!where) return;
  const c = keyCmd(S, D, keyName(ev), where);
  if (!c) return;
  ev.preventDefault();
  dispatch(c.cmd, `key:${c.id}`);
});

// ------------------------------------------------------------------ the world's clock, while a turn runs

let timer = 0;
/** Time passes while any conversation is working, in the background too; never while a scene plays. */
function pace() {
  const working = !hooks.scene && S.threads.some((/** @type {any} */ th) => { const t = th.turns.at(-1); return t && (t.state === 'running' || t.state === 'stopping' || busyOf(t, D)); });
  if (working && !timer) timer = window.setInterval(() => dispatch({ wait: D.look.live.tick / 1000 }, 'clock'), D.look.live.tick);
  else if (!working && timer) { clearInterval(timer); timer = 0; }
}

render();

/** What the scene player drives: the same commands a person's hands send. @param {string} t */
const el = (t) => /** @type {HTMLElement | null} */ (app.querySelector(`[data-t="${CSS.escape(t)}"]`));
const ca = { D, get S() { return S; }, dispatch, type, setState, render, hooks, el };
/** @type {any} */ (window).ca = ca;
if (q.get('scene')) {
  const { mount } = await import('./player.js');
  mount(ca, q);
}

// @ts-check
/**
 * The shell in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/view.js in place (circuit maintenance's
 * morph), resizes every panel with the shared splitter, and keeps the live panes (live.html) in a frame of their own over the file screen's
 * live pane, clipped to what of it is in view, so a redraw never reloads them; the shell's live buttons are posted into that frame. With
 * ?scene=<id> it hands the page to the shared scene player (js/player.js): a beat begins (its SEJ lands), then its actions are played by
 * the cursor as a person would.
 *
 *   prototype.html?scene=<id>[&at=<beat>][&play=0][&guided=1][&theme=light|dark]
 */
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';
import { mount as mountPlayer } from './player.js';
import { boardCamera } from './boardcam.js';
import { apply, begin, beatsOf, runSteps, seek, shellHtml, targets, typeIn, viaOf } from './view.js';
import { inspectKey } from './inspect.js';

const q = new URLSearchParams(location.search);
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('fk-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const sceneId = D.scenes[q.get('scene') ?? ''] ? /** @type {string} */ (q.get('scene')) : Object.keys(D.scenes)[0];
const scene = D.scenes[sceneId];
const beats = beatsOf(scene);
let S = seek(D, sceneId, Number(q.get('at') ?? 0) || 0);
document.title = `${scene.title} · ${D.surface.title}`;

// ------------------------------------------------------------------ the live panes, in their own frame

const live = document.createElement('iframe');
live.className = 'fk-frame';
live.title = D.surface.parity.live;
live.hidden = true;
document.body.appendChild(live);
let liveSrc = '', livePlaced = /** @type {string[]} */ ([]), jumped = false;
const liveReady = () => { try { return live.contentDocument?.body?.dataset.ready === '1'; } catch { return false; } };
/** The frame stands over the live pane, clipped to the part of it the page shows. */
function place() {
  const box = /** @type {HTMLElement | null} */ (app.querySelector('.fk-live'));
  if (!box) { live.hidden = true; if (liveSrc) { liveSrc = ''; livePlaced = []; live.removeAttribute('src'); } return; }
  const r = box.getBoundingClientRect();
  let top = r.top, bottom = r.bottom, left = r.left, right = r.right;
  for (let p = box.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'auto' || o === 'scroll' || o === 'hidden') { const c = p.getBoundingClientRect(); top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom); left = Math.max(left, c.left); right = Math.min(right, c.right); }
  }
  Object.assign(live.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, clipPath: `inset(${Math.max(0, top - r.top)}px ${Math.max(0, r.right - right)}px ${Math.max(0, r.bottom - bottom)}px ${Math.max(0, left - r.left)}px)` });
  live.hidden = bottom <= top || right <= left;
  const src = `live.html?module=${encodeURIComponent(/** @type {string} */ (box.dataset.live))}&theme=${root.dataset.theme}`;
  // Opened afresh after a jump or when the presses since don't continue what it has; else kept, and only the new presses posted.
  const prefix = livePlaced.length <= S.lives.length && livePlaced.every((x, i) => x === S.lives[i]);
  if (src !== liveSrc || !prefix || jumped) { liveSrc = src; livePlaced = []; live.src = src; }
  jumped = false;
  replayLives();
}
let replaying = 0;
async function replayLives() {
  const token = ++replaying;
  for (let waited = 0; !liveReady() && waited < D.look.player.frameLoad; waited += 150) await new Promise((ok) => setTimeout(ok, 150));
  for (const c of S.lives.slice(livePlaced.length)) {
    if (token !== replaying) return;
    live.contentWindow?.postMessage({ control: c }, location.origin);
    livePlaced.push(c);
  }
}
// The player's bar takes its room below, more when a line wraps: what was in view is brought there again.
new ResizeObserver(() => { place(); shownHit = shownUi = shownTurn = ''; stand(); }).observe(app);
app.addEventListener('scroll', () => place(), true);

// ------------------------------------------------------------------ drawing and pressing

const hooks = { speed: 1, guard: /** @type {any} */ (null), onDispatch: /** @type {any} */ (null) };
/** @param {any} [state] the state drawn: the page's, or a run on a board part way, as it plays */
function render(state = S) {
  app.querySelectorAll('.split-handle').forEach((h) => h.remove());
  morph(app, shellHtml(D, state));
  resizable(document.body, D.look.panels, { key: 'fk-panels', words: D.surface.panels });
  // The part picked stands in the middle of the circuit's view.
  if (S.sel && S.sel !== shownSel) app.querySelector(`.fk-svg [data-t="part:${CSS.escape(S.sel)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  shownSel = S.sel;
  camera.draw();
  stand();
  requestAnimationFrame(place);
}
/** What the last press landed on stands in its view, once: the editor's line picked, what the preview drew, the agent's last turn; a person's own scroll is left alone after. */
function stand() {
  const ed = /** @type {HTMLElement | null} */ (app.querySelector('.fk-ed[data-hit]')), hit = ed ? `${S.ide?.tab}:${ed.dataset.hit}` : '';
  if (ed && hit !== shownHit && ed.dataset.hit) within(ed.querySelector('.is-hit'));
  shownHit = hit;
  const box = /** @type {HTMLElement | null} */ (app.querySelector('.fk-uibox')), shown = box?.dataset.shown ?? '';
  if (box && shown !== shownUi && !shown.endsWith('|on')) {
    const drew = box.querySelector('.is-fresh'), at = drew?.closest('details') ?? drew ?? box.querySelector(`[data-t="ui:${CSS.escape(box.dataset.press ?? '')}"]`);
    box.scrollTop = at ? box.scrollTop + at.getBoundingClientRect().top - box.getBoundingClientRect().top - 8 : 0;
  }
  shownUi = shown;
  const says = /** @type {HTMLElement | null} */ (app.querySelector('.fk-says'));
  if (says && says.dataset.n !== shownTurn) says.scrollTop = says.scrollHeight;
  shownTurn = says?.dataset.n ?? '';
  // A row a press opened (data-stand) is brought into its pane's view once; a person's own scroll is left alone after.
  const opened = /** @type {HTMLElement | null} */ (app.querySelector('[data-stand]')), stood = opened?.dataset.stand ?? '';
  if (opened && stood !== shownStand) within(opened);
  shownStand = stood;
}
let shownSel = /** @type {string | null} */ (null), shownHit = '', shownTurn = '', shownUi = '', shownStand = '';
const camera = boardCamera(app, D.look.camera, () => hooks.speed);
/** A part brought into the view of whatever scrolls it inside its panel: a line of the editor, a row of a pane. @param {Element | null} x */
function within(x) {
  for (let p = x?.parentElement; x && p && !p.classList.contains('fk-page'); p = p.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(p).overflowY) || p.scrollHeight <= p.clientHeight + 1) continue;
    const r = x.getBoundingClientRect(), c = p.getBoundingClientRect(), m = Math.min(c.height / 4, 60);
    if (r.top < c.top + 4) p.scrollTop -= c.top + m - r.top; else if (r.bottom > c.bottom - 4) p.scrollTop += r.bottom - c.bottom + m;
  }
}
/** After a jump, the part the beat last worked is brought into view, as the cursor left it. @param {number} k */
function settle(k) {
  const b = beats[k - 1];
  const t = [...(b?.do ?? [])].reverse().map((/** @type {any} */ a) => a.click ?? a.hover ?? a.type).find((/** @type {string | undefined} */ x) => x && el(x));
  // A press that left nothing of itself on a board (a read that ran the check) leaves the board in view.
  if (t) bring(/** @type {HTMLElement} */ (el(t))); else if (b?.do?.length) app.querySelector('.fk-board')?.scrollIntoView({ block: 'start' });
  // A beat that pressed the live panes leaves them in view.
  if (t?.startsWith('live:')) app.querySelector('.fk-livebox')?.scrollIntoView({ block: 'end' });
  if (t?.startsWith('fixture:')) app.querySelector('.fk-fixtures .fx-run, .fk-fixtures .fk-retained')?.scrollIntoView({ block: 'start' });
  requestAnimationFrame(place);
}
/**
 * A fixture run on a board plays: the dot goes step by step, each step's parts light and every tie lights as the run reaches it, at the look's
 * pace; the page's state is the run's end all along, so a press while it plays (or a jump) shows the run whole. A scene's player waits for the
 * run to end before its next press, as a person watches it.
 */
let playing = 0;
async function play() {
  const token = ++playing, q = S.play, steps = q ? runSteps(D, S, q) : 0;
  if (!steps) return;
  for (let at = -1; at < steps; at++) {
    if (token !== playing) return;
    render({ ...S, fxAt: at });
    await new Promise((ok) => setTimeout(ok, D.look.player.step / hooks.speed));
  }
  if (token === playing) render();
}
/** @param {string} t @returns {Promise<void> | undefined} the run a press starts on a board, played */
function dispatch(t) {
  if (t.startsWith('zoom:')) { camera.tool(t.slice(5)); hooks.onDispatch?.(t); return; }
  if (t === 'theme') { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('fk-theme', root.dataset.theme); liveSrc = ''; render(); return; }
  playing++;
  const onBoard = !!el(t)?.closest('.fk-board');
  S = apply(D, S, t);
  render();
  const run = S.play ? play() : undefined;
  // A question that opens a verification board brings the whole board into view, as a part pressed on one keeps it there.
  const pressed = el(t);
  if (t.startsWith('q:') || onBoard || pressed?.closest('.fk-board')) app.querySelector('.fk-board')?.scrollIntoView({ block: 'start' });
  // A fixture opened shows its run through the kernel, not only its row.
  if (t.startsWith('fixture:')) app.querySelector('.fk-fixtures .fx-run, .fk-fixtures .fk-retained')?.scrollIntoView({ block: 'start' });
  hooks.onDispatch?.(t);
  return run;
}
// A click on a line drawn painted is read where the caret falls: the token there, as a click on it would be.
app.addEventListener('click', (ev) => {
  const line = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-caret]'));
  if (!line || /** @type {HTMLElement} */ (ev.target).closest('[data-t]')) return;
  const doc = /** @type {any} */ (document), at = doc.caretPositionFromPoint?.(ev.clientX, ev.clientY), r = at ? null : doc.caretRangeFromPoint?.(ev.clientX, ev.clientY);
  const node = at?.offsetNode ?? r?.startContainer, off = at?.offset ?? r?.startOffset;
  if (!node || !line.contains(node)) return;
  const pre = document.createRange(); pre.setStart(line, 0); pre.setEnd(node, off);
  const col = pre.toString().length + 1, starts = (line.dataset.toks ?? '').split(',').filter(Boolean).map(Number);
  const c = starts.filter((x) => x <= col).at(-1);
  const t = c ? `at:${line.dataset.caret}:${c}` : `line:${line.dataset.caret}`;
  if (targets(D, S).has(t)) dispatch(t);
});
app.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  // In the preview a press does what the run draws, and nothing of the browser's own: a disclosure it opened stays open, a link goes nowhere.
  if (el?.dataset.t?.startsWith('ui:') || /** @type {HTMLElement} */ (ev.target).closest('.fk-ui a')) ev.preventDefault();
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const t = /** @type {string} */ (el.dataset.t);
  if (hooks.guard && !hooks.guard(t)) return;
  if (t === 'theme' || targets(D, S).has(t)) dispatch(t);
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  // A project's source is read again with every key, and the board follows it.
  if (el.dataset.code) { playing++; S = typeIn(D, S, `code:${el.dataset.code}`, el.value); render(); return; }
  if (el.dataset.form) S = typeIn(D, S, `input:${el.dataset.form}`, el.value);
});
// The caret put on a line of the source picks it, and the board shows what it reads as; a drag that selects text only selects it.
app.addEventListener('click', (ev) => {
  const ta = /** @type {HTMLTextAreaElement} */ (ev.target);
  if (!ta.dataset?.code || ta.selectionStart !== ta.selectionEnd) return;
  const before = ta.value.slice(0, ta.selectionStart).split('\n'), t = `at:${ta.dataset.code}:${before.length}:${before[before.length - 1].length}`;
  const line = `at:${ta.dataset.code}:${before.length}`;
  if (hooks.guard && !hooks.guard(line)) return;
  dispatch(t);
  if (hooks.onDispatch) hooks.onDispatch(line);
});
// Tab indents in the source (Shift and Tab, or Escape, leaves it), and Enter presses a part that isn't a button of its own.
app.addEventListener('keydown', (ev) => {
  const x = /** @type {HTMLTextAreaElement} */ (ev.target);
  if (x.dataset?.code && ev.key === 'Escape') { x.blur(); ev.stopPropagation(); return; }
  if (x.dataset?.code && ev.key === 'Tab' && !ev.shiftKey) { ev.preventDefault(); x.setRangeText(' '.repeat(D.languages.javascript.tabWidth), x.selectionStart, x.selectionEnd, 'end'); x.dispatchEvent(new InputEvent('input', { bubbles: true })); return; }
  if (ev.key === 'Enter' && x.dataset?.t && !/^(BUTTON|INPUT|TEXTAREA|A|SUMMARY)$/.test(x.tagName)) { ev.preventDefault(); x.click(); }
});

// ------------------------------------------------------------------ the scene player

/**
 * A part brought into view: on a verification board, the whole board, top to bottom, since everything a check is verified by stands on it and
 * nobody scrolls to follow it; elsewhere the part itself.
 * @param {HTMLElement} x
 */
function bring(x) {
  const b = x.closest('.fk-board');
  if (b) { b.scrollIntoView({ block: 'start' }); within(x); } else x.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
/** The part a beat names, as a person would find it on the screen: never one under the view that has it. @param {string} t */
const el = (t) => [...app.querySelectorAll(`[data-t="${CSS.escape(t)}"]`)].find((x) => x.getClientRects().length && !x.closest('[inert]')) ?? null;
let player = /** @type {any} */ (null);
/** @param {number} at @param {boolean} play */
function start(at, play) {
  player = mountPlayer({
    words: D.surface.player,
    look: D.look.player,
    scene,
    beats,
    hooks,
    el,
    frameOf: () => live,
    // A part is brought into view as a person scrolls to it; a live control brings the live panes it presses with it.
    reveal: async (/** @type {HTMLElement} */ x) => { if (x.dataset.t?.startsWith('live:')) /** @type {HTMLElement} */ (x.closest('.fk-livebox') ?? x).scrollIntoView({ block: 'nearest', inline: 'nearest' }); else bring(x); await camera.see(x); await new Promise((ok) => requestAnimationFrame(ok)); place(); },
    // An open part's SEJ covers nothing, but a part of another source is reached by closing it first.
    cover: (/** @type {string} */ t) => (t !== 'close' && S.sel && !el(t) && targets(D, S).has('close') ? 'close' : null),
    // The place a part is on, pressed first when the part isn't shown yet.
    via: (/** @type {string} */ t) => viaOf(D, S, t),
    covered: () => false,
    begin: (/** @type {number} */ k) => { S = begin(D, S, k); render(); },
    dispatch,
    keyOf: (/** @type {string} */ key, /** @type {string} */ on) => inspectKey(D, S, key, on),
    type: (/** @type {string} */ t, /** @type {string} */ text, /** @type {any} */ a) => { S = typeIn(D, S, t, text, a); render(); },
    // A line of a project's source as the cursor types it: the editor shows each letter land, and the board reads it when it's whole.
    typist: (/** @type {any} */ a) => (a.type.startsWith('at:') ? (/** @type {string} */ s) => render(typeIn(D, S, a.type, s, { ...a, typing: true })) : null),
    setState: (/** @type {number} */ k) => { playing++; S = seek(D, sceneId, k); jumped = true; render(); settle(k); history.replaceState(null, '', address()); },
    left: () => { player = null; history.replaceState(null, '', address()); },
  }, { at, play, guided: q.get('guided') === '1' });
}
const address = () => { const u = new URL(location.href); u.searchParams.set('scene', sceneId); u.searchParams.set('at', String(player?.at ?? S.at)); u.searchParams.set('play', '0'); return u.toString(); };
// A key pressed with the focus in the inspection does what its keys say there (data/inspect.json keys), the focus kept where it was.
document.addEventListener('keydown', (ev) => {
  const on = /** @type {HTMLElement} */ (ev.target).closest?.('[data-t]');
  if (!on || !on.closest('.fk-ins')) return;
  const key = `${ev.ctrlKey ? 'Ctrl+' : ''}${ev.altKey ? 'Alt+' : ''}${ev.shiftKey && ev.key.length > 1 ? 'Shift+' : ''}${ev.key === ' ' ? 'Space' : ev.key}`;
  const press = inspectKey(D, S, key, /** @type {string} */ (on.dataset.t));
  if (!press || (press !== on.dataset.t && !targets(D, S).has(press))) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const t = on.dataset.t;
  dispatch(press);
  requestAnimationFrame(() => /** @type {HTMLElement | null} */ (app.querySelector(`[data-t="${CSS.escape(t ?? '')}"]`))?.focus({ preventScroll: true }));
}, true);
document.addEventListener('keydown', (ev) => {
  const tag = /** @type {HTMLElement} */ (ev.target).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (ev.key === 'Escape' && S.ide?.wide) { dispatch(`wide:${S.ide.wide}`); return; }
  if (player?.key(ev)) return;
  if (ev.key === 'Escape') player?.leave();
});
render();
settle(S.at);
start(S.at, q.get('play') !== '0');

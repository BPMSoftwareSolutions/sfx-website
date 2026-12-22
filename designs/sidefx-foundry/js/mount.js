// @ts-check
/**
 * The foundry in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/view.js in place (circuit
 * maintenance's morph), resizes every panel with the shared splitter, fits each drawing with the camera, and with ?scene=<id> hands the page
 * to the shared scene player (language foundry's js/player.js, circuit maintenance's player with its hooks given): a beat begins (the agent
 * takes its turn), then its actions are played by the cursor as a person would.
 *
 *   prototype.html?scene=<id>[&at=<beat>][&play=0][&guided=1][&theme=light|dark]
 */
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';
import { mount as mountPlayer } from '../../language-foundry/js/player.js';
import { camera } from './camera.js';
import { apply, begin, beatsOf, exDoc, exState, seek, servesHtml, shellHtml, targets, typeIn, viaOf } from './view.js';
import { chordOf, keyOf, viewOf } from '../../circuit-maintenance/js/explorer.js';
import { keyOf as workKey } from '../../circuit-maintenance/js/workspace.js';

const q = new URLSearchParams(location.search);
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('fy-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const sceneId = D.scenes[q.get('scene') ?? ''] ? /** @type {string} */ (q.get('scene')) : Object.keys(D.scenes)[0];
const scene = D.scenes[sceneId];
const beats = beatsOf(scene);
let S = seek(D, sceneId, Number(q.get('at') ?? 0) || 0);
document.title = `${scene.title} · ${D.surface.title}`;
const cam = camera(app, D.look.camera);
new ResizeObserver(() => cam.frame()).observe(app);

const hooks = { speed: 1, guard: /** @type {any} */ (null), onDispatch: /** @type {any} */ (null) };
let shownSel = /** @type {string | null} */ (null), shownSaid = 0, shownReplaced = false, shownRow = '', shownList = /** @type {Element | null} */ (null), shownTerm = 0, shownMark = '', shownShow = '';
// The explorer's selected row, or else its open file: its classes are the explorer's document's (row.states).
const inSight = `.fy-tlist .fy-trow.${D.explorer.row.states.selected}, .fy-tlist .fy-trow.${D.explorer.row.states.editor}`;
const listSize = new ResizeObserver(() => /** @type {HTMLElement | null} */ (app.querySelector(inSight))?.scrollIntoView({ block: 'nearest' }));
function render() {
  app.querySelectorAll('.split-handle').forEach((h) => h.remove());
  morph(app, shellHtml(D, S));
  resizable(document.body, D.look.panels, { key: 'fy-panels', words: D.surface.panels });
  cam.frame();
  // A line picked, in sight in the original; the agent's newest turn, in sight as it lands.
  if (S.sel !== shownSel) app.querySelector('.fy-line.on')?.scrollIntoView({ block: 'center' });
  shownSel = S.sel;
  // The explorer's row pressed, or else the file the page is about, in sight as VS Code reveals it: only when it changes, so it never
  // takes the scroll from the person (a list drawn anew, which starts at its top, reveals it again).
  const list = app.querySelector('.fy-tlist'), row = /** @type {HTMLElement | null} */ (list ? app.querySelector(inSight) : null);
  const rowKey = row?.querySelector('[data-t]')?.getAttribute('data-t') ?? '';
  if (row && (rowKey !== shownRow || list !== shownList)) row.scrollIntoView({ block: 'nearest' });
  // As VS Code does, the row stays in sight when the list changes size (a panel resized, the player's bar standing up).
  if (list && list !== shownList) listSize.observe(list);
  shownRow = rowKey; shownList = list;
  if (S.said.length !== shownSaid) { [...app.querySelectorAll('.fy-dock .rp-item')].at(-1)?.scrollIntoView({ block: 'end' }); shownSaid = S.said.length; }
  // A step's evidence (its Given, When and Then), in sight at the head of the dock as the step lands, above the turn that led to it.
  const showKey = S.showing ? `${S.scene}:${S.at}` : '';
  if (showKey && showKey !== shownShow) app.querySelector('.fy-dock .step-show')?.scrollIntoView({ block: 'start' });
  shownShow = showKey;
  // The replacement, in sight as it is written.
  if (S.replaced && !shownReplaced) app.querySelector('.fy-replaced')?.scrollIntoView({ block: 'start' });
  shownReplaced = S.replaced;
  // The terminal follows its newest line, as a terminal does; the editor keeps the line a problem opened it at, or a diff's first change, in
  // sight. Each only when it changes, so neither takes the scroll from the person.
  const term = app.querySelector('.fy-bottom .fy-term'), lines = term ? term.children.length : 0;
  if (term && lines !== shownTerm) { const b = term.closest('.fy-pbody'); if (b) b.scrollTop = b.scrollHeight; }
  shownTerm = lines;
  const mark = app.querySelector('.fy-edbody .fy-hl, .fy-edbody .fy-d.add, .fy-edbody .fy-d.del'), markKey = mark ? `${S[D.workspace.doc.state]?.file}|${mark.className}|${mark.getAttribute('style') ?? ''}` : '';
  if (mark && markKey !== shownMark) mark.scrollIntoView({ block: 'center' });
  shownMark = markKey;
  requestAnimationFrame(() => cam.frame());
}
/** @param {string} t */
function dispatch(t) {
  if (t === 'theme') { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('fy-theme', root.dataset.theme); render(); return; }
  if (t.startsWith('cam:')) { cam.command(t.slice(4)); return; }
  S = apply(D, S, t);
  render();
  hooks.onDispatch?.(t);
}
app.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const t = /** @type {string} */ (el.dataset.t ?? el.getAttribute('data-t'));
  if (t.startsWith('cam:')) { cam.command(t.slice(4)); return; }
  if (cam.dragged()) return;
  if (hooks.guard && !hooks.guard(t)) return;
  if (t === 'theme' || targets(D, S).has(t)) dispatch(t);
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.form) S = typeIn(S, `input:${el.dataset.form}`, el.value, D);
  // A field that draws as it is typed (the explorer's filter, a file in the editor) redraws the page; the others keep what is typed until it is sent.
  if (el.dataset.live) render();
  // In the editor, the line the caret is on stays in sight as it is typed.
  const body = el.closest('.fy-edbody');
  if (body && el.tagName === 'TEXTAREA') {
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20, y = (el.value.slice(0, el.selectionStart ?? 0).split('\n').length - 1) * lh;
    if (y < body.scrollTop || y > body.scrollTop + body.clientHeight - 2 * lh) body.scrollTop = Math.max(0, y - body.clientHeight / 2);
  }
});
document.addEventListener('keydown', (ev) => {
  const tag = /** @type {HTMLElement} */ (ev.target).tagName;
  if (ev.key === 'Escape' && document.body.classList.contains('fy-expanded')) { cam.command('expand'); return; }
  // The explorer's keys, as its document names them (circuit maintenance's explorer engine): its chord shows or hides it from anywhere,
  // and on a row with the keyboard's focus a key moves to another row or presses one, the focus kept on the row it lands on.
  const X = exDoc(D, S);
  if (chordOf(X, ev) && targets(D, S).has(X.targets.toggle)) { ev.preventDefault(); dispatch(X.targets.toggle); return; }
  // The workspace's keys, as its document names them (circuit maintenance's workspace engine): save, build, the panel; in the editor too.
  if (S.view === 'work') { const k = workKey(D, D.workspace.doc, ev); if (k && targets(D, S).has(k)) { ev.preventDefault(); dispatch(k); return; } }
  const on = /** @type {HTMLElement} */ (ev.target).closest?.('.fy-tlist [data-t]');
  if (on) {
    const rows = viewOf(D, X, exState(D, S), {}).rows, k = keyOf(X, rows, rows.findIndex((/** @type {any} */ r) => r.target === on.getAttribute('data-t')), ev.key);
    if (k) {
      ev.preventDefault();
      const t = 'press' in k ? k.press : rows[k.move].target;
      if ('press' in k) dispatch(k.press);
      /** @type {HTMLElement | null} */ (app.querySelector(`.fy-tlist [data-t="${CSS.escape(t)}"]`))?.focus();
      return;
    }
  }
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (player?.key(ev)) return;
  if (ev.key === 'Escape') player?.leave();
});

// ------------------------------------------------------------------ the scene player

const P = D.look.player;
/** The part a beat names, as a person would find it. @param {string} t */
const el = (t) => [...app.querySelectorAll(`[data-t="${CSS.escape(t)}"]`)].find((x) => x.getClientRects().length) ?? null;
let player = /** @type {any} */ (null);
const address = () => { const u = new URL(location.href); u.searchParams.set('scene', sceneId); u.searchParams.set('at', String(player?.at ?? S.at)); u.searchParams.set('play', '0'); return u.toString(); };
render();
player = mountPlayer({
  words: D.surface.player, look: P, scene, beats, hooks, el,
  frameOf: () => null,
  reveal: async (/** @type {Element} */ x) => { x.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await new Promise((ok) => requestAnimationFrame(ok)); },
  cover: () => null,
  via: (/** @type {string} */ t) => viaOf(D, S, t),
  covered: () => false,
  begin: (/** @type {number} */ k) => { S = begin(D, S, k); render(); },
  dispatch,
  type: (/** @type {string} */ t, /** @type {string} */ text) => { S = typeIn(S, t, text, D); render(); },
  serves: (/** @type {any} */ b) => servesHtml(D, b),
  setState: (/** @type {number} */ k) => { S = seek(D, sceneId, k); render(); history.replaceState(null, '', address()); },
  left: () => { player = null; history.replaceState(null, '', address()); },
}, { at: S.at, play: q.get('play') !== '0', guided: q.get('guided') === '1' });

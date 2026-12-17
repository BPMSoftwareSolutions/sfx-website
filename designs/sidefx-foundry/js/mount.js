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
import { apply, begin, beatsOf, seek, shellHtml, targets, typeIn, viaOf } from './view.js';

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
let shownSel = /** @type {string | null} */ (null), shownSaid = 0, shownReplaced = false;
function render() {
  app.querySelectorAll('.split-handle').forEach((h) => h.remove());
  morph(app, shellHtml(D, S));
  resizable(document.body, D.look.panels, { key: 'fy-panels', words: D.surface.panels });
  cam.frame();
  // A line picked, in sight in the original; the agent's newest turn, in sight as it lands.
  if (S.sel !== shownSel) app.querySelector('.fy-line.on')?.scrollIntoView({ block: 'center' });
  shownSel = S.sel;
  if (S.said.length !== shownSaid) { [...app.querySelectorAll('.fy-dock .rp-item')].at(-1)?.scrollIntoView({ block: 'end' }); shownSaid = S.said.length; }
  // The replacement, in sight as it is written.
  if (S.replaced && !shownReplaced) app.querySelector('.fy-replaced')?.scrollIntoView({ block: 'start' });
  shownReplaced = S.replaced;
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
  if (el.dataset.form) S = typeIn(S, `input:${el.dataset.form}`, el.value);
  // A field that draws as it is typed (the explorer's filter) redraws the page; the others keep what is typed until it is sent.
  if (el.dataset.live) render();
});
document.addEventListener('keydown', (ev) => {
  const target = /** @type {HTMLElement} */ (ev.target), tag = target.tagName;
  if (ev.key === 'Escape' && document.body.classList.contains('fy-expanded')) { cam.command('expand'); return; }
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const row = /** @type {HTMLElement | null} */ (target.closest('.fy-tree [role="treeitem"][data-tree-path]'));
  if (row) {
    const keys = D.surface.explorer.behavior.keys, rows = [...app.querySelectorAll('.fy-tree [role="treeitem"][data-tree-path]')];
    const focus = (/** @type {Element | null} */ node, /** @type {string} */ action) => {
      if (!node) return;
      ev.preventDefault();
      if (!action) return;
      if (hooks.guard && !hooks.guard(action)) return;
      dispatch(action);
      [...app.querySelectorAll('.fy-tree [role="treeitem"][data-tree-path]')].find((x) => x.getAttribute('data-tree-path') === node.getAttribute('data-tree-path'))?.focus();
    };
    const i = rows.indexOf(row), path = row.getAttribute('data-tree-path') ?? '', parent = row.getAttribute('data-tree-parent') ?? '';
    if (ev.key === keys.next) { focus(rows[i + 1] ?? null, rows[i + 1] ? `tree-focus:${rows[i + 1].getAttribute('data-t')}` : ''); return; }
    if (ev.key === keys.previous) { focus(rows[i - 1] ?? null, rows[i - 1] ? `tree-focus:${rows[i - 1].getAttribute('data-t')}` : ''); return; }
    if (ev.key === keys.expand && row.getAttribute('data-tree-kind') === 'dir') {
      if (row.getAttribute('aria-expanded') !== 'true') focus(row, row.dataset.t ?? '');
      else { const child = rows.find((x) => x.getAttribute('data-tree-parent') === path); focus(child ?? null, child ? `tree-focus:${child.getAttribute('data-t')}` : ''); }
      return;
    }
    if (ev.key === keys.collapse) {
      if (row.getAttribute('data-tree-kind') === 'dir' && row.getAttribute('aria-expanded') === 'true') focus(row, row.dataset.t ?? '');
      else if (parent) { const ancestor = rows.find((x) => x.getAttribute('data-tree-path') === parent); focus(ancestor ?? null, ancestor ? `tree-focus:${ancestor.getAttribute('data-t')}` : ''); }
      else return;
      return;
    }
    if (ev.key === keys.activate || ev.key === keys.space) { ev.preventDefault(); const action = row.getAttribute('data-t') ?? ''; if (!hooks.guard || hooks.guard(action)) dispatch(action); return; }
  }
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
  type: (/** @type {string} */ t, /** @type {string} */ text) => { S = typeIn(S, t, text); render(); },
  setState: (/** @type {number} */ k) => { S = seek(D, sceneId, k); render(); history.replaceState(null, '', address()); },
  left: () => { player = null; history.replaceState(null, '', address()); },
}, { at: S.at, play: q.get('play') !== '0', guided: q.get('guided') === '1' });

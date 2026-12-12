// @ts-check
/**
 * The shell in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/view.js (in place, circuit
 * maintenance's morph), and keeps each held page in its frame beside the rail: its design's own page, served by that design's own server,
 * set over the page area so a redraw never reloads it. A held page takes the shell's theme and shows its screen alone: the shell's player
 * plays the scene, so the page's own player is set aside. With ?scene=<id> it hands the page to the scene player (js/player.js); a
 * part of a held page is pressed through the page's own commands, and replayed after the page reloads, so a step back lands where it was.
 *
 *   prototype.html?scene=<id>[&at=<beat>][&play=0][&guided=1][&theme=light|dark]
 */
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';
import { mount as mountPlayer } from './player.js';
import { apply, beatsOf, invOf, seek, shellHtml, targets, typeIn } from './view.js';

const q = new URLSearchParams(location.search);
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('tb-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const sceneId = D.scenes[q.get('scene') ?? ''] ? /** @type {string} */ (q.get('scene')) : Object.keys(D.scenes)[0];
const scene = D.scenes[sceneId];
const beats = beatsOf(scene);
let S = seek(D, sceneId, Number(q.get('at') ?? 0) || 0);
document.title = `${scene.title} · ${D.surface.title}`;

// ------------------------------------------------------------------ the held page

const held = document.createElement('iframe');
held.className = 'tb-frame';
held.title = '';
held.hidden = true;
document.body.appendChild(held);
let heldSrc = '', heldPlaced = /** @type {string[]} */ ([]), jumped = false;
/** The held page's address for this screen, in the shell's theme. */
const srcOf = (/** @type {any} */ sc) => `${sc.held.src}&theme=${root.dataset.theme}`;
/** The held page's document, once it has drawn. */
const heldDoc = () => { try { return held.contentDocument?.getElementById('app')?.childElementCount ? held.contentDocument : null; } catch { return null; } };
/** The held page stands over the page area; its own player is set aside and it takes the shell's theme. */
function place() {
  const sc = D.screens[S.screen], box = /** @type {HTMLElement | null} */ (app.querySelector('.tb-held'));
  if (!sc.held || !box) { held.hidden = true; return; }
  const r = box.getBoundingClientRect();
  Object.assign(held.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  held.hidden = false;
  held.title = sc.title;
  const src = srcOf(sc);
  // Kept where the agent worked the page to this screen; opened afresh otherwise (and after a jump), and the presses since replayed once it draws.
  const fresh = jumped;
  jumped = false;
  if (!fresh && S.cont && heldSrc && heldSrc !== src) { heldSrc = src; heldPlaced = []; return; }
  const prefix = heldPlaced.length <= S.presses.length && heldPlaced.every((x, i) => x === S.presses[i]);
  if (src !== heldSrc || !prefix || (fresh && S.cont)) { heldSrc = src; heldPlaced = []; held.src = src; }
  replayPresses();
}
let replaying = 0;
async function replayPresses() {
  const token = ++replaying;
  const want = S.presses.slice();
  if (want.length === heldPlaced.length && want.every((x, i) => x === heldPlaced[i])) return;
  for (let waited = 0; !heldDoc() && waited < D.look.player.frameLoad; waited += 150) await new Promise((ok) => setTimeout(ok, 150));
  await new Promise((ok) => setTimeout(ok, 300));
  for (const t of want.slice(heldPlaced.length)) {
    if (token !== replaying) return;
    pressIn(t);
    heldPlaced.push(t);
    await new Promise((ok) => setTimeout(ok, 250));
  }
}
held.addEventListener('load', () => {
  const doc = held.contentDocument;
  if (!doc) return;
  const style = doc.createElement('style');
  // Its own player and what floats over it are set aside, and with no player height it fills the frame, whatever its own shell is called.
  style.textContent = '.player,.ghost,.pl-hint,.pl-key,.pl-strip,.pl-clock{display:none!important}html,body{--player-h:0px!important}body{padding-bottom:0!important}';
  doc.head.appendChild(style);
  doc.documentElement.dataset.theme = root.dataset.theme ?? 'dark';
});
/** A part of the held page, by the page's own target: where a page marks a card and the button in it alike, the one that acts. @param {string} t */
const inner = (t) => {
  const all = [...(heldDoc()?.querySelectorAll(`[data-t="${CSS.escape(t)}"]`) ?? [])].filter((x) => x.getClientRects().length);
  return /** @type {HTMLElement | null} */ (all.find((x) => x.matches('button, a, input, textarea, select, [data-cmd]')) ?? all.at(-1) ?? null);
};
/** One press on the held page, as the page takes it: a click, or words typed into a field (target and words on two lines), told to the page as its input. @param {string} p */
function pressIn(p) {
  const [t, text] = p.split('\n');
  const el = inner(t);
  if (!el) return;
  // A click as the page takes it, on an element or a part of a drawing alike.
  if (text === undefined) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: el.ownerDocument.defaultView })); return; }
  /** @type {HTMLInputElement} */ (el).value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
new ResizeObserver(() => place()).observe(app);

// ------------------------------------------------------------------ drawing and pressing

const hooks = { speed: 1, guard: /** @type {any} */ (null), onDispatch: /** @type {any} */ (null) };
function render() {
  app.querySelectorAll('.split-handle').forEach((h) => h.remove());
  morph(app, shellHtml(D, S));
  resizable(document.body, D.look.panels, { key: 'tb-panels', words: D.surface.panels });
  requestAnimationFrame(place);
}
/** @param {string} t */
function dispatch(t) {
  if (t === 'theme') { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('tb-theme', root.dataset.theme); heldSrc = ''; render(); return; }
  if (t.startsWith('in:')) { pressIn(t.slice(3)); heldPlaced.push(t.slice(3)); }
  S = apply(D, S, t);
  render();
  hooks.onDispatch?.(t);
}
app.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const t = /** @type {string} */ (el.dataset.t);
  if (hooks.guard && !hooks.guard(t)) return;
  if (t === 'theme' || targets(D, S).has(t)) dispatch(t);
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.form) S = typeIn(S, `input:${el.dataset.form}`, el.value);
});

// ------------------------------------------------------------------ the scene player

const P = D.look.player;
/** The part a beat names, as a person would find it: in the dock or the shell, or in the held page (in:). @param {string} t */
const el = (t) => (t.startsWith('in:') ? inner(t.slice(3)) : [...app.querySelectorAll(`[data-t="${CSS.escape(t)}"]`)].find((x) => x.getClientRects().length) ?? null);
let player = /** @type {any} */ (null);
function start(at, play) {
  player = mountPlayer({
    words: D.surface.player,
    look: P,
    scene,
    beats,
    hooks,
    el,
    frameOf: () => held,
    reveal: async (/** @type {HTMLElement} */ x) => { x.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await new Promise((ok) => requestAnimationFrame(ok)); },
    // What covers a part: an open explanation in the dock, closed by pressing it, and only when the part isn't shown.
    cover: (/** @type {string} */ t) => (t !== 'close' && targets(D, S).has('close') && !el(t) ? 'close' : null),
    // The place a part is on, pressed first when the part isn't shown yet.
    via: (/** @type {string} */ t) => {
      const inv = invOf(D, S), [k, id] = [t.split(':')[0], t.split(':').slice(1).join(':')];
      const item = k === 'read' || k === 'run' || k === 'angle' ? inv.angles.find((/** @type {any} */ a) => a.id === id) : k === 'verify' ? inv.verify.find((/** @type {any} */ v) => v.id === id) : null;
      if (item) return `place:${D.screens[item.screen].place}`;
      // A part of the dock is reached by opening it; nothing else is.
      if (!S.dock && /^(input:ask|ask:go|hyp|angle|read|run|finding|need|remedy|approve|verify|done|close)(:|$)/.test(t)) return 'agent';
      return null;
    },
    covered: () => false,
    begin: () => {},
    dispatch,
    type: (/** @type {string} */ t, /** @type {string} */ text) => { if (t.startsWith('in:')) { pressIn(`${t.slice(3)}\n${text}`); heldPlaced.push(`${t.slice(3)}\n${text}`); } S = typeIn(S, t, text); render(); },
    setState: (/** @type {number} */ k) => { S = seek(D, sceneId, k); jumped = true; render(); history.replaceState(null, '', address()); },
    left: () => { player = null; history.replaceState(null, '', address()); },
  }, { at, play, guided: q.get('guided') === '1' });
}
const address = () => { const u = new URL(location.href); u.searchParams.set('scene', sceneId); u.searchParams.set('at', String(player?.at ?? S.at)); u.searchParams.set('play', '0'); return u.toString(); };
document.addEventListener('keydown', (ev) => {
  const tag = /** @type {HTMLElement} */ (ev.target).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (player?.key(ev)) return;
  if (ev.key === 'Escape') player?.leave();
});
render();
start(S.at, q.get('play') !== '0');

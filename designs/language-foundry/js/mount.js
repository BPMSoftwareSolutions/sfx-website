// @ts-check
/**
 * The shell in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/view.js in place (circuit maintenance's
 * morph), resizes every panel with the shared splitter, and keeps the client in a frame over the page's client column: the design that
 * draws the screen, its own page at the beat that plays the state shown, served with the revision the client reads (words=<n>), so a
 * redraw never reloads it and a new revision or state does. The frame's own player is set aside and it takes the shell's theme; the presses
 * that bring its page to the state are replayed once it draws. With ?scene=<id> it hands the page to the scene player (js/player.js): a beat
 * begins (the agent takes its turn), then its actions are played by the cursor as a person would.
 *
 *   prototype.html?scene=<id>[&at=<beat>][&play=0][&guided=1][&theme=light|dark]
 */
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';
import { camera } from './camera.js';
import { mount as mountPlayer } from './player.js';
import { apply, begin, beatsOf, seek, shellHtml, targets, typeIn, viaOf } from './view.js';

const q = new URLSearchParams(location.search);
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('lf-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const sceneId = D.scenes[q.get('scene') ?? ''] ? /** @type {string} */ (q.get('scene')) : Object.keys(D.scenes)[0];
const scene = D.scenes[sceneId];
const beats = beatsOf(scene);
let S = seek(D, sceneId, Number(q.get('at') ?? 0) || 0);
document.title = `${scene.title} · ${D.surface.title}`;

// ------------------------------------------------------------------ the client, in its frame

const held = document.createElement('iframe');
held.className = 'lf-frame';
held.hidden = true;
document.body.appendChild(held);
let heldSrc = '', loads = 0;
/** The client's document, once its page has drawn. */
const heldDoc = () => { try { return held.contentDocument?.getElementById('app')?.childElementCount ? held.contentDocument : null; } catch { return null; } };
/** The frame stands over the client column; a new state or revision opens it afresh, and the presses that bring it there are replayed. */
function place() {
  const box = /** @type {HTMLElement | null} */ (app.querySelector('.lf-held'));
  if (!box) { held.hidden = true; return; }
  // Drawn at the client's own width at least (look.json client), scaled to the column: widening the column brings it to full size.
  const r = box.getBoundingClientRect(), vw = Math.max(r.width, D.look.client.width), k = r.width / vw;
  Object.assign(held.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${vw}px`, height: `${r.height / k}px`, transform: `scale(${k})`, transformOrigin: '0 0' });
  held.hidden = r.width < 2 || r.height < 2;
  held.title = box.getAttribute('aria-label') ?? '';
  const src = `${box.dataset.frame}&theme=${root.dataset.theme}`;
  if (src !== heldSrc) { heldSrc = src; held.src = src; replay(JSON.parse(box.dataset.presses ?? '[]'), box.dataset.focus ?? '', ++loads); }
}
/** @param {string[]} presses @param {string} focus the words of the passage the state is about @param {number} token */
async function replay(presses, focus, token) {
  for (let waited = 0; !heldDoc() && waited < D.look.player.frameLoad; waited += 150) await new Promise((ok) => setTimeout(ok, 150));
  await new Promise((ok) => setTimeout(ok, 300));
  for (const t of presses) {
    if (token !== loads) return;
    // Pressed through the page's own commands, whether or not the part is shown: the bars it sits in are set aside here.
    const all = [...(heldDoc()?.querySelectorAll(`[data-t="${CSS.escape(t)}"]`) ?? [])], el = all.find((x) => x.getClientRects().length) ?? all[0];
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: el.ownerDocument.defaultView }));
    await new Promise((ok) => setTimeout(ok, 250));
  }
  // The place the client draws the passage the state is about, in view.
  if (token !== loads || !focus) return;
  const at = [...(heldDoc()?.querySelectorAll('span, td, p, b') ?? [])].find((x) => x.childElementCount === 0 && x.textContent?.trim() === focus);
  at?.scrollIntoView({ block: 'center' });
}
held.addEventListener('load', () => {
  const doc = held.contentDocument;
  if (!doc) return;
  const style = doc.createElement('style');
  // Its own player and what floats over it are set aside, and with no player height it fills the frame. The screen stands alone: the
  // shell's bars and the design's own dock (circuit maintenance's class names, which every design's shell has) are the foundry's here.
  style.textContent = '.player,.ghost,.pl-hint,.pl-key,.pl-strip,.pl-clock,.app>.top,.app>.viewbar,.stage>.ag-dock,.split-handle{display:none!important}html,body{--player-h:0px!important}body{padding-bottom:0!important}.app{grid-template-rows:minmax(0,1fr)!important}.stage.has-dock{grid-template-columns:minmax(0,1fr)!important}';
  doc.head.appendChild(style);
  doc.documentElement.dataset.theme = root.dataset.theme ?? 'dark';
});
const cam = camera(app, D.look.camera);
new ResizeObserver(() => { place(); cam.frame(); }).observe(app);
app.addEventListener('scroll', () => place(), true);

// ------------------------------------------------------------------ drawing and pressing

const hooks = { speed: 1, guard: /** @type {any} */ (null), onDispatch: /** @type {any} */ (null) };
let shownSel = /** @type {string | null} */ (null), shownTurns = 0;
function render() {
  app.querySelectorAll('.split-handle').forEach((h) => h.remove());
  morph(app, shellHtml(D, S));
  resizable(document.body, D.look.panels, { key: 'lf-panels', words: D.surface.panels });
  // The circuit whole in its canvas (or where the person moved it), before the page is painted.
  cam.frame();
  // What a picked part holds, in sight.
  if (S.sel && S.sel !== shownSel) app.querySelector('.lf-reveal')?.scrollIntoView({ block: 'nearest' });
  shownSel = S.sel;
  // The agent's newest turn stands in sight as it lands.
  if (S.turns !== shownTurns) { [...app.querySelectorAll('.lf-dock .lf-turn')].at(-1)?.scrollIntoView({ block: 'start' }); shownTurns = S.turns; }
  requestAnimationFrame(() => { place(); cam.frame(); });
}
/** @param {string} t */
function dispatch(t) {
  if (t === 'theme') { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('lf-theme', root.dataset.theme); render(); return; }
  S = apply(D, S, t);
  render();
  hooks.onDispatch?.(t);
}
app.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const t = /** @type {string} */ (el.dataset.t);
  // The camera's controls are the browser's; a drag across the circuit isn't a click on a part.
  if (t.startsWith('cam:')) { cam.command(t.slice(4)); requestAnimationFrame(place); return; }
  if (cam.dragged()) return;
  if (hooks.guard && !hooks.guard(t)) return;
  if (t === 'theme' || targets(D, S).has(t)) dispatch(t);
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.form) S = typeIn(S, `input:${el.dataset.form}`, el.value);
});

// ------------------------------------------------------------------ the scene player

const P = D.look.player;
/** The part a beat names, as a person would find it. @param {string} t */
const el = (t) => [...app.querySelectorAll(`[data-t="${CSS.escape(t)}"]`)].find((x) => x.getClientRects().length) ?? null;
let player = /** @type {any} */ (null);
/** @param {number} at @param {boolean} play */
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
    cover: () => null,
    via: (/** @type {string} */ t) => viaOf(D, S, t),
    covered: () => false,
    begin: (/** @type {number} */ k) => { S = begin(D, S, k); render(); },
    dispatch,
    type: (/** @type {string} */ t, /** @type {string} */ text) => { S = typeIn(S, t, text); render(); },
    setState: (/** @type {number} */ k) => { S = seek(D, sceneId, k); render(); history.replaceState(null, '', address()); },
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

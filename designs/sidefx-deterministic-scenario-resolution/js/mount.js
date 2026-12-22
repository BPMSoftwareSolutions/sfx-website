// @ts-check
/**
 * Deterministic scenario resolution in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/view.js in place (circuit
 * maintenance's morph), resizes every panel with the shared splitter, fits each drawing with its camera, and with ?scene=<id> hands the page
 * to the shared scene player (language foundry's js/player.js, circuit maintenance's player with its hooks given): a beat begins (the agent
 * takes its turn), then its actions are played by the cursor as a person would.
 *
 *   prototype.html?scene=<id>[&at=<beat>][&play=0][&guided=1][&theme=light|dark]
 */
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';
import { mount as mountPlayer } from '../../language-foundry/js/player.js';
import { camera } from './camera.js';
import { apply, advanceIntegrated, startIntegrated, begin, beatsOf, seek, servesHtml, shellHtml, targets, typeIn, viaOf } from './view.js';

const q = new URLSearchParams(location.search);
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('sr-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
// A previously started design host may still serve its original bundle projection.
D.output ??= await fetch('data/run-output.json').then(r => r.json());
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
let shownStep = '';
function render() {
  app.querySelectorAll('.split-handle').forEach((h) => h.remove());
  morph(app, shellHtml(D, S));
  resizable(document.body, D.look.panels, { key: 'sr-panels', words: D.surface.panels });
  cam.frame();
  // Keep the active step and its evidence above earlier conversation.
  const step = [app.querySelector('.sr-show')?.getAttribute('data-scenario'), S.review?.scenario.id, S.review?.component].join('|');
  if (step !== shownStep) {
    app.querySelector('.sr-dock')?.scrollTo(0, 0);
    app.querySelector('.sr-talk details')?.removeAttribute('open');
    app.querySelectorAll('.sr-src').forEach((el, i) => el.toggleAttribute('open', i === 0));
    app.querySelectorAll('.sr-source-code').forEach(el => el.scrollTo(0, 0));
    shownStep = step;
  }
  requestAnimationFrame(() => cam.frame());
}
/** @param {string} t @param {Element | null} [from] */
async function dispatch(t, from = null) {
  if (t === 'theme') { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('sr-theme', root.dataset.theme); render(); return; }
  if (t.startsWith('cam:')) { cam.command(t.slice(4), from); return; }
  if (t === 'integrate') {
    S = startIntegrated(D, S, true);
    hooks.onDispatch?.(t);
    let active = S.playback;
    render();
    while (S.playback && (S.playback === active || S.playback.events === active.events)) {
      if (S.playback.paused) { await new Promise(done => setTimeout(done, 70)); continue; }
      active = S.playback;
      await new Promise(done => setTimeout(done, active.event.ms / hooks.speed));
      if (S.playback !== active) continue;
      const previous = active.event;
      S = advanceIntegrated(D, S);
      active = S.playback;
      // During a continuous input gesture only the project pixels change.
      const image = /** @type {HTMLImageElement | null} */ (app.querySelector('.sr-application img'));
      if (image && previous.count === 0 && active?.event.count === 0) {
        image.src = active.event.frame.image;
        image.alt = active.event.frame.description;
      } else render();
    }
    return;
  }
  S = apply(D, S, t);
  render();
  hooks.onDispatch?.(t);
}
app.addEventListener('click', async (ev) => {
  const copy = /** @type {HTMLElement | null} */ (/** @type {Element} */ (ev.target).closest('[data-copy-source]'));
  if (copy) {
    const link = copy.closest('.sr-src')?.querySelector('a');
    if (!link) return;
    const label = /** @type {HTMLElement} */ (copy.querySelector('span'));
    try {
      await navigator.clipboard.writeText(link.href);
      label.textContent = D.review.words.copied;
      setTimeout(() => { label.textContent = D.review.words.copy; }, 1600);
    } catch {
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = link.href;
      field.setAttribute('aria-label', D.review.words.manual);
      copy.replaceWith(field);
      field.select();
    }
    return;
  }
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const t = /** @type {string} */ (el.dataset.t ?? el.getAttribute('data-t'));
  if (t.startsWith('cam:')) { cam.command(t.slice(4), el); return; }
  if (cam.dragged()) return;
  if (hooks.guard && !hooks.guard(t)) return;
  if (t === 'theme' || targets(D, S).has(t)) dispatch(t, el);
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.form) {
    S = typeIn(S, `input:${el.dataset.form}`, el.value, D);
    if (el.dataset.form.startsWith('trial-')) render();
  }
});
document.addEventListener('keydown', (ev) => {
  const tag = /** @type {HTMLElement} */ (ev.target).tagName;
  if (ev.key === 'Escape' && document.body.classList.contains('sr-expanded')) { cam.command('expand', app.querySelector('.sr-over .sr-canvas')); return; }
  // A part of a drawing with the keyboard's focus is pressed with Enter or Space, as a button is.
  const on = /** @type {HTMLElement} */ (ev.target).closest?.('svg [data-t], .tile[data-t], .chip[data-t], .sr-card-i[data-t]');
  if (on && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); const t = /** @type {string} */ (on.getAttribute('data-t')); if (targets(D, S).has(t)) dispatch(t, on); return; }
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
  serves: (/** @type {any} */ b) => servesHtml(D, b),
  frameOf: () => null,
  reveal: async (/** @type {Element} */ x) => { x.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await new Promise((ok) => requestAnimationFrame(ok)); },
  cover: () => null,
  via: (/** @type {string} */ t) => viaOf(D, S, t),
  covered: () => false,
  begin: (/** @type {number} */ k) => { S = begin(D, S, k); render(); },
  dispatch: (/** @type {string} */ t) => dispatch(t, el(t)),
  type: (/** @type {string} */ t, /** @type {string} */ text) => { S = typeIn(S, t, text, D); render(); },
  setState: (/** @type {number} */ k) => { S = seek(D, sceneId, k); render(); history.replaceState(null, '', address()); },
  left: () => { player = null; history.replaceState(null, '', address()); },
}, { at: S.at, play: q.get('play') !== '0', guided: q.get('guided') === '1' });

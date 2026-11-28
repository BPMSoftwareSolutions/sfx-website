// @ts-check
/**
 * The prototype: one scene at a time, its headline beside the phone, played beat by beat. When it is the person's turn, the reply's own control
 * is cued and the scene waits for the tap (Play taps it after a while). The bar picks the scene, restarts, plays or pauses, switches to text only
 * (what Ace sends where a channel can't draw UI) and switches the theme. Keys: Space, ← →, R, T.
 *
 * ?scene=<id>  ?text=1  ?at=<beat id> (start there)  ?play=0 (start paused)  ?theme=light|dark
 */
import { h, glyph } from './dom.js';
import { load } from './data.js';
import { Phone } from './phone.js';
import { fill } from './facts.js';
import { theme, setTheme, useLook, onTheme } from './theme.js';

const D = await load();
useLook(D.look);
const S = D.story, C = S.controls;
const q = new URLSearchParams(location.search);
let sceneId = S.scenes.includes(q.get('scene')) ? /** @type {string} */ (q.get('scene')) : S.scenes[0];
let textOnly = q.get('text') === '1';
let first = true;
/** @type {Phone | null} */
let phone = null;
const narrow = matchMedia('(max-width: 900px)');

/** @param {any} c @param {() => void} onclick @param {boolean} [icon] */
const tool = (c, onclick, icon = false) => h('button', { type: 'button', class: ['ap-tool', icon && 'is-icon'], 'aria-label': c.label, title: c.label, onclick }, glyph(c.glyph), icon ? null : h('span', { class: 'ap-tool-label', text: c.label }));

const tabs = h('nav', { class: 'ap-tabs', 'aria-label': S.title }, S.scenes.map((/** @type {string} */ id, /** @type {number} */ n) => h('a', {
  class: 'ap-tab', href: `?scene=${encodeURIComponent(id)}`, 'data-scene': id,
  onclick: (/** @type {MouseEvent} */ e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(id); },
}, h('b', { text: n + 1 }), D.scenes[id].name)));
const restart = tool(C.restart, () => mount(true), true);
const playBtn = h('button', { type: 'button', class: 'ap-tool', onclick: () => toggle() });
const textBtn = tool(C.text, () => { textOnly = !textOnly; mount(true); });
const themeBtn = h('button', { type: 'button', class: 'ap-tool is-icon', onclick: () => setTheme(theme() === 'dark' ? 'light' : 'dark') });
onTheme((t) => { const to = t === 'dark' ? C.light : C.dark; themeBtn.replaceChildren(glyph(to.glyph)); themeBtn.setAttribute('aria-label', to.label); themeBtn.title = to.label; });

document.getElementById('top')?.append(
  h('a', { class: 'ap-tool', href: './' }, glyph(C.review.glyph), h('span', { class: 'ap-tool-label', text: C.review.label })),
  tabs,
  h('div', { class: 'ap-tools' }, restart, playBtn, textBtn, themeBtn));

const headline = h('h1', { class: 'ap-headline' });
const box = h('div', { class: 'ap-slide-phone' });
const slide = h('div', { class: 'ap-slide' }, h('div', { class: 'ap-slide-text' }, headline), box);
const stage = /** @type {HTMLElement} */ (document.getElementById('stage'));
stage.append(slide);

const sayText = h('span');
const say = h('div', { class: 'ap-say', role: 'status', 'aria-live': 'polite' }, h('span', { class: 'ap-say-dot' }), sayText);
document.getElementById('foot')?.append(say, h('span', { class: 'ap-keys', text: S.keys }), tool(C.prev, () => step(-1), true), tool(C.next, () => step(1), true));

/** @param {{state: string, hint?: string}} st */
function status(st) {
  say.className = `ap-say is-${st.state}`;
  const W = S.status;
  sayText.textContent = st.state === 'waiting' ? fill(W.waiting, { hint: st.hint ?? '' }) : textOnly && st.state !== 'ended' ? W.text : W[st.state];
  const running = st.state === 'playing' || st.state === 'waiting';
  const c = running ? C.pause : C.play;
  playBtn.replaceChildren(glyph(c.glyph), h('span', { class: 'ap-tool-label', text: c.label }));
  playBtn.setAttribute('aria-label', c.label);
}

function toggle() {
  if (!phone) return;
  if (phone.i >= phone.scene.beats.length) { mount(true); return; }
  if (phone.playing && !phone.paused) phone.pause(); else phone.play();
}

function fit() {
  if (!phone) return;
  const w = narrow.matches ? stage.clientWidth - 32 : stage.clientWidth * 0.5;
  const ht = narrow.matches ? innerHeight * 0.8 : stage.clientHeight - 36;
  phone.fit(w, ht, 1);
}

/** @param {string} id */
function go(id) { sceneId = id; mount(true); }
/** @param {number} by */
function step(by) { const n = S.scenes.indexOf(sceneId); go(S.scenes[(n + by + S.scenes.length) % S.scenes.length]); }

/** @param {boolean} play */
function mount(play) {
  const scene = D.scenes[sceneId], ch = D.channels[scene.channel];
  phone?.destroy();
  phone = new Phone(D, scene, { textOnly: textOnly && ch.text, onStatus: status });
  slide.className = `ap-slide is-${scene.side}`;
  headline.replaceChildren(...scene.headline.map((/** @type {string} */ l) => h('span', { text: l })));
  box.replaceChildren(phone.el);
  fit();
  for (const t of tabs.querySelectorAll('a')) { if (t.dataset.scene === sceneId) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); }
  textBtn.toggleAttribute('disabled', !ch.text);
  textBtn.title = ch.text ? C.text.label : S.noText;
  textBtn.classList.toggle('is-on', textOnly && ch.text);
  textBtn.setAttribute('aria-pressed', String(textOnly && ch.text));
  document.title = `${scene.headline.join(' ')} · ${S.title}`;
  const u = new URL(location.href);
  u.searchParams.set('scene', sceneId);
  if (textOnly) u.searchParams.set('text', '1'); else u.searchParams.delete('text');
  if (!first) { u.searchParams.delete('at'); u.searchParams.delete('play'); }
  history.replaceState(null, '', u);
  const at = first ? q.get('at') : null, start = !(first && q.get('play') === '0');
  first = false;
  if (at) phone.through(at);
  if (play && start) phone.play(); else phone.status();
}

addEventListener('resize', fit);
addEventListener('keydown', (e) => {
  const t = /** @type {HTMLElement} */ (e.target);
  if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  if (e.key === ' ' && /^(BUTTON|A)$/.test(t.tagName)) return;
  if (e.key === ' ') { e.preventDefault(); toggle(); }
  else if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'r' || e.key === 'R') mount(true);
  else if ((e.key === 't' || e.key === 'T') && D.channels[D.scenes[sceneId].channel].text) { textOnly = !textOnly; mount(true); }
});

mount(true);

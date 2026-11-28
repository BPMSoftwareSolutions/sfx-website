// @ts-check
/**
 * The review page: every scene as a slide (its headline beside the phone, drawn up to the scene's review beat), each with what Ace sends there and
 * a switch between the reply as UI and as the text it falls back to; then every kind of reply, each drawn from a scene by reference.
 */
import { h, glyph } from './dom.js';
import { load } from './data.js';
import { Phone } from './phone.js';
import { fill } from './facts.js';
import { theme, setTheme, useLook, onTheme, paint } from './theme.js';

const D = await load();
useLook(D.look);
const S = D.story, C = S.controls;
document.title = S.title;
const narrow = matchMedia('(max-width: 900px)');

/** The theme switch: names the theme it switches to. */
function themeSwitch() {
  const b = h('button', { type: 'button', class: 'ap-tool', onclick: () => setTheme(theme() === 'dark' ? 'light' : 'dark') });
  onTheme((t) => { const to = t === 'dark' ? C.light : C.dark; b.replaceChildren(glyph(to.glyph), h('span', { class: 'ap-tool-label', text: to.label })); b.setAttribute('aria-label', to.label); });
  return b;
}

/** @param {any} scene */
const kindsOf = (scene) => [...new Set(scene.beats.filter((/** @type {any} */ b) => b.kind === 'ui').map((/** @type {any} */ b) => b.block.kind))];

/** @param {string} kind */
function kindChip(kind) {
  const K = D.kinds[kind];
  return h('li', { class: 'ap-kind-chip' }, h('span', { class: `tn-${K.tone}` }, glyph(K.glyph)), h('span', { text: K.name }));
}

document.getElementById('skip')?.append(S.skip);
document.getElementById('hero')?.append(
  h('p', { class: 'ap-pill', text: S.badge }),
  h('h1', { text: S.title }),
  h('p', { class: 'ap-lede', text: S.lede }),
  h('div', { class: 'ap-hero-tools' }, h('a', { class: 'ap-tool is-primary', href: 'prototype.html' }, glyph(C.play.glyph), h('span', { text: S.open })), themeSwitch()));

/** @type {{phone: () => Phone, box: HTMLElement}[]} */
const slides = [];
const main = /** @type {HTMLElement} */ (document.getElementById('scenes'));
for (const [n, id] of S.scenes.entries()) {
  const scene = D.scenes[id], ch = D.channels[scene.channel];
  const box = h('div', { class: 'ap-slide-phone' });
  /** @type {Phone | null} */
  let phone = null;
  const views = h('div', { class: 'ap-seg-view', role: 'group', 'aria-label': S.views.ui });
  const mount = (/** @type {boolean} */ text) => {
    phone?.destroy();
    phone = new Phone(D, scene, { textOnly: text });
    box.replaceChildren(phone.el);
    phone.through(scene.review);
    fit(phone, box);
    for (const b of views.querySelectorAll('button')) b.setAttribute('aria-pressed', String((b.dataset.view === 'text') === text));
  };
  views.append(
    h('button', { type: 'button', 'data-view': 'ui', onclick: () => mount(false) }, S.views.ui),
    h('button', { type: 'button', 'data-view': 'text', onclick: () => mount(true), disabled: !ch.text, title: ch.text ? null : S.noText }, S.views.text));
  main.append(h('section', { class: ['ap-slide', `is-${scene.side}`], id: `scene-${id}`, 'aria-labelledby': `h-${id}` },
    h('div', { class: 'ap-slide-text' },
      h('span', { class: 'ap-num-label', text: fill(S.numbered, { n: n + 1, name: scene.name }) }),
      h('h2', { class: 'ap-headline', id: `h-${id}` }, scene.headline.map((/** @type {string} */ l) => h('span', { text: l }))),
      h('div', { class: 'ap-sends' }, h('span', { text: S.sends }), h('ul', {}, kindsOf(scene).map(kindChip))),
      h('div', { class: 'ap-slide-tools' }, views, h('a', { class: 'ap-tool', href: `prototype.html?scene=${encodeURIComponent(id)}` }, glyph(C.play.glyph), h('span', { text: S.play })))),
    box));
  slides.push({ phone: () => /** @type {Phone} */ (phone), box });
  mount(false);
}

/** @param {Phone} phone @param {HTMLElement} box */
function fit(phone, box) {
  const slide = /** @type {HTMLElement} */ (box.parentElement);
  const w = narrow.matches ? slide.clientWidth - 32 : slide.clientWidth * 0.46;
  phone.fit(w, Math.min(innerHeight * 0.9, 980), 0.86);
}
addEventListener('resize', () => { for (const s of slides) fit(s.phone(), s.box); });

// Every kind of reply, each drawn from its scene by reference: the scene played to the reply, the reply lifted out, still in its channel's look.
const kinds = /** @type {HTMLElement} */ (document.getElementById('kinds'));
kinds.append(
  h('h2', { id: 'kinds-heading', text: S.kinds.heading }),
  h('p', { text: S.kinds.lede }),
  h('ul', { class: 'ap-gallery' }, S.gallery.map((/** @type {any} */ g) => {
    const scene = D.scenes[g.scene], ch = D.channels[scene.channel], beats = scene.beats;
    const phone = new Phone(D, scene);
    phone.upTo(g.through ? beats.findIndex((/** @type {any} */ b) => b.id === g.through) : beats.findIndex((/** @type {any} */ b) => b.kind === 'ui' && b.block.id === g.block));
    const card = /** @type {HTMLElement} */ (phone.screen.querySelector(`[data-block="${g.block}"]`));
    const kind = D.kinds[phone.defs.get(g.block).kind];
    phone.unwatch();
    const show = h('div', { class: ['ap-tile-show', `ap-ch-${ch.chrome}`], inert: true }, ch.frame === 'bubble' ? card.closest('.ap-row') : card);
    onTheme((t) => paint(show, 'ch', ch.palette[t]));
    return h('li', { class: 'ap-tile' }, show,
      h('div', { class: 'ap-tile-text' },
        h('h3', {}, h('span', { class: ['ap-kind-chip-icon', `tn-${kind.tone}`] }, glyph(kind.glyph)), kind.name),
        h('p', { text: kind.about }),
        h('a', { href: `prototype.html?scene=${encodeURIComponent(scene.id)}`, text: fill(S.kinds.in, { scene: scene.name, channel: ch.name }) })));
  })));

// @ts-check
/**
 * The review page: what the design is, its scenes (each played on the screens themselves), the screens they pass through, what you maintain
 * and where, and what is sfx-api's and what is the design's. Every word is data/story.json's; every screen is the catalogue in the state its
 * scene leaves it at that step (js/scene.js replay, js/app.js view), drawn at a scale and framed by the circuit maintenance design's camera,
 * never a picture.
 */
import { view } from './app.js';
import { beatsOf, replay } from './scene.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { framing, setBox } from '../../circuit-maintenance/js/camera.js';
import GL from '../data/glyphs.json' with { type: 'json' };

const q = new URLSearchParams(location.search);
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('icons.svg').then((r) => r.text());
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('cm-theme') ?? 'dark';
const T = D.story, W = T.sections;
/** @param {any} s */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The address of a scene at a beat. @param {string} id @param {number} at_ @param {boolean} [still] */
const at = (id, at_, still = false) => `prototype.html?scene=${encodeURIComponent(id)}&at=${at_}${still ? '&play=0' : ''}`;
/** A beat's index in its scene. @param {string} id @param {string} beat */
const indexOf = (id, beat) => beatsOf(D.scenes[id]).findIndex((/** @type {any} */ b) => b.id === beat);

const scenes = T.scenes.map((/** @type {string} */ id) => {
  const s = D.scenes[id], beats = beatsOf(s);
  let k = 0;
  const chapters = s.chapters.map((/** @type {any} */ c) => { const from = k; k += c.beats.length; return `<li><a href="${at(id, from)}">${esc(c.title)}</a></li>`; }).join('');
  return `<article class="card" id="scene-${esc(id)}"><h3>${esc(s.title)}</h3><p>${esc(s.about)}</p><p class="meta">${esc(fill(W.steps, { n: beats.length }))} · ${esc(fill(W.chapters, { n: s.chapters.length }))}</p><ol>${chapters}</ol><div class="do"><a class="act primary" href="${at(id, 0)}">${icon(GL.play)}<span>${esc(W.play)}</span></a><a class="act" href="${at(id, 0)}&guided=1">${icon(GL.guided)}<span>${esc(D.surface.player.guided)}</span></a></div></article>`;
}).join('');

const shots = T.screens.map((/** @type {any} */ x, /** @type {number} */ i) => {
  const k = indexOf(x.scene, x.after) + 1;
  return `<a class="shot" href="${at(x.scene, k, true)}"><div class="frame"><div class="screen" data-shot="${i}"></div></div><span class="tag">${esc(D.scenes[x.scene].short)} · ${esc(fill(W.at, { n: k }))}</span><b>${esc(x.title)}</b><small>${esc(x.note)}</small></a>`;
}).join('');

const parts = T.parts.map((/** @type {any} */ p) => {
  const links = p.beats.map((/** @type {[string, string]} */ [id, beat]) => { const n = indexOf(id, beat); return `<a href="${at(id, n)}">${esc(D.scenes[id].short)} · ${esc(fill(W.at, { n: n + 1 }))}</a>`; }).join('');
  return `<tr class="tone-${esc(p.tone)}"><td>${icon(p.glyph)}${esc(p.word)}</td><td>${esc(p.does)}</td><td><div class="beats">${links}</div></td></tr>`;
}).join('');

const page = /** @type {HTMLElement} */ (document.getElementById('review'));
page.innerHTML = `<header class="rv-top"><span class="brand">${icon(GL.brand)}<b>${esc(D.surface.top.brand)}</b><span>${esc(T.title)}</span></span><a class="act" href="prototype.html?view=sql">${icon(GL.sql)}<span>${esc(W.sql)}</span></a><a class="act primary" href="prototype.html">${icon(GL.open)}<span>${esc(W.open)}</span></a><button type="button" class="tb icon-only" id="theme" aria-label="${esc(D.surface.top.theme)}">${icon(GL.eye)}</button></header>`
  + `<h1>${esc(T.title)}</h1><p class="lede">${esc(T.lede)}</p>`
  + `<ul class="how">${T.how.map((/** @type {any} */ h) => `<li>${icon(h.glyph)}<span>${esc(h.text)}</span></li>`).join('')}</ul>`
  + `<h2>${esc(W.scenes)}</h2><p class="sub">${esc(W.scenesSub)}</p><div class="cards">${scenes}</div>`
  + `<h2>${esc(W.screens)}</h2><p class="sub">${esc(W.screensSub)}</p><div class="shots">${shots}</div>`
  + `<h2>${esc(W.parts)}</h2><p class="sub">${esc(W.partsSub)}</p><table class="parts"><tbody>${parts}</tbody></table>`
  + `<h2>${esc(W.real)}</h2><ul class="real">${T.real.map((/** @type {any} */ r) => `<li>${icon(r.glyph)}<span>${esc(r.text)}</span></li>`).join('')}</ul>`;

/** @type {HTMLElement} */ (document.getElementById('theme')).addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('cm-theme', root.dataset.theme); });

// Each screen: the catalogue in its state, at a scale, framed by the camera once it is laid out.
const screens = [...document.querySelectorAll('[data-shot]')];
const scale = () => { for (const s of screens) /** @type {HTMLElement} */ (s).style.transform = `scale(${/** @type {HTMLElement} */ (s.parentElement).clientWidth / 1440})`; };
new ResizeObserver(scale).observe(page);
for (const [i, el] of screens.entries()) {
  const x = T.screens[i];
  el.innerHTML = `<div class="app">${view(replay(D, D.scenes[x.scene], indexOf(x.scene, x.after) + 1), D)}</div>`;
  for (const f of el.querySelectorAll('[tabindex]')) f.setAttribute('tabindex', '-1');
  for (const b of el.querySelectorAll('button, input, textarea')) /** @type {any} */ (b).tabIndex = -1;
}
scale();
requestAnimationFrame(() => {
  for (const el of screens) {
    const cv = /** @type {HTMLElement | null} */ (el.querySelector('.canvas')), svg = /** @type {SVGSVGElement | null} */ (el.querySelector('.canvas > svg'));
    if (cv && svg) setBox(svg, framing(svg, cv.clientWidth, cv.clientHeight, D.look.camera));
  }
});

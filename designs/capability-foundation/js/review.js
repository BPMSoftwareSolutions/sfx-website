// @ts-check
/**
 * The review page: what the design is, its use case (played on the Lifecycle view itself), the screens it passes through, what you
 * look after and where, and what is read where it is kept and what is simulated. Every word is data/story.json's; the scene's chapters
 * and beats are data/scenes/<id>.json's; every screen is the prototype itself at that step, live in a frame, never a picture.
 */
import { icon } from '../../circuit-maintenance/js/lens.js';
import { fill } from '../../circuit-maintenance/js/model.js';

const q = new URLSearchParams(location.search);
const json = (/** @type {string} */ p) => fetch(new URL(p, import.meta.url)).then((r) => r.json());
const [T, surface] = await Promise.all([json('../data/story.json'), json('../data/surface.json')]);
const scenes = Object.fromEntries(await Promise.all(T.scenes.map(async (/** @type {string} */ id) => [id, await json(`../data/scenes/${id}.json`)])));
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch(new URL('../../api-catalogue-maintenance/icons.svg', import.meta.url)).then((r) => r.text());
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('cm-theme') ?? 'dark';
const W = T.sections;
/** @param {any} s */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A scene's beats in order. @param {string} id @returns {any[]} */
const beatsOf = (id) => scenes[id].chapters.flatMap((/** @type {any} */ c) => c.beats);
/** The step that shows a beat done: its place in the scene, counted from one. @param {string} id @param {string} beat */
const stepOf = (id, beat) => beatsOf(id).findIndex((b) => b.id === beat) + 1;
/** The prototype at a step. @param {number} step @param {string} [theme] */
const at = (step, theme) => `prototype.html?view=lifecycle&step=${step}${theme ? `&theme=${theme}` : ''}`;

const cards = T.scenes.map((/** @type {string} */ id) => {
  const s = scenes[id];
  let k = 0;
  const chapters = s.chapters.map((/** @type {any} */ c) => { const from = k; k += c.beats.length; return `<li><a href="${at(from)}">${esc(c.title)}</a></li>`; }).join('');
  return `<article class="card" id="scene-${esc(id)}"><h3>${esc(s.title)}</h3><p>${esc(s.about)}</p><p class="meta">${esc(fill(W.steps, { n: beatsOf(id).length }))} · ${esc(fill(W.chapters, { n: s.chapters.length }))}</p><ol>${chapters}</ol><div class="do"><a class="act primary" href="${at(0)}">${icon('play')}<span>${esc(W.play)}</span></a></div></article>`;
}).join('');

const shots = T.screens.map((/** @type {any} */ x, /** @type {number} */ i) => {
  const k = stepOf(x.scene, x.after);
  return `<a class="shot" href="${at(k)}"><div class="frame"><iframe class="screen" data-shot="${i}" title="${esc(x.title)}" loading="lazy" tabindex="-1" aria-hidden="true"></iframe></div><span class="tag">${esc(scenes[x.scene].short)} · ${esc(fill(W.at, { n: k }))}</span><b>${esc(x.title)}</b><small>${esc(x.note)}</small></a>`;
}).join('');

const parts = T.parts.map((/** @type {any} */ p) => {
  const links = p.beats.map((/** @type {[string, string]} */ [id, beat]) => { const n = stepOf(id, beat); return `<a href="${at(n)}">${esc(scenes[id].short)} · ${esc(fill(W.at, { n }))}</a>`; }).join('');
  return `<tr class="tone-${esc(p.tone)}"><td>${icon(p.glyph)}${esc(p.word)}</td><td>${esc(p.does)}</td><td><div class="beats">${links}</div></td></tr>`;
}).join('');

const page = /** @type {HTMLElement} */ (document.getElementById('review'));
page.innerHTML = `<header class="rv-top"><span class="brand">${icon('brand')}<b>${esc(surface.top.brand)}</b><span>${esc(T.title)}</span></span><a class="act primary" href="${at(0)}">${icon('stages')}<span>${esc(W.open)}</span></a><button type="button" class="tb icon-only" id="theme" aria-label="${esc(W.theme)}">${icon('eye')}</button></header>`
  + `<h1>${esc(T.title)}</h1><p class="lede">${esc(T.lede)}</p>`
  + `<ul class="how">${T.how.map((/** @type {any} */ h) => `<li>${icon(h.glyph)}<span>${esc(h.text)}</span></li>`).join('')}</ul>`
  + `<h2>${esc(W.scenes)}</h2><p class="sub">${esc(W.scenesSub)}</p><div class="cards">${cards}</div>`
  + `<h2>${esc(W.screens)}</h2><p class="sub">${esc(W.screensSub)}</p><div class="shots">${shots}</div>`
  + `<h2>${esc(W.parts)}</h2><p class="sub">${esc(W.partsSub)}</p><table class="parts"><tbody>${parts}</tbody></table>`
  + `<h2>${esc(W.real)}</h2><ul class="real">${T.real.map((/** @type {any} */ r) => `<li>${icon(r.glyph)}<span>${esc(r.text)}</span></li>`).join('')}</ul>`;

// Each screen: the prototype at its step, in the page's theme, drawn at the pinned desktop width and scaled to its frame.
const screens = /** @type {HTMLIFrameElement[]} */ ([...document.querySelectorAll('[data-shot]')]);
const load = () => { for (const [i, f] of screens.entries()) f.src = at(stepOf(T.screens[i].scene, T.screens[i].after), root.dataset.theme); };
const scale = () => { for (const f of screens) f.style.transform = `scale(${/** @type {HTMLElement} */ (f.parentElement).clientWidth / f.offsetWidth})`; };
new ResizeObserver(scale).observe(page);
load();
scale();

/** @type {HTMLElement} */ (document.getElementById('theme')).addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('cm-theme', root.dataset.theme);
  load();
});

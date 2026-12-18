// @ts-check
/**
 * The review page: what the design is, its scenes (each played on the conversation itself), the screens they pass through, the brief's
 * acceptance and the steps that show each item, what the build needs, and what is the platform's and what is the design's. Every word is
 * data/story.json's or data/needs.json's; every screen is the conversation in the state its scene leaves it at that step (js/scene.js
 * replay, js/app.js view), drawn at a scale, never a picture.
 */
import { view, threadOf } from './app.js';
import { reach } from './operators.js';
import { beatsOf, replay } from './scene.js';
import { esc, icon, fill } from './inspect.js';
import GL from '../data/glyphs.json' with { type: 'json' };

const D = await fetch('bundle.json').then((r) => r.json());
reach(D.programs);
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('icons.svg').then((r) => r.text());
const T = D.story, W = T.sections;
/** The address of a scene at a beat. @param {string} id @param {number} k @param {string} [more] */
const at = (id, k, more = '') => `prototype.html?scene=${encodeURIComponent(id)}&at=${k}${more}`;
/** A beat's index in its scene. @param {string} id @param {string} beat */
const indexOf = (id, beat) => beatsOf(D.scenes[id]).findIndex((/** @type {any} */ b) => b.id === beat);
/** A link to a beat. @param {string} id @param {string} beat */
const beatLink = (id, beat) => { const n = indexOf(id, beat); return `<a href="${at(id, n, '&play=0')}">${esc(D.scenes[id].short)} · ${esc(fill(W.at, { n: n + 1 }))}</a>`; };

const scenes = T.scenes.map((/** @type {string} */ id) => {
  const s = D.scenes[id], beats = beatsOf(s);
  let k = 0;
  const chapters = s.chapters.map((/** @type {any} */ c) => { const from = k; k += c.beats.length; return `<li><a href="${at(id, from)}">${esc(c.title)}</a></li>`; }).join('');
  return `<article class="card" id="scene-${esc(id)}"><h3>${esc(s.title)}</h3><p>${esc(s.about)}</p><p class="meta">${esc(fill(W.steps, { n: beats.length }))} · ${esc(fill(W.chapters, { n: s.chapters.length }))}</p><ol>${chapters}</ol><div class="do"><a class="wb-btn wb-btn-accent wb-btn-sm" href="${at(id, 0)}">${icon(GL.play, 'wb-i-xs')}<span>${esc(W.play)}</span></a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${at(id, 0, '&closed=1')}">${icon(GL.closed, 'wb-i-xs')}<span>${esc(W.closed)}</span></a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${at(id, 0, '&guided=1')}">${icon(GL.guided, 'wb-i-xs')}<span>${esc(D.surface.player.guided)}</span></a></div></article>`;
}).join('');

const shots = T.screens.map((/** @type {any} */ x, /** @type {number} */ i) => {
  const k = indexOf(x.scene, x.after) + 1;
  return `<a class="shot" href="${at(x.scene, k, '&play=0')}"><div class="frame"><div class="screen wb-body" data-shot="${i}"></div></div><span class="tag">${esc(D.scenes[x.scene].short)} · ${esc(fill(W.at, { n: k }))}</span><b>${esc(x.title)}</b><small>${esc(x.note)}</small></a>`;
}).join('');

const acceptance = T.acceptance.map((/** @type {any} */ a) => `<tr><td>${a.n}</td><td>${esc(a.text)}</td><td><div class="beats">${a.beats.map((/** @type {[string, string]} */ [s, b]) => beatLink(s, b)).join('')}</div></td></tr>`).join('');
const requests = (T.requests ?? []).map((/** @type {any} */ r) => `<div class="asked">${r.asked.map((/** @type {string} */ q) => `<blockquote>${esc(q)}</blockquote>`).join('')}<p class="meta">${esc(r.by)}</p></div><table class="parts"><tbody>${r.acceptance.map((/** @type {any} */ a) => `<tr><td>${a.n}</td><td>${esc(a.text)}</td><td><div class="beats">${a.beats.map((/** @type {[string, string]} */ [s, b]) => beatLink(s, b)).join('')}</div></td></tr>`).join('')}</tbody></table>${r.next ? `<p class="sub">${esc(r.next)}</p>` : ''}`).join('');
const needs = D.needs.needs.map((/** @type {any} */ n) => `<tr><td>${esc(n.word)}<small class="where">${esc([W.where[n.where], n.via, n.operation ? fill(W.operation, n.operation) : ''].filter(Boolean).join(' · '))}</small></td><td>${esc(n.what)}</td><td>${n.today ? `<span class="meta">${esc(fill(W.today, { path: n.today }))}</span>` : ''}<div class="beats">${(n.seen ?? []).map((/** @type {string} */ s) => { const [a, b] = s.split('#'); return beatLink(a, b); }).join('')}</div></td></tr>`).join('')
  + Object.entries(D.needs.shared).map(([id, n]) => `<tr><td>${esc(id)}</td><td>${esc(/** @type {any} */ (n)?.what ?? '')}</td><td><span class="meta">${esc(W.shared)}</span></td></tr>`).join('');

const page = /** @type {HTMLElement} */ (document.getElementById('review'));
page.innerHTML = `<header class="rv-top"><span class="brand">${icon(GL.brand, 'wb-i-sm')}<b>${esc(D.surface.brand)}</b><span>${esc(D.surface.product)}</span></span><a class="wb-btn wb-btn-accent wb-btn-sm" href="prototype.html">${icon(GL.chat, 'wb-i-xs')}<span>${esc(W.open)}</span></a></header>`
  + `<h1>${esc(T.title)}</h1><p class="lede">${esc(T.lede)}</p>`
  + `<ul class="how">${T.how.map((/** @type {any} */ h) => `<li>${icon(h.glyph, 'wb-i-sm')}<span>${esc(h.text)}</span></li>`).join('')}</ul>`
  + `<h2>${esc(W.scenes)}</h2><p class="sub">${esc(W.scenesSub)}</p><div class="cards">${scenes}</div>`
  + `<h2>${esc(W.screens)}</h2><p class="sub">${esc(W.screensSub)}</p><div class="shots">${shots}</div>`
  + `<h2>${esc(W.acceptance)}</h2><p class="sub">${esc(W.acceptanceSub)}</p><table class="parts"><tbody>${acceptance}</tbody></table>`
  + (requests ? `<h2>${esc(W.asked)}</h2><p class="sub">${esc(W.askedSub)}</p>${requests}` : '')
  + `<h2>${esc(W.needs)}</h2><p class="sub">${esc(W.needsSub)}</p><table class="parts needs"><tbody>${needs}</tbody></table>`
  + `<h2>${esc(W.real)}</h2><ul class="real">${T.real.map((/** @type {any} */ r) => `<li>${icon(r.glyph, 'wb-i-sm')}<span>${esc(r.text)}</span></li>`).join('')}</ul>`;

// Each screen: the conversation in its state, at a scale, scrolled where the person would be looking.
const screens = [...document.querySelectorAll('[data-shot]')];
const scale = () => { for (const s of screens) /** @type {HTMLElement} */ (s).style.transform = `scale(${/** @type {HTMLElement} */ (s.parentElement).clientWidth / 1440})`; };
new ResizeObserver(scale).observe(page);
for (const [i, el] of screens.entries()) {
  const x = T.screens[i];
  const S = replay(D, D.scenes[x.scene], indexOf(x.scene, x.after) + 1);
  el.innerHTML = view(S, D);
  el.setAttribute('inert', '');
  const v = /** @type {HTMLElement | null} */ (el.querySelector('.wb-view')), th = threadOf(S);
  requestAnimationFrame(() => {
    if (!v) return;
    const a = th.anchor ? /** @type {HTMLElement | null} */ (el.querySelector(`[data-t="${CSS.escape(`d:${th.anchor}`)}"]`)) : null;
    // Where the anchor stands in the conversation's own scroll, wherever it is laid out (offsetTop counts from its nearest positioned
    // ancestor, which a later turn is), on the screen's own scale.
    const k = v.getBoundingClientRect().height / v.offsetHeight || 1;
    v.scrollTop = th.follow || !a ? v.scrollHeight : v.scrollTop + (a.getBoundingClientRect().top - v.getBoundingClientRect().top) / k - 120;
  });
}
scale();

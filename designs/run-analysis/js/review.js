// @ts-check
/**
 * The review page: what the design is, its seven scenes (each with its question, played in the workspace, and the needs it relies on), the
 * screens they pass through, where each scene works, the needs register with its inventory against the actual contracts, where every
 * source comes from, and what follows. Every word is data/story.json's or data/needs.json's; every screen is the workspace itself in the
 * state its scene leaves it at that step (js/scene.js replay, js/app.js view), drawn here at a scale, never a picture.
 */
import { view } from './app.js';
import { replay } from './scene.js';
import { esc, icon } from './ui.js';
import GL from '../data/glyphs.json' with { type: 'json' };

const q = new URLSearchParams(location.search);
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('icons.svg').then((r) => r.text());
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('ra-theme') ?? 'dark';
// The screens are drawn at their panels' first sizes (data/look.json panels); the workspace itself resizes them.
for (const p of D.look.panels) root.style.setProperty(p.variable, `${p.size}px`);
const T = D.story, W = T.sections, N = D.needs;
/** A sentence with its slots filled. @param {string} s @param {Record<string, any>} v */
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
/** A scene's beats in order. @param {any} s */
const beatsOf = (s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats);
/** The address of a scene at a beat. @param {string} id @param {number} k @param {boolean} [still] */
const at = (id, k, still = false) => `prototype.html?scene=${encodeURIComponent(id)}&at=${k}${still ? '&play=0' : ''}`;
/** A beat's index in its scene. @param {string} id @param {string} beat */
const indexOf = (id, beat) => beatsOf(D.scenes[id]).findIndex((/** @type {any} */ b) => b.id === beat);
/** A step of a scene as a link. @param {string} id @param {string} beat */
const stepLink = (id, beat) => { const n = indexOf(id, beat); return `<a href="${at(id, n)}">${esc(D.scenes[id].short)} · ${esc(fill(W.at, { n: n + 1 }))}</a>`; };

const scenes = T.scenes.map((/** @type {string} */ id) => {
  const s = D.scenes[id], beats = beatsOf(s);
  let k = 0;
  const chapters = s.chapters.map((/** @type {any} */ c) => { const from = k; k += c.beats.length; return `<li><a href="${at(id, from)}">${esc(c.title)}</a></li>`; }).join('');
  const relies = N.needs.filter((/** @type {any} */ n) => n.scene === id);
  return `<article class="card" id="scene-${esc(id)}"><h3>${esc(s.title)}</h3><p class="q">${icon(GL.question)}<span>${esc(s.question)}</span></p><p>${esc(s.about)}</p>
    <p class="meta">${esc(fill(W.held, { n: beats.length }))} · ${esc(fill(W.chapters, { n: s.chapters.length }))}</p><ol>${chapters}</ol>
    <p class="relies"><b>${esc(W.relies)}</b> ${relies.length ? relies.map((/** @type {any} */ n) => `<a href="#${esc(n.id)}" title="${esc(n.word)}">${esc(n.id)}</a>`).join('') : `<span>${esc(W.none)}</span>`}</p>
    <div class="do"><a class="act primary" href="${at(id, 0)}">${icon(GL.play)}<span>${esc(W.play)}</span></a><a class="act" href="${at(id, 0)}&guided=1">${icon(GL.guided)}<span>${esc(W.guided)}</span></a></div></article>`;
}).join('');

const shots = T.screens.map((/** @type {any} */ x, /** @type {number} */ i) => {
  const k = indexOf(x.scene, x.after) + 1;
  return `<a class="shot" href="${at(x.scene, k, true)}"><div class="frame"><div class="screen" data-shot="${i}"></div></div><span class="tag">${esc(D.scenes[x.scene].short)} · ${esc(fill(W.at, { n: k }))}</span><b>${esc(x.title)}</b><small>${esc(x.note)}</small></a>`;
}).join('');

const parts = T.parts.map((/** @type {any} */ p) => `<tr><td>${icon(p.glyph)}${esc(p.word)}</td><td>${esc(p.does)}</td><td><div class="beats">${p.beats.map(([id, beat]) => stepLink(id, beat)).join('')}</div></td></tr>`).join('');

const inventory = N.inventory.map((/** @type {any} */ x) => `<tr><td>${icon(N.families[x.family].glyph)}${esc(N.families[x.family].word)}</td><td><code>${esc(x.contract)}</code><p>${esc(x.holds)}</p></td><td><div class="beats">${x.lacks ? x.lacks.split(', ').map((/** @type {string} */ id) => `<a href="#${esc(id)}">${esc(id)}</a>`).join('') : `<span>${esc(W.nothingLacking)}</span>`}</div></td></tr>`).join('');

const needs = N.needs.map((/** @type {any} */ n) => `<article class="need" id="${esc(n.id)}"><header>${icon(N.kinds[n.kind].glyph)}<code>${esc(n.id)}</code><b>${esc(n.word)}</b><span class="fam">${esc(N.families[n.family].word)} · ${esc(N.kinds[n.kind].word)}</span></header><p>${esc(n.what)}</p>
  <dl>${n.objects.length ? `<dt>${esc(W.objects)}</dt><dd>${n.objects.map((/** @type {string} */ o) => `<code>${esc(o)}</code>`).join(' ')}</dd>` : ''}<dt>${esc(W.trigger)}</dt><dd>${esc(n.screen)}</dd><dt>${esc(W.request)}</dt><dd><code>${esc(n.request)}</code></dd><dt>${esc(W.response)}</dt><dd>${esc(n.response)}</dd><dt>${esc(W.evidence)}</dt><dd>${esc(n.evidence)}</dd><dt>${esc(W.accepts)}</dt><dd><div class="beats">${n.beat ? stepLink(n.scene, n.beat) : `<a href="${at(n.scene, 0)}">${esc(D.scenes[n.scene].short)}</a>`}</div></dd></dl></article>`).join('');

const tones = D.look.tones;
const page = /** @type {HTMLElement} */ (document.getElementById('review'));
page.innerHTML = `<header class="rv-top"><span class="brand">${icon(GL.brand)}<b>SideFX</b><span>${esc(T.title)}</span></span><a class="act primary" href="prototype.html">${icon(GL.open)}<span>${esc(W.open)}</span></a><button type="button" class="tb icon-only" id="theme" aria-label="${esc(W.theme)}" title="${esc(W.theme)}">${icon(GL.eye)}</button></header>`
  + `<h1>${esc(T.title)}</h1><p class="lede">${esc(T.lede)}</p>`
  + `<ul class="how">${T.how.map((/** @type {any} */ h) => `<li>${icon(h.glyph)}<span>${esc(h.text)}</span></li>`).join('')}</ul>`
  + `<h2>${esc(W.scenes)}</h2><p class="sub">${esc(W.scenesSub)}</p><div class="cards">${scenes}</div>`
  + `<h2>${esc(W.screens)}</h2><p class="sub">${esc(W.screensSub)}</p><div class="shots">${shots}</div>`
  + `<h2>${esc(W.parts)}</h2><p class="sub">${esc(W.partsSub)}</p><table class="parts"><tbody>${parts}</tbody></table>`
  + `<h2>${esc(W.needs)}</h2><p class="sub">${esc(W.needsSub)}</p><h3 class="rv-h3">${esc(W.inventory)}</h3><table class="parts inv"><tbody>${inventory}</tbody></table><div class="needs">${needs}</div>`
  + `<h2>${esc(W.real)}</h2><ul class="real">${T.real.map((/** @type {any} */ r) => `<li class="tone-${esc(tones[r.tone] ?? r.tone)}">${icon(r.glyph)}<span>${esc(r.text)}</span></li>`).join('')}</ul>`
  + `<h2>${esc(W.next)}</h2><p class="sub">${esc(W.nextSub)}</p><div class="nexts">${T.next.map((/** @type {any} */ n) => `<div><b>${icon(n.glyph)}${esc(n.title)}</b><p>${esc(n.text)}</p></div>`).join('')}</div>`;

/** @type {HTMLElement} */ (document.getElementById('theme')).addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('ra-theme', root.dataset.theme); });

// Each screen: the workspace in its state, at a scale.
const screens = [...document.querySelectorAll('[data-shot]')];
const scale = () => { for (const s of screens) /** @type {HTMLElement} */ (s).style.transform = `scale(${/** @type {HTMLElement} */ (s.parentElement).clientWidth / 1600})`; };
new ResizeObserver(scale).observe(page);
for (const [i, el] of screens.entries()) {
  const x = T.screens[i];
  el.innerHTML = `<div class="app">${view(replay(D, D.scenes[x.scene], indexOf(x.scene, x.after) + 1), D)}</div>`;
  for (const b of el.querySelectorAll('button, input, textarea, select, [tabindex]')) /** @type {any} */ (b).tabIndex = -1;
}
scale();
// Each screen shows what its step points at, as the player does: the step's last target scrolled into view inside the workspace's panes.
for (const [i, el] of screens.entries()) {
  const x = T.screens[i];
  const beat = beatsOf(D.scenes[x.scene])[indexOf(x.scene, x.after)];
  const t = [...beat.do].reverse().map((/** @type {any} */ a) => a.hover ?? a.click ?? a.type ?? a.select ?? a.choose).find(Boolean);
  const target = t ? el.querySelector(`[data-t="${CSS.escape(t)}"]`) : null;
  const k = el.getBoundingClientRect().width / 1600 || 1;
  for (let a = target?.parentElement ?? null; a && a !== el; a = a.parentElement) {
    const o = getComputedStyle(a).overflowY;
    if ((o === 'auto' || o === 'scroll') && a.scrollHeight > a.clientHeight) a.scrollTop += (/** @type {Element} */ (target).getBoundingClientRect().top - a.getBoundingClientRect().top) / k - 16;
  }
}

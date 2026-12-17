// @ts-check
/**
 * The review page: what the design holds to, every use case with where it starts, the routes that word it, what proves its meaning held
 * and how it ends (the ones with a scene open it), and what the backend must add. Drawn from bundle.json; every word is data/surface.json's.
 */
import { icon } from '../../circuit-maintenance/js/lens.js';
import { esc, guide } from './view.js';
import GL from '../data/glyphs.json' with { type: 'json' };

const root = document.documentElement;
root.dataset.theme = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem('lf-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const R = D.surface.review, place = D.shell.places.find((/** @type {any} */ p) => p.id === 'foundry');
const route = (/** @type {string} */ id) => { const r = D.rules.routes.find((/** @type {any} */ x) => x.id === id); return guide(r.glyph, r.label, `${r.about} ${r.calls}.`, 'icon-only'); };
const rows = D.uses.map((/** @type {any} */ u) => `<tr><td>${icon(u.glyph)} <b>${esc(u.title)}</b></td><td>${esc(u.starts)}</td>`
  + `<td><span class="lf-routes">${u.routes.map(route).join('')}</span></td><td>${esc(u.proves)}</td>`
  + `<td>${esc(u.ends)}<br>${u.scene ? `<a href="prototype.html?scene=${esc(u.scene)}">${icon(GL.play)} ${esc(R.play)}</a>` : `<span class="next">${esc(R.next)}</span>`}</td></tr>`).join('');
/** @type {HTMLElement} */ (document.getElementById('review')).innerHTML = `<h1>${icon(place.glyph)} ${esc(D.surface.title)}</h1><p class="lede">${esc(R.lede)}</p>`
  + `<div class="rv-rules">${R.rules.map((/** @type {any} */ r) => `<div class="rv-rule">${icon(r.glyph)}<b>${esc(r.title)}</b><p>${esc(r.text)}</p></div>`).join('')}</div>`
  + `<h2>${icon(GL.uses)} ${esc(R.usesHead)}</h2><p class="lede">${esc(R.usesAbout)}</p>`
  + `<table class="lf-tablex rv-uses"><thead><tr>${R.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`
  + `<h2>${icon(GL.needs)} ${esc(R.needsHead)}</h2><div class="rv-needs">${D.needs.map((/** @type {any} */ n) => `<div class="rv-need"><b>${esc(n.title)}</b> <small>${esc(R.where[n.where] ?? n.where)}</small><p>${esc(n.what)}</p></div>`).join('')}</div>`;

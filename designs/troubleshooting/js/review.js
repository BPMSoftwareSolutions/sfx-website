// @ts-check
/**
 * The review page: what the design holds to, every use case with where it starts, the places it's checked from and how it ends (the
 * ones with a scene open it), and what the backend must add. Drawn from bundle.json; every word is data/surface.json's.
 */
import { icon } from '../../circuit-maintenance/js/lens.js';
import { esc, guide } from './view.js';
import GL from '../data/glyphs.json' with { type: 'json' };

const root = document.documentElement;
root.dataset.theme = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem('tb-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const R = D.surface.review;
const place = (/** @type {string} */ id) => D.shell.places.find((/** @type {any} */ p) => p.id === id) ?? { id, label: D.shell.dock.label, glyph: GL.dock, title: D.shell.dock.label, about: D.shell.dock.about };
const placeGuide = (/** @type {string} */ id, cls = '') => { const p = place(id); return guide(p.glyph, p.label, p.title, `icon-only ${cls}`); };
const rows = D.uses.map((/** @type {any} */ u) => `<tr><td><b>${esc(u.title)}</b><br><span class="tb-lede">${esc(u.symptom)}</span></td>`
  + `<td>${placeGuide(u.entry.place, 'entry')} ${esc(place(u.entry.place).label)}</td>`
  + `<td><span class="places">${u.angles.map((/** @type {string} */ a) => placeGuide(a)).join('')}</span></td>`
  + `<td>${esc(u.turnsOut)}</td>`
  + `<td>${esc(u.ends)}<br>${u.scene ? `<a href="prototype.html?scene=${esc(u.scene)}">${icon(GL.play)} ${esc(R.play)}</a>` : `<span class="next">${esc(R.next)}</span>`}</td></tr>`).join('');
/** @type {HTMLElement} */ (document.getElementById('review')).innerHTML = `<h1>${icon(GL.viewpoint)} ${esc(D.surface.title)}</h1><p class="lede">${esc(R.lede)}</p>`
  + `<div class="rv-rules">${R.rules.map((/** @type {any} */ r) => `<div class="rv-rule">${icon(r.glyph)}<b>${esc(r.title)}</b><p>${esc(r.text)}</p></div>`).join('')}</div>`
  + `<h2>${icon(GL.uses)} ${esc(R.usesHead)}</h2><p class="lede">${esc(R.usesAbout)}</p>`
  + `<table class="tb-table rv-uses"><thead><tr>${R.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`
  + `<h2>${icon(GL.needs)} ${esc(R.needsHead)}</h2><div class="rv-needs">${D.needs.map((/** @type {any} */ n) => `<div class="rv-need"><b>${esc(n.title)}</b> <small>${esc(n.where)}${n.ref ? ` · ${esc(n.ref)}` : ''}</small><p>${esc(n.what)}</p></div>`).join('')}</div>`;

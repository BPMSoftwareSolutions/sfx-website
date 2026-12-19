// @ts-check
/**
 * The review page, drawn from the bundle: what formal verification holds to, its scenes with what each saves, the use cases from the
 * intent, the obligations by altitude and the methods that discharge them, the dispositions (never one score), and what the backend must
 * add, reconciled with what the estate and the catalogue already hold. Nothing on it is typed: every count is the bundle's.
 */
import { icon } from '../../circuit-maintenance/js/lens.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { esc, beatsOf, seek, gainOf } from './view.js';

const D = await fetch('bundle.json').then((r) => r.json());
document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem('fv-theme') ?? 'dark';
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const R = D.surface.review;
const row = (/** @type {any[]} */ cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const table = (/** @type {string[]} */ head, /** @type {string[]} */ rows, cls = '') => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const code = (/** @type {string[]} */ xs) => xs.map((x) => `<code>${esc(x)}</code>`).join('<br>');
const scenes = Object.values(D.scenes);
const saved = Object.fromEntries(scenes.map((/** @type {any} */ s) => [s.id, gainOf(D, seek(D, s.id, beatsOf(s).length))]));
const derive = D.obligations.derive, declared = D.obligations.declared;

const html = [
  `<h1>${icon(D.surface.views[0].glyph)} ${esc(D.surface.title)}</h1>`,
  `<p class="lede">${esc(R.lede)}</p>`,
  `<p class="lede">${esc(fill(R.counts, { capabilities: D.capabilities.length, derive: derive.length, declared: declared.length, scenes: scenes.length, beats: scenes.reduce((n, /** @type {any} */ s) => n + beatsOf(s).length, 0) }))}</p>`,
  `<h2>${esc(R.scenes)}</h2>`,
  table(R.scenesHead, scenes.map((/** @type {any} */ s) => row([`<a href="prototype.html?scene=${esc(s.id)}">${esc(s.title)}</a>`, esc(s.about), String(beatsOf(s).length), esc(fill(D.surface.gain.by, { n: saved[s.id].before })), esc(fill(D.surface.gain.presses, { n: saved[s.id].here }))])), 'fv-scenes'),
  `<h2>${esc(R.uses)}</h2>`,
  table(R.usesHead, D.uses.map((/** @type {any} */ u) => row([esc(u.title), esc(u.intent), u.altitudes.map((/** @type {string} */ a) => esc(D.surface.altitudes.find((/** @type {any} */ x) => x.id === a)?.label ?? a)).join(', '), `<a href="prototype.html?scene=${esc(u.scene)}">${esc(D.scenes[u.scene].title)}</a>`]))),
  `<h2>${esc(R.holds)}</h2>`,
  `<ol class="lede">${R.rules.map((/** @type {any} */ r) => `<li><b>${esc(r.title)}</b> ${esc(r.says)}</li>`).join('')}</ol>`,
  `<h2>${esc(R.altitudes)}</h2>`,
  table(R.altitudesHead, D.surface.altitudes.map((/** @type {any} */ a) => row([`${icon(a.glyph)} ${esc(a.label)}`, esc(a.about), code([...derive, ...declared].filter((/** @type {any} */ o) => o.altitude === a.id).map((/** @type {any} */ o) => o.id))]))),
  `<h2>${esc(R.methods)}</h2>`,
  table(R.methodsHead, Object.entries(D.dispositions.claims).filter(([e]) => D.surface.methods[e]?.label).map(([e, c]) => row([`${icon(/** @type {any} */ (c).glyph)} ${esc(D.surface.methods[e].label)}`, esc(D.surface.methods[e].about), esc([/** @type {any} */ (c).holds, /** @type {any} */ (c).fails].filter(Boolean).join(' · '))]))),
  `<h2>${esc(R.dispositions)}</h2>`,
  table(R.dispositionsHead, D.dispositions.dispositions.map((/** @type {any} */ x) => row([`${icon(x.glyph)} <b>${esc(x.id)}</b>`, esc(x.about)]))),
  `<h2>${esc(R.needs)}</h2>`,
  `<p class="lede">${esc(D.needsAbout ?? '')}</p>`,
  table(R.needsHead, D.needs.map((/** @type {any} */ x) => row([esc(x.title), code(x.by), esc(x.for), code(x.reconciles ?? []), esc(x.beats.join(', '))]))),
  `<p class="lede">${esc(R.foot)}</p>`,
];
/** @type {HTMLElement} */ (document.getElementById('review')).innerHTML = html.join('');

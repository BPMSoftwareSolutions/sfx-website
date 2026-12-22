// @ts-check
/**
 * The review page, drawn from the bundle: what deterministic scenario resolution holds to, its scenes with what each saves, the use cases,
 * the levels from the assembly down, the six facets, the dispositions, the declarations in scope, and what the backend must add. Nothing on it is typed: every count is the bundle's.
 */
import { icon } from '../../circuit-maintenance/js/lens.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { esc, beatsOf, seek, gainOf, gherkinHtml, scenariosOf } from './view.js';

const D = await fetch('bundle.json').then((r) => r.json());
document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem('sr-theme') ?? 'dark';
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const R = D.surface.review;
const row = (/** @type {any[]} */ cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const table = (/** @type {string[]} */ head, /** @type {string[]} */ rows, cls = '') => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const code = (/** @type {string[]} */ xs) => xs.map((x) => `<code>${esc(x)}</code>`).join('<br>');
const scenes = Object.values(D.scenes);
const saved = Object.fromEntries(scenes.map((/** @type {any} */ s) => [s.id, gainOf(D, seek(D, s.id, beatsOf(s).length))]));

const html = [
  `<h1>${icon(D.surface.views[0].glyph)} ${esc(D.surface.title)}</h1>`,
  `<p class="lede">${esc(R.lede ?? '')}</p>`,
  `<p class="lede">${esc(fill(R.counts ?? '', { obligations: D.obligations.obligations.length, fixtures: D.fixtures.fixtures.length, scenes: scenes.length, beats: scenes.reduce((n, /** @type {any} */ s) => n + beatsOf(s).length, 0) }))}</p>`,
  `<h2>${esc(R.scenes ?? '')}</h2>`,
  table(R.scenesHead ?? [], scenes.map((/** @type {any} */ s) => row([`<a href="prototype.html?scene=${esc(s.id)}">${esc(s.title)}</a>`, esc(s.about), String(beatsOf(s).length), esc(fill(D.surface.gain.by, { n: saved[s.id]?.before ?? 0 })), esc(fill(saved[s.id]?.here === 1 ? D.surface.gain.press : D.surface.gain.presses, { n: saved[s.id]?.here ?? 0 }))])), 'sr-scenes'),
  `<h2>${esc(R.uses ?? '')}</h2>`,
  table(R.usesHead ?? [], D.uses.map((/** @type {any} */ u) => row([esc(u.title), esc(u.intent), `<a href="prototype.html?scene=${esc(u.scene)}">${esc(D.scenes[u.scene].title)}</a>`, scenariosOf(D, D.scenes[u.scene]).map((/** @type {any} */ x) => gherkinHtml(D, x)).join('')]))),
  `<h2>${esc(R.holds ?? '')}</h2>`,
  `<ol class="lede">${(R.rules ?? []).map((/** @type {any} */ r) => `<li><b>${esc(r.title)}</b> ${esc(r.says)}</li>`).join('')}</ol>`,
  `<h2>${esc(R.levels ?? '')}</h2>`,
  table(R.levelsHead ?? [], D.surface.levels.map((/** @type {any} */ l) => row([`<b>${esc(l.code)}</b>`, esc(l.label), esc(l.about)]))),
  `<h2>${esc(R.facets ?? '')}</h2>`,
  table(R.facetsHead ?? [], D.surface.facets.map((/** @type {any} */ f) => row([`${icon(f.glyph)} <b>${esc(f.label)}</b>`, esc(f.about)]))),
  `<h2>${esc(R.dispositions ?? '')}</h2>`,
  table(R.dispositionsHead ?? [], D.dispositions.dispositions.map((/** @type {any} */ x) => row([`${icon(x.glyph)} <b>${esc(x.id)}</b>`, esc(x.about)]))),
  `<h2>${esc(R.obligations ?? '')}</h2>`,
  table(R.obligationsHead ?? [], D.obligations.obligations.map((/** @type {any} */ o) => row([`${icon(o.glyph)} ${esc(o.title)}`, `<code>${esc(o.id)}</code>`, esc(o.identity.owner), esc(o.evidence.cases.map((/** @type {any} */ c) => c.case).join(', '))]))),
  `<h2>${esc(R.needs ?? '')}</h2>`,
  `<p class="lede">${esc(D.needsAbout ?? '')}</p>`,
  table(R.needsHead ?? [], D.needs.map((/** @type {any} */ x) => row([esc(x.title), code(x.by), esc(x.for), code(x.replaces ?? []), esc(x.beats.join(', '))]))),
  `<p class="lede">${esc(R.foot ?? '')}</p>`,
];
/** @type {HTMLElement} */ (document.getElementById('review')).innerHTML = html.join('');

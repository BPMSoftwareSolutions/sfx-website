// @ts-check
/**
 * The review page, drawn from the bundle: what the foundry holds to, its scenes, the use cases still to play, how Java becomes SEJ by rule
 * (every rule, with its profile and revision), the cases with what each writing did on them, the measures, and what the backend must add.
 * Nothing on it is typed: every count is the bundle's.
 */
import { icon } from '../../circuit-maintenance/js/lens.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { esc } from './view.js';
import GL from '../data/glyphs.json' with { type: 'json' };

const D = await fetch('bundle.json').then((r) => r.json());
document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem('fy-theme') ?? 'dark';
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const F = D.facts, M = D.measures;
const row = (/** @type {any[]} */ cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const table = (/** @type {string[]} */ head, /** @type {string[]} */ rows) => `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const beats = (/** @type {any} */ s) => s.chapters.reduce((n, /** @type {any} */ c) => n + c.beats.length, 0);
const W = D.writings;

const html = [
  `<h1>${icon(GL.hexagons)} SideFX Foundry</h1>`,
  `<p class="lede">An organization's repositories become a capability estate. The foundry connects ${esc(F.org)} (${F.repositories} repositories), accounts for every file of a repository, writes its behavior as SEJ by rule from the code's syntax tree, draws each circuit with circuit maintenance's engine, proves it on cases against the original run in isolation, and replaces the original only when every case holds. The circuit is the inspection surface: the original, the circuit and the SEJ are one selection, and code quality and modularity are measured on the circuits themselves.</p>`,
  `<h2>The scenes</h2>`,
  table(['Scene', 'What it shows', 'Steps'], Object.values(D.scenes).map((/** @type {any} */ s) => row([`<a href="prototype.html?scene=${esc(s.id)}">${esc(s.title)}</a>`, esc(s.about), String(beats(s))]))),
  `<h2>Use cases</h2>`,
  table(['Use case', 'From the intent', 'Scene'], D.uses.map((/** @type {any} */ u) => row([esc(u.title), esc(u.intent), u.scene ? `<a href="prototype.html?scene=${esc(u.scene)}">${esc(u.scene)}</a>` : 'Once the first three are confirmed']))),
  `<h2>What it holds to</h2>`,
  `<ol class="lede">
    <li><b>Every file is accounted for.</b> ${esc(D.repository.id)}'s ${F.files} files are each placed in one area by the first accounting rule their path matches (data/accounting.json); the last rule takes what no other does, so nothing is unplaced.</li>
    <li><b>The SEJ is written by rule, never by hand.</b> js/java.js reads Java into its syntax tree; js/writer.js writes the SEJ by the rules in data/rules.json (${F.rules} forms by rule and ${F.plain} read plainly at revision 1, ${F.model} read by the model), crediting every form to its rule, its revision and the lines it read. The scenes hold no SEJ.</li>
    <li><b>The model does very little, and says so.</b> data/model.json, keyed by line: outcome names, input types, failures the code meets only by crashing, the one catch no rule read at revision 1, and each step's name.</li>
    <li><b>Modules are written by the writer.</b> A boundary (data/boundary.json) names lines; each module is written from them as a circuit of its own, given what it reads and handing back what is read after it, and the method becomes their composition. A merge writes the same code once, run at each site.</li>
    <li><b>Parity decides.</b> ${F.cases} cases (${F.testCases} from the assertions of ${F.tests} tests, ${F.generated} from branches no test reaches) run on the original and on every writing through the Java kernel, compared on where it ends, the admissions it sends and the rows it writes.</li>
    <li><b>A difference is mended in the rules.</b> The two cases that differ at revision 1 teach ${esc(F.learned)}; every writing is written again, and every case holds.</li>
    <li><b>Replaced by digest.</b> approve()'s head is kept, so its four ways in don't change; its body runs the composition pinned by digest.</li>
  </ol>`,
  `<h2>Every writing, on every case</h2>`,
  table(['Writing', 'Circuits', 'Most steps', 'Cases that hold', 'Differ'], Object.values(W).map((/** @type {any} */ w) => row([esc(fill(D.surface.writings.template, { rules: w.rules, boundary: w.boundary })), String(M.structure[w.id].circuits), String(M.structure[w.id].most), `${D.parity[w.id].held} / ${D.parity[w.id].cases}`, esc(D.parity[w.id].differ.join(', ') || '—')]))),
  `<h2>The cases</h2>`,
  table(['Case', 'From', 'The original', 'Rules r1', 'Rules r2'], D.cases.cases.map((/** @type {any} */ k) => row([`<b>${esc(k.id)}</b>`, esc(k.from.test ? fill(D.surface.verify.fromTest, { test: k.from.test, from: k.from.lines[0], to: k.from.lines[1] }) : fill(D.surface.verify.fromBranch, { from: k.from.lines[0], to: k.from.lines[1] })), `${esc(k.original.ends)} · ${k.original.admissions} · ${esc(k.original.rows.join(', ') || '—')}`, D.runs[D.roles.before][k.id].differences.length ? `<b>${esc(D.runs[D.roles.before][k.id].observed.ends)} · ${esc(D.runs[D.roles.before][k.id].observed.rows.join(', '))}</b>` : 'holds', D.runs[D.roles.final][k.id].differences.length ? 'differs' : 'holds']))),
  `<h2>How Java becomes SEJ</h2>`,
  table(['Rule', 'Profile', 'Since', 'Says', 'Forms'], [...D.rules.statements, ...D.rules.calls, ...D.rules.expressions].map((/** @type {any} */ r) => row([`<code>${esc(r.id)}</code>`, esc(r.profile), `r${r.since}`, esc(r.says), String(M.forms[r.id] ?? (r.plain ? '·' : 0))]))),
  `<h2>The measures</h2>`,
  table(['Measure', 'What it reveals'], D.surface.measures.map((/** @type {any} */ m) => row([`${icon(m.glyph)} ${esc(m.label)}`, esc(m.about)]))),
  `<h2>What the backend must add</h2>`,
  table(['Need', 'Met by', 'For', 'Beats'], D.needs.map((/** @type {any} */ x) => row([esc(x.title), x.by.map((/** @type {string} */ c) => `<code>${esc(c)}</code>`).join('<br>'), esc(x.for), esc(x.beats.join(', '))]))),
  `<p class="lede">${esc(fill('Simulated: {cases} cases, no model called, no run admitted. Taken from {org} on {taken} and {repo} at {commit}.', { ...F, taken: D.org.taken }))}</p>`,
];
/** @type {HTMLElement} */ (document.getElementById('review')).innerHTML = html.join('');

// @ts-check
/**
 * The workspace layer's report (designs/workspace-layer): a workspace at the situation as set, written as a file a team reviews. What the report holds
 * is the layer's declaration (data/layer.json report: its sections in order, each of one source and its columns), its words are the layer's (words,
 * report), its stylesheet is the layer's own file (report.style), inlined because a download stands alone, and every row is the page's own data: the
 * situation (each control and its value), the configuration (each decision, its pick, whether the person chose it over the suggestion, and why), the
 * telemetry (each signal now, at p95, mean and peak, and what emits it), the observability (what is derived), the key drivers (what each control
 * reaches at every level), the experience (what each tile answers to), the results with their formulas, and the suggested next steps (the remedies
 * whose conditions hold). The owner, 2026-11-24: “ultimately, I should be able to download a detailed report of the key drives, health, configuration,
 * situation, telemetry, and UX impact so that I can review with the team on suggested next steps for remediation.”
 *
 *   import { reportOf, reportHtml, reportMarkdown, sources } from './report.mjs';
 *   reportOf(L, id, { inputs, figures })  -> { title, built, sections }: the report as data, each section its heading, its columns and its rows
 *   reportHtml(L, report)                 -> a standalone page, printable
 *   reportMarkdown(L, report)             -> the same as Markdown
 *   sources                               -> the sources a section may be of, each the fields a column may show
 */
import fs from 'node:fs';
import path from 'node:path';
import { renderWorkspace } from './render.mjs';
import { ROOT, fill } from './layer.mjs';

const esc = (/** @type {unknown} */ s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** @param {any} v */
const say = (v) => (v === undefined || v === null ? '' : Array.isArray(v) ? v.map(say).join(', ') : typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(v));
/** A word of the report's, by a key or a path (levels/experience). @param {any} W @param {string} key */
const wordAt = (W, key) => key.split('/').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), W) ?? key;

/** The sources a section may be of, and the fields a column may show of each. */
export const sources = {
  controls: ['label', 'value', 'about'],
  math: ['label', 'value', 'formula', 'about'],
  derived: ['label', 'value', 'formula', 'about'],
  decisions: ['label', 'pick', 'kind', 'because', 'role'],
  signals: ['label', 'now', 'p95', 'mean', 'max', 'emitted', 'about'],
  impact: ['label', 'value', 'configuration', 'signals', 'derived', 'views'],
  views: ['label', 'drivers', 'decisions'],
  remedies: ['step', 'because'],
};

/**
 * The report as data, from the page's own records and the layer's declaration of its sections.
 * @param {import('./layer.mjs').Layer} L @param {string} id @param {{ inputs?: Record<string, string>, figures?: any }} [options]
 */
export function reportOf(L, id, options = {}) {
  const W = L.words.report, R = L.layer.report, drawn = renderWorkspace(L, id, { inputs: options.inputs, figures: options.figures });
  const { controls, decisions, facts, signals, remedies, impact, derivedNames, mathNames, decl } = drawn.data;
  const kinds = Object.assign({}, ...Object.values(L.choices).map((/** @type {any} */ c) => c.kinds));
  const candidates = Object.assign({}, ...Object.values(L.choices).map((/** @type {any} */ c) => c.candidates));
  const value = (/** @type {any} */ c) => (c.switch ? String(c.state) : c.number ? `${say(c.value)}${c.unit ? ` ${c.unit}` : ''}` : String(c.options?.find((/** @type {any} */ o) => o.id === c.value)?.label ?? c.value));
  const fact = (/** @type {string} */ n) => ({ label: facts[n].label, value: `${facts[n].words}${facts[n].unit ? ` ${facts[n].unit}` : ''}`, formula: facts[n].formula ?? '', about: say(facts[n].about) });
  /** @type {Map<string, { drivers: string[], decisions: string[] }>} */
  const byView = new Map();
  for (const r of impact.inputs) for (const v of r.views) { if (!byView.has(v.label)) byView.set(v.label, { drivers: [], decisions: [] }); /** @type {any} */ (byView.get(v.label)).drivers.push(r.label); }
  for (const r of impact.decisions) for (const v of r.views) { if (!byView.has(v.label)) byView.set(v.label, { drivers: [], decisions: [] }); /** @type {any} */ (byView.get(v.label)).decisions.push(r.label); }
  // Every source's rows, each a flat record of words.
  /** @type {Record<string, Record<string, string>[]>} */
  const rows = {
    controls: controls.map((/** @type {any} */ c) => ({ label: c.label, value: value(c), about: say(c.about) })),
    math: mathNames.map(fact),
    derived: derivedNames.map(fact),
    decisions: Object.values(decisions).map((/** @type {any} */ d) => { const c = candidates[d.pick]; return { label: d.label, pick: `${c?.title ?? d.pick}${d.chosen ? ` (${fill(W.chosenBy, { suggested: candidates[d.suggested]?.title ?? d.suggested })})` : ''}`, kind: c ? kinds[c.kind] : '', because: say(d.because), role: say(c?.role) }; }),
    signals: Object.entries(signals).filter(([, s]) => s).map(([n, s]) => { const d = decl[n], f = (/** @type {number} */ x) => `${x.toLocaleString('en-US', { minimumFractionDigits: s.digits, maximumFractionDigits: s.digits })}${s.unit ? ` ${s.unit}` : ''}`; return { label: s.label, now: f(s.now), p95: f(s.p95), mean: f(s.mean), max: f(s.max), emitted: d['emitted-by'] ? decisions[d['emitted-by']]?.label ?? '' : '', about: say(d.about) }; }),
    impact: impact.inputs.map((/** @type {any} */ r) => { const c = controls.find((/** @type {any} */ x) => x.name === r.name); return { label: r.label, value: c ? value(c) : '', configuration: say(r.configuration.map((/** @type {any} */ x) => x.label)), signals: say(r.signals.map((/** @type {any} */ x) => x.label)), derived: say(r.derived.map((/** @type {any} */ x) => x.label)), views: say(r.views.map((/** @type {any} */ x) => x.label)) }; }),
    views: [...byView].map(([label, x]) => ({ label, drivers: say(x.drivers), decisions: say(x.decisions) })),
    remedies: remedies.map((/** @type {any} */ r) => ({ step: r.step, because: say(r.because) })),
  };
  const sections = R.sections.map((/** @type {any} */ s) => ({
    heading: wordAt(W, s.heading),
    columns: s.columns.map((/** @type {string[]} */ [w]) => wordAt(W, w)),
    rows: (rows[s.of] ?? []).map((r) => s.columns.map((/** @type {string[]} */ [, f]) => r[f] ?? '')),
  }));
  const built = fill(W.built, { when: new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) });
  return { title: fill(W.title, { title: drawn.title }), built, sections, query: drawn.query };
}

/** @param {import('./layer.mjs').Layer} L @param {ReturnType<typeof reportOf>} r */
export function reportHtml(L, r) {
  const W = L.words.report;
  const table = (/** @type {{ columns: string[], rows: string[][] }} */ s) => (s.rows.length
    ? `<table><thead><tr>${s.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.rows.map((row) => `<tr>${row.map((cell, i) => `<td${i === 0 ? ' class="rp-key"' : ''}>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    : `<p class="rp-empty">${esc(W.empty)}</p>`);
  return `<!doctype html>
<!-- built by designs/workspace-layer/scripts/report.mjs, a download of the page's own data; a design never ships -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(r.title)}</title>
<style>
${fs.readFileSync(path.join(ROOT, L.layer.report.style), 'utf8')}
</style>
</head>
<body class="rp">
<h1 class="rp-title">${esc(r.title)}</h1>
<p class="rp-built">${esc(r.built)}</p>
${r.sections.map((s) => `<h2 class="rp-heading">${esc(s.heading)}</h2>\n${table(s)}`).join('\n')}
</body>
</html>
`;
}

/** @param {import('./layer.mjs').Layer} L @param {ReturnType<typeof reportOf>} r */
export function reportMarkdown(L, r) {
  const W = L.words.report;
  const cell = (/** @type {string} */ s) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');
  const table = (/** @type {{ columns: string[], rows: string[][] }} */ s) => (s.rows.length ? [`| ${s.columns.map(cell).join(' | ')} |`, `|${s.columns.map(() => '---').join('|')}|`, ...s.rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n') : W.empty);
  return `# ${r.title}\n\n${r.built}\n\n${r.sections.map((s) => `## ${s.heading}\n\n${table(s)}`).join('\n\n')}\n`;
}

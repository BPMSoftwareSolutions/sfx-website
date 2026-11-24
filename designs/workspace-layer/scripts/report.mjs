// @ts-check
/**
 * The workspace layer's report (designs/workspace-layer): a workspace at the situation as set, written as a file a team reviews: the situation (each
 * control and its value), the configuration (each decision, its pick, whether the person chose it over the suggestion, and why), the telemetry (each
 * signal now, at p95, mean and peak, and what emits it), the observability (what is derived: the health and its parts), the key drivers (what each
 * control reaches at every level), the experience (what each tile answers to), the results with their formulas, and the suggested next steps (the
 * workspace's remedies whose conditions hold). Every number and word is the page's: the report is the same data the page draws, written once more.
 * The owner, 2026-11-24: “ultimately, I should be able to download a detailed report of the key drives, health, configuration, situation, telemetry,
 * and UX impact so that I can review with the team on suggested next steps for remediation.”
 *
 *   import { reportOf, reportHtml, reportMarkdown } from './report.mjs';
 *   reportOf(L, id, { inputs, figures })  -> { title, built, sections }: the report as data, each section its heading and rows
 *   reportHtml(L, report)                 -> a standalone page, printable (its stylesheet inline: it is a download, not a page of the layer)
 *   reportMarkdown(L, report)             -> the same as Markdown
 */
import { renderWorkspace } from './render.mjs';
import { fill } from './layer.mjs';

const esc = (/** @type {unknown} */ s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** @param {any} v */
const say = (v) => (v === undefined || v === null ? '' : typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(v));

/**
 * The report as data.
 * @param {import('./layer.mjs').Layer} L @param {string} id @param {{ inputs?: Record<string, string>, figures?: any }} [options]
 */
export function reportOf(L, id, options = {}) {
  const W = L.words.report, drawn = renderWorkspace(L, id, { inputs: options.inputs, figures: options.figures });
  const { controls, decisions, facts, signals, remedies, impact, derivedNames, mathNames } = drawn.data;
  const kinds = Object.assign({}, ...Object.values(L.choices).map((/** @type {any} */ c) => c.kinds));
  const candidates = Object.assign({}, ...Object.values(L.choices).map((/** @type {any} */ c) => c.candidates));
  /** @type {{ heading: string, columns?: string[], rows?: string[][], lines?: string[] }[]} */
  const sections = [];
  const value = (/** @type {any} */ c) => c.switch ? String(c.state) : c.number ? `${say(c.value)}${c.unit ? ` ${c.unit}` : ''}` : String(c.options?.find((/** @type {any} */ o) => o.id === c.value)?.label ?? c.value);
  sections.push({ heading: W.situation, columns: [W.control, W.value, W.purpose], rows: controls.map((/** @type {any} */ c) => [c.label, value(c), say(c.about)]) });
  sections.push({ heading: W.observability, columns: [W.result, W.value, W.assumption], rows: derivedNames.map((/** @type {string} */ n) => [facts[n].label, `${facts[n].words}${facts[n].unit ? ` ${facts[n].unit}` : ''}`, say(facts[n].about)]) });
  sections.push({
    heading: W.configuration, columns: [W.decision, W.pick, W.kind, W.reason],
    rows: Object.values(decisions).map((/** @type {any} */ d) => { const c = candidates[d.pick]; return [d.label, `${c?.title ?? d.pick}${d.chosen ? ` (${fill(W.chosenBy, { suggested: candidates[d.suggested]?.title ?? d.suggested })})` : ''}`, c ? kinds[c.kind] : '', say(d.because)]; }),
  });
  sections.push({
    heading: W.telemetry, columns: [W.signal, W.now, W.p95, W.mean, W.peak, W.emittedBy, W.purpose],
    rows: Object.entries(signals).filter(([, s]) => s).map(([n, s]) => { const d = drawn.data.decl[n]; const f = (/** @type {number} */ x) => `${x.toLocaleString('en-US', { minimumFractionDigits: s.digits, maximumFractionDigits: s.digits })}${s.unit ? ` ${s.unit}` : ''}`; return [s.label, f(s.now), f(s.p95), f(s.mean), f(s.max), d['emitted-by'] ? decisions[d['emitted-by']]?.label ?? '' : '', say(d.about)]; }),
  });
  const names = (/** @type {any[]} */ xs) => xs.map((x) => x.label).join(', ');
  sections.push({
    heading: W.drivers, columns: [W.control, W.value, W.levels.configuration, W.levels.telemetry, W.levels.observability, W.levels.experience],
    rows: impact.inputs.map((/** @type {any} */ r) => { const c = controls.find((/** @type {any} */ x) => x.name === r.name); return [r.label, c ? value(c) : '', names(r.configuration), names(r.signals), names(r.derived), names(r.views)]; }),
  });
  // The experience: each view and the controls and decisions that reach it, the most direct first.
  /** @type {Map<string, { drivers: string[], decisions: string[] }>} */
  const byView = new Map();
  for (const r of impact.inputs) for (const v of r.views) { if (!byView.has(v.label)) byView.set(v.label, { drivers: [], decisions: [] }); /** @type {any} */ (byView.get(v.label)).drivers.push(r.label); }
  for (const r of impact.decisions) for (const v of r.views) { if (!byView.has(v.label)) byView.set(v.label, { drivers: [], decisions: [] }); /** @type {any} */ (byView.get(v.label)).decisions.push(r.label); }
  sections.push({ heading: W.experience, columns: [W.tile, W.control, W.decision], rows: [...byView].map(([v, x]) => [v, x.drivers.join(', '), x.decisions.join(', ')]) });
  sections.push({ heading: W.results, columns: [W.result, W.value, W.formula, W.assumption], rows: mathNames.map((/** @type {string} */ n) => [facts[n].label, `${facts[n].words}${facts[n].unit ? ` ${facts[n].unit}` : ''}`, facts[n].formula ?? '', say(facts[n].about)]) });
  sections.push({ heading: W.remediation, columns: [W.step, W.because], rows: remedies.length ? remedies.map((/** @type {any} */ r) => [r.step, say(r.because)]) : [[W.none, '']] });
  const built = fill(W.built, { when: new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) });
  return { title: fill(W.title, { title: drawn.title }), built, sections, query: drawn.query };
}

/** @param {import('./layer.mjs').Layer} L @param {ReturnType<typeof reportOf>} r */
export function reportHtml(L, r) {
  const table = (/** @type {{ columns?: string[], rows?: string[][] }} */ s) => `<table><thead><tr>${(s.columns ?? []).map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${(s.rows ?? []).map((row) => `<tr>${row.map((cell, i) => `<td${i === 0 ? ' class="k"' : ''}>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return `<!doctype html>
<!-- built by designs/workspace-layer/scripts/report.mjs, a download of the page's own data; a design never ships -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(r.title)}</title>
<style>
body{margin:0;padding:32px 40px 64px;font:14px/1.5 -apple-system,"Segoe UI",Roboto,Inter,sans-serif;color:#202124;background:#fff;max-width:1100px}
h1{margin:0 0 4px;font-size:24px;font-weight:600;letter-spacing:-.01em}
h2{margin:32px 0 10px;font-size:16px;font-weight:600;border-bottom:1px solid #dadce0;padding-bottom:6px}
p.built{margin:0 0 8px;color:#5f6368;font-size:13px}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th{text-align:left;font-weight:500;color:#5f6368;font-size:11px;letter-spacing:.04em;text-transform:uppercase;padding:6px 8px;border-bottom:1px solid #dadce0}
td{vertical-align:top;padding:6px 8px;border-bottom:1px solid #f1f3f4;font-variant-numeric:tabular-nums}
td.k{font-weight:500;white-space:nowrap}
@media print{body{padding:0}h2{break-after:avoid}tr{break-inside:avoid}}
</style>
</head>
<body>
<h1>${esc(r.title)}</h1>
<p class="built">${esc(r.built)}</p>
${r.sections.map((s) => `<h2>${esc(s.heading)}</h2>\n${table(s)}`).join('\n')}
</body>
</html>
`;
}

/** @param {import('./layer.mjs').Layer} L @param {ReturnType<typeof reportOf>} r */
export function reportMarkdown(L, r) {
  const cell = (/** @type {string} */ s) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');
  const table = (/** @type {{ columns?: string[], rows?: string[][] }} */ s) => [`| ${(s.columns ?? []).map(cell).join(' | ')} |`, `|${(s.columns ?? []).map(() => '---').join('|')}|`, ...(s.rows ?? []).map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n');
  return `# ${r.title}\n\n${r.built}\n\n${r.sections.map((s) => `## ${s.heading}\n\n${table(s)}`).join('\n\n')}\n`;
}

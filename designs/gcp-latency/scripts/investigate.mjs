#!/usr/bin/env node
// @ts-check
/**
 * An investigation from the command line: the same engine and the same data the pages draw, as text or JSON. Prototype only: nothing here ships.
 *
 *   node designs/gcp-latency/scripts/investigate.mjs                                   every case and its findings' verdicts
 *   node designs/gcp-latency/scripts/investigate.mjs <case> [<lever>=<value> ...]       a case's findings, path and, for a fixture, its spans at the
 *                                                                                      busiest point, its costs and the change as code at those settings
 *   node designs/gcp-latency/scripts/investigate.mjs <case> --proposal                  the same, at the case's proposal
 *   node designs/gcp-latency/scripts/investigate.mjs <case> [...] --json               the view, as the pages get it (contracts/view.draft.schema.json)
 *
 * Exit 1 when the case's data has problems (each printed), 2 on a usage error.
 */
import { load, viewOf, casesOf } from './engine.mjs';

const args = process.argv.slice(2);
const json = args.includes('--json'), proposal = args.includes('--proposal');
const rest = args.filter((a) => !a.startsWith('--'));
const D = load();
if (!rest.length) {
  for (const c of casesOf(D)) console.log(`${c.id}  ${c.title}  [${c.basisWords}]  ${Object.entries(c.tally).map(([k, n]) => `${k} ${n}`).join(', ')}${c.problems ? `  (${c.problems} problems)` : ''}`);
  process.exit(0);
}
const [id, ...pairs] = rest;
if (!D.cases[id]) { console.error(`no case ${id}; the cases are ${Object.keys(D.cases).join(', ')}`); process.exit(2); }
/** @type {Record<string, string>} */
const set = proposal ? Object.fromEntries(Object.entries(D.cases[id].proposal?.levers ?? {}).map(([k, v]) => [k, String(v)])) : {};
for (const p of pairs) { const [k, v] = p.split('='); if (!k || v === undefined) { console.error(`${p}: a setting is <lever>=<value>`); process.exit(2); } set[k] = v; }
const v = /** @type {any} */ (viewOf(D, id, set));
if (json) { console.log(JSON.stringify(v, null, 1)); process.exit(v.problems.length ? 1 : 0); }

console.log(`${v.title}\n${v.service} · ${v.project} · ${v.basisWords}\n`);
for (const f of v.findings) console.log(`[${f.verdict}${f.was ? `, was ${f.was.verdict}` : ''}] ${f.title}\n  ${f.claim}\n  found by ${f.methods.join(', ')}; holds: ${f.holdsRule}\n`);
if (v.waterfall) {
  const w = v.waterfall, at = w.set ?? w.now;
  console.log(`The p99 request at ${w.at}: ${at.text} ms${w.set ? ` (now ${w.now.text} ms)` : ''}, against ${w.objective.label}`);
  for (const s of [...at.spans].sort((a, b) => b.ms - a.ms)) console.log(`  ${s.text.padStart(6)} ms  ${s.label} (${v.path.hops[s.hop].name})`);
  console.log('');
  for (const c of v.costs) console.log(`${c.label}: ${c.after ? `${c.text} -> ${c.after.text}` : c.text} ${c.unit}`);
  if (v.iac?.files.length) {
    console.log(`\nThe change as code (${v.iac.plan.resource_changes.length} resources):`);
    for (const f of v.iac.files) { console.log(`# ${f.file}`); for (const l of f.lines) console.log(`${l.kind === 'del' ? '-' : l.kind === 'add' ? '+' : ' '} ${l.text}`); }
  }
} else {
  for (const h of Object.values(v.path.hops)) if (/** @type {any} */ (h).reading) console.log(`${/** @type {any} */ (h).name}: ${/** @type {any} */ (h).reading}`);
}
for (const p of v.problems) console.log(`problem: ${p}`);
process.exit(v.problems.length ? 1 : 0);

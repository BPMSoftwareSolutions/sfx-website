#!/usr/bin/env node
// @ts-check
/**
 * Runs a probe written in the probe language, from the command line: the same parser, compiler and runner the workbench's pages use
 * (scripts/probe.mjs, scripts/engine.mjs). Prototype only: nothing here ships.
 *
 *   node designs/gcp-latency/scripts/run-probe.mjs <case> <file.probe | -> [--run] [--json]     a probe from a file, or standard input with -
 *   node designs/gcp-latency/scripts/run-probe.mjs <case> --probe <id> [--run] [--json]          one of the case's own probes
 *   node designs/gcp-latency/scripts/run-probe.mjs <case> --all                                  every probe of the case, run
 *
 * It prints the probe in its canonical text, Google's requests, the code that keeps it, and, with --run, what it read, what the methods found and
 * whether each expectation holds. Exit 1 when the probe has errors or an expectation does not hold, 2 on a usage error.
 */
import fs from 'node:fs';
import { load, runProbe } from './engine.mjs';

const args = process.argv.slice(2);
const flag = (/** @type {string} */ f) => args.includes(f);
const opt = (/** @type {string} */ f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const D = load();
const [id, file] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--probe');
const usage = 'usage: node designs/gcp-latency/scripts/run-probe.mjs <case> <file.probe | -> [--run] [--json]   |   <case> --probe <id> [--run] [--json]   |   <case> --all';
if (!id || !D.cases[id]) { console.error(`${usage}\nthe cases: ${Object.keys(D.cases).join(', ')}`); process.exit(2); }
const texts = flag('--all') ? Object.values(D.cases[id].probes) : opt('--probe') ? [D.cases[id].probes[/** @type {string} */ (opt('--probe'))]] : file === '-' ? [fs.readFileSync(0, 'utf8')] : file ? [fs.readFileSync(file, 'utf8')] : [];
if (!texts.length || texts.some((t) => t === undefined)) { console.error(usage); process.exit(2); }
let failed = false;
for (const text of texts) {
  const r = runProbe(D, id, /** @type {string} */ (text), flag('--run') || flag('--all'));
  if (flag('--json')) { console.log(JSON.stringify(r, (k, v) => (k === 'tokens' || k === 'axis' ? undefined : v), 1)); failed ||= !r.probe || r.result?.expects?.some((/** @type {any} */ e) => !e.holds); continue; }
  for (const e of r.errors) console.log(`error ${e.line}:${e.col} ${e.message}${e.expected?.length ? ` (expected: ${e.expected.join(', ')})` : ''}`);
  for (const w of r.warnings) console.log(`warning ${w.line}:${w.col} ${w.message}`);
  if (!r.probe) { failed = true; continue; }
  console.log(r.text);
  for (const q of r.compiled.requests) console.log(`  -> ${JSON.stringify(q)}`);
  if (r.compiled.promql) console.log(`  -> PromQL: ${r.compiled.promql.replace(/\n/g, ' | ')}`);
  if (r.keep?.hcl) console.log(r.keep.hcl.replace(/^/gm, '  '));
  if (r.result) {
    console.log(`  ${r.result.state}: ${r.result.note}`);
    for (const s of r.result.series ?? []) console.log(`    ${s.label}: ${Object.entries(s.stats).map(([k, v]) => `${k} ${v}`).join(', ')}${s.analyze.length ? `\n      ${s.analyze.map((/** @type {any} */ a) => `${a.method}: ${a.text}`).join('\n      ')}` : ''}`);
    for (const e of r.result.expects ?? []) { console.log(`    expect ${e.expect}: ${e.series} ${e.value} ${e.holds ? 'holds' : 'does not hold'}`); failed ||= !e.holds; }
  }
  console.log('');
}
process.exit(failed ? 1 : 0);

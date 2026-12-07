// @ts-check
/**
 * Lays the circuits this design maintains out of the declarations the capability console already read from the estate (2026-12-03, estate model 34),
 * and the run they executed together (321bffd5, its call tree as read from its events). Reads them where they are kept and writes only what a circuit
 * draws, each part named by its identity and digest: never a declaration copied whole (AGENTS.md rule 13).
 *
 *   node designs/circuit-maintenance/scripts/seed.mjs            write data/circuits/<id>.json and data/run.json
 *   node designs/circuit-maintenance/scripts/seed.mjs --check    write nothing; exit 1 when a kept document differs from what the reads give
 *
 * Reads: designs/capability-maintenance/data/estate/*.json, its data/capabilities/generate-executive-financial-report.json and data/runs/ of it,
 * and designs/infographic-layer/data/emblems (the crafted emblem of each capability and provider, by subject) with its emblems.json (their digests).
 * No estate call, no sign-in.
 */
import fs from 'node:fs';
import path from 'node:path';
import { circuitOf as circuitFrom, DESIGN, ROOT, read } from './circuit-of.mjs';

const CONSOLE = 'designs/capability-maintenance/data';
const check = process.argv.includes('--check');

/** One circuit from one kept declaration. @param {string} file */
const circuitOf = (file) => circuitFrom(read(file), file);

const files = fs.readdirSync(path.join(ROOT, CONSOLE, 'estate')).filter((f) => f.endsWith('.json')).map((f) => `${CONSOLE}/estate/${f}`);
files.push(`${CONSOLE}/capabilities/generate-executive-financial-report.json`);
/** @type {Record<string, string>} */
const out = {};
for (const f of files) {
  const c = circuitOf(f);
  out[`data/circuits/${c.id}.json`] = `${JSON.stringify(c, null, 1)}\n`;
}

// The run they executed together: its call tree, each execution with the operation of its parent that invoked it, and the report's own times.
const kept = read(`${CONSOLE}/runs/generate-executive-financial-report.json`).runs[0];
const ex = kept.executions.executions;
/** @type {Record<string, string>} */
const by = {};
for (const e of ex) for (const o of e.operations) for (const k of o.calls ?? []) by[k] = o.id;
const run = {
  $schema: '../contracts/run.draft.schema.json',
  id: kept.id,
  short: kept.short,
  state: kept.state,
  seconds: kept.seconds,
  source: { file: `${CONSOLE}/runs/generate-executive-financial-report.json`, read: kept.executions.read.at, through: kept.executions.read.through, events: kept.executions.read.events },
  root: ex[0].capability,
  executions: ex.map((/** @type {any} */ e) => ({ key: e.key, capability: e.capability, parent: e.parent, by: e.parent == null ? null : by[e.key] ?? null, depth: e.depth })),
  ms: { 'generate-executive-financial-report': kept.operations },
};
out['data/run.json'] = `${JSON.stringify(run, null, 1)}\n`;

let differs = 0;
for (const [rel, body] of Object.entries(out)) {
  const file = path.join(DESIGN, rel);
  const was = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (check) { if (was !== body) { differs += 1; console.log(`differs: ${rel}`); } continue; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (was !== body) fs.writeFileSync(file, body);
  console.log(`${was === body ? 'same' : 'wrote'} ${rel} (${Buffer.byteLength(body)} bytes)`);
}
if (check) { console.log(differs ? `${differs} documents differ from the reads` : `all ${Object.keys(out).length} documents are as the reads give them`); process.exit(differs ? 1 : 0); }

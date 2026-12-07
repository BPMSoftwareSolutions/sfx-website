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
import { fileURLToPath } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const CONSOLE = 'designs/capability-maintenance/data';
const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const check = process.argv.includes('--check');

// The crafted emblems, by the subject each was crafted for.
const EMBLEMS = 'designs/infographic-layer/data/emblems';
const digests = read('designs/infographic-layer/data/emblems.json').assets;
/** @type {Record<string, {id: string, sha256: string}>} */
const emblemOf = {};
for (const f of fs.readdirSync(path.join(ROOT, EMBLEMS)).filter((f) => f.endsWith('.json'))) {
  const d = read(`${EMBLEMS}/${f}`), id = f.slice(0, -5);
  if (d.subject?.id && digests[id]?.sha256) emblemOf[d.subject.id] = { id, sha256: digests[id].sha256 };
}

/** A binding's text as the circuit shows it: the statement, the invocation's settings or the expression, cut to what a lens holds. @param {any} op */
function bindingOf(op) {
  const c = op.config;
  const text = typeof c === 'string' ? c : JSON.stringify(c);
  return text.length > 420 ? `${text.slice(0, 419)}…` : text;
}

/** One circuit from one kept declaration. @param {string} file */
function circuitOf(file) {
  const d = read(file);
  const ops = d.authority.operations;
  /** @type {{id: string, platform: string}[]} */
  const slots = [];
  for (const o of ops) if (o.port && !slots.some((s) => s.id === o.port)) slots.push({ id: o.port, platform: o.platform });
  const declared = new Set(d.then.variants.map((/** @type {any} */ v) => v.id));
  const named = [...new Set(String(d.words.outcome ?? '').match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g) ?? [])].filter((w) => !declared.has(w));
  const columns = Object.values(d.words.columns ?? {}).every((v) => v == null) ? 'definition-only' : 'filled';
  return {
    $schema: '../../contracts/circuit.draft.schema.json',
    id: d.id,
    name: d.name,
    namespace: d.namespace,
    source: { file, read: d.read.at, model: d.read.model, definition: d.definition.digest, authority: { id: d.authority.id, version: d.authority.version, digest: d.authority.digest } },
    emblem: emblemOf[d.id] ?? null,
    words: { actor: d.words.actor ?? null, intent: d.words.intent ?? null, outcome: d.words.outcome ?? null, columns },
    label: d.label?.newest === false ? 'stale' : 'current',
    experience: d.words.experience?.id ? { id: d.words.experience.id, source: 'declared' } : null,
    given: { contract: d.given.contract, fields: d.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, required: !!f.required })) },
    event: { id: d.scenario.event.id, state: d.scenario.event.state },
    providers: d.providers.map((/** @type {any} */ p) => ({ id: p.id, name: p.name, role: p.role ?? null, emblem: emblemOf[p.id] ?? null })),
    slots,
    operations: ops.map((/** @type {any} */ o) => ({
      name: o.name,
      kind: o.kind,
      slot: o.port,
      provider: o.provider ?? null,
      calls: o.calls ?? null,
      dispatch: !!o.dispatch,
      language: o.language,
      binding: bindingOf(o),
      digest: o.digest,
    })),
    then: { contract: d.then.contract, variants: d.then.variants.map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification })), named },
  };
}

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

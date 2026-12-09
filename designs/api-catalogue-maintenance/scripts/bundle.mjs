// @ts-check
/**
 * Everything the API catalogue maintenance screens read, as one document: the catalogue as sfx-api keeps it (data/catalogue.json, read by
 * scripts/read.mjs), each command's and operator's circuit, this design's kinds, checks, words, look, story and scenes, and the circuit
 * engine's own documents, read where the circuit maintenance design keeps them (kinds.json `engine`), so a command's circuit is drawn by the
 * one engine every circuit is drawn by. The engineering areas add theirs: data/engineering.json (the estate's and the identity database's
 * objects, the record, the declarations, the credential references and the releases, read by scripts/engineering-read.mjs), the few sources
 * the scenes open (data/sources, each with its digest), the infrastructure's OpenTofu files read where the repository keeps them
 * (kinds.json `areas.infrastructure.read`), the procedures a capability's step runs (from the circuit maintenance design's circuits), and the
 * number of capabilities its workbench maintains. Read as they are. The server answers bundle.json with it (a page carries no data of its own)
 * and scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** The documents, each by the name the pages read it under. */
export const DOCUMENTS = ['catalogue', 'kinds', 'checks', 'surface', 'look', 'story'];
/** @param {string} p */
export const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(path.join(DESIGN, dir)).filter((f) => f.endsWith('.json')).sort().map((f) => [f.slice(0, -5), readJson(`${dir}/${f}`)]));

/** @returns {any} */
export function bundle() {
  /** @type {any} */
  const D = {};
  for (const n of DOCUMENTS) D[n] = readJson(`data/${n}.json`);
  D.circuits = folder('data/circuits');
  D.scenes = folder('data/scenes');
  // The circuit engine's documents, by reference: the kinds of part a blueprint draws, its look and its words. Its checks are the estate's,
  // so none of its rules is read: a command is held by this design's own checks.
  const E = D.kinds.engine;
  /** @param {string} n */
  const engine = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, E.design, `data/${n}.json`), 'utf8'));
  const checks = engine('checks');
  D.engine = { kinds: engine('kinds'), look: engine('look'), surface: engine('surface'), models: { providers: engine('models').providers, roles: [] }, checks: { ...checks, rules: [] }, run: { root: null, short: '', ms: {}, executions: [] } };
  // The estate's capabilities a command may call, as that design reads them: its circuits and the estate's own tools (IDs only).
  const at = (/** @type {string} */ p) => path.join(ROOT, E.design, p);
  const tools = JSON.parse(fs.readFileSync(at(E.estate.tools), 'utf8')).tooling.map((/** @type {any} */ t) => t.id);
  const circuits = fs.readdirSync(at(E.estate.circuits)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  D.estate = [...new Set([...circuits, ...tools])].sort();
  // The capabilities the backend must add, as that design lists them (each need that is one capability, by its ID).
  D.needed = JSON.parse(fs.readFileSync(at('data/needs.json'), 'utf8')).needs.filter((/** @type {any} */ n) => n.capability).map((/** @type {any} */ n) => n.capability);
  engineering(D, at, circuits);
  return D;
}

/**
 * What the engineering areas draw: the SQL objects and the record (data/engineering.json, read by scripts/engineering-read.mjs), the
 * sources the scenes open whole (data/sources), the infrastructure's configuration files read where they are kept (kinds.json
 * areas.infrastructure.read), the procedure each capability's step runs (from the bindings of the circuits the circuit maintenance design
 * keeps), how many capabilities the estate declares (that design's catalogue-index.json), and where its workbench is served.
 * @param {any} D @param {(p: string) => string} at @param {string[]} circuits
 */
function engineering(D, at, circuits) {
  const A = D.kinds.areas;
  D.engineering = readJson('data/engineering.json');
  D.sources = {};
  for (const db of fs.existsSync(path.join(DESIGN, 'data/sources')) ? fs.readdirSync(path.join(DESIGN, 'data/sources')) : []) {
    for (const f of fs.readdirSync(path.join(DESIGN, 'data/sources', db)).filter((x) => x.endsWith('.json'))) { const s = readJson(`data/sources/${db}/${f}`); D.sources[`${s.database}:${s.object}`] = s; }
  }
  const root = path.join(ROOT, A.infrastructure.read), match = new RegExp(A.infrastructure.match);
  const files = /** @type {string[]} */ (fs.readdirSync(root, { recursive: true })).map((f) => String(f).replace(/\\/g, '/')).filter((f) => match.test(f)).sort();
  D.infra = { root: A.infrastructure.read, files: files.map((f) => { const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'); return { path: f, text, digest: createHash('sha256').update(text, 'utf8').digest('hex') }; }) };
  /** @type {Record<string, [string, string][]>} */
  const runBy = {};
  for (const id of circuits) {
    const c = JSON.parse(fs.readFileSync(at(`${D.kinds.engine.estate.circuits}/${id}.json`), 'utf8'));
    for (const o of c.operations ?? []) for (const m of String(o.binding ?? '').matchAll(/EXEC(?:UTE)?\s+\[?([A-Za-z_]\w*)\]?\.\[?([A-Za-z_]\w*)\]?/gi)) (runBy[`${m[1]}.${m[2]}`] ??= []).push([c.id, o.name]);
  }
  D.runBy = runBy;
  D.declarations = JSON.parse(fs.readFileSync(at('data/catalogue-index.json'), 'utf8')).capabilities.length;
  D.workbench = `/${A.declarations.workbench}`;
}

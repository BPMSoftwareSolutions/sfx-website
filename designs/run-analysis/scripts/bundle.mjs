// @ts-check
/**
 * Everything the run analysis pages read, as one document: the fixture's seed and stories, the identity database's objects as its catalog
 * gave them, the proposed objects, the captured agent session, the words, the look, the commands, the grains and columns, the claim rules,
 * the needs, the scenes and the review page; and, by reference, what circuit maintenance keeps (every circuit a fixture run walks, how run
 * 321bffd5 dispatched the calls a circuit doesn't name, and the words, kinds, layout and model providers its blueprint drawing reads). Read
 * as they are, never copied. The server answers bundle.json with it and scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** Circuit maintenance, the design this one reads its circuits and blueprint drawing from. */
export const CM = path.join(ROOT, 'designs/circuit-maintenance');
/** The documents, each by the name the pages read it under. */
export const DOCUMENTS = ['fixture', 'proposed', 'surface', 'look', 'commands', 'grains', 'claims', 'needs', 'story', 'recipes'];
/** @param {string} p */
export const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @param {string} p */
const cmJson = (p) => JSON.parse(fs.readFileSync(path.join(CM, p), 'utf8'));

/** @returns {any} */
export function bundle() {
  /** @type {any} */
  const D = {};
  for (const n of DOCUMENTS) if (fs.existsSync(path.join(DESIGN, `data/${n}.json`))) D[n] = readJson(`data/${n}.json`);
  D.objects = readJson('data/identity/objects.json');
  D.captured = readJson('data/captured/assess-dividend-safety.json');
  const dir = path.join(DESIGN, 'data/scenes');
  D.scenes = fs.existsSync(dir) ? Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => [f.slice(0, -5), readJson(`data/scenes/${f}`)])) : {};
  // The calls run 321bffd5 made from operations whose circuit names no callee: (capability, operation) → the capability it reached.
  const run = cmJson('data/run.json');
  const capOf = Object.fromEntries(run.executions.map((/** @type {any} */ e) => [e.key, e.capability]));
  D.dispatch = {};
  for (const e of run.executions) if (e.parent != null) D.dispatch[`${capOf[e.parent]}#${e.by}`] = e.capability;
  D.run321 = { id: run.id, executions: run.executions.length };
  // Every circuit a fixture run can walk: the mix, the stories, and everything they call.
  const all = fs.readdirSync(path.join(CM, 'data/circuits')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  const want = new Set([...D.fixture.mix.map((/** @type {any} */ m) => m.capability), 'ask-model', 'read-yahoo-financial-statements', 'sql-database-reader', 'http-exchange']);
  D.circuits = {};
  const queue = [...want];
  while (queue.length) {
    const id = /** @type {string} */ (queue.shift());
    if (D.circuits[id] || !all.includes(id)) continue;
    const c = cmJson(`data/circuits/${id}.json`);
    D.circuits[id] = c;
    for (const o of c.operations ?? []) { const callee = o.calls ?? D.dispatch[`${id}#${o.name}`]; if (callee && !D.circuits[callee]) queue.push(callee); }
  }
  // What circuit maintenance's blueprint drawing reads (js/layout.js, js/draw.js), by reference.
  const cmLook = cmJson('data/look.json'), cmSurface = cmJson('data/surface.json');
  D.cm = { kinds: cmJson('data/kinds.json'), surface: { circuit: cmSurface.circuit }, look: { layout: cmLook.layout, art: cmLook.art }, models: cmJson('data/models.json') };
  return D;
}

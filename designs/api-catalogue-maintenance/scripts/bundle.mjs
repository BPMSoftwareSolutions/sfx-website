// @ts-check
/**
 * Everything the API catalogue maintenance screens read, as one document: the catalogue as sfx-api keeps it (data/catalogue.json, read by
 * scripts/read.mjs), each command's and operator's circuit, this design's kinds, checks, words, look, story and scenes, and the circuit
 * engine's own documents, read where the circuit maintenance design keeps them (kinds.json `engine`), so a command's circuit is drawn by the
 * one engine every circuit is drawn by. Read as they are. The server answers bundle.json with it (a page carries no data of its own) and
 * scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
  return D;
}

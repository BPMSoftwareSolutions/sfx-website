// @ts-check
/**
 * Everything the workbench reads, as one document: the kinds, checks, model roles, words, look, the kept run, every circuit and every scene,
 * read from data/ as they are. The server answers bundle.json with it (a page carries no data of its own) and scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** The documents, each by the name the pages read it under. */
export const DOCUMENTS = ['kinds', 'checks', 'models', 'surface', 'look', 'run', 'story'];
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
  return D;
}

// @ts-check
/**
 * Everything the workbench reads, as one document: the kinds, checks, model roles, words, look, the kept run, every circuit, every scene,
 * the ontology review and the MCP catalogue, read from data/ as they are. The server answers bundle.json with it (a page carries no data of its own) and scripts/check.mjs holds it.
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
  // The MCP catalogue as the estate declares it (data/mcp, read by scripts/mcp-read.mjs).
  D.mcp = readJson('data/mcp/catalogue.json');
  D.scenes = folder('data/scenes');
  // The ontology review (data/review), as much of it as the workbench draws: the review, its checks' words and domains, the history its trend
  // draws, the status vocabulary, the domains' sizes, and the two version families and two providers it read whole.
  const checks = readJson('data/review/checks.json'), cls = readJson('data/review/classification.json');
  const subjects = folder('data/review/subjects');
  D.review = {
    review: readJson('data/review/review.json'),
    checks: { rules: checks.rules.map((/** @type {any} */ r) => ({ id: r.id, title: r.title, short: r.short, level: r.level, severity: r.severity, about: r.about })), domains: checks.domains.map((/** @type {any} */ d) => ({ id: d.id, label: d.label })) },
    history: readJson('data/review/history.json'),
    vocabulary: readJson('data/review/vocabulary.json'),
    classification: { product: cls.product, unplaced: cls.unplaced, domains: cls.domains.map((/** @type {any} */ d) => ({ id: d.id, label: d.label, size: d.size })) },
    families: Object.fromEntries(Object.entries(subjects).filter(([k]) => k.startsWith('family-')).map(([, v]) => { const { byV, ...rest } = /** @type {any} */ (v); return [rest.id, rest]; })),
    providers: Object.fromEntries(Object.entries(subjects).filter(([k]) => k.startsWith('provider-')).map(([, v]) => [/** @type {any} */ (v).id, v])),
  };
  return D;
}

// @ts-check
/**
 * The Observational Lens, as data: src/content/lens.json (contract: contracts/content/lens.schema.json),
 * validated when it loads. The lens pages render every definition from here.
 */
import { loadContent } from './load.js';

/**
 * @typedef {{id: string, name: string, text: string}} LoopStep
 * @typedef {{title: string, text: string}} Principle
 * @typedef {{id: string, name: string, definition: string, ask: string[], evidence: string[], traps: string[]}} Facet
 * @typedef {{id: string, term: string, definition: string}} Term
 * @typedef {{
 *   name: string, version: string, status: 'draft' | 'published', author: string,
 *   signature: string, tagline: string, summary: string,
 *   license: {name: string, url: string},
 *   loop: LoopStep[], discipline: Principle[], facets: Facet[], notIt: string[], terms: Term[],
 *   changelog: {version: string, date: string, summary: string}[],
 * }} Lens
 */

/** @type {Lens} */
export const lens = loadContent('lens.json');

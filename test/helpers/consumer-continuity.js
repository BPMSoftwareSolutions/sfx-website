// @ts-check
import { isDeepStrictEqual } from 'node:util';

/**
 * Measure exact value continuity without knowing a domain or its outcome fields.
 * Object key order is immaterial; array order, types and every value are preserved.
 * A JSON string (the renderer's Raw data, for example) counts only if it parses to
 * the complete document. A digest, summary or a selection of fields cannot match.
 * No pass/fail rule lives here: minItems belongs to the observed JSON Schema.
 * @param {unknown} source @param {unknown} target
 * @returns {string[]}
 */
export function matchingLocations(source, target) {
  /** @type {string[]} */
  const matches = [];
  /** @param {unknown} node @param {string} pointer */
  function visit(node, pointer) {
    if (isDeepStrictEqual(source, node)) {
      matches.push(pointer);
      return;
    }
    if (typeof node === 'string') {
      try {
        if (isDeepStrictEqual(source, JSON.parse(node))) matches.push(`${pointer}#json`);
      } catch { /* Ordinary strings have no embedded JSON document. */ }
    } else if (node !== null && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) {
        visit(child, `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`);
      }
    }
  }
  visit(target, '');
  return matches;
}

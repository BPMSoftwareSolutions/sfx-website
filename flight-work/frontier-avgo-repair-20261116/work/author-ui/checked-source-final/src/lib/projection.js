// @ts-check
/**
 * Projections: one value from one validated API answer (docs/sfx-api-integration-plan.md, section 4.6). The
 * closed set contracts/policy/estate-readings.schema.json#/$defs/projection names:
 *
 *   count   the number of items in the array at `pointer`
 *   value   the string, number or boolean at `pointer`
 *
 * Pure: no policy, no I/O. A pointer that doesn't resolve, or resolves to the wrong type, is `{ok: false}`:
 * the caller refuses the reading rather than storing a guess.
 */

/**
 * @typedef {{kind: 'count', pointer: string} | {kind: 'value', pointer: string}} Projection
 * @typedef {string | number | boolean} ReadingValue
 */

/**
 * The value at an RFC 6901 JSON pointer, or undefined when the pointer doesn't resolve. Only own members of
 * plain objects and in-range array indexes resolve.
 * @param {unknown} doc @param {string} pointer
 * @returns {unknown}
 */
export function resolvePointer(doc, pointer) {
  if (pointer === '') return doc;
  if (!pointer.startsWith('/')) return undefined;
  let at = doc;
  for (const raw of pointer.slice(1).split('/')) {
    const token = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (Array.isArray(at)) {
      if (!/^(?:0|[1-9][0-9]*)$/.test(token) || Number(token) >= at.length) return undefined;
      at = at[Number(token)];
    } else if (at !== null && typeof at === 'object' && Object.hasOwn(at, token)) {
      at = /** @type {Record<string, unknown>} */ (at)[token];
    } else {
      return undefined;
    }
  }
  return at;
}

/**
 * @param {Projection} projection @param {unknown} answer  a body its answer contract has accepted
 * @returns {{ok: true, value: ReadingValue} | {ok: false}}
 */
export function project(projection, answer) {
  const at = resolvePointer(answer, projection.pointer);
  if (projection.kind === 'count') return Array.isArray(at) ? { ok: true, value: at.length } : { ok: false };
  if (typeof at === 'string' || typeof at === 'boolean' || (typeof at === 'number' && Number.isFinite(at))) return { ok: true, value: at };
  return { ok: false };
}

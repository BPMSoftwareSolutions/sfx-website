// @ts-check
/**
 * A record an estate capability carries inside a run's own evidence (docs/incident-operations-plan.md RD8; the boundary
 * correction of 2026-11-14, docs/sfx-api-foundation-boundary.md): the estate's facts reach the consumer in the run's
 * existing events and output, never through a Host operation of their own. Found generically, by the contract id the
 * caller's policy pins (policy/workbench operations.advisoryContract), never by a member name, an event kind or a
 * literal in code: an object whose own contractId is that id, at most MAX_DEPTH levels into the value, visiting at most
 * MAX_NODES values (a bounded walk over an already bounded answer). The last one in document order is the latest the
 * value carries.
 */

const MAX_DEPTH = 8;
const MAX_NODES = 20000;

/**
 * The last object naming `contractId` inside `value` (the value itself included), or undefined.
 * @param {unknown} value @param {string} contractId
 * @returns {Record<string, unknown> | undefined}
 */
export function recordNaming(value, contractId) {
  /** @type {Record<string, unknown> | undefined} */
  let found;
  let visited = 0;
  /** @param {unknown} v @param {number} depth */
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > MAX_DEPTH || visited >= MAX_NODES) return;
    visited += 1;
    if (Array.isArray(v)) {
      for (const item of v) walk(item, depth + 1);
      return;
    }
    const o = /** @type {Record<string, unknown>} */ (v);
    if (o.contractId === contractId) {
      found = o;
      return;
    }
    for (const item of Object.values(o)) walk(item, depth + 1);
  };
  walk(value, 0);
  return found;
}

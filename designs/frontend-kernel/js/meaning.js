// @ts-check
// A review name belongs to one writing. The engine still selects, lights and follows the original part keys.
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';

/** @param {any} source */
export const sourceKey = (source) => sha256(canonical(source));

/** @type {WeakMap<object, string>} */
const found = new WeakMap();

/** Only retained model answers are used. An edit without a matching answer gets no old interpretation.
 * @param {any} D @param {any} src */
export function captionOf(D, src) {
  const c = D.meaning.captions[src.id];
  if (!c) return null;
  // A changed draft creates a new source. Painting each step of the same revision reuses its digest.
  if (!found.has(src)) found.set(src, sourceKey(src));
  return c.versions.includes(found.get(src)) ? c : null;
}

/** A drawing projection. Never put the presentation strings into an operation, port, SEJ path or digest used for execution.
 * @param {any} D @param {any} src @param {any} lay @param {any} [reading] */
export function namedLayout(D, src, lay, reading) {
  const C = reading ?? captionOf(D, src), W = D.meaning.words;
  const labels = C?.labels ?? Object.fromEntries(Object.entries(C?.steps ?? {}).map(([id, pair]) => [id, /** @type {any} */ (pair)[0]]));
  const suffix = D.cm.sej.derives.requestSuffix;
  const names = new Set(src.steps.map((/** @type {any} */ s) => s.name));
  const bySlot = new Map();
  const operations = new Map();
  for (const p of lay.parts) if (p.kind === 'operation') {
    const request = !names.has(p.key) && p.key.endsWith(suffix);
    const id = request ? p.key.slice(0, -suffix.length) : p.key;
    const label = labels[id] ?? W.unresolved;
    const hint = request ? C?.requests?.[id] ?? label : label;
    operations.set(p.t, { ...p, item: { ...p.item, name: hint, ...(request && !C?.requests?.[id] ? { calls: null, slot: W.request } : { slot: null }) } });
    if (p.item.slot) bySlot.set(p.item.slot, hint);
  }
  return { ...lay, parts: lay.parts.map((/** @type {any} */ p) => operations.get(p.t) ??
    (p.kind === 'slot' && bySlot.has(p.key) ? { ...p, item: { ...p.item, id: bySlot.get(p.key) } } : p)) };
}

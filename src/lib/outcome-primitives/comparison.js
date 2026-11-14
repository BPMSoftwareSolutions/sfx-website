// @ts-check
/**
 * The comparison primitive's resolver (contracts/workbench/primitives/comparison.schema.json;
 * docs/incident-operations-plan.md 6.8): a rehearsal's prediction beside its recording, two bound arrays matched by a key,
 * with a verdict per row read from the right-hand side. Rows keep the left side's order, then the right side's own. The
 * views track (IN3) owns this file; the interface is timeline.js's.
 */

/** @typedef {import('../outcome-view.js').PrimitiveContext} PrimitiveContext */

/** @param {Record<string, any>} block @param {import('../outcome-view.js').Block} display @param {PrimitiveContext} ctx */
export function resolveComparison(block, display, { rowsOf, read, bounds }) {
  const columns = [block.left.label, block.right.label];
  const left = rowsOf(block.left.rows);
  if ('absence' in left) return { ...display, columns, rows: [], remaining: 0, absence: left.absence };
  const right = rowsOf(block.right.rows);
  if ('absence' in right) return { ...display, columns, rows: [], remaining: 0, absence: right.absence };
  /** @param {{row: any, path: string}} r */
  const keyOf = (r) => read({ pointer: block.key, as: 'text' }, r.row, r.path).text || '-';
  /** @type {Map<string, Record<string, any>>} */
  const rows = new Map();
  for (const r of left.rows) rows.set(keyOf(r), { key: keyOf(r), left: read(block.line, r.row, r.path) });
  for (const r of right.rows) {
    const key = keyOf(r);
    const row = rows.get(key) ?? { key };
    row.right = read(block.line, r.row, r.path);
    if (block.verdict) row.verdict = read(block.verdict, r.row, r.path);
    rows.set(key, row);
  }
  const all = [...rows.values()];
  return { ...display, columns, rows: all.slice(0, bounds.maxTableRows), remaining: Math.max(0, all.length - bounds.maxTableRows) };
}

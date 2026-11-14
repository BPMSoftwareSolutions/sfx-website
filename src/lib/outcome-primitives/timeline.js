// @ts-check
/**
 * The timeline primitive's resolver (contracts/workbench/primitives/timeline.schema.json; docs/incident-operations-plan.md
 * 6.8): an incident's history or a response's acts, one entry per object of the bound array, each a time, an actor, a
 * kind, a line and its evidence, read through the same bindings as a table's cells. The views track (IN3) owns this file.
 *
 * Interface (src/lib/outcome-view.js calls it from resolveView with the view's own helpers):
 *   resolveTimeline(block, display, ctx) -> the display model (workbench/primitives/timeline#/$defs/model)
 *   ctx.rowsOf(binding)           the bound array as accounted rows {row, path}, or {absence} when it is not an array of objects
 *   ctx.read(binding, row, path)  one binding read relative to a row: a display value (absent when it fails)
 *   ctx.bounds                    policy/workbench outcomes (maxTableRows bounds the entries shown)
 */

/** @typedef {import('../outcome-view.js').PrimitiveContext} PrimitiveContext */

/** @param {Record<string, any>} block @param {import('../outcome-view.js').Block} display @param {PrimitiveContext} ctx */
export function resolveTimeline(block, display, { rowsOf, read, bounds }) {
  const got = rowsOf(block.entries);
  if ('absence' in got) return { ...display, entries: [], remaining: 0, absence: got.absence };
  const entries = got.rows.map(({ row, path }) => ({
    at: read(block.at, row, path),
    line: read(block.line, row, path),
    ...(block.actor ? { actor: read(block.actor, row, path) } : {}),
    ...(block.kind ? { kind: read(block.kind, row, path) } : {}),
    ...(block.evidence ? { evidence: read(block.evidence, row, path) } : {}),
  }));
  return { ...display, entries: entries.slice(0, bounds.maxTableRows), remaining: Math.max(0, entries.length - bounds.maxTableRows) };
}

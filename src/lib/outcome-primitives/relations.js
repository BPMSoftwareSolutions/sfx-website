// @ts-check
/**
 * The relations primitive's resolver (contracts/workbench/primitives/relations.schema.json; docs/incident-operations-plan.md
 * 6.8): the affected capabilities, from the service down to the workload, as nodes (an identity, a name, a state) and
 * edges between their identities. The views track (IN3) owns this file; the interface is timeline.js's.
 */

/** @typedef {import('../outcome-view.js').PrimitiveContext} PrimitiveContext */

/** @param {Record<string, any>} block @param {import('../outcome-view.js').Block} display @param {PrimitiveContext} ctx */
export function resolveRelations(block, display, { rowsOf, read, bounds }) {
  const nodes = rowsOf(block.nodes);
  if ('absence' in nodes) return { ...display, nodes: [], edges: [], absence: nodes.absence };
  const edges = rowsOf(block.edges);
  if ('absence' in edges) return { ...display, nodes: [], edges: [], absence: edges.absence };
  /** @param {{text: string}} v */
  const text = (v) => v.text || '-';
  return {
    ...display,
    nodes: nodes.rows.slice(0, bounds.maxTableRows).map(({ row, path }) => ({
      id: text(read(block.id, row, path)),
      name: read(block.name, row, path),
      ...(block.state ? { state: read(block.state, row, path) } : {}),
    })),
    edges: edges.rows.slice(0, 2 * bounds.maxTableRows).map(({ row, path }) => ({ from: text(read(block.from, row, path)), to: text(read(block.to, row, path)) })),
  };
}

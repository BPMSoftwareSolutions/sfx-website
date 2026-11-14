// @ts-check
/**
 * The relations primitive's resolver (contracts/workbench/primitives/relations.schema.json; docs/incident-operations-plan.md
 * 6.8): what depends on what, from the service down to the workload. Every node (an identity, a name, a kind, a state) and
 * every edge (from one identity to another) is read and accounted for (V5); the graph is laid out here, on the server, as
 * rows in levels from the roots (a node no edge points to), each followed by its children depth first, so the page draws
 * it with no script, as connected cards or as the phone's indented list (6.7).
 *
 *   again       a node reached a second time, or deeper than MAX_DEPTH, is referred to, not drawn twice
 *   unresolved  an identity an edge names that no node has (RI1, X8): shown where it is named, never dropped
 *   cycles      a node every path reaches only through itself is drawn from itself once nothing else is left
 *
 * Interface: as ./timeline.js (src/lib/outcome-view.js calls it with the view's own helpers).
 */

/** @typedef {import('../outcome-view.js').PrimitiveContext} PrimitiveContext */
/** @typedef {import('../outcome-display.js').DisplayValue} DisplayValue */
/** @typedef {{name: DisplayValue, kind?: DisplayValue, state?: DisplayValue, unresolved?: true}} Node */
/** @typedef {{name: DisplayValue, kind?: DisplayValue, state?: DisplayValue, depth: number, again?: true, unresolved?: true}} Row */

/** The deepest level drawn (workbench/primitives/relations row depth). */
const MAX_DEPTH = 12;

/** @param {Record<string, any>} block @param {import('../outcome-view.js').Block} display @param {PrimitiveContext} ctx */
export function resolveRelations(block, display, { rowsOf, read, bounds }) {
  const shell = { ...display, ...(block.empty ? { empty: block.empty } : {}) };
  const nodes = rowsOf(block.nodes);
  if ('absence' in nodes) return { ...shell, rows: [], remaining: 0, absence: nodes.absence };
  const edges = rowsOf(block.edges);
  // Edges that are optional and absent: every node is a root. A required one that fails has made the view a mismatch.
  const edgeRows = 'absence' in edges ? [] : edges.rows;

  /** An identity as read, or null when it did not resolve (its failure, if required, is already named). @param {DisplayValue} v */
  const identity = (v) => (v.kind === 'absent' || !v.text ? null : v.text);
  /** @type {Map<string, Node>} */
  const byId = new Map();
  for (const { row, path } of nodes.rows) {
    const id = identity(read(block.id, row, path)) ?? path;
    const node = {
      name: read(block.name, row, path),
      ...(block.kind ? { kind: read(block.kind, row, path) } : {}),
      ...(block.state ? { state: read(block.state, row, path) } : {}),
    };
    if (!byId.has(id)) byId.set(id, node);
  }
  /** @type {Map<string, string[]>} */
  const children = new Map();
  /** @type {Set<string>} */
  const hasParent = new Set();
  for (const { row, path } of edgeRows) {
    const from = identity(read(block.from, row, path));
    const to = identity(read(block.to, row, path));
    if (from === null || to === null) continue;
    for (const id of [from, to]) if (!byId.has(id)) byId.set(id, { name: { text: id, kind: 'id' }, unresolved: true });
    if (!children.has(from)) children.set(from, []);
    children.get(from)?.push(to);
    hasParent.add(to);
  }

  /** @type {Row[]} */
  const rows = [];
  /** @type {Set<string>} */
  const placed = new Set();
  /** @param {string} id @param {number} depth */
  function place(id, depth) {
    const node = /** @type {Node} */ (byId.get(id));
    if (placed.has(id) || depth > MAX_DEPTH) {
      rows.push({ name: node.name, depth: Math.min(depth, MAX_DEPTH), ...(node.unresolved ? { unresolved: true } : { again: true }) });
      return;
    }
    placed.add(id);
    rows.push({ ...node, depth });
    for (const child of children.get(id) ?? []) place(child, depth + 1);
  }
  for (const id of byId.keys()) if (!hasParent.has(id)) place(id, 0);
  for (const id of byId.keys()) if (!placed.has(id)) place(id, 0);

  const shown = rows.slice(0, bounds.maxTableRows);
  return { ...shell, rows: shown, remaining: rows.length - shown.length };
}

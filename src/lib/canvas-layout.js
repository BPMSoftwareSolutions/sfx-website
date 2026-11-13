// @ts-check
/**
 * The canvas's geometry, pure (docs/capability-composer-plan.md 4.1 and 7.7; Ring 0): where a new card goes, how
 * "arrange" lays cards out, and the grid. Shared by the arrange and place posts (the service) and the SVG renderer
 * (the views). It reads the layout and the bindings' ends and writes only the layout: its ranks place cards and feed
 * nothing else, so no order of execution is ever derived from the bindings (CC8). No policy is imported: the grid and
 * a card's footprint are injected (G1).
 */

/** @typedef {import('./composition.js').Candidate} Candidate */
/** @typedef {import('./composition.js').Layout} Layout */
/** @typedef {import('./composition.js').LayoutBounds} LayoutBounds */

/** Grid units kept free between two cards, and from the canvas's edge. Geometry, not policy: a property of the drawing. */
export const GAP = 2;

/** @param {{x: number, y: number}} a @param {{x: number, y: number}} b @param {LayoutBounds} bounds */
const overlaps = (a, b, bounds) =>
  a.x < b.x + bounds.card.columns + GAP && b.x < a.x + bounds.card.columns + GAP && a.y < b.y + bounds.card.rows + GAP && b.y < a.y + bounds.card.rows + GAP;

/**
 * The first free spot for a new card, row by row from the top left, or null when the canvas is full.
 * @param {Layout} layout @param {LayoutBounds} bounds
 * @returns {{x: number, y: number} | null}
 */
export function freeSpot(layout, bounds) {
  for (let y = 1; y + bounds.card.rows <= bounds.grid.rows; y += bounds.card.rows + GAP) {
    for (let x = 1; x + bounds.card.columns <= bounds.grid.columns; x += bounds.card.columns + GAP) {
      if (!layout.positions.some((p) => overlaps({ x, y }, p, bounds))) return { x, y };
    }
  }
  return null;
}

/**
 * "Arrange": a layered layout of the cards by the bindings as drawn: a card sits one column to the right of every card
 * whose product it is offered. Cycles are broken by card order. Cards beyond the canvas's extent keep their position.
 * The candidate is only read; the answer is a layout.
 * @param {Candidate} candidate @param {Layout} layout @param {LayoutBounds} bounds
 * @returns {Layout}
 */
export function arrange(candidate, layout, bounds) {
  const ids = candidate.cards.map((c) => c.id);
  /** @type {Map<string, number>} */
  const rank = new Map(ids.map((id) => [id, 0]));
  // Longest path from a card nothing is offered to, relaxed at most once per card (so a cycle ends).
  for (let pass = 0; pass < ids.length; pass++) {
    let changed = false;
    for (const b of candidate.bindings) {
      const from = rank.get(b.from.card);
      const to = rank.get(b.to.card);
      if (from === undefined || to === undefined) continue;
      if (to < from + 1 && from + 1 < ids.length) {
        rank.set(b.to.card, from + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }
  /** @type {Map<number, string[]>} */
  const columns = new Map();
  for (const id of ids) {
    const r = /** @type {number} */ (rank.get(id));
    columns.set(r, [...(columns.get(r) ?? []), id]);
  }
  const old = new Map(layout.positions.map((p) => [p.card, p]));
  const positions = ids.map((id) => {
    const r = /** @type {number} */ (rank.get(id));
    const row = /** @type {string[]} */ (columns.get(r)).indexOf(id);
    const x = 1 + r * (bounds.card.columns + GAP * 2);
    const y = 1 + row * (bounds.card.rows + GAP);
    const fits = x + bounds.card.columns <= bounds.grid.columns && y + bounds.card.rows <= bounds.grid.rows;
    return fits ? { card: id, x, y } : (old.get(id) ?? { card: id, x: 0, y: 0 });
  });
  return { revision: layout.revision + 1, positions, expanded: layout.expanded.filter((id) => ids.includes(id)) };
}

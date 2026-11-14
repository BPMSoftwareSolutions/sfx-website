// @ts-check
/**
 * The canvas's geometry, pure (docs/capability-composer-plan.md 4.1 and 7.7; Ring 0): where a new card goes, how
 * "arrange" lays cards out, the grid, and the drawing's own geometry: a card's box and the marks of its inputs and
 * products, an expanded card's circuit, a connector's path between two marks, and the canvas's drawn extent. Shared by
 * the arrange and place posts (the service) and the SVG renderer (the views), so the canvas the server draws and the
 * layout a post writes agree on every number. It reads the layout and the bindings' ends and writes only the layout: its
 * ranks place cards and feed nothing else, so no order of execution is ever derived from the bindings (CC8). No policy
 * is imported: the grid, its pixels, a card's footprint and the contract roles are injected (G1).
 *
 * The drawing's metrics (CARD, CIRCUIT, VIEW) are the design's card (designs/capability-composer core.js cardGeo,
 * circuitPlan, CC.geometry): properties of the drawing, like GAP, not bounds a policy sets.
 */
import { portsOf } from './composition.js';

/** @typedef {import('./composition.js').Candidate} Candidate */
/** @typedef {import('./composition.js').Card} Card */
/** @typedef {import('./composition.js').Layout} Layout */
/** @typedef {import('./composition.js').LayoutBounds} LayoutBounds */
/** @typedef {import('./composition.js').Roles} Roles */
/** @typedef {import('./composition.js').Extent} Extent */
/**
 * @typedef {{pixels: number, card: Extent}} DrawBounds
 *   pixels: one grid unit in CSS pixels (policy/workbench compose.gridPixels); card: a card's footprint in grid units
 *   (compose.card), whose columns are a collapsed card's width.
 * @typedef {{w: number, h: number, inputs: number[], products: number[], footY: number, circuitY: number | null}} CardBox
 *   A card in its own coordinates: its size, the middle of each input's and each product's row (inputs sit on the left
 *   edge, products on the right), the rule above its variants, and where an expanded card's circuit starts.
 * @typedef {{inputs: number, events: number, kinds: number, items: number, lines: number, outcomes: number}} CircuitCounts
 *   What an expanded card's circuit draws: its input contracts, the Event's rows, the deeper items' kinds and rows (a
 *   "more" row counts as an item), the lines of words in their place (an absence, a note), and its outcome variants.
 */

/** Grid units kept free between two cards, and from the canvas's edge. Geometry, not policy: a property of the drawing. */
export const GAP = 2;

/**
 * A card, in pixels: its head (name, id, revision), the gap between groups, a group's label (Inputs, Products), one
 * port's row, the foot (its variants), and the grid columns an expanded card grows by.
 */
export const CARD = Object.freeze({ head: 70, gap: 6, label: 16, row: 24, foot: 26, radius: 12, wider: 3 });

/** An expanded card's circuit, in pixels: its heading, a section's label, an item's row, an arrow, a kind's label, a line of words. */
export const CIRCUIT = Object.freeze({ top: 34, section: 20, item: 18, arrow: 14, kind: 16, line: 15, pad: 6, bottom: 10 });

/** The least the canvas draws, in grid units: an empty or small composition still has room to drop a card on. */
export const VIEW = Object.freeze({ columns: 44, rows: 24 });

/** @param {{x: number, y: number}} a @param {{x: number, y: number}} b @param {LayoutBounds} bounds */
const overlaps = (a, b, bounds) =>
  a.x < b.x + bounds.card.columns + GAP && b.x < a.x + bounds.card.columns + GAP && a.y < b.y + bounds.card.rows + GAP && b.y < a.y + bounds.card.rows + GAP;

/** A number to one decimal, as a path writes it. @param {number} n */
const r1 = (n) => Math.round(n * 10) / 10;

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
 * The candidate is only read; the answer is a layout. rowsOf, when given, is each card's drawn height in grid units
 * (drawnRows), so a card taller than its footprint (many ports) keeps the gap below it; without it, every card takes its
 * footprint.
 * @param {Candidate} candidate @param {Layout} layout @param {LayoutBounds} bounds @param {(cardId: string) => number} [rowsOf]
 * @returns {Layout}
 */
export function arrange(candidate, layout, bounds, rowsOf = () => bounds.card.rows) {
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
  const old = new Map(layout.positions.map((p) => [p.card, p]));
  /** The next free row of each rank's column. @type {Map<number, number>} */
  const next = new Map();
  const positions = ids.map((id) => {
    const r = /** @type {number} */ (rank.get(id));
    const rows = Math.max(bounds.card.rows, rowsOf(id));
    const x = 1 + r * (bounds.card.columns + GAP * 2);
    const y = next.get(r) ?? 1;
    next.set(r, y + rows + GAP);
    const fits = x + bounds.card.columns <= bounds.grid.columns && y + rows <= bounds.grid.rows;
    return fits ? { card: id, x, y } : (old.get(id) ?? { card: id, x: 0, y: 0 });
  });
  return { revision: layout.revision + 1, positions, expanded: layout.expanded.filter((id) => ids.includes(id)) };
}

/**
 * An expanded card's circuit height, in pixels: its heading, Input, an arrow, Event and under it the deeper items by
 * kind or the lines in their place, an arrow, Outcome (designs/capability-composer core.js circuitPlan).
 * @param {CircuitCounts} c
 */
export function circuitHeight(c) {
  /** @param {number} n */
  const section = (n) => CIRCUIT.section + n * CIRCUIT.item;
  const deeper = c.kinds * CIRCUIT.kind + c.items * CIRCUIT.item + (c.lines ? c.lines * CIRCUIT.line + CIRCUIT.pad : 0);
  return CIRCUIT.top + section(c.inputs) + CIRCUIT.arrow + section(c.events) + deeper + CIRCUIT.arrow + section(c.outcomes) + CIRCUIT.bottom;
}

/**
 * One card's box and its marks, in the card's own coordinates (designs/capability-composer core.js cardGeo): as wide as
 * its footprint (wider when expanded), as tall as its head, its inputs, its products and its foot, and, expanded, its
 * circuit.
 * @param {{inputs: number, products: number, circuit?: number | null}} card circuit: the expanded circuit's height (circuitHeight)
 * @param {DrawBounds} bounds
 * @returns {CardBox}
 */
export function cardBox(card, bounds) {
  const w = (bounds.card.columns + (card.circuit ? CARD.wider : 0)) * bounds.pixels;
  let y = CARD.head + CARD.gap;
  /** @type {number[]} */
  const inputs = [];
  /** @type {number[]} */
  const products = [];
  if (card.inputs) {
    y += CARD.label;
    for (let i = 0; i < card.inputs; i++, y += CARD.row) inputs.push(y + CARD.row / 2);
  }
  if (card.inputs && card.products) y += CARD.gap;
  if (card.products) {
    y += CARD.label;
    for (let i = 0; i < card.products; i++, y += CARD.row) products.push(y + CARD.row / 2);
  }
  y += CARD.gap;
  const footY = y;
  y += CARD.foot;
  const circuitY = card.circuit ? y : null;
  return { w, h: y + (card.circuit ?? 0), inputs, products, footY, circuitY };
}

/**
 * A card whose declaration is being read: a skeleton of two port rows, since nothing of a declaration may be drawn
 * before the read answers (designs/capability-composer core.js cardGeo, resolving).
 * @param {DrawBounds} bounds
 * @returns {CardBox}
 */
export function skeletonBox(bounds) {
  const footY = CARD.head + CARD.gap + CARD.label + 2 * CARD.row + CARD.gap;
  return { w: bounds.card.columns * bounds.pixels, h: footY + CARD.foot, inputs: [], products: [], footY, circuitY: null };
}

/**
 * A card's drawn height in grid units, collapsed: for arrange's rowsOf.
 * @param {Card} card @param {Roles} roles @param {DrawBounds} bounds
 */
export function drawnRows(card, roles, bounds) {
  const { inputs, products } = portsOf(card, roles);
  return Math.ceil(cardBox({ inputs: inputs.length, products: products.length }, bounds).h / bounds.pixels);
}

/**
 * A connector from a product's mark (x1, y1) to an input's mark (x2, y2): a cubic that leaves and meets each card
 * level, ending short of the input's mark for its arrow; its midpoint carries the binding's mark (designs/
 * capability-composer core.js route).
 * @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2
 * @returns {{d: string, arrow: string, mx: number, my: number}}
 */
export function connector(x1, y1, x2, y2) {
  const dx = x2 > x1 + 40 ? Math.max(48, (x2 - x1) * 0.5) : 120;
  const c1x = x1 + dx;
  const c2x = x2 - dx;
  return {
    d: `M${r1(x1)} ${r1(y1)}C${r1(c1x)} ${r1(y1)} ${r1(c2x)} ${r1(y2)} ${r1(x2 - 7)} ${r1(y2)}`,
    arrow: `M${r1(x2 - 12)} ${r1(y2 - 4.5)}L${r1(x2 - 6)} ${r1(y2)}L${r1(x2 - 12)} ${r1(y2 + 4.5)}`,
    mx: r1((x1 + 3 * c1x + 3 * c2x + x2) / 8),
    my: r1((y1 + y2) / 2),
  };
}

/** What a card draws outside its box: its tab above it (a declaration's state), its input marks left of it. */
const OUTSIDE = Object.freeze({ top: 22, left: 8 });

/**
 * The canvas's drawn extent in pixels: every box with a grid unit to spare, and at least the least view. It starts
 * before the origin only when a card on the grid's first row or column would have its tab or its marks cut.
 * @param {{x: number, y: number, w: number, h: number}[]} boxes @param {number} pixels
 * @returns {{x: number, y: number, w: number, h: number}}
 */
export function extentOf(boxes, pixels) {
  let x = 0;
  let y = 0;
  let right = VIEW.columns * pixels;
  let bottom = VIEW.rows * pixels;
  for (const b of boxes) {
    x = Math.min(x, b.x - OUTSIDE.left);
    y = Math.min(y, b.y - OUTSIDE.top);
    right = Math.max(right, b.x + b.w + pixels);
    bottom = Math.max(bottom, b.y + b.h + pixels);
  }
  return { x, y, w: right - x, h: bottom - y };
}

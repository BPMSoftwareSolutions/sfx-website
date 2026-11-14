// @ts-check
/**
 * The relations primitive's renderer (contracts/workbench/primitives/relations.schema.json#/$defs/model;
 * docs/incident-operations-plan.md 6.8), with the design's classes (public/css/workbench-operations.css, candidate
 * primitive: relations). The resolver laid the graph out as rows in levels; this draws them as one nested list: connected
 * cards on a wide container and, through a container query, the same list indented on a phone (6.7: the graph has a list
 * form), with no script. A node's state colors its card only through the state's own tone (V7); a node drawn above is
 * referred to, and an identity no node has is shown as named, never dropped (RI1, X8). Words:
 * src/content/workbench-operations.json views.relations. Registered in ./blocks.js RENDERERS.
 */
import { html, cx } from '../../../lib/html.js';
import { operationsCopy } from '../../../content/workbench.js';
import { fill, ui } from '../copy.js';
import { icon } from '../icons.js';
import { blockTitle, blockNone, displayValue, kindLabel } from './format.js';

/** @typedef {import('./format.js').DisplayValue} DisplayValue */
/** @typedef {{name: DisplayValue, kind?: DisplayValue, state?: DisplayValue, depth: number, again?: true, unresolved?: true}} Row */
/** @typedef {{row: Row, kids: Item[]}} Item */

/** The rows as a forest: each row is a child of the nearest row above it one level up. @param {Row[]} rows @returns {Item[]} */
function forest(rows) {
  /** @type {Item[]} */
  const top = [];
  /** @type {Item[]} */
  const path = [];
  for (const row of rows) {
    const item = { row, kids: [] };
    path.length = Math.min(row.depth, path.length);
    (path.length ? path[path.length - 1].kids : top).push(item);
    path.push(item);
  }
  return top;
}

/** @param {Row} row */
function node(row) {
  const C = operationsCopy.views.relations;
  if (row.again || row.unresolved) {
    return html`<div class="wb-rel-node wb-rel-ref">${icon(row.again ? 'relations' : 'gap', 'wb-i-xs')}<span>${displayValue(row.name)}</span><small>${row.again ? C.again : C.unresolved}</small></div>`;
  }
  const tone = row.state?.kind === 'code' && row.state.tone !== 'neutral' ? row.state.tone : undefined;
  return html`<div class="${cx('wb-rel-node', tone && `wb-rel-${tone}`)}">
    ${row.kind ? html`<span class="wb-rel-kind">${kindLabel(row.kind)}</span>` : ''}
    <b class="wb-rel-label">${displayValue(row.name)}</b>
    ${row.state ? html`<span class="wb-rel-state">${displayValue(row.state)}</span>` : ''}
  </div>`;
}

/** @param {Item} item @returns {unknown} */
const item = ({ row, kids }) => html`<li class="${cx('wb-rel-item', row.again && 'wb-rel-again')}">${node(row)}${kids.length ? html`<ul class="wb-rel-kids">${kids.map(item)}</ul>` : ''}</li>`;

/** @param {any} b the display model */
export function relations(b) {
  const C = operationsCopy.views.relations;
  if (b.absence) return html`<div class="wb-rel-wrap">${blockTitle(b.label)}${displayValue(b.absence)}</div>`;
  if (!b.rows.length) return html`<div class="wb-rel-wrap">${blockTitle(b.label)}${blockNone(b.empty ?? C.empty)}</div>`;
  return html`<div class="wb-rel-wrap">${blockTitle(b.label)}<ul class="wb-rel"${b.label ? html` aria-label="${b.label}"` : ''}>${forest(b.rows).map(item)}</ul>
    ${b.remaining ? html`<p class="wb-out-more">${fill(ui.outcome.moreRows, { count: b.remaining.toLocaleString('en-US') })}</p>` : ''}</div>`;
}

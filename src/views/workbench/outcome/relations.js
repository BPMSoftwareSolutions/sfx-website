// @ts-check
/**
 * The relations primitive's renderer (contracts/workbench/primitives/relations.schema.json#/$defs/model;
 * docs/incident-operations-plan.md 6.8), with the design's classes (public/css/workbench-operations.css, candidate
 * primitive: relations): nodes in levels from the roots as a nested list, which is also the phone's list form. A node
 * reached twice is drawn once. A scaffold the views track (IN3) completes. Registered in ./blocks.js RENDERERS.
 */
import { html } from '../../../lib/html.js';
import { blockTitle, displayValue } from './format.js';

/** @param {any} b the display model */
export function relations(b) {
  if (b.absence) return html`<div class="wb-rel-wrap">${blockTitle(b.label)}${displayValue(b.absence)}</div>`;
  /** @type {Map<string, any>} */
  const byId = new Map(b.nodes.map((/** @type {any} */ n) => [n.id, n]));
  const targets = new Set(b.edges.map((/** @type {any} */ e) => e.to));
  const roots = b.nodes.filter((/** @type {any} */ n) => !targets.has(n.id));
  const placed = new Set();
  /** @param {any} n @param {number} depth @returns {unknown} */
  const item = (n, depth) => {
    placed.add(n.id);
    const kids = depth < 12 ? b.edges.filter((/** @type {any} */ e) => e.from === n.id).map((/** @type {any} */ e) => byId.get(e.to)).filter((/** @type {any} */ k) => k && !placed.has(k.id)) : [];
    return html`<li class="wb-rel-item"><div class="wb-rel-node"><b class="wb-rel-label">${displayValue(n.name)}</b>${n.state ? html`<span class="wb-rel-state">${displayValue(n.state)}</span>` : ''}</div>${kids.length ? html`<ul class="wb-rel-kids">${kids.map((/** @type {any} */ k) => item(k, depth + 1))}</ul>` : ''}</li>`;
  };
  const top = (roots.length ? roots : b.nodes.slice(0, 1)).map((/** @type {any} */ n) => item(n, 0));
  const rest = b.nodes.filter((/** @type {any} */ n) => !placed.has(n.id)).map((/** @type {any} */ n) => item(n, 0));
  return html`<div class="wb-rel-wrap">${blockTitle(b.label)}<ul class="wb-rel">${top}${rest}</ul></div>`;
}

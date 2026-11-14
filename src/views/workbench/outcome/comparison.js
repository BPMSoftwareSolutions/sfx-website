// @ts-check
/**
 * The comparison primitive's renderer (contracts/workbench/primitives/comparison.schema.json#/$defs/model;
 * docs/incident-operations-plan.md 6.8), with the design's classes (public/css/workbench-operations.css, candidate
 * primitive: comparison): the two sides matched by their key, a verdict per row; a side with nothing for a key says so.
 * A scaffold the views track (IN3) completes. Registered in ./blocks.js RENDERERS.
 */
import { html, cx } from '../../../lib/html.js';
import { blockTitle, displayValue } from './format.js';

/** @param {any} b the display model */
export function comparison(b) {
  if (b.absence) return html`<div class="wb-vs-wrap">${blockTitle(b.label)}${displayValue(b.absence)}</div>`;
  const [left, right] = b.columns;
  const verdict = b.rows.some((/** @type {any} */ r) => r.verdict);
  return html`<div class="wb-vs-wrap">${blockTitle(b.label)}<div class="${cx('wb-vs', !verdict && 'wb-vs-nov')}" role="table" aria-label="${b.label ?? `${left} · ${right}`}">
    <div class="wb-vs-row wb-vs-head" role="row"><span role="columnheader"></span><span role="columnheader">${left}</span><span role="columnheader">${right}</span>${verdict ? html`<span role="columnheader"></span>` : ''}</div>
    ${b.rows.map((/** @type {any} */ r) => html`<div class="${cx('wb-vs-row', !(r.left && r.right) && 'wb-vs-one')}" role="row">
      <span class="wb-vs-key" role="cell"><code>${r.key}</code></span>
      <span class="wb-vs-l" role="cell" data-side="${left}">${r.left ? displayValue(r.left) : html`<span class="wb-vs-missing">-</span>`}</span>
      <span class="wb-vs-r" role="cell" data-side="${right}">${r.right ? displayValue(r.right) : html`<span class="wb-vs-missing">-</span>`}</span>
      ${verdict ? html`<span class="wb-vs-v" role="cell">${r.verdict ? displayValue(r.verdict) : ''}</span>` : ''}
    </div>`)}
  </div>${b.remaining ? html`<p class="wb-out-more">+${b.remaining}</p>` : ''}</div>`;
}

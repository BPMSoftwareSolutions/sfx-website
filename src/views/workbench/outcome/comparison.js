// @ts-check
/**
 * The comparison primitive's renderer (contracts/workbench/primitives/comparison.schema.json#/$defs/model;
 * docs/incident-operations-plan.md 6.8), with the design's classes (public/css/workbench-operations.css, candidate
 * primitive: comparison): an ARIA table of the key, the two sides and the verdict. A side with no row for a key says it
 * is missing, and a row with no verdict says so, never a blank (X8). Under 620 px of container the head folds away and
 * each side names itself (data-side). Words: src/content/workbench-operations.json views.comparison. Registered in
 * ./blocks.js RENDERERS.
 */
import { html, cx } from '../../../lib/html.js';
import { operationsCopy } from '../../../content/workbench.js';
import { fill, ui } from '../copy.js';
import { icon } from '../icons.js';
import { blockTitle, blockNone, displayValue } from './format.js';

/** @typedef {import('./format.js').DisplayValue} DisplayValue */
/** @typedef {{key: DisplayValue, left?: DisplayValue, right?: DisplayValue, leftAt?: DisplayValue, rightAt?: DisplayValue, verdict?: DisplayValue}} Row */

/** @param {any} b the display model */
export function comparison(b) {
  const C = operationsCopy.views.comparison;
  if (b.absence) return html`<div class="wb-vs-wrap">${blockTitle(b.label)}${displayValue(b.absence)}</div>`;
  if (!b.rows.length) return html`<div class="wb-vs-wrap">${blockTitle(b.label)}${blockNone(b.empty ?? C.empty)}</div>`;
  const [left, right] = /** @type {string[]} */ (b.columns);
  /** @param {DisplayValue | undefined} line @param {DisplayValue | undefined} at @param {string} side */
  const cell = (line, at, side) => line
    ? html`${displayValue(line)}${at ? html`<small class="wb-vs-at">${displayValue(at)}</small>` : ''}`
    : html`<span class="wb-vs-missing" title="${fill(C.missingTitle, { side })}">${icon('gap', 'wb-i-xs')}${C.missing}</span>`;
  return html`<div class="wb-vs-wrap">${blockTitle(b.label)}<div class="${cx('wb-vs', !b.verdict && 'wb-vs-nov')}" role="table" aria-label="${b.label ?? `${left} · ${right}`}">
    <div class="wb-vs-row wb-vs-head" role="row"><span role="columnheader">${b.keyLabel}</span><span role="columnheader">${left}</span><span role="columnheader">${right}</span>${b.verdict ? html`<span role="columnheader">${b.verdictLabel ?? C.verdict}</span>` : ''}</div>
    ${b.rows.map((/** @type {Row} */ r) => html`<div class="${cx('wb-vs-row', !(r.left && r.right) && 'wb-vs-one')}" role="row">
      <div class="wb-vs-key" role="rowheader"><code>${r.key.text}</code></div>
      <div class="wb-vs-l" role="cell" data-side="${left}">${cell(r.left, r.leftAt, left)}</div>
      <div class="wb-vs-r" role="cell" data-side="${right}">${cell(r.right, r.rightAt, right)}</div>
      ${b.verdict ? html`<div class="wb-vs-v" role="cell">${r.verdict ? displayValue(r.verdict) : html`<span class="wb-muted">${r.right ? C.noVerdict : C.notRecorded}</span>`}</div>` : ''}
    </div>`)}
  </div>${b.remaining ? html`<p class="wb-out-more">${fill(ui.outcome.moreRows, { count: b.remaining.toLocaleString('en-US') })}</p>` : ''}</div>`;
}

// @ts-check
/**
 * The timeline primitive's renderer (contracts/workbench/primitives/timeline.schema.json#/$defs/model;
 * docs/incident-operations-plan.md 6.8), with the design's classes (public/css/workbench-operations.css, candidate
 * primitive: timeline). A scaffold the views track (IN3) completes: each entry's time, kind and actor, its line and its
 * evidence. Registered in ./blocks.js RENDERERS.
 */
import { html } from '../../../lib/html.js';
import { blockTitle, displayValue } from './format.js';

/** @typedef {import('./format.js').DisplayValue} DisplayValue */

/** @param {any} b the display model */
export function timeline(b) {
  if (b.absence) return html`<div class="wb-tl-wrap">${blockTitle(b.label)}${displayValue(b.absence)}</div>`;
  return html`<div class="wb-tl-wrap">${blockTitle(b.label)}<ol class="wb-tl">${b.entries.map((/** @type {Record<string, DisplayValue>} */ e) => html`<li class="wb-tl-row">
      <span class="wb-tl-at">${displayValue(e.at)}</span><span class="wb-tl-node" aria-hidden="true"></span>
      <div class="wb-tl-main">
        <div class="wb-tl-h">${e.kind ? html`<span class="wb-tl-kind">${displayValue(e.kind)}</span>` : ''}${e.actor ? html`<span class="wb-tl-actor">${displayValue(e.actor)}</span>` : ''}</div>
        <p class="wb-tl-line">${displayValue(e.line)}</p>
        ${e.evidence ? html`<div class="wb-tl-ev">${displayValue(e.evidence)}</div>` : ''}
      </div>
    </li>`)}</ol>${b.remaining ? html`<p class="wb-out-more">+${b.remaining}</p>` : ''}</div>`;
}

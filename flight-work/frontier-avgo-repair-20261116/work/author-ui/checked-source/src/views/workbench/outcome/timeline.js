// @ts-check
/**
 * The timeline primitive's renderer (contracts/workbench/primitives/timeline.schema.json#/$defs/model;
 * docs/incident-operations-plan.md 6.8), with the design's classes (public/css/workbench-operations.css, candidate
 * primitive: timeline): an ordered list, each entry its time, a node on the line, its kind and actor, its line and its
 * evidence one step away (6.5). A row that stands for repeats says how many and when the last was (RI13). Without times
 * the list is an order (wb-tl-noat). The empty and absent states are drawn, never a blank (4.3, X8). Words:
 * src/content/workbench-operations.json views.timeline. Registered in ./blocks.js RENDERERS.
 */
import { html, cx } from '../../../lib/html.js';
import { operationsCopy } from '../../../content/workbench.js';
import { fill, ui } from '../copy.js';
import { blockTitle, blockNone, displayValue, kindLabel } from './format.js';

/** @typedef {import('./format.js').DisplayValue} DisplayValue */
/** @typedef {{at?: DisplayValue, actor?: DisplayValue, kind?: DisplayValue, line: DisplayValue, evidence?: DisplayValue, count?: number, lastAt?: DisplayValue}} Entry */

/** @param {Entry} e */
function repeats(e) {
  if (!e.count) return '';
  const C = operationsCopy.views.timeline;
  const title = e.lastAt ? fill(C.repeatsLast, { count: e.count, at: e.lastAt.text }) : fill(C.repeatsTitle, { count: e.count });
  return html`<span class="wb-tl-x" title="${title}"><span aria-hidden="true">${fill(C.repeats, { count: e.count.toLocaleString('en-US') })}</span><span class="visually-hidden">${title}</span></span>`;
}

/** @param {any} b the display model */
export function timeline(b) {
  const C = operationsCopy.views.timeline;
  if (b.absence) return html`<div class="wb-tl-wrap">${blockTitle(b.label)}${displayValue(b.absence)}</div>`;
  if (!b.entries.length) return html`<div class="wb-tl-wrap">${blockTitle(b.label)}${blockNone(b.empty ?? C.empty)}</div>`;
  const timed = b.entries.some((/** @type {Entry} */ e) => e.at);
  const grouped = b.entries.some((/** @type {Entry} */ e) => e.count);
  return html`<div class="wb-tl-wrap">${blockTitle(b.label)}${b.day ? html`<p class="wb-tl-day">${b.day}</p>` : ''}
    <ol class="${cx('wb-tl', !timed && 'wb-tl-noat')}">${b.entries.map((/** @type {Entry} */ e) => html`<li class="wb-tl-row">
      ${timed ? html`<span class="wb-tl-at">${e.at ? displayValue(e.at) : ''}</span>` : ''}<span class="wb-tl-node" aria-hidden="true"></span>
      <div class="wb-tl-main">
        ${e.kind || e.actor || e.count ? html`<div class="wb-tl-h">${e.kind ? html`<span class="wb-tl-kind">${kindLabel(e.kind)}</span>` : ''}${e.actor ? html`<span class="wb-tl-actor">${displayValue(e.actor)}</span>` : ''}${repeats(e)}</div>` : ''}
        <div class="wb-tl-line">${displayValue(e.line)}</div>
        ${e.evidence ? html`<div class="wb-tl-ev">${displayValue(e.evidence)}</div>` : ''}
      </div>
    </li>`)}</ol>
    ${grouped ? html`<p class="wb-out-more">${fill(C.grouped, { total: b.total.toLocaleString('en-US'), rows: (b.entries.length + b.remaining).toLocaleString('en-US') })}</p>` : ''}
    ${b.remaining ? html`<p class="wb-out-more">${fill(ui.outcome.moreRows, { count: b.remaining.toLocaleString('en-US') })}</p>` : ''}
  </div>`;
}

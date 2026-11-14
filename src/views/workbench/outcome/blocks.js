// @ts-check
/** Render the closed inventory of display models selected by the generated outcome-model-blocks contract. */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { ui } from '../copy.js';
import { blockNone, blockTitle, chips, displayValue, markdown, table, toneClass } from './format.js';
import { timeline } from './timeline.js';
import { relations } from './relations.js';
import { comparison } from './comparison.js';

/** @typedef {import('../../../lib/html.js').SafeHtml} SafeHtml */
/** @typedef {import('./format.js').DisplayValue} DisplayValue */
/** @typedef {{label: string, value: DisplayValue}} Row */
/** @typedef {import('../../../lib/outcome-view.js').Block} Block */
/** @typedef {(model: import('../../../lib/outcome-view.js').OutcomeModel, id: string) => SafeHtml} Nested */
/** @typedef {(block: any, id: string, nested: Nested) => SafeHtml | string} Renderer */

/** @param {Row[]} rows */
const facts = (rows) => html`<dl class="wb-out-facts">
  ${rows.map(({ label, value }) => html`<div><dt>${label}</dt><dd>${displayValue(value)}</dd></div>`)}
</dl>`;

/** @type {Record<string, Renderer>} */
const RENDERERS = {
  headline: (b) => html`<header class="wb-out-headline">
    <div>
      ${b.kicker ? html`<span class="wb-out-label">${b.kicker}</span>` : ''}
      <h3>${displayValue(b.title)}</h3>
      ${b.subtitle ? html`<p>${displayValue(b.subtitle)}</p>` : ''}
    </div>
    ${b.status ? displayValue(b.status) : ''}
  </header>`,

  figure: (b) => html`<figure class="wb-out-figure">
    <figcaption class="wb-out-label">${b.label}</figcaption>
    <strong>${displayValue(b.value)}</strong>
    ${b.caption ? html`<p>${b.caption}</p>` : ''}
    ${b.time ? html`<p class="wb-out-figure-time">${icon('clock', 'wb-i-xs')}${displayValue(b.time)}</p>` : ''}
  </figure>`,

  status: (b) => html`<dl class="wb-out-status">
    ${b.items.map((/** @type {Row} */ { label, value }) => html`<div><dt class="wb-out-label">${label}</dt><dd>${displayValue(value)}</dd></div>`)}
  </dl>`,

  facts: (b) => html`<div>${blockTitle(b.label)}${facts(b.rows)}</div>`,

  score: (b) => html`<div class="wb-out-score">
    <div><div class="wb-out-label">${b.label}</div><strong>${displayValue(b.value)}</strong></div>
    ${b.grade ? html`<div class="wb-out-grade">${displayValue(b.grade)}</div>` : ''}
    ${b.scale ? html`<div class="wb-out-gauge" aria-hidden="true">
      <div class="wb-out-gauge-track">${b.scale.step > 0 ? html`<i class="wb-w-${b.scale.step}"></i>` : ''}</div>
      <div class="wb-out-gauge-ends"><span>${b.scale.min}</span><span>${b.scale.max}</span></div>
    </div>` : ''}
  </div>`,

  // An empty table says so, in its view's words or the frame's, never headers over nothing (table v2; plan 4.3 rule 1).
  table: (b) => b.absence
    ? html`<div>${blockTitle(b.label)}${displayValue(b.absence)}</div>`
    : !b.rows.length && !b.remaining ? html`<div>${blockTitle(b.label)}${blockNone(b.empty ?? ui.outcome.empty)}</div>`
    : table(b.columns, b.rows.map((/** @type {DisplayValue[]} */ row) => row.map(displayValue)), b.remaining, b.label),

  // An empty list says so too (list v2).
  list: (b) => html`<div>
    ${blockTitle(b.label)}
    ${b.absence ? displayValue(b.absence) : !b.items.length ? blockNone(b.empty ?? ui.outcome.empty) : b.style === 'chips'
      ? chips(b.items)
      : html`<ul class="wb-out-bullets">${b.items.map((/** @type {string} */ item) => html`<li>${item}</li>`)}</ul>`}
  </div>`,

  callout: (b) => html`<div class="${cx('wb-out-callout', toneClass(b.tone))}">
    ${icon(b.tone === 'negative' || b.tone === 'caution' ? 'alert' : 'info', 'wb-i-sm')}<p>${b.text}</p>
  </div>`,

  document: (b) => html`<div class="wb-out-document">
    <div class="wb-out-document-icon">${icon('file', 'wb-i-lg')}</div>
    <div>
      ${blockTitle(b.label)}
      <p class="wb-out-filename">${displayValue(b.name)}</p>
      <dl class="wb-out-document-meta">
        <div><dt>${ui.outcome.mediaType}</dt><dd>${displayValue(b.mediaType)}</dd></div>
        <div><dt>${ui.outcome.bytes}</dt><dd>${displayValue(b.bytes)}</dd></div>
        <div><dt>${ui.outcome.documentId}</dt><dd>${displayValue(b.id)}</dd></div>
        <div><dt>${ui.outcome.digest}</dt><dd>${displayValue(b.digest)}</dd></div>
      </dl>
      <p class="wb-out-document-state">${icon('info', 'wb-i-xs')}<span>${ui.outcome.documentUnavailable}</span></p>
    </div>
  </div>`,

  evidence: (b) => html`<div>${blockTitle(b.label)}
    <dl class="wb-out-evidence">
      ${b.items.map((/** @type {Row} */ { label, value }) => html`<div><dt>${label}</dt><dd>${displayValue(value)}</dd></div>`)}
    </dl>
  </div>`,

  markdown: (b, id) => html`<div>
    ${blockTitle(b.label)}
    ${b.value.kind === 'absent' ? displayValue(b.value) : markdown(b.value.text, id)}
  </div>`,

  section: (b, id, nested) => html`<section class="wb-out-section">
    ${blockTitle(b.label)}
    ${renderBlocks(b.blocks, id, nested)}
  </section>`,

  // The incident operations' three primitives (docs/incident-operations-plan.md 6.8), each its own renderer.
  timeline: (b) => timeline(b),
  relations: (b) => relations(b),
  comparison: (b) => comparison(b),

  nested: (b, id, nested) => html`<div>
    ${blockTitle(b.label)}
    ${b.outcome ? nested(b.outcome, id) : b.absence ? displayValue(b.absence) : ''}
  </div>`,
};

/** @param {Block[]} blocks @param {string} id @param {Nested} nested */
export function renderBlocks(blocks, id, nested) {
  return html`${blocks.map((block, index) => {
    if (!Object.hasOwn(RENDERERS, block.primitive)) throw new Error(`Unknown outcome primitive "${block.primitive}"`);
    return RENDERERS[block.primitive](block, `${id}-b${index}`, nested);
  })}`;
}

// @ts-check
/** The turn and the editor share this renderer. Only display models and the retained Data text reach it. */
import { html, cx } from '../../../lib/html.js';
import { fill, fillHtml, ui } from '../copy.js';
import { icon } from '../icons.js';
import { renderBlocks } from './blocks.js';
import { displayValue, markdown } from './format.js';
import { renderGeneric } from './generic.js';

/** @typedef {{id: string, editorHref?: string, preview?: boolean}} CardOptions */
/** @typedef {import('../../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
/** @typedef {Exclude<OutcomeModel, {kind: 'prose'}>} StructuredModel */
/** @typedef {import('../../../lib/outcome-view.js').ViewIdentity} ViewRevision */

/** @param {ViewRevision} view */
const viewName = (view) => fill(ui.outcome.viewRevision, view);

/** @param {StructuredModel} model @param {string} id */
function display(model, id) {
  if (model.kind === 'view') {
    return html`
      ${renderBlocks(model.blocks, id, nested)}
      ${model.also.length ? html`<section class="wb-out-also">
        <h4 class="wb-out-label">${ui.outcome.also}</h4>${renderGeneric(model.also, `${id}-also`)}
      </section>` : ''}
    `;
  }
  return html`
    ${model.kind === 'mismatch' ? html`<div class="wb-out-mismatch">
      ${icon('alert', 'wb-i-sm')}
      <div>
        <strong>${fill(ui.outcome.mismatchTitle, { view: viewName(model.view) })}</strong>
        <p>${fillHtml(ui.outcome.mismatchDetail, {
          expected: model.mismatch.expected,
          pointer: html`<code>${model.mismatch.pointer === '' ? '""' : model.mismatch.pointer}</code>`,
          actual: model.mismatch.actual,
        })}</p>
      </div>
    </div>` : ''}
    ${renderGeneric(model.items, id)}
  `;
}

/** @param {StructuredModel} model */
function contractLine(model) {
  return html`<span class="wb-out-contract">${icon('file', 'wb-i-xs')}<span>${model.contractId ?? ui.outcome.noContract}</span></span>`;
}

/** @param {StructuredModel} model */
function outcomeStatus(model) {
  const status = model.kind === 'view' ? model.status : undefined;
  return status ? html`<span class="wb-out-card-status"><span>${ui.outcome.status}</span>${displayValue(status)}</span>` : '';
}

/** @param {StructuredModel} model @param {boolean} [preview] */
function attribution(model, preview) {
  if (preview) return 'view' in model ? html`${ui.outcome.draftRevision} · <b>${viewName(model.view)}</b>` : ui.outcome.draftRevision;
  if (model.kind === 'view') return fillHtml(ui.outcome.shownWith, { view: html`<b>${viewName(model.view)}</b>` });
  if (model.kind === 'mismatch') return html`${ui.outcome.generic} · <b>${viewName(model.view)}</b>`;
  return ui.outcome.generic;
}

/** A nested display keeps its own attribution, with its underlying values in the outer card's Data tab. @param {OutcomeModel} model @param {string} id */
function nested(model, id) {
  if (model.kind === 'prose') return prose(model, id);
  return html`<section class="wb-out-nested" aria-label="${ui.outcome.title}">
    <div class="wb-out-nested-head">
      ${contractLine(model)}
      ${outcomeStatus(model)}
    </div>
    ${display(model, id)}
    <div class="wb-out-nested-foot">${attribution(model)}</div>
  </section>`;
}

/** A record's exact data, pretty-printed, with its copy button (also a proposal's, in the composer). @param {string} text @param {boolean} copy */
export function dataPanel(text, copy) {
  return html`
    <div class="wb-out-data-head">
      <span>${ui.outcome.dataCaption}</span>
      ${copy ? html`<button class="wb-copy" type="button" data-copy="${text}" hidden aria-label="${ui.outcome.copyData}" title="${ui.outcome.copyData}">
        ${icon('copy', 'wb-i-xs wb-copy-i')}${icon('check', 'wb-i-xs wb-copied-i')}
      </button>` : ''}
    </div>
    <pre class="wb-out-json" tabindex="0" aria-label="${ui.outcome.dataCaption}"><code>${text}</code></pre>
  `;
}

/** @param {{text: string, replyOmitted?: number}} model @param {string} id */
function prose(model, id) {
  return html`<div class="wb-answer">
    ${markdown(model.text, id)}
    ${model.replyOmitted ? html`<p class="wb-out-cut">
      ${icon('info', 'wb-i-xs')}
      <span>${fill(ui.outcome.truncated, {
        limit: Array.from(model.text).length.toLocaleString('en-US'),
        count: model.replyOmitted.toLocaleString('en-US'),
      })}</span>
    </p>` : ''}
  </div>`;
}

/** @param {OutcomeModel} model @param {CardOptions} opts */
export function outcomeCard(model, { id, editorHref, preview }) {
  if (model.kind === 'prose') return prose(model, id);
  const edit = editorHref && model.contractId;
  const generic = model.kind === 'generic';
  return html`<section class="${cx('wb-out-card', model.kind === 'mismatch' && 'wb-out-card-mismatch')}" aria-label="${ui.outcome.title}">
    <header class="wb-out-header">
      ${contractLine(model)}
      ${outcomeStatus(model)}
      <div class="wb-out-tabs" role="group" aria-label="${ui.outcome.title}">
        <label>
          <input class="visually-hidden wb-out-tab-input" type="radio" name="${id}-tab" value="view" aria-controls="${id}-view" checked>
          <span class="wb-out-tab">${ui.outcome.view}</span>
        </label>
        <label>
          <input class="visually-hidden wb-out-tab-input" type="radio" name="${id}-tab" value="data" aria-controls="${id}-data">
          <span class="wb-out-tab">${icon('database', 'wb-i-xs')}${ui.outcome.data}</span>
        </label>
      </div>
    </header>
    <div class="wb-out-panel wb-out-view-panel" id="${id}-view">
      ${generic && edit ? html`<div class="wb-out-nudge">
        ${icon('layers', 'wb-i-sm')}
        <strong>${ui.outcome.noView}</strong>
        <a class="wb-btn wb-btn-accent wb-btn-sm" href="${editorHref}">${ui.outcome.design}</a>
      </div>` : ''}
      ${display(model, id)}
    </div>
    <div class="wb-out-panel wb-out-data-panel" id="${id}-data">${dataPanel(model.data, !preview)}</div>
    <footer class="wb-out-footer">
      <span>${icon('layers', 'wb-i-xs')}<span>${attribution(model, preview)}</span></span>
      ${edit && !generic ? html`<a href="${editorHref}">${icon('pencil', 'wb-i-xs')}${ui.outcome.edit}</a>` : ''}
    </footer>
  </section>`;
}

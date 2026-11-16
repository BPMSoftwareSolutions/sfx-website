// @ts-check
import { html } from '../../../lib/html.js';
import { ui } from '../copy.js';
import { chips, displayValue, markdown, table } from './format.js';

/** @typedef {import('../../../lib/html.js').SafeHtml} SafeHtml */
/** @typedef {import('../../../lib/outcome-display.js').GenericNode} GenericNode */

/** @param {GenericNode} node @param {string} id @returns {SafeHtml | string} */
function nodeValue(node, id) {
  switch (node.kind) {
    case 'value':
      return displayValue(node.value);
    case 'group':
      return renderGeneric(node.items, id);
    case 'table':
      return table(node.columns, node.rows.map((row, r) => row.map((cell, c) => nodeValue(cell, `${id}-r${r}-c${c}`))), node.remaining);
    case 'chips':
      return chips(node.items);
    case 'markdown':
      return markdown(node.text, id);
    case 'deeper':
      return html`<span class="wb-out-more">${ui.outcome.deeper}</span>`;
  }
}

/** @param {GenericNode[]} items @param {string} id */
export function renderGeneric(items, id) {
  if (items.length === 0) return html`<p class="wb-out-more">${ui.outcome.empty}</p>`;
  return html`<div class="wb-out-generic">
    ${items.map((node, i) => {
      const value = nodeValue(node, `${id}-g${i}`);
      if (node.label === undefined) return html`<div class="wb-out-generic-group">${value}</div>`;
      if (node.kind === 'group' || node.kind === 'table') {
        return html`<section class="wb-out-generic-group"><h4>${node.label}</h4>${value}</section>`;
      }
      return html`<dl class="wb-out-generic-row"><dt>${node.label}</dt><dd>${value}</dd></dl>`;
    })}
  </div>`;
}

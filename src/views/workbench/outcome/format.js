// @ts-check
import { html, cx } from '../../../lib/html.js';
import { renderMarkdown } from '../../../lib/markdown.js';
import { ui, fill } from '../copy.js';

/** @typedef {import('../../../lib/outcome-display.js').DisplayValue} DisplayValue */
/** @typedef {import('../../../lib/html.js').SafeHtml} SafeHtml */

const TONES = {
  positive: 'wb-out-positive',
  neutral: 'wb-out-neutral',
  caution: 'wb-out-caution',
  negative: 'wb-out-negative',
};

/** @param {string | undefined} tone */
export const toneClass = (tone) => Object.hasOwn(TONES, tone ?? '') ? TONES[tone ?? ''] : TONES.neutral;

/** @param {DisplayValue} value */
export function displayValue({ text, kind, tone, detail, references }) {
  switch (kind) {
    case 'verbatim':
      return html`<pre class="wb-rn-pre">${text}</pre>`;
    case 'references':
      return html`<span class="wb-refs">${(references ?? []).map((/** @type {{kind: string, label: string, value: string}} */ r) => html`<span class="wb-rc wb-ref" data-kind="${r.kind}"><span class="wb-ref-k">${r.label}</span><code>${r.value}</code></span>`)}</span>`;
    case 'code':
      return html`<span class="${cx('wb-out-chip', toneClass(tone))}"${detail ? html` title="${detail}"` : ''}><i aria-hidden="true"></i>${text}</span>`;
    case 'id':
    case 'digest':
      return html`<code${detail ? html` title="${detail}"` : ''}>${text}</code>`;
    case 'date-time':
      return detail ? html`<time datetime="${detail}">${text}</time>` : text;
    case 'absent':
      return html`<span class="wb-muted">${text}</span>`;
    default:
      return text;
  }
}

/** @param {string} text @param {string} id */
export const markdown = (text, id) => html`<div class="wb-out-md">${renderMarkdown(text, { anchorPrefix: `md-${id}-` })}</div>`;

/** @param {string} label */
export const blockTitle = (label) => label ? html`<h4 class="wb-out-label">${label}</h4>` : '';

/** @param {string[]} items */
export const chips = (items) => html`<ul class="wb-out-chips">${items.map((item) => html`<li>${item}</li>`)}</ul>`;

/**
 * @param {string[]} columns
 * @param {Array<Array<SafeHtml | string>>} rows
 * @param {number} remaining
 * @param {string} [label]
 */
export function table(columns, rows, remaining, label) {
  return html`
    <div class="wb-out-table"><table>
      ${label ? html`<caption>${label}</caption>` : ''}
      <thead><tr>${columns.map((column) => html`<th scope="col">${column}</th>`)}</tr></thead>
      <tbody>${rows.map((row) => html`<tr>${row.map((cell) => html`<td>${cell}</td>`)}</tr>`)}</tbody>
    </table></div>
    ${remaining ? html`<p class="wb-out-more">${fill(ui.outcome.moreRows, { count: remaining.toLocaleString('en-US') })}</p>` : ''}
  `;
}

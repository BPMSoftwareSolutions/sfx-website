// @ts-check
import { html, cx } from '../../../lib/html.js';
import { renderMarkdown } from '../../../lib/markdown.js';
import { operationsCopy } from '../../../content/workbench.js';
import { ui, fill } from '../copy.js';
import { icon } from '../icons.js';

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

/**
 * An evidence reference's mark, by the frame's evidence kinds (workbench/operations-defs evidenceRef kind); a kind the
 * record names that the frame does not know is marked as a record. Marks are not words: the label is the record's own.
 * @type {Record<string, string>}
 */
const REFERENCE_MARKS = { run: 'receipt', digest: 'digest', signal: 'signal', source: 'plug', record: 'contract', state: 'gauge', trace: 'waterfall', flight: 'route' };
/** Kinds whose value is an identity or a digest worth copying (a state is a word). */
const COPYABLE = new Set(['run', 'digest', 'signal', 'trace', 'flight']);

/**
 * A copy button for a value, hidden until site.js finds a clipboard (the data panel's pattern).
 * @param {string} value @param {string} label
 */
export const copyButton = (value, label) => html`<button class="wb-copy" type="button" data-copy="${value}" hidden aria-label="${label}" title="${label}">${icon('copy', 'wb-i-xs wb-copy-i')}${icon('check', 'wb-i-xs wb-copied-i')}</button>`;

/**
 * One evidence reference as answered (outcome-defs v2 references): its mark, its label and its value; never a link, since
 * a record's reference names no route and another person's request is never linked (RI11).
 * @param {{kind: string, label: string, value: string}} reference
 */
function reference({ kind, label, value }) {
  const mark = Object.hasOwn(REFERENCE_MARKS, kind) ? REFERENCE_MARKS[kind] : REFERENCE_MARKS.record;
  const copy = COPYABLE.has(kind) || value.startsWith('sha256:');
  return html`<span class="wb-rc wb-ref">${icon(mark, 'wb-i-xs')}<span class="wb-ref-k">${label}</span><code title="${value}">${value}</code>${copy ? copyButton(value, fill(operationsCopy.views.references.copy, { label })) : ''}</span>`;
}

/** @param {DisplayValue} value */
export function displayValue({ text, kind, tone, detail, references }) {
  switch (kind) {
    case 'verbatim':
      // One field exactly as answered (outcome-defs v2 verbatim): preformatted, and scrollable from the keyboard.
      return html`<pre class="wb-out-json wb-out-verbatim" tabindex="0"><code>${text}</code></pre>`;
    case 'references':
      return html`<span class="wb-refs">${(references ?? []).map(reference)}</span>`;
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

/**
 * A classification drawn as its label, not as a state's chip (a timeline entry's kind, a node's kind: 6.8; a kind is a
 * mark that is not a tone). Any other value as displayValue draws it.
 * @param {DisplayValue} value
 */
export const kindLabel = (value) => value.kind === 'code' ? html`<span class="wb-code-l"${value.detail ? html` title="${value.detail}"` : ''}>${value.text}</span>` : displayValue(value);

/** @param {string} text @param {string} id */
export const markdown =(text, id) => html`<div class="wb-out-md">${renderMarkdown(text, { anchorPrefix: `md-${id}-` })}</div>`;

/** @param {string} label */
export const blockTitle = (label) => label ? html`<h4 class="wb-out-label">${label}</h4>` : '';

/** A list's empty state, as the design draws it (4.3: every list has its empty state, as data). @param {string} text */
export const blockNone = (text) => html`<p class="wb-blk-none">${icon('list', 'wb-i-xs')}<span>${text}</span></p>`;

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

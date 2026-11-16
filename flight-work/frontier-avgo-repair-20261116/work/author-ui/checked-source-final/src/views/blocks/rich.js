// @ts-check
/**
 * Rich text renderer for content files. Content never carries raw HTML: inline formatting is a
 * structured list of nodes (contract: contracts/content/pages/rich-text.schema.json), and every
 * piece of text is escaped by html``.
 *
 *   "plain text"
 *   [ "Text with ", { "text": "a link", "href": "/method" }, " and ", { "text": "bold", "strong": true } ]
 *
 * Node kinds: string · {text, href, class?} · {text, strong} · {text, span} · {br} · {text, time} · {var}
 */
import { html, raw } from '../../lib/html.js';
import { site } from '../../content/site.js';

/** Site values content may reference with { "var": "<name>" }. */
const VARS = /** @type {Record<string, () => string>} */ ({
  siteName: () => site.name,
  legalName: () => site.legalName,
});

/**
 * @typedef {string | {text: string, href: string, class?: string} | {text: string, strong: true} | {text: string, span: string} | {br: true} | {text: string, time: string} | {var: string}} RichNode
 * @typedef {string | RichNode[]} Rich
 */

/** @param {RichNode} n */
function node(n) {
  if (typeof n === 'string') return html`${n}`;
  if ('href' in n) return n.class ? html`<a class="${n.class}" href="${n.href}">${n.text}</a>` : html`<a href="${n.href}">${n.text}</a>`;
  if ('strong' in n) return html`<strong>${n.text}</strong>`;
  if ('span' in n) return html`<span class="${n.span}">${n.text}</span>`;
  if ('br' in n) return raw('<br>');
  if ('time' in n) return html`<time datetime="${n.time}">${n.text}</time>`;
  if ('var' in n) {
    const value = VARS[n.var];
    if (!value) throw new Error(`rich text: unknown variable "${n.var}"`);
    return html`${value()}`;
  }
  throw new Error(`rich text: unknown node ${JSON.stringify(n)}`);
}

/**
 * Render rich text. `undefined` renders as an empty string so optional copy stays optional.
 * @param {Rich | undefined} value
 */
export function rich(value) {
  if (value == null) return '';
  if (typeof value === 'string') return html`${value}`;
  return html`${value.map(node)}`;
}

/**
 * Like rich(), but keeps `undefined` as `undefined` (components test optional props for truthiness).
 * @param {Rich | undefined} value
 */
export function optionalRich(value) {
  return value == null ? undefined : rich(value);
}

// @ts-check
import { html, raw } from '../../lib/html.js';
import { rich } from '../blocks/rich.js';

/**
 * @typedef {import('../blocks/rich.js').Rich} Rich
 * @typedef {{p: Rich} | {ul: Rich[]} | {h3: string}} ProseItem
 * @typedef {{id: string, title: string, content: ProseItem[]}} LegalSection
 */

/** @param {ProseItem} item */
function proseItem(item) {
  if ('p' in item) return html`<p>${rich(item.p)}</p>`;
  if ('h3' in item) return html`<h3>${item.h3}</h3>`;
  return html`<ul>
        ${item.ul.map((li, i) => html`${i ? raw('\n        ') : ''}<li>${rich(li)}</li>`)}
      </ul>`;
}

/**
 * A legal document: table of contents plus structured prose (no raw HTML in content).
 * Contract: contracts/content/features/legal-document.schema.json
 * @param {{label: string, toc: {label: string, title: string}, sections: LegalSection[]}} p
 */
export function legalDocument(p) {
  return html`<section class="section c-legal" aria-label="${p.label}">
  <div class="wrap c-legal-wrap">
    <nav class="c-toc" aria-label="${p.toc.label}">
      <h2 class="c-toc-title">${p.toc.title}</h2>
      <ol>${p.sections.map((s) => html`<li><a href="#${s.id}">${s.title}</a></li>`)}</ol>
    </nav>
    <div class="prose">
      ${p.sections.map(
        (s, i) => html`${i ? raw('\n\n      ') : ''}<h2 id="${s.id}">${s.title}</h2>
      ${s.content.map((item, j) => html`${j ? raw('\n      ') : ''}${proseItem(item)}`)}`
      )}
    </div>
  </div>
</section>`;
}

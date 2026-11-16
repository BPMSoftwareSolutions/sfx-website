// @ts-check
/**
 * The list of authors, categories or videos, with a link to create one and to edit each.
 * ctx.data: contracts/cms/editor-view.schema.json#/$defs/entities.
 */
import { html } from '../../lib/html.js';
import { copy, editorPage, paths, refusedNotice } from '../admin/editor.js';

/** What the third column shows per section. @type {Record<string, (item: any) => string>} */
const DETAIL = {
  authors: (x) => x.role ?? '',
  categories: (x) => x.description ?? '',
  videos: (x) => (x.topics ?? []).join(', '),
};

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { section, items = [], refused } = ctx.data ?? {};
  const t = copy.entities[section];

  const table = html`<div class="table-scroll">
  <table class="data-table">
    <caption class="visually-hidden">${copy.pages[section].title}</caption>
    <thead>
      <tr><th scope="col">${t.columns.name}</th><th scope="col">${t.columns.id}</th><th scope="col">${t.columns.detail}</th></tr>
    </thead>
    <tbody>
      ${items.map(
        (/** @type {any} */ x) => html`<tr>
        <td><a href="${paths.entity(section, x.id)}">${x.name ?? x.title}</a></td>
        <td><code>${x.id}</code></td>
        <td>${DETAIL[section](x)}</td>
      </tr>`
      )}
    </tbody>
  </table>
</div>`;

  const body = html`${refusedNotice(refused)}
  ${items.length ? table : html`<p class="admin-empty">${t.empty}</p>`}`;
  const actions = html`<div class="editor-actions"><a class="btn primary" href="${paths.entityNew(section)}">${t.new}</a></div>`;
  return editorPage(ctx, { heading: copy.pages[section].title, actions, body });
}

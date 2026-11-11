// @ts-check
/**
 * An article's publication history: every revision, newest first, with who changed what and when, and a
 * restore for every earlier one. ctx.data: contracts/cms/editor-view.schema.json#/$defs/revisions.
 */
import { html } from '../../lib/html.js';
import { actorName, copy, editorPage, fill, formatDate, paths, statusBadge, tokenInput } from '../admin/editor.js';

const t = copy.revisions;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { article: a, revisions = [], token } = ctx.data ?? {};

  const table = html`<div class="table-scroll">
  <table class="data-table">
    <caption class="visually-hidden">${t.caption}</caption>
    <thead>
      <tr>
        <th scope="col">${t.columns.revision}</th>
        <th scope="col">${t.columns.action}</th>
        <th scope="col">${t.columns.by}</th>
        <th scope="col">${t.columns.at}</th>
        <th scope="col">${t.columns.actions}</th>
      </tr>
    </thead>
    <tbody>
      ${revisions.map(
        (/** @type {any} */ r) => html`<tr>
        <td class="cell-nowrap">${r.revision}${r.revision === a.revision ? html` <span class="status-badge">${t.current}</span>` : ''}</td>
        <td>${t.actions[r.action]}${r.restoredFrom ? html` <span class="editor-meta">${fill(t.restoredFrom, { revision: r.restoredFrom })}</span>` : ''} ${statusBadge(r.article.status)}</td>
        <td>${actorName(r.by)}</td>
        <td class="cell-nowrap"><time datetime="${r.at}">${formatDate(r.at)}</time></td>
        <td class="row-actions">
          <a href="${paths.revision(a.id, r.revision)}">${t.view}</a>
          ${r.revision === a.revision
            ? ''
            : html`<form class="inline-form" method="post" action="${paths.revision(a.id, r.revision)}">${tokenInput(token)}<input type="hidden" name="revision" value="${a.revision}"><button class="link-button" type="submit">${t.restore}</button></form>`}
        </td>
      </tr>`
      )}
    </tbody>
  </table>
</div>`;

  const body = html`<p class="editor-meta">${a.title} · ${statusBadge(a.status)}</p>
  <p class="field-hint">${t.restoreHint}</p>
  ${table}`;

  const actions = html`<div class="editor-actions"><a class="btn ghost" href="${paths.article(a.id)}">${t.back}</a></div>`;
  return editorPage(ctx, { heading: copy.pages.revisions.title, actions, body });
}

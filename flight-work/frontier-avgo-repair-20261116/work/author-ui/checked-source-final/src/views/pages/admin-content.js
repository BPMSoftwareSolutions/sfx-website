// @ts-check
/**
 * The content dashboard: every article with its status and visibility, filtered by status, with links to
 * edit, preview, history and the live page. ctx.data: contracts/cms/editor-view.schema.json#/$defs/dashboard.
 */
import { html, raw } from '../../lib/html.js';
import { actorName, copy, editorPage, fill, formatDate, paths, statusBadge } from '../admin/editor.js';

const t = copy.dashboard;
const STATUSES = /** @type {const} */ (['draft', 'scheduled', 'published', 'archived']);

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { status = 'all', counts = {}, articles = [], unreadable = 0, publicBase = null } = ctx.data ?? {};
  const filters = [{ value: 'all', label: t.all }, ...STATUSES.map((s) => ({ value: s, label: copy.status[s] }))];

  const table = html`<div class="table-scroll">
  <table class="data-table">
    <caption class="visually-hidden">${t.caption}</caption>
    <thead>
      <tr>
        <th scope="col">${t.columns.title}</th>
        <th scope="col">${t.columns.status}</th>
        <th scope="col">${t.columns.updated}</th>
        <th scope="col">${t.columns.published}</th>
        <th scope="col">${t.columns.actions}</th>
      </tr>
    </thead>
    <tbody>
      ${articles.map(
        (/** @type {{article: any, visibility: string, publicUrl?: string}} */ { article: a, visibility, publicUrl }) => html`<tr>
        <td><a href="${paths.article(a.id)}">${a.title}</a><div class="editor-meta">${copy.kinds[a.kind]} · /${a.slug}</div></td>
        <td>${statusBadge(a.status)}<div class="editor-meta">${copy.visibility[visibility]}</div></td>
        <td class="cell-nowrap"><time datetime="${a.updatedAt}">${formatDate(a.updatedAt)}</time><div class="editor-meta">${actorName(a.updatedBy)}</div></td>
        <td class="cell-nowrap">${a.publishedAt ? html`<time datetime="${a.publishedAt}">${formatDate(a.publishedAt)}</time>` : a.publishAt ? html`<time datetime="${a.publishAt}">${formatDate(a.publishAt)}</time>` : ''}</td>
        <td class="row-actions">
          <a href="${paths.article(a.id)}">${t.edit}</a>
          <a href="${paths.preview(a.id)}">${t.preview}</a>
          <a href="${paths.revisions(a.id)}">${t.history}</a>
          ${publicUrl ? html`<a href="${publicUrl}">${t.viewLive}</a>` : ''}
        </td>
      </tr>`
      )}
    </tbody>
  </table>
</div>`;

  const body = html`<nav class="admin-filters" aria-label="${t.filtersLabel}">
    ${filters.map(
      (f) => html`<a href="${paths.withQuery(paths.dashboard(), { status: f.value === 'all' ? undefined : f.value })}"${f.value === status ? raw(' aria-current="page"') : ''}>${f.label} <span class="count">${counts[f.value] ?? 0}</span></a>`
    )}
  </nav>
  ${articles.length > 0 ? table : html`<p class="admin-empty">${counts.all ? t.emptyFiltered : t.empty}</p>`}
  ${unreadable > 0 ? html`<p class="admin-note" role="status">${fill(t.unreadableNote, { count: unreadable })}</p>` : ''}`;

  const actions = html`<div class="editor-actions">
    ${publicBase ? html`<a class="btn ghost" href="${publicBase}">${t.listingLink}</a>` : ''}
    <a class="btn primary" href="${paths.articleNew()}">${t.newArticle}</a>
  </div>`;

  return editorPage(ctx, { heading: copy.pages.dashboard.title, actions, body });
}

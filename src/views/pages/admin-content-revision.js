// @ts-check
/**
 * One saved revision of an article: what it contained, who saved it and when, and a restore (unless it is
 * the current revision). ctx.data: contracts/cms/editor-view.schema.json#/$defs/revision.
 */
import { html } from '../../lib/html.js';
import { actorName, copy, editorPage, fill, formatDate, paths, statusBadge, tokenInput } from '../admin/editor.js';

const t = copy.revisions;
const f = copy.article.fields;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { article: a, revision: r, token, conflict } = ctx.data ?? {};
  const snap = r.article;

  const restore =
    r.revision === a.revision
      ? ''
      : html`<form class="inline-form" method="post" action="${paths.revision(a.id, r.revision)}">
    ${tokenInput(token)}
    <input type="hidden" name="revision" value="${a.revision}">
    <button class="btn primary" type="submit">${t.restore}</button>
  </form>
  <p class="field-hint">${t.restoreHint}</p>`;

  const body = html`${conflict ? html`<div class="form-notice error" role="alert"><p>${copy.article.conflict.text}</p></div>` : ''}
  <p class="editor-status">
    ${statusBadge(snap.status)}
    <span>${t.actions[r.action]}${r.restoredFrom ? ` ${fill(t.restoredFrom, { revision: r.restoredFrom })}` : ''}</span>
    <span>${actorName(r.by)}</span>
    <span><time datetime="${r.at}">${formatDate(r.at)}</time></span>
  </p>
  ${restore}
  <h2 class="editor-subhead">${t.contentHeading}</h2>
  <dl class="revision-fields">
    <dt>${f.title.label}</dt><dd>${snap.title}</dd>
    <dt>${f.slug.label}</dt><dd><code>${snap.slug}</code></dd>
    <dt>${f.summary.label}</dt><dd>${snap.summary}</dd>
    <dt>${f.tags.label}</dt><dd>${snap.tags.join(', ')}</dd>
  </dl>
  <pre class="revision-body">${snap.body}</pre>`;

  const actions = html`<div class="editor-actions">
    <a class="btn ghost" href="${paths.revisions(a.id)}">${t.backToHistory}</a>
    <a class="btn ghost" href="${paths.article(a.id)}">${t.back}</a>
  </div>`;
  return editorPage(ctx, { heading: fill(t.heading, { revision: r.revision }), actions, body });
}

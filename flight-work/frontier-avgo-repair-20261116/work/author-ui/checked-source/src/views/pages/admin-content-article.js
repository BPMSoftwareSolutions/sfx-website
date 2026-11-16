// @ts-check
/**
 * The article editor: every editable field, save, the status changes the current status allows, preview,
 * history, and the permanent public URL. Refused posts come back here with exactly what was posted and a
 * message next to each field. ctx.data: contracts/cms/editor-view.schema.json#/$defs/articleEditor.
 */
import { html, raw } from '../../lib/html.js';
import {
  actorName,
  copy,
  editorPage,
  field,
  fill,
  formatDate,
  generalErrors,
  input,
  mediaOptions,
  message,
  paths,
  select,
  splitErrors,
  statusBadge,
  textarea,
  tokenInput,
} from '../admin/editor.js';

const t = copy.article;
const f = t.fields;
const FIELDS = Object.keys(f);

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = ctx.data ?? {};
  const v = d.values;
  const a = d.article;
  const { byField, general } = splitErrors(d.errors ?? [], FIELDS);
  /** @param {string} name */
  const errs = (name) => byField[name] ?? [];
  const options = d.options;

  // Selected authors first, in byline order, so the submitted order is the byline order.
  const chosenAuthors = /** @type {string[]} */ (v.authors);
  const authors = [
    ...chosenAuthors.map((id) => options.authors.find((/** @type {any} */ x) => x.id === id)).filter(Boolean),
    ...options.authors.filter((/** @type {any} */ x) => !chosenAuthors.includes(x.id)),
  ];

  const status = a
    ? html`<div class="editor-status">
    ${statusBadge(a.status)}
    <span>${fill(t.statusLine, { status: copy.status[a.status], visibility: copy.visibility[d.visibility], revision: a.revision, updated: formatDate(a.updatedAt), by: actorName(a.updatedBy) })}</span>
    ${a.publishedAt ? html`<span>${fill(t.publishedOn, { date: formatDate(a.publishedAt) })}</span>` : ''}
    ${a.status === 'scheduled' && a.publishAt ? html`<span>${fill(t.scheduledFor, { date: formatDate(a.publishAt) })}</span>` : ''}
  </div>`
    : '';

  const publicUrl = d.publicUrl
    ? html`<div class="public-url">
    <label for="f-public-url">${t.publicUrl.label}</label>
    <input id="f-public-url" class="public-url-input" type="text" readonly value="${d.publicUrl}" aria-describedby="f-public-url-hint">
    ${d.visibility && d.visibility !== 'hidden' ? html`<a class="btn ghost" href="${d.publicUrl}">${copy.dashboard.viewLive}</a>` : ''}
    <p class="field-hint" id="f-public-url-hint">${t.publicUrl.hint}</p>
  </div>`
    : '';

  const conflict = d.conflict
    ? html`<div class="form-notice error" role="alert"><p>${t.conflict.text}</p><p><a href="${paths.article(a.id)}">${t.conflict.reload}</a></p></div>`
    : '';

  const cheatSheet = html`<details class="cheat-sheet">
  <summary>${t.cheatSheet.title}</summary>
  <dl>
    ${t.cheatSheet.items.map((/** @type {{syntax: string, meaning: string}} */ i) => html`<dt><code>${i.syntax}</code></dt><dd>${i.meaning}</dd>`)}
  </dl>
</details>`;

  const kinds = Object.entries(copy.kinds).map(([value, label]) => ({ value, label: String(label) }));

  const content = html`<fieldset class="editor-fieldset">
  <legend>${t.sections.content}</legend>
  ${field({ name: 'title', label: f.title.label, hint: f.title.hint, errors: errs('title'), control: input({ name: 'title', value: v.title, maxlength: 140, required: true }) })}
  <div class="editor-grid">
    ${field({ name: 'slug', label: f.slug.label, hint: f.slug.hint, errors: errs('slug'), control: input({ name: 'slug', value: v.slug, maxlength: 80, required: true, readonly: Boolean(a?.publishedAt), hint: true }) })}
    ${field({ name: 'kind', label: f.kind.label, hint: f.kind.hint, errors: errs('kind'), control: select({ name: 'kind', value: v.kind, options: kinds }) })}
  </div>
  ${field({ name: 'summary', label: f.summary.label, hint: f.summary.hint, errors: errs('summary'), control: textarea({ name: 'summary', value: v.summary, rows: 2, maxlength: 300 }) })}
  ${field({ name: 'body', label: f.body.label, hint: f.body.hint, errors: errs('body'), wide: true, control: textarea({ name: 'body', value: v.body, rows: 24, className: 'editor-body' }) })}
  ${cheatSheet}
</fieldset>`;

  const topics = html`<fieldset class="editor-fieldset">
  <legend>${t.sections.topics}</legend>
  <div class="editor-grid">
    ${field({ name: 'category', label: f.category.label, hint: f.category.hint, errors: errs('category'), control: select({ name: 'category', value: v.category, none: f.category.none, options: options.categories.map((/** @type {any} */ c) => ({ value: c.id, label: c.name })) }) })}
    ${field({ name: 'tags', label: f.tags.label, hint: f.tags.hint, errors: errs('tags'), control: input({ name: 'tags', value: v.tags, maxlength: 1000, hint: true }) })}
  </div>
  ${field({ name: 'authors', label: f.authors.label, hint: f.authors.hint, errors: errs('authors'), control: select({ name: 'authors', value: chosenAuthors, multiple: true, size: Math.min(Math.max(authors.length, 2), 8), options: authors.map((/** @type {any} */ x) => ({ value: x.id, label: x.name })) }) })}
</fieldset>`;

  const mediaChoices = mediaOptions(options.media);
  const chosenVideos = new Set(/** @type {string[]} */ (v.videos));
  const images = html`<fieldset class="editor-fieldset">
  <legend>${t.sections.media}</legend>
  <div class="editor-grid">
    ${field({ name: 'heroImage', label: f.heroImage.label, hint: f.heroImage.hint, errors: errs('heroImage'), control: select({ name: 'heroImage', value: v.heroImage, none: f.heroImage.none, options: mediaChoices }) })}
    ${field({ name: 'heroAlt', label: f.heroAlt.label, hint: f.heroAlt.hint, errors: errs('heroAlt'), control: input({ name: 'heroAlt', value: v.heroAlt, maxlength: 200, hint: true }) })}
  </div>
  <div class="${errs('videos').length ? 'field has-error' : 'field'}">
    <span class="field-label">${f.videos.label}</span>
    ${options.videos.length
      ? html`<ul class="check-list">${options.videos.map(
          (/** @type {any} */ x) => html`<li><label class="field-check"><input type="checkbox" name="videos" value="${x.id}"${chosenVideos.has(x.id) ? raw(' checked') : ''}> ${x.title} <code>${x.id}</code></label></li>`
        )}</ul>`
      : html`<p class="field-hint">${f.videos.none}</p>`}
    <p class="field-hint">${f.videos.hint}</p>
    ${errs('videos').length ? errs('videos').map((e) => html`<p class="field-error">${message(e)}</p>`) : ''}
  </div>
</fieldset>`;

  const seo = html`<fieldset class="editor-fieldset">
  <legend>${t.sections.seo}</legend>
  ${field({ name: 'seoTitle', label: f.seoTitle.label, hint: f.seoTitle.hint, errors: errs('seoTitle'), control: input({ name: 'seoTitle', value: v.seoTitle, maxlength: 70, hint: true }) })}
  ${field({ name: 'seoDescription', label: f.seoDescription.label, hint: f.seoDescription.hint, errors: errs('seoDescription'), control: textarea({ name: 'seoDescription', value: v.seoDescription, rows: 2, maxlength: 160 }) })}
  ${field({ name: 'seoImage', label: f.seoImage.label, hint: f.seoImage.hint, errors: errs('seoImage'), control: select({ name: 'seoImage', value: v.seoImage, none: f.seoImage.none, options: mediaChoices }) })}
  <div class="field">
    <label class="field-check"><input type="checkbox" name="seoNoindex" value="on"${v.seoNoindex ? raw(' checked') : ''}> ${f.seoNoindex.label}</label>
  </div>
</fieldset>`;

  const transitions = /** @type {string[]} */ (d.transitions ?? []);
  const publishing = html`<fieldset class="editor-fieldset">
  <legend>${t.sections.publishing}</legend>
  ${transitions.includes('schedule') || errs('publishAt').length
    ? field({ name: 'publishAt', label: f.publishAt.label, hint: f.publishAt.hint, errors: errs('publishAt'), control: input({ name: 'publishAt', value: v.publishAt, type: 'datetime-local', hint: true }) })
    : ''}
  ${d.conflict ? conflict : html`<div class="form-actions">
    <button class="btn primary" type="submit" name="intent" value="save">${a ? t.actions.save : t.actions.create}</button>
    ${transitions.map((x) => html`<button class="btn ghost" type="submit" name="intent" value="${x}">${t.actions[x]}</button>`)}
    ${a ? html`<a class="btn ghost" href="${paths.preview(a.id)}">${t.actions.preview}</a><a class="btn ghost" href="${paths.revisions(a.id)}">${t.actions.history}</a>` : ''}
  </div>`}
</fieldset>`;

  const body = html`${status}
  ${publicUrl}
  ${conflict}
  ${(d.errors ?? []).length ? html`<p class="form-notice error" role="alert">${t.errorSummary}</p>` : ''}
  ${generalErrors(general)}
  <form class="editor-form" method="post" action="${a ? paths.article(a.id) : paths.articleNew()}" novalidate>
    ${tokenInput(d.token)}
    ${a ? html`<input type="hidden" name="revision" value="${a.revision}">` : ''}
    ${content}
    ${topics}
    ${images}
    ${seo}
    ${publishing}
  </form>`;

  return editorPage(ctx, { heading: a ? a.title : copy.pages.articleNew.title, body });
}

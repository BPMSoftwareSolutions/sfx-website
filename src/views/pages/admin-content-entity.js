// @ts-check
/**
 * The form of one author, category or video (create or edit), and on edit a delete that the service
 * refuses while articles still use it. ctx.data: contracts/cms/editor-view.schema.json#/$defs/entity.
 */
import { html } from '../../lib/html.js';
import { copy, editorPage, field, generalErrors, input, mediaOptions, paths, refusedNotice, select, splitErrors, textarea, tokenInput } from '../admin/editor.js';

/**
 * The controls of each section's form, in order: exactly the fields of its input contract.
 * @type {Record<string, {name: string, kind: 'text'|'textarea'|'media'|'date', maxlength?: number}[]>}
 */
const FORMS = {
  authors: [
    { name: 'id', kind: 'text', maxlength: 80 },
    { name: 'name', kind: 'text', maxlength: 80 },
    { name: 'role', kind: 'text', maxlength: 100 },
    { name: 'bio', kind: 'textarea', maxlength: 1000 },
    { name: 'avatar', kind: 'media' },
    { name: 'avatarAlt', kind: 'text', maxlength: 200 },
    { name: 'links', kind: 'textarea' },
  ],
  categories: [
    { name: 'id', kind: 'text', maxlength: 40 },
    { name: 'name', kind: 'text', maxlength: 60 },
    { name: 'description', kind: 'text', maxlength: 300 },
  ],
  videos: [
    { name: 'id', kind: 'text', maxlength: 300 },
    { name: 'title', kind: 'text', maxlength: 140 },
    { name: 'description', kind: 'textarea', maxlength: 2000 },
    { name: 'topics', kind: 'text', maxlength: 1000 },
    { name: 'duration', kind: 'text', maxlength: 20 },
    { name: 'recordedAt', kind: 'date' },
    { name: 'thumbnail', kind: 'media' },
    { name: 'thumbnailAlt', kind: 'text', maxlength: 200 },
  ],
};

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = ctx.data ?? {};
  const section = d.section;
  const t = copy.entities[section];
  const editing = d.mode === 'edit';
  const v = d.values;
  const controls = FORMS[section];
  const { byField, general } = splitErrors(d.errors ?? [], controls.map((c) => c.name));
  const media = mediaOptions(d.options.media);
  const action = editing ? paths.entity(section, v.id) : paths.entityNew(section);

  const fields = controls.map((c) => {
    const label = t.fields[c.name];
    const errors = byField[c.name] ?? [];
    if (c.name === 'id' && editing) {
      return html`<div class="field"><span class="field-label">${label.label}</span><p><code>${v.id}</code></p></div>`;
    }
    const control =
      c.kind === 'textarea'
        ? textarea({ name: c.name, value: v[c.name] ?? '', rows: 4, maxlength: c.maxlength })
        : c.kind === 'media'
          ? select({ name: c.name, value: v[c.name] ?? '', none: label.none, options: media })
          : input({ name: c.name, value: v[c.name] ?? '', type: c.kind === 'date' ? 'date' : 'text', maxlength: c.maxlength, hint: Boolean(label.hint) });
    return field({ name: c.name, label: label.label, hint: label.hint, errors, control });
  });

  const remove = editing
    ? html`<form class="danger-zone" method="post" action="${action}">
    ${tokenInput(d.token)}
    <input type="hidden" name="intent" value="delete">
    <button class="btn ghost" type="submit">${copy.entities.actions.delete}</button>
    <p class="field-hint">${copy.entities.deleteHint}</p>
  </form>`
    : '';

  const body = html`${refusedNotice(d.refused)}
  ${generalErrors(general)}
  <form class="editor-form" method="post" action="${action}" novalidate>
    ${tokenInput(d.token)}
    <fieldset class="editor-fieldset">
      <legend>${editing ? v.name || v.title || v.id : t.new}</legend>
      ${fields}
      <div class="form-actions">
        <button class="btn primary" type="submit" name="intent" value="save">${editing ? copy.entities.actions.save : copy.entities.actions.create}</button>
        <a class="btn ghost" href="${paths.list(section)}">${copy.entities.actions.back}</a>
      </div>
    </fieldset>
  </form>
  ${remove}`;

  const pageKey = { authors: editing ? 'authorEdit' : 'authorNew', categories: editing ? 'categoryEdit' : 'categoryNew', videos: editing ? 'videoEdit' : 'videoNew' }[/** @type {'authors'|'categories'|'videos'} */ (section)];
  return editorPage(ctx, { heading: copy.pages[pageKey].title, body });
}

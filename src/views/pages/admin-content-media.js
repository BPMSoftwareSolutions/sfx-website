// @ts-check
/**
 * The media library: upload an image (multipart, no JavaScript), every uploaded item with its preview,
 * the snippet that places it in an article body, the articles using it, and delete for unused items.
 * ctx.data: contracts/cms/editor-view.schema.json#/$defs/media.
 */
import { html, raw } from '../../lib/html.js';
import { copy, editorPage, fill, generalErrors, megabytes, paths, refusedNotice, splitErrors, tokenInput, message } from '../admin/editor.js';

const t = copy.media;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = ctx.data ?? {};
  const { byField, general } = splitErrors(d.errors ?? [], ['file', 'alt']);
  /** @param {string} name */
  const errs = (name) => (byField[name] ?? []).map((e) => html`<p class="field-error">${message(e, { maxBytes: d.maxBytes })}</p>`);

  const upload = html`<form class="editor-form" method="post" action="${paths.media()}" enctype="multipart/form-data" novalidate>
  ${tokenInput(d.token)}
  <fieldset class="editor-fieldset">
    <legend>${t.upload.heading}</legend>
    <div class="${byField.file ? 'field has-error' : 'field'}">
      <label for="f-file">${t.upload.file}</label>
      <input id="f-file" name="file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" aria-describedby="f-file-hint">
      <p class="field-hint" id="f-file-hint">${fill(t.upload.fileHint, { megabytes: megabytes(d.maxBytes) })}</p>
      ${errs('file')}
    </div>
    <div class="${byField.alt ? 'field has-error' : 'field'}">
      <label for="f-alt">${t.upload.alt}</label>
      <input id="f-alt" name="alt" type="text" maxlength="200" value="${d.values?.alt ?? ''}" aria-describedby="f-alt-hint">
      <p class="field-hint" id="f-alt-hint">${t.upload.altHint}</p>
      ${errs('alt')}
    </div>
    <div class="form-actions"><button class="btn primary" type="submit">${t.upload.button}</button></div>
  </fieldset>
</form>`;

  const items = /** @type {{item: {media: any, url: string}, referencedBy: {id: string, title: string}[]}[]} */ (d.items ?? []);
  const table = html`<div class="table-scroll">
  <table class="data-table">
    <caption class="visually-hidden">${t.caption}</caption>
    <thead>
      <tr>
        <th scope="col">${t.columns.preview}</th>
        <th scope="col">${t.columns.details}</th>
        <th scope="col">${t.columns.snippet}</th>
        <th scope="col">${t.columns.usedBy}</th>
        <th scope="col">${t.columns.actions}</th>
      </tr>
    </thead>
    <tbody>
      ${items.map(({ item: { media: m, url }, referencedBy }) => {
        const kilobytes = Math.max(1, Math.round(m.bytes / 1024));
        return html`<tr>
        <td><img class="media-thumb" src="${url}" alt="${m.alt}"${m.width && m.height ? raw(` width="${m.width}" height="${m.height}"`) : ''} loading="lazy"></td>
        <td>${m.filename}<div class="editor-meta">${m.width && m.height ? fill(t.size, { width: m.width, height: m.height, kilobytes }) : fill(t.sizeNoDimensions, { kilobytes })} · ${m.contentType}</div><div class="editor-meta">${m.alt}</div></td>
        <td><code class="snippet">${`![${m.alt}](media:${m.id})`}</code></td>
        <td>${referencedBy.length ? html`<ul class="refused-list">${referencedBy.map((a) => html`<li><a href="${paths.article(a.id)}">${a.title}</a></li>`)}</ul>` : html`<span class="editor-meta">${t.unused}</span>`}</td>
        <td>${referencedBy.length
          ? ''
          : html`<form class="inline-form" method="post" action="${paths.mediaItem(m.id)}">${tokenInput(d.token)}<input type="hidden" name="intent" value="delete"><button class="link-button" type="submit">${t.delete}</button></form>`}</td>
      </tr>`;
      })}
    </tbody>
  </table>
</div>`;

  const body = html`${refusedNotice(d.refused)}
  ${generalErrors(general, { maxBytes: d.maxBytes })}
  ${upload}
  <h2 class="editor-subhead">${t.caption}</h2>
  ${items.length ? table : html`<p class="admin-empty">${t.empty}</p>`}`;
  return editorPage(ctx, { heading: copy.pages.media.title, body });
}

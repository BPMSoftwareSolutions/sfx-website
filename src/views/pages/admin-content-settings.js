// @ts-check
/**
 * Publishing settings: the YouTube channel the Videos page and every video link to.
 * ctx.data: contracts/cms/editor-view.schema.json#/$defs/settings.
 */
import { html } from '../../lib/html.js';
import { copy, editorPage, field, generalErrors, input, paths, splitErrors, tokenInput } from '../admin/editor.js';

const t = copy.settings;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = ctx.data ?? {};
  const v = d.values;
  const { byField, general } = splitErrors(d.errors ?? [], ['channelName', 'channelUrl']);
  const body = html`${generalErrors(general)}
  <form class="editor-form" method="post" action="${paths.settings()}" novalidate>
    ${tokenInput(d.token)}
    <fieldset class="editor-fieldset">
      <legend>${t.heading}</legend>
      ${field({ name: 'channelName', label: t.fields.channelName.label, hint: t.fields.channelName.hint, errors: byField.channelName, control: input({ name: 'channelName', value: v.channelName, maxlength: 80, hint: true }) })}
      ${field({ name: 'channelUrl', label: t.fields.channelUrl.label, hint: t.fields.channelUrl.hint, errors: byField.channelUrl, control: input({ name: 'channelUrl', value: v.channelUrl, type: 'url', hint: true }) })}
      <div class="form-actions"><button class="btn primary" type="submit">${t.save}</button></div>
    </fieldset>
  </form>`;
  return editorPage(ctx, { heading: copy.pages.settings.title, body });
}

// @ts-check
/**
 * Form field helpers. Markup contract (styled in public/css/site.css):
 *
 *   <div class="field [has-error]">
 *     <label for="field-<name>">Label <span class="req" aria-hidden="true">*</span></label>
 *     <span class="field-hint" id="field-<name>-hint">…</span>            (optional)
 *     <input id="field-<name>" name="<name>" … aria-invalid="true" aria-describedby="field-<name>-error field-<name>-hint">
 *     <span class="field-error" id="field-<name>-error">…</span>          (only when errored)
 *   </div>
 *
 * Hidden fields carried by every form: `_token` (signed timestamp) and `website` (honeypot).
 */
import { html, raw, cx } from '../lib/html.js';

/** @typedef {import('../content/forms.js').FieldDef} FieldDef */
/** @typedef {import('../content/forms.js').FormState} FormState */

/**
 * @typedef {Object} FieldOptions
 * @property {string} [autocomplete]
 * @property {string} [hint]
 * @property {string} [placeholder]
 * @property {string} [className]          extra class on the .field wrapper
 * @property {Record<string, string>} [labels]  select: value -> label (defaults to the value itself)
 * @property {number} [rows]               textarea rows
 * @property {string} [label]              overrides def.label
 */

/** @returns {FormState} */
export function emptyFormState() {
  return { values: {}, errors: {}, token: '', notice: null };
}

/**
 * Normalise a possibly-missing / partial ctx.form into a complete FormState.
 * @param {Partial<FormState> | undefined} form
 * @returns {FormState}
 */
export function formState(form) {
  return {
    values: { ...(form?.values ?? {}) },
    errors: { ...(form?.errors ?? {}) },
    token: form?.token ?? '',
    notice: form?.notice ?? null,
  };
}

/** @param {string} name */
const fieldId = (name) => `field-${name}`;

/**
 * Shared ARIA wiring for a control.
 * @param {string} name
 * @param {string | undefined} error
 * @param {string | undefined} hint
 */
function describedBy(name, error, hint) {
  const ids = [error ? `${fieldId(name)}-error` : '', hint ? `${fieldId(name)}-hint` : ''].filter(Boolean);
  return html`${error ? raw(' aria-invalid="true"') : ''}${ids.length ? html` aria-describedby="${ids.join(' ')}"` : ''}`;
}

/**
 * @param {string} name
 * @param {FieldDef} def
 * @param {FieldOptions} opts
 */
function labelFor(name, def, opts) {
  return html`<label for="${fieldId(name)}">${opts.label ?? def.label}${def.required ? raw(' <span class="req" aria-hidden="true">*</span>') : ''}</label>`;
}

/** @param {string} name @param {string | undefined} hint */
function hintEl(name, hint) {
  return hint ? html`<span class="field-hint" id="${fieldId(name)}-hint">${hint}</span>` : '';
}

/** @param {string} name @param {string | undefined} error */
function errorEl(name, error) {
  return error ? html`<span class="field-error" id="${fieldId(name)}-error">${error}</span>` : '';
}

/**
 * Single-line text input (also used for email via opts / def.type).
 * @param {string} name
 * @param {FieldDef} def
 * @param {FormState} form
 * @param {FieldOptions & {type?: 'text'|'email'}} [opts]
 */
export function textField(name, def, form, opts = {}) {
  const error = form.errors[name];
  const type = opts.type ?? (def.type === 'email' ? 'email' : 'text');
  const value = form.values[name] ?? '';
  return html`<div class="${cx('field', error && 'has-error', opts.className)}">
  ${labelFor(name, def, opts)}
  ${hintEl(name, opts.hint)}
  <input id="${fieldId(name)}" name="${name}" type="${type}" value="${value}"${def.max ? html` maxlength="${def.max}"` : ''}${def.required ? raw(' required') : ''}${opts.autocomplete ? html` autocomplete="${opts.autocomplete}"` : ''}${type === 'email' ? raw(' inputmode="email" spellcheck="false"') : ''}${opts.placeholder ? html` placeholder="${opts.placeholder}"` : ''}${describedBy(name, error, opts.hint)}>
  ${errorEl(name, error)}
</div>`;
}

/**
 * @param {string} name
 * @param {FieldDef} def
 * @param {FormState} form
 * @param {FieldOptions} [opts]
 */
export function emailField(name, def, form, opts = {}) {
  return textField(name, def, form, { autocomplete: 'email', ...opts, type: 'email' });
}

/**
 * Select with a "Select…" placeholder option (value "").
 * @param {string} name
 * @param {FieldDef} def
 * @param {FormState} form
 * @param {FieldOptions} [opts]
 */
export function selectField(name, def, form, opts = {}) {
  const error = form.errors[name];
  const value = form.values[name] ?? '';
  const options = def.options ?? [];
  return html`<div class="${cx('field', error && 'has-error', opts.className)}">
  ${labelFor(name, def, opts)}
  ${hintEl(name, opts.hint)}
  <select id="${fieldId(name)}" name="${name}"${def.required ? raw(' required') : ''}${opts.autocomplete ? html` autocomplete="${opts.autocomplete}"` : ''}${describedBy(name, error, opts.hint)}>
    <option value=""${value === '' ? raw(' selected') : ''}>${opts.placeholder ?? 'Select…'}</option>
    ${options.map((o) => html`<option value="${o}"${o === value ? raw(' selected') : ''}>${opts.labels?.[o] ?? o}</option>`)}
  </select>
  ${errorEl(name, error)}
</div>`;
}

/**
 * @param {string} name
 * @param {FieldDef} def
 * @param {FormState} form
 * @param {FieldOptions} [opts]
 */
export function textareaField(name, def, form, opts = {}) {
  const error = form.errors[name];
  const value = form.values[name] ?? '';
  return html`<div class="${cx('field', error && 'has-error', opts.className)}">
  ${labelFor(name, def, opts)}
  ${hintEl(name, opts.hint)}
  <textarea id="${fieldId(name)}" name="${name}" rows="${opts.rows ?? 5}"${def.max ? html` maxlength="${def.max}"` : ''}${def.required ? raw(' required') : ''}${opts.placeholder ? html` placeholder="${opts.placeholder}"` : ''}${describedBy(name, error, opts.hint)}>${value}</textarea>
  ${errorEl(name, error)}
</div>`;
}

/**
 * Checkbox submitting value "yes" when checked.
 * @param {string} name
 * @param {FieldDef} def
 * @param {FormState} form
 * @param {FieldOptions} [opts]
 */
export function checkboxField(name, def, form, opts = {}) {
  const error = form.errors[name];
  const checked = ['yes', 'on', 'true', '1'].includes(String(form.values[name] ?? '').toLowerCase());
  return html`<div class="${cx('field', 'checkbox-field', error && 'has-error', opts.className)}">
  <input id="${fieldId(name)}" name="${name}" type="checkbox" value="yes"${checked ? raw(' checked') : ''}${describedBy(name, error, opts.hint)}>
  <label for="${fieldId(name)}">${opts.label ?? def.label}</label>
  ${hintEl(name, opts.hint)}
  ${errorEl(name, error)}
</div>`;
}

/**
 * @param {string} name
 * @param {string} value
 */
export function hiddenField(name, value) {
  return html`<input type="hidden" name="${name}" value="${value}">`;
}

/**
 * Render any field by its definition type.
 * @param {string} name
 * @param {FieldDef} def
 * @param {FormState} form
 * @param {FieldOptions} [opts]
 */
export function renderField(name, def, form, opts = {}) {
  switch (def.type) {
    case 'email':
      return emailField(name, def, form, opts);
    case 'select':
      return selectField(name, def, form, opts);
    case 'textarea':
      return textareaField(name, def, form, opts);
    case 'checkbox':
      return checkboxField(name, def, form, opts);
    case 'hidden':
      return hiddenField(name, form.values[name] ?? '');
    default:
      return textField(name, def, form, opts);
  }
}

/** Honeypot: hidden from people (CSS + aria), tempting to bots. Must be submitted empty. */
export function honeypot() {
  return raw(
    '<div class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>'
  );
}

/** @param {string} token signed timestamp issued by the server */
export function tokenField(token) {
  return hiddenField('_token', token ?? '');
}

/**
 * Error summary linking to each invalid field. Renders nothing when there are no errors.
 * @param {Record<string, string>} errors
 * @param {Record<string, FieldDef>} fieldDefs
 */
export function errorSummary(errors, fieldDefs) {
  const entries = Object.entries(errors ?? {}).filter(([, msg]) => Boolean(msg));
  if (entries.length === 0) return '';
  return html`<div class="error-summary" role="alert" tabindex="-1" aria-labelledby="error-summary-title">
  <h2 id="error-summary-title">${entries.length === 1 ? 'Please fix 1 problem' : `Please fix ${entries.length} problems`}</h2>
  <ul>
    ${entries.map(([name, msg]) =>
      fieldDefs[name] && fieldDefs[name].type !== 'hidden'
        ? html`<li><a href="#${fieldId(name)}">${msg}</a></li>`
        : html`<li>${msg}</li>`
    )}
  </ul>
</div>`;
}

/**
 * Form-level message (e.g. expired token, rate limit).
 * @param {FormState['notice']} notice
 */
export function formNotice(notice) {
  if (!notice || !notice.text) return '';
  const kind = notice.kind === 'info' ? 'info' : 'error';
  return html`<div class="form-notice ${kind}" role="${kind === 'error' ? 'alert' : 'status'}">${notice.text}</div>`;
}

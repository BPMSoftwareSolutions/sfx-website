// @ts-check
/**
 * Tiny, dependency-free HTML templating.
 *
 *   html`<p>${userInput}</p>`   -> interpolations are HTML-escaped
 *   html`<div>${raw(trusted)}</div>` -> raw() opts out of escaping (trusted markup only)
 *   html`<ul>${items.map(i => html`<li>${i}</li>`)}</ul>` -> arrays are joined, nested html is not re-escaped
 *
 * null / undefined / false render as an empty string, so `${cond && html`...`}` works.
 */

const ESCAPES = /** @type {Record<string, string>} */ ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

/** @param {unknown} value */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

export class SafeHtml {
  /** @param {string} value */
  constructor(value) {
    this.value = value;
  }
  toString() {
    return this.value;
  }
}

/**
 * Mark a string as trusted HTML. Never pass user input to this.
 * @param {unknown} value
 */
export function raw(value) {
  return new SafeHtml(value == null ? '' : String(value));
}

/** @param {unknown} value @returns {string} */
function renderValue(value) {
  if (value == null || value === false || value === true) return '';
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(renderValue).join('');
  return escapeHtml(value);
}

/**
 * @param {TemplateStringsArray} strings
 * @param {...unknown} values
 */
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) {
    out += renderValue(values[i]) + strings[i + 1];
  }
  return new SafeHtml(out);
}

/**
 * Build a class attribute value from a list of possibly-falsy names.
 * @param {...(string | false | null | undefined)} names
 */
export function cx(...names) {
  return names.filter(Boolean).join(' ');
}

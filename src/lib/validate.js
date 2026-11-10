// @ts-check
/**
 * Server-side validation for the lead forms, driven entirely by src/content/forms.js.
 */

/** Pragmatic email check: one @, no spaces/brackets, dotted domain with a 2+ char TLD. */
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

/** Field-specific wording for required errors; anything else falls back to "<Label> is required." */
const REQUIRED_MESSAGES = /** @type {Record<string, string>} */ ({
  name: 'Enter your full name.',
  email: 'Enter your work email address.',
  company: 'Enter your company name.',
  topic: 'Choose a topic.',
  message: 'Tell us how we can help.',
});

/** @param {string} s */
const charLength = (s) => [...s].length;

/**
 * Remove control characters (keeping newlines/tabs for multi-line fields) and trim.
 * @param {string} value
 * @param {boolean} multiline
 */
export function normalizeValue(value, multiline) {
  if (multiline) {
    return value
      .replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim();
  }
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validate submitted values against a form definition.
 * Returned `values` hold the normalized input for every defined field (unknown fields are dropped)
 * so a form can be re-rendered with what the user typed; `errors` maps field -> message.
 *
 * @param {Record<string, import('../content/forms.js').FieldDef>} defs
 * @param {URLSearchParams | Record<string, string>} input
 * @returns {{values: Record<string, string>, errors: Record<string, string>}}
 */
export function validateForm(defs, input) {
  /** @param {string} name */
  const get = (name) => (input instanceof URLSearchParams ? input.get(name) : input[name]) ?? '';
  /** @type {Record<string, string>} */
  const values = {};
  /** @type {Record<string, string>} */
  const errors = {};

  for (const [name, def] of Object.entries(defs)) {
    const raw = String(get(name));

    if (def.type === 'checkbox') {
      values[name] = raw.trim() ? 'yes' : '';
      if (def.required && !values[name]) errors[name] = `${def.label} is required.`;
      continue;
    }

    let value = normalizeValue(raw, def.type === 'textarea');
    if (def.type === 'email') value = value.toLowerCase();

    if (def.type === 'hidden') {
      // Users can't correct hidden fields, so clamp rather than error.
      values[name] = [...value].slice(0, def.max).join('');
      continue;
    }

    if (def.type === 'select' && value && !(def.options ?? []).includes(value)) {
      values[name] = '';
      errors[name] = 'Choose one of the listed options.';
      continue;
    }

    values[name] = value;

    if (!value) {
      if (def.required) errors[name] = REQUIRED_MESSAGES[name] ?? `${def.label} is required.`;
      continue;
    }
    if (charLength(value) > def.max) {
      errors[name] = `${def.label} must be ${def.max.toLocaleString('en-US')} characters or fewer.`;
      continue;
    }
    if (def.type === 'email' && !EMAIL.test(value)) {
      errors[name] = 'Enter a valid email address, like name@company.com.';
    }
  }

  return { values, errors };
}

/**
 * Empty values for every field of a form (used for a fresh GET render).
 * @param {Record<string, import('../content/forms.js').FieldDef>} defs
 */
export function emptyValues(defs) {
  return Object.fromEntries(Object.keys(defs).map((k) => [k, '']));
}

// @ts-check
/**
 * Form validation engine.
 *
 * Constraints are not declared here. Each lead form is checked by the validator generated from its
 * JSON Schema (contracts/lead-form/*.schema.json → src/generated/lead-forms.js). This module only:
 *   1. normalizes raw input (control characters, whitespace, email case, checkbox → "yes"),
 *   2. drops empty values (optional means "may be absent"; `required` makes a field mandatory),
 *   3. runs the generated validator and reports one issue per field ({keyword, params}).
 * Turning issues into words is copy, done by the caller (src/content/forms.js validationMessage).
 */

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
 * @typedef {{type: string}} FieldControl           the part of a FieldDef the engine needs
 * @typedef {{keyword: string, params: Record<string, unknown>}} Issue
 * @typedef {((data: unknown) => boolean) & {errors?: {keyword: string, instancePath: string, params: Record<string, any>}[] | null}} Validator
 */

/** When one field fails several keywords, report the most useful one. */
const PRIORITY = ['required', 'maxLength', 'minLength', 'enum', 'const', 'pattern'];
/** @param {string} keyword */
const rank = (keyword) => {
  const i = PRIORITY.indexOf(keyword);
  return i < 0 ? PRIORITY.length : i;
};

/**
 * @param {Validator} validate
 * @param {Record<string, string>} data
 * @param {Record<string, FieldControl>} fields
 * @returns {Record<string, Issue>}
 */
function collectIssues(validate, data, fields) {
  if (validate(data)) return {};
  /** @type {Record<string, Issue>} */
  const issues = {};
  for (const e of validate.errors ?? []) {
    const name = e.keyword === 'required' ? String(e.params.missingProperty) : (e.instancePath.split('/')[1] ?? '');
    if (!Object.hasOwn(fields, name)) continue;
    if (!issues[name] || rank(e.keyword) < rank(issues[name].keyword)) issues[name] = { keyword: e.keyword, params: e.params };
  }
  if (Object.keys(issues).length === 0) {
    // Only possible if the contract and the presentation disagree, which deriveForm prevents at load.
    throw new Error(`submission rejected for reasons outside its fields: ${JSON.stringify(validate.errors)}`);
  }
  return issues;
}

/**
 * Normalize and validate a submission.
 *
 * Returns `values` (every field, normalized, for re-rendering the form), `submission` (only the non-empty
 * fields: what gets stored once `issues` is empty) and `issues` (field -> the most relevant failed keyword).
 *
 * @param {Record<string, FieldControl>} fields   field name -> control, from src/content/forms.js `forms[id]`
 * @param {Validator} validate                    generated validator for the same form
 * @param {URLSearchParams | Record<string, string>} input
 * @returns {{values: Record<string, string>, submission: Record<string, string>, issues: Record<string, Issue>}}
 */
export function validateSubmission(fields, validate, input) {
  /** @param {string} name */
  const get = (name) => (input instanceof URLSearchParams ? input.get(name) : input[name]) ?? '';
  /** @type {Record<string, string>} */
  const values = {};
  /** @type {Record<string, string>} */
  const submission = {};

  for (const [name, def] of Object.entries(fields)) {
    const raw = String(get(name));
    let value;
    if (def.type === 'checkbox') {
      value = raw.trim() ? 'yes' : '';
    } else {
      value = normalizeValue(raw, def.type === 'textarea');
      if (def.type === 'email') value = value.toLowerCase();
    }
    values[name] = value;
    if (value) submission[name] = value;
  }

  let issues = collectIssues(validate, submission, fields);

  // People can't correct hidden fields, so an invalid one is dropped rather than reported.
  const hidden = Object.keys(issues).filter((name) => fields[name].type === 'hidden');
  if (hidden.length) {
    for (const name of hidden) {
      delete submission[name];
      values[name] = '';
    }
    issues = collectIssues(validate, submission, fields);
  }

  // An invalid option is cleared so the select re-renders on its placeholder.
  for (const [name, issue] of Object.entries(issues)) {
    if (issue.keyword === 'enum' || issue.keyword === 'const') values[name] = '';
  }

  return { values, submission, issues };
}

/**
 * Empty values for every field of a form (used for a fresh GET render).
 * @param {Record<string, unknown>} fields
 */
export function emptyValues(fields) {
  return Object.fromEntries(Object.keys(fields).map((k) => [k, '']));
}

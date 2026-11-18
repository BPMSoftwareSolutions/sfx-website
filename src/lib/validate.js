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

/**
 * Read a request's query string through its query contract (contracts/query/<name>.schema.json,
 * compiled into src/generated/query.js). Only the parameters the contract declares are read (first
 * value wins); every declared parameter whose value violates the contract is dropped. Invalid query
 * parameters are ignored, never an error.
 * @param {{properties?: Record<string, unknown>}} schema   the query contract document
 * @param {Validator} validate                             its generated validator
 * @param {URLSearchParams} params
 * @returns {Record<string, string>}
 */
export function readQuery(schema, validate, params) {
  return /** @type {Record<string, string>} */ (readQueryValues(schema, validate, params));
}

/**
 * As readQuery, for a query contract that also declares repeated parameters: a parameter the contract types as an
 * array is read whole (every value, in order), any other by its first value. Only contracts with an array parameter
 * need it (query/workbench-learning's covered); readQuery is this, for contracts without one.
 * @param {{properties?: Record<string, unknown>}} schema   the query contract document
 * @param {Validator} validate                             its generated validator
 * @param {URLSearchParams} params
 * @returns {Record<string, string | string[]>}
 */
export function readQueryValues(schema, validate, params) {
  /** @type {Record<string, string | string[]>} */
  const query = {};
  for (const [name, rule] of Object.entries(schema.properties ?? {})) {
    if (/** @type {{type?: unknown}} */ (rule)?.type === 'array') {
      const values = params.getAll(name);
      if (values.length) query[name] = values;
      continue;
    }
    const value = params.get(name);
    if (value !== null) query[name] = value;
  }
  if (validate(query)) return query;
  for (const e of validate.errors ?? []) {
    const name = e.instancePath.split('/')[1];
    if (name) delete query[name];
  }
  return validate(query) ? query : {};
}

/**
 * Enforce the request-header contract (contracts/request/headers.schema.json, compiled into
 * src/generated/request.js) at the edge: every declared header whose value violates the contract is
 * REMOVED from `headers`, so no code below the edge ever reads it. Undeclared headers are left alone
 * (no code reads them). Returns the names of the removed headers (never their values).
 * @param {Record<string, string | string[] | undefined>} headers  req.headers (mutated)
 * @param {{properties?: Record<string, unknown>}} schema              the header contract document
 * @param {Validator} validate                                         its generated validator
 * @returns {string[]}
 */
export function enforceHeaderContract(headers, schema, validate) {
  /** @type {Record<string, string>} */
  const declared = {};
  for (const name of Object.keys(schema.properties ?? {})) {
    const value = headers[name];
    if (value !== undefined) declared[name] = Array.isArray(value) ? value.join(', ') : value;
  }
  /** @type {string[]} */
  const dropped = [];
  for (let pass = 0; pass <= Object.keys(declared).length && !validate(declared); pass++) {
    const names = [...new Set((validate.errors ?? []).map((e) => e.instancePath.split('/')[1]).filter(Boolean))];
    // A violation without a property path can't be pinned to one header: drop them all.
    for (const name of names.length ? names : Object.keys(declared)) {
      delete declared[name];
      delete headers[name];
      dropped.push(name);
    }
  }
  return dropped;
}

/**
 * Value-free description of validation errors: instance path, rule, and the property NAME for
 * missing/unexpected properties. Never includes the data itself (safe for logs and error messages
 * about personal data or credentials).
 * @param {{instancePath: string, keyword: string, message?: string, params?: Record<string, any>}[] | null | undefined} errors
 * @returns {string[]}
 */
export function describeErrors(errors) {
  return (errors ?? []).map((e) => {
    const name = e.params?.missingProperty ?? e.params?.additionalProperty ?? e.params?.unevaluatedProperty;
    return `${e.instancePath || '(root)'} ${e.message ?? e.keyword}${typeof name === 'string' ? ` (${name})` : ''}`;
  });
}

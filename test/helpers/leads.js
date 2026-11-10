// @ts-check
/**
 * Leads and submissions for tests, generated from the lead-form contracts (exampleOf). No field name or
 * value is typed here: change a form's contract and every generated lead follows.
 */
import { pages } from '../../src/content/site.js';
import { schemas as formSchemas } from '../../src/generated/lead-forms.js';
import { exampleOf } from './contracts.js';

/** Every form id (the lead types). */
export const formIds = Object.keys(formSchemas);

/** The lead-form contract $id of a form (what a submission must satisfy). @param {string} formId */
export const formContract = (formId) => /** @type {any} */ (formSchemas)[formId].$id;

/** The contract of a form's STORED fields (what a stored lead must satisfy). @param {string} formId */
export const storedFieldsContract = (formId) => `${formContract(formId)}#/$defs/fields`;

/** A valid submission for a form. @param {string} formId @returns {Record<string, string>} */
export const submissionFor = (formId) => exampleOf(formContract(formId));

/**
 * A lead as the form pipeline hands it to a store: system fields plus the form's stored fields.
 * @param {string} formId @param {{include?: string[]}} [opts]  optional stored fields that must be present
 */
export function storedLead(formId, opts = {}) {
  const page = pages.find((p) => p.form === formId);
  return { type: formId, createdAt: new Date().toISOString(), source: page?.path ?? '/', userAgent: 'test', ...exampleOf(storedFieldsContract(formId), opts) };
}

/** Every field a form's contract declares. @param {string} formId @returns {string[]} */
export const fieldNames = (formId) => Object.keys(/** @type {any} */ (formSchemas)[formId].$defs.fields.properties);

/**
 * The free-text fields of a form: strings whose contract constrains only their length, so any text is valid.
 * Escaping guards put hostile markup into exactly these.
 * @param {string} formId
 */
export function freeTextFields(formId) {
  const fields = /** @type {any} */ (formSchemas)[formId].$defs.fields.properties;
  return Object.entries(fields)
    .filter(([, s]) => /** @type {any} */ (s).type === 'string' && !('enum' in /** @type {any} */ (s)) && !('const' in /** @type {any} */ (s)) && !('pattern' in /** @type {any} */ (s)) && !('$ref' in /** @type {any} */ (s)))
    .map(([name]) => name);
}

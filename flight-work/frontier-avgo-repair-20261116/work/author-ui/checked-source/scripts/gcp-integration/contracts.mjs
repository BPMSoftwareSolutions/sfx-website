// @ts-check
/**
 * The GCP integration tooling's contracts, enforced at its boundaries (docs/architecture.md section 7). Every JSON
 * input a script reads and every JSON output it writes or sends is validated here, before it is used, written or sent,
 * with the generated, dependency-free validators, so the scripts keep zero dependencies. They are generated beside the
 * tooling (scripts/gcp-integration/generated/, by scripts/contracts/generate.mjs), never into src/: nothing of the GCP
 * tooling ships in the website's image.
 *
 *   generated/gcp-integration.js   this repository's contracts for the tooling (contracts/gcp-integration/):
 *                                  configurations, the environment's facts, the tooling's limits, records, estate
 *                                  inputs, manifests, and every gcloud and Kubernetes answer it reads (gcloud-*, k8s-*)
 *   generated/sfx-estate.js        the contracts the estate declares, as flown (contracts/external/sfx-estate/):
 *                                  plan and apply requests, plan and apply outcomes
 *
 * A contract is named by its file's base name (`bootstrap-step-1-config`), or `sfx-estate/<name>` for one the estate
 * declares. A violation names each rule and its place, never the value: a request may carry a secret, and an answer a
 * credential, a billing account or another identifier no record may keep.
 */
import fs from 'node:fs';
import { schemas as toolingSchemas, validators as tooling } from './generated/gcp-integration.js';
import { schemas as estateSchemas, validators as estate } from './generated/sfx-estate.js';
import { describeErrors } from '../../src/lib/validate.js';

const ESTATE = 'sfx-estate/';

/** @param {string} name @returns {{validate: import('../../src/lib/validate.js').Validator, id: string}} */
function contract(name) {
  const estateName = name.startsWith(ESTATE) ? name.slice(ESTATE.length) : null;
  const schema = /** @type {Record<string, {$id: string}>} */ (estateName ? estateSchemas : toolingSchemas)[estateName ?? name];
  const validate = /** @type {Record<string, any>} */ (estateName ? estate : tooling)[estateName ?? name];
  if (!schema || !validate) throw new Error(`no contract named ${name}`);
  return { validate, id: schema.$id };
}

/**
 * The $id of a named contract, for messages and records.
 * @param {string} name
 */
export function contractId(name) {
  return contract(name).id;
}

/**
 * The rules a value breaks, each with its place ([] when it satisfies the contract). Never the value.
 * @param {string} name
 * @param {unknown} value
 * @returns {string[]}
 */
export function violations(name, value) {
  const { validate } = contract(name);
  return validate(value) ? [] : describeErrors(/** @type {any} */ (validate.errors)).slice(0, 25);
}

/**
 * A script's own input or output: when the value violates its contract, print what it violates and exit with 1, so
 * nothing more is read, written or sent.
 * @param {string} name
 * @param {unknown} value
 * @param {string} label  what the value is, e.g. its file
 * @param {string} [consequence]  what is therefore not done
 */
export function refuseUnless(name, value, label, consequence = 'nothing more is done') {
  const found = violations(name, value);
  if (!found.length) return;
  console.error(`${label} violates ${contractId(name)}; ${consequence}:\n  ${found.join('\n  ')}`);
  process.exit(1);
}

/**
 * Where an answer (a gcloud or Kubernetes API answer, a key file, a Secret) breaks its contract, for a record or a
 * message: the contract's $id and each broken rule's place and keyword, never a value and never a pattern. '' when the
 * answer satisfies its contract, and only then may any member of it be used.
 * @param {string} name
 * @param {unknown} value
 * @returns {string}
 */
export function verdict(name, value) {
  const { validate, id } = contract(name);
  if (validate(value)) return '';
  /** @type {{instancePath?: string, keyword: string, params?: Record<string, unknown>}[]} */
  const errors = /** @type {any} */ (validate.errors) ?? [];
  const places = [...new Set(errors.map((e) => `${e.instancePath || '(root)'} ${e.keyword}${typeof e.params?.missingProperty === 'string' ? ` ${e.params.missingProperty}` : ''}`))];
  return `the answer violates ${id} at ${places.slice(0, 8).join(', ')}${places.length > 8 ? ` and ${places.length - 8} more` : ''}`;
}

/**
 * A JSON file of the tooling's own, read and validated before anything uses it: when it cannot be read or violates its
 * contract, say why (never a value) and exit with 1.
 * @param {string} file  absolute path
 * @param {string} name  its contract
 * @param {string} label  the file as the repository names it
 * @param {string} consequence  what is therefore not done
 * @returns {any}
 */
export function readContracted(file, name, label, consequence) {
  let value;
  try {
    value = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    console.error(`${label} could not be read as JSON; ${consequence}.`);
    process.exit(1);
  }
  refuseUnless(name, value, label, consequence);
  return value;
}

/**
 * A contract the estate declares, by its $id in this repository's catalog (contracts/external/sfx-estate/).
 * @param {string} id
 * @returns {Record<string, unknown>}
 */
export function estateSchema(id) {
  const schema = Object.values(estateSchemas).find((s) => s.$id === id);
  if (!schema) throw new Error(`no estate contract ${id} in contracts/external/sfx-estate/`);
  return structuredClone(/** @type {Record<string, unknown>} */ (schema));
}

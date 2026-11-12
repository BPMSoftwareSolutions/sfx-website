// @ts-check
/**
 * The GCP integration tooling's contracts, enforced at its boundaries (docs/architecture.md section 7). Every JSON
 * input a script reads and every JSON output it writes or sends is validated here, before it is used, written or sent,
 * with the generated, dependency-free validators, so the scripts keep zero dependencies. They are generated beside the
 * tooling (scripts/gcp-integration/generated/, by scripts/contracts/generate.mjs), never into src/: nothing of the GCP
 * tooling ships in the website's image.
 *
 *   generated/gcp-integration.js   this repository's contracts for the tooling (contracts/gcp-integration/):
 *                                  configurations, records, estate inputs, manifests, answers it reads
 *   generated/sfx-estate.js        the contracts the estate declares, as flown (contracts/external/sfx-estate/):
 *                                  plan and apply requests, plan and apply outcomes
 *
 * A contract is named by its file's base name (`bootstrap-step-1-config`), or `sfx-estate/<name>` for one the estate
 * declares. A violation names each rule and its place, never the value: a request may carry a secret.
 */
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
 * A contract the estate declares, by its $id in this repository's catalog (contracts/external/sfx-estate/).
 * @param {string} id
 * @returns {Record<string, unknown>}
 */
export function estateSchema(id) {
  const schema = Object.values(estateSchemas).find((s) => s.$id === id);
  if (!schema) throw new Error(`no estate contract ${id} in contracts/external/sfx-estate/`);
  return structuredClone(/** @type {Record<string, unknown>} */ (schema));
}

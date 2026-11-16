// @ts-check
/**
 * Contracts are the authority; tests only hand data to them.
 *   - assertContract(id, value): the only way tests check a shape.
 *   - exampleOf(ref): the only way tests make a valid instance. It is built from the contract itself
 *     (`examples`, `const`, `enum`, `default`, string bounds), never typed into a test.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CONTRACTS_DIR, createAjv, formatErrors } from '../../scripts/contracts/lib.mjs';

/**
 * Current $id of a contract file, e.g. contractId('page-context.schema.json'). Tests name contracts by
 * FILE, so a version bump (a new $id) never requires touching them.
 * @param {string} file path under contracts/
 */
export function contractId(file) {
  return JSON.parse(fs.readFileSync(path.join(CONTRACTS_DIR, file), 'utf8')).$id;
}

/** @type {ReturnType<typeof createAjv> | null} */
let ajv = null;

export function contractValidator() {
  ajv ??= createAjv();
  return ajv;
}

/**
 * @param {string} schemaId  $id of a schema under contracts/ (a JSON-pointer fragment is allowed)
 * @param {unknown} value
 * @param {string} [label]   what was being validated, for the failure message
 */
export function assertContract(schemaId, value, label = 'value') {
  const validate = contractValidator().getSchema(schemaId);
  assert.ok(validate, `unknown contract ${schemaId}`);
  if (!validate(value)) {
    assert.fail(`${label} violates ${schemaId}:\n${formatErrors(validate.errors)}`);
  }
}

/** @typedef {Record<string, any>} Schema */

/** @param {string} ref @param {string} base @returns {{schema: Schema, base: string}} */
function resolve(ref, base) {
  const url = new URL(ref, base);
  const doc = url.href.replace(/#.*$/, '');
  const root = contractValidator().getSchema(doc)?.schema;
  assert.ok(root && typeof root === 'object', `exampleOf: unknown contract ${doc}`);
  let schema = /** @type {Schema} */ (root);
  for (const part of decodeURIComponent(url.hash.replace(/^#\/?/, '')).split('/').filter(Boolean)) {
    schema = schema[part.replace(/~1/g, '/').replace(/~0/g, '~')];
    assert.ok(schema !== undefined, `exampleOf: ${ref} does not resolve from ${base}`);
  }
  return { schema, base: doc };
}

/**
 * Build a candidate instance: examples, const, enum, default; objects from their (merged $ref) properties;
 * strings at their shortest valid length. Returns undefined when the contract offers no way to build one.
 * @param {Schema} schema @param {string} base @returns {unknown}
 */
function build(schema, base) {
  if (Array.isArray(schema.examples) && schema.examples.length) return structuredClone(schema.examples[0]);
  if ('const' in schema) return schema.const;
  if (Array.isArray(schema.enum)) return schema.enum[0];
  if ('default' in schema) return schema.default;

  /** @type {Record<string, {schema: Schema, base: string}>} */
  const properties = {};
  /** @type {Set<string>} */
  const required = new Set();
  let type = schema.type;
  if (schema.$ref) {
    const target = resolve(schema.$ref, base);
    if (!(target.schema.type === 'object' || target.schema.properties)) return build(target.schema, target.base);
    type ??= 'object';
    for (const [k, v] of Object.entries(target.schema.properties ?? {})) properties[k] = { schema: v, base: target.base };
    for (const r of target.schema.required ?? []) required.add(r);
  }
  for (const [k, v] of Object.entries(schema.properties ?? {})) properties[k] = { schema: v, base };
  for (const r of schema.required ?? []) required.add(r);

  if (type === 'object' || Object.keys(properties).length) {
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const [k, p] of Object.entries(properties)) {
      const v = build(p.schema, p.base);
      if (v !== undefined) out[k] = v;
    }
    Object.defineProperty(out, '__required', { value: required, enumerable: false });
    return out;
  }
  if (type === 'string' && !schema.pattern && !schema.not) return 'x'.repeat(Math.max(1, schema.minLength ?? 1));
  if (type === 'boolean') return true;
  if (type === 'integer' || type === 'number') return schema.minimum ?? 0;
  if (type === 'array') return [];
  return undefined;
}

/**
 * A valid instance of a contract, built from the contract (see build). Optional properties the contract
 * can't currently satisfy (e.g. a field whose allowed values are empty today) are dropped; a REQUIRED one
 * is an error naming where to add `examples`.
 * @param {string} ref  contract $id, optionally with a JSON-pointer fragment (".../v1.json#/$defs/fields")
 * @param {{include?: string[]}} [opts]  optional properties that must be present
 * @returns {Record<string, any>}
 */
export function exampleOf(ref, opts = {}) {
  const { schema, base } = resolve(ref, ref);
  const value = /** @type {Record<string, any>} */ (build(schema, base));
  assert.ok(value && typeof value === 'object', `exampleOf: ${ref} is not an object contract`);
  const required = /** @type {Set<string>} */ (/** @type {any} */ (value).__required ?? new Set());
  const validate = contractValidator().getSchema(ref);
  assert.ok(validate, `exampleOf: unknown contract ${ref}`);
  for (let pass = 0; pass < 20 && !validate(value); pass++) {
    const names = new Set(
      (validate.errors ?? []).map((e) => e.instancePath.split('/')[1] || e.params?.missingProperty || e.params?.unevaluatedProperty || e.params?.additionalProperty).filter(Boolean)
    );
    for (const name of names) {
      assert.ok(!required.has(name) && !(opts.include ?? []).includes(name), `exampleOf: ${ref} can't generate "${name}": add "examples" to that property in the contract\n${formatErrors(validate.errors)}`);
      delete value[name];
    }
    if (!names.size) assert.fail(`exampleOf: ${ref}\n${formatErrors(validate.errors)}`);
  }
  for (const name of opts.include ?? []) assert.ok(name in value, `exampleOf: ${ref} can't generate "${name}": add "examples" to that property in the contract`);
  return { ...value };
}

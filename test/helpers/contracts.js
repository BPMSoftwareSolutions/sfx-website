// @ts-check
/**
 * assertContract(schemaId, value): the only way tests check data shapes.
 * Tests hand observed payloads (PageContext, FormState, saved leads, /healthz bodies, ...) to the
 * validator instead of restating the shape in hand-written assertions.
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
 * @param {string} schemaId  $id of a schema under contracts/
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

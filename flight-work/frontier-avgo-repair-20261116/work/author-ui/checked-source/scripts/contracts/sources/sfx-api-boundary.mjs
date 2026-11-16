// @ts-check
/**
 * Read-only boundary observations. No accepted operation list or assertion lives
 * here: architecture/sfx-api-boundary is independent of the policy being checked.
 * Include OPTIONAL schema properties, not just configured/required operations.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
/** @param {string} file */
const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

/** @param {any} policy @param {'shipped'|'permitted'|'exercised'} scope */
export function surfaceOf(policy, scope) {
  return {
    scope,
    prefix: policy.prefix ?? null,
    operations: Object.fromEntries(Object.entries(policy.operations ?? {}).map(([name, operation]) => {
      const value = /** @type {any} */ (operation);
      return [name, { method: value?.method ?? null, path: value?.path ?? null }];
    })),
  };
}

export const shippedSurface = surfaceOf(read('src/policy/sfx-api.json'), 'shipped');
const schema = read('contracts/policy/sfx-api.schema.json');
const operations = schema.properties?.operations;
export const permittedSurface = {
  ...surfaceOf({
    prefix: schema.properties?.prefix?.const,
    operations: Object.fromEntries(Object.entries(operations?.properties ?? {}).map(([name, definition]) => {
      const value = /** @type {any} */ (definition);
      return [name, { method: value.properties?.method?.const, path: value.properties?.path?.const }];
    })),
  }, 'permitted'),
  schemaClosure: {
    type: operations?.type ?? null,
    additionalProperties: operations?.additionalProperties ?? true,
    patternProperties: operations?.patternProperties ?? {},
  },
};

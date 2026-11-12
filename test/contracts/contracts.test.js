// @ts-check
/**
 * The generic contract suite. Driven entirely by contracts/manifest.json: adding a contract means
 * adding a schema and a manifest entry, never a new test. Nothing here knows any specific shape.
 * Generated files being current (`generate.mjs --check`) and contract versions (`compat.mjs`) are CI steps
 * of their own, not repeated here (docs/testing.md: every check runs once).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DRAFT, ROOT, VERSIONED_ID, createAjv, expandSources, formatErrors, loadManifest, loadSchemaFiles, loadSource, sourceDirectories } from '../../scripts/contracts/lib.mjs';
import { editorTargets } from '../../scripts/contracts/generate.mjs';

const schemas = loadSchemaFiles();
const manifest = loadManifest();
const ajv = createAjv();
const relById = new Map(schemas.filter((s) => !s.generated).map((s) => [s.schema.$id, s.rel]));

// Editor bundles: every content file's "$schema" opens a self-contained copy of its contract, so the
// editor validates fully and offline. These checks are generic over every content file.
for (const target of editorTargets(manifest, relById)) {
  const name = path.relative(ROOT, target.dataFile).split(path.sep).join('/');
  test(`editor: ${name} points at a self-contained bundle of its contract`, () => {
    const data = JSON.parse(fs.readFileSync(target.dataFile, 'utf8'));
    assert.equal(data.$schema, target.pointer, `${name}: "$schema" must be "${target.pointer}"`);
    const bundle = JSON.parse(fs.readFileSync(target.out, 'utf8'));
    const external = JSON.stringify(bundle).match(/"\$ref":"(?!#)[^"]*"/g) ?? [];
    assert.deepEqual(external, [], `${name}: bundle must not reference other documents`);
    // Compiled with NO other schemas registered: proves the bundle stands alone, and that it accepts
    // exactly what the contract accepted for this file.
    const isolated = createAjv({ schemas: false }).compile(bundle);
    assert.ok(isolated(data), `${name} violates its editor bundle:\n${formatErrors(isolated.errors)}`);
  });
}

test('every contract schema compiles in strict mode and declares draft 2020-12', () => {
  for (const s of schemas) {
    assert.equal(s.schema.$schema, DRAFT, `${s.rel}: $schema must be ${DRAFT}`);
    assert.ok(ajv.getSchema(s.schema.$id), `${s.rel}: compiles`);
  }
});

test('authored schemas have a versioned $id; generated schemas are marked generated', () => {
  const ids = new Set();
  for (const s of schemas) {
    assert.ok(!ids.has(s.schema.$id), `${s.rel}: duplicate $id ${s.schema.$id}`);
    ids.add(s.schema.$id);
    if (s.generated) assert.match(String(s.schema.$comment), /^GENERATED/, `${s.rel}: generated schemas carry the generated banner`);
    else assert.match(s.schema.$id, VERSIONED_ID, `${s.rel}: $id must look like https://www.sidefx.io/contracts/<path>/v<N>.json`);
  }
});

test('the manifest satisfies its own contract', () => {
  // The manifest's own contract, whatever its current version.
  const manifestSchemaId = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'manifest.schema.json'), 'utf8')).$id;
  const validate = ajv.getSchema(manifestSchemaId);
  assert.ok(validate);
  assert.ok(validate(manifest), formatErrors(validate.errors));
});

// Tests build their fixtures from contract `examples` (test/helpers/contracts.js exampleOf), so an example
// is part of the contract: it must satisfy the very schema it annotates.
test('every example a contract declares satisfies the schema it annotates', () => {
  /** @type {string[]} */
  const invalid = [];
  /** @param {unknown} node @param {string} id @param {string} pointer */
  const walk = (node, id, pointer) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((n, i) => walk(n, id, `${pointer}/${i}`));
    const schema = /** @type {Record<string, unknown>} */ (node);
    if (Array.isArray(schema.examples)) {
      const validate = ajv.getSchema(`${id}#${pointer}`);
      for (const example of schema.examples) if (!validate?.(example)) invalid.push(`${id}#${pointer}: ${JSON.stringify(example)}`);
    }
    for (const [key, value] of Object.entries(schema)) if (key !== 'examples' && key !== 'enum' && key !== 'const') walk(value, id, `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`);
  };
  for (const s of schemas) if (!s.generated) walk(s.schema, s.schema.$id, '');
  assert.deepEqual(invalid, []);
});

for (const src of expandSources(manifest.sources)) {
  const name = src.file ?? `${src.module}#${src.export}`;
  test(`source ${name} satisfies ${src.schema}`, async () => {
    const validate = ajv.getSchema(src.schema);
    assert.ok(validate, `unknown schema ${src.schema}`);
    const value = await loadSource(src);
    assert.ok(validate(value), `${name} violates ${src.schema}:\n${formatErrors(validate.errors)}`);
  });
}

// Closed directories (manifest v7: those a directory source names, and `closedDirectories`): every source accepts at least
// one file, so its claim is never empty, and every JSON file in the directory is accepted by one of them, so none is
// committed without a contract.
for (const { dir, accepted, unaccepted } of sourceDirectories(manifest.sources, manifest.closedDirectories ?? [])) {
  test(`directory ${dir}: every source accepts a file, and every JSON file has a contract`, () => {
    assert.deepEqual(accepted.filter((a) => a.files === 0).map((a) => `${a.match} (${a.schema})`), [], 'a directory source that accepts no file');
    assert.deepEqual(unaccepted, [], 'JSON files no source of this directory accepts: add a contract and a manifest source for their kind');
  });
}

test('runtime validators and bundles are dependency-free', () => {
  for (const out of [...manifest.validators.map((v) => v.out), ...(manifest.bundles ?? []).map((b) => b.out)]) {
    const code = fs.readFileSync(path.join(ROOT, out), 'utf8');
    assert.doesNotMatch(code, /\brequire\(|^\s*import\s/m, `${out} must not import anything (the production image has no node_modules)`);
  }
});

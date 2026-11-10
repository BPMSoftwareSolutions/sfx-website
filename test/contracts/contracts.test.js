// @ts-check
/**
 * The generic contract suite. Driven entirely by contracts/manifest.json: adding a contract means
 * adding a schema and a manifest entry, never a new test. Nothing here knows any specific shape.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DRAFT, ROOT, VERSIONED_ID, createAjv, formatErrors, loadManifest, loadSchemaFiles, loadSource } from '../../scripts/contracts/lib.mjs';
import { generate, editorTargets } from '../../scripts/contracts/generate.mjs';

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

test('every authored schema is used: by the manifest or by another schema', () => {
  const text = JSON.stringify(manifest) + schemas.map((s) => JSON.stringify(s.schema.$defs ?? {}) + JSON.stringify({ ...s.schema, $id: undefined })).join('');
  for (const s of schemas) {
    if (s.generated || s.rel === 'contracts/manifest.schema.json') continue;
    assert.ok(text.includes(s.schema.$id), `${s.rel} is not referenced anywhere (orphaned contract)`);
  }
});

for (const src of manifest.sources) {
  const name = src.file ?? `${src.module}#${src.export}`;
  test(`source ${name} satisfies ${src.schema}`, async () => {
    const validate = ajv.getSchema(src.schema);
    assert.ok(validate, `unknown schema ${src.schema}`);
    const value = await loadSource(src);
    assert.ok(validate(value), `${name} violates ${src.schema}:\n${formatErrors(validate.errors)}`);
  });
}

test('generated contract files are up to date', async () => {
  const { stale } = await generate({ check: true });
  assert.deepEqual(stale, [], 'run: node scripts/contracts/generate.mjs');
});

test('runtime validators and bundles are dependency-free', () => {
  for (const out of [...manifest.validators.map((v) => v.out), ...(manifest.bundles ?? []).map((b) => b.out)]) {
    const code = fs.readFileSync(path.join(ROOT, out), 'utf8');
    assert.doesNotMatch(code, /\brequire\(|^\s*import\s/m, `${out} must not import anything (the production image has no node_modules)`);
  }
});

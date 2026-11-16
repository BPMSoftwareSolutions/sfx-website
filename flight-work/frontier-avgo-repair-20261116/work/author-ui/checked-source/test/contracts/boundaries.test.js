// @ts-check
/**
 * The boundary registry (contracts/boundaries.json) is the meta-contract that the architecture
 * principles apply to EVERYTHING: every boundary names its contracts and how each is enforced.
 * This suite proves both directions, generically:
 *   - every listed contract exists and is enforced exactly the way the registry claims;
 *   - every contract the manifest enforces belongs to some boundary (nothing enforced in a vacuum,
 *     no boundary silently missing from the registry);
 *   - every authored schema is registered or reachable by $ref from a registered one (no orphan
 *     contracts: a schema nothing enforces doesn't count).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, createAjv, loadManifest, loadSchemaFiles } from '../../scripts/contracts/lib.mjs';
import { editorTargets, runtimeDataSources } from '../../scripts/contracts/generate.mjs';

const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'boundaries.json'), 'utf8'));
const manifest = loadManifest();
const schemas = loadSchemaFiles();
const ajv = createAjv();
const authored = schemas.filter((s) => !s.generated);
const relById = new Map(authored.map((s) => [s.schema.$id, s.rel]));

/**
 * Schema ids compiled into bundles (every schema file in a bundle's directory) whose output matches `out`: the server's
 * bundles are generated into src/generated/, a repository tool's into scripts/<tool>/generated/ (registry v4).
 * @param {RegExp} out
 */
const bundledInto = (out) =>
  new Set(
    (manifest.bundles ?? [])
      .filter((b) => out.test(b.out))
      .flatMap((b) => authored.filter((s) => s.rel.startsWith(`${b.from.dir}/`) && s.rel.endsWith(b.from.suffix)).map((s) => s.schema.$id))
  );
const serverBundled = bundledInto(/^src\/generated\//);
const toolBundled = bundledInto(/^scripts\/[a-z0-9-]+\/generated\//);
const bundled = new Set([...serverBundled, ...toolBundled]);
const runtimeData = new Set([...runtimeDataSources(manifest).values()].flat());
const sourced = new Set(manifest.sources.map((s) => s.schema));
const observed = new Set((manifest.observed ?? []).map((o) => o.schema));
const editor = new Set(editorTargets(manifest, relById).map((t) => t.schemaId));
const manifestSchemaId = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'manifest.schema.json'), 'utf8')).$id;

/** @type {Record<string, (id: string) => boolean>} */
const proves = {
  'runtime-validator': (id) => manifest.validators.some((v) => v.schema === id) || serverBundled.has(id),
  'tool-validator': (id) => toolBundled.has(id),
  'runtime-data': (id) => runtimeData.has(id),
  'manifest-source': (id) => sourced.has(id),
  observed: (id) => observed.has(id),
  'editor-bundle': (id) => editor.has(id),
  suite: (id) => id === manifestSchemaId,
};

const listed = registry.boundaries.flatMap((/** @type {any} */ b) => b.contracts.map((/** @type {any} */ c) => ({ boundary: b.id, ...c })));

test('every contract the registry lists exists', () => {
  const missing = listed.filter((c) => !ajv.getSchema(c.schema)).map((c) => `${c.boundary}: ${c.schema}`);
  assert.deepEqual(missing, [], 'contracts named by contracts/boundaries.json that do not exist');
});

test('every contract is enforced the way the registry claims', () => {
  const unproven = [];
  for (const c of listed) {
    if (!ajv.getSchema(c.schema)) continue; // reported by the existence test
    for (const how of c.enforcedBy) if (!proves[how](c.schema)) unproven.push(`${c.boundary}: ${c.schema} is not enforced by ${how}`);
  }
  assert.deepEqual(unproven, []);
});

test('every authored contract is registered, or referenced by a registered contract (no orphan schemas)', () => {
  // Walk generated schemas too: block and feature contracts are reached through the generated dispatches.
  const byId = new Map(schemas.map((s) => [s.schema.$id, s.schema]));
  /** @param {unknown} node @param {string} base @param {Set<string>} out */
  const refs = (node, base, out) => {
    if (Array.isArray(node)) for (const n of node) refs(n, base, out);
    else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (k === '$ref' && typeof v === 'string' && !v.startsWith('#')) out.add(new URL(v, base).href.replace(/#.*$/, ''));
        else refs(v, base, out);
      }
    }
    return out;
  };
  const reached = new Set(listed.map((c) => c.schema));
  const queue = [...reached];
  while (queue.length) {
    const id = /** @type {string} */ (queue.shift());
    const schema = byId.get(id);
    if (!schema) continue;
    for (const r of refs(schema, id, new Set())) if (!reached.has(r)) { reached.add(r); queue.push(r); }
  }
  const orphans = authored.filter((s) => !reached.has(s.schema.$id)).map((s) => s.rel).sort();
  assert.deepEqual(orphans, [], 'a contract nothing enforces does not count: register it in contracts/boundaries.json or reference it');
});

test('every contract the manifest enforces belongs to a boundary in the registry', () => {
  const inRegistry = new Set(listed.map((c) => c.schema));
  const enforced = new Set([...sourced, ...observed, ...manifest.validators.map((v) => v.schema), ...bundled, manifestSchemaId]);
  const unregistered = [...enforced].filter((id) => !inRegistry.has(id)).sort();
  assert.deepEqual(unregistered, [], 'add each to the boundary it governs in contracts/boundaries.json');
});

// @ts-check
/**
 * Self-test of the schema version gate (scripts/contracts/compat.mjs) on synthetic schema sets.
 * No git, no files: compareSchemaSets() is pure. Not part of npm test: CI runs it only when scripts/contracts/
 * changes (docs/testing.md, tool self-tests).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { compareSchemaSets, stripAnnotations } from './compat.mjs';

const BASE = 'https://www.sidefx.io/contracts/';
const FILE = 'contracts/content/thing.schema.json';

/** @param {Record<string, unknown>} body @param {number} [version] @param {string} [name] */
const schema = (body, version = 1, name = 'content/thing') => ({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${BASE}${name}/v${version}.json`,
  ...body,
});

const original = schema({
  title: 'Thing',
  description: 'A thing.',
  $comment: 'Authored by hand.',
  type: 'object',
  additionalProperties: false,
  required: ['slug'],
  properties: {
    slug: { type: 'string', maxLength: 80, description: 'URL-safe id', examples: ['a-b'] },
    kind: { enum: ['a', 'b'] },
    title: { type: 'string', title: 'Title field' },
  },
});

/** @param {unknown} head @param {unknown} [base] @param {string} [file] */
const gate = (head, base = original, file = FILE) => compareSchemaSets({ [file]: base }, { [file]: head });

/** @param {(s: any) => void} mutate */
const changed = (mutate) => {
  const copy = structuredClone(original);
  mutate(copy);
  return copy;
};

test('an unchanged schema passes', () => {
  assert.deepEqual(gate(structuredClone(original)), []);
});

test('annotation-only changes need no new version', () => {
  const head = changed((s) => {
    s.title = 'Renamed thing';
    s.description = 'Different words.';
    s.$comment = 'New comment.';
    s.properties.slug.description = 'Changed';
    s.properties.slug.examples = ['x'];
    s.properties.title.title = 'Different annotation';
  });
  assert.deepEqual(gate(head), []);
});

test('key order is not a change', () => {
  const reordered = Object.fromEntries(Object.entries(structuredClone(original)).reverse());
  assert.deepEqual(gate(reordered), []);
});

/** @type {[string, (s: any) => void, RegExp][]} */
const SEMANTIC_CHANGES = [
  ['maxLength', (s) => { s.properties.slug.maxLength = 60; }, /\/properties\/slug\/maxLength: 80 -> 60/],
  ['enum', (s) => { s.properties.kind.enum = ['a', 'b', 'c']; }, /\/properties\/kind\/enum\/2: \(absent\) -> "c"/],
  ['required', (s) => { s.required.push('kind'); }, /\/required\/1: \(absent\) -> "kind"/],
  ['const', (s) => { s.properties.kind = { const: 'a' }; }, /\/properties\/kind\/const: \(absent\) -> "a"/],
  ['additionalProperties', (s) => { s.additionalProperties = true; }, /\/additionalProperties: false -> true/],
  ['default (semantic for us)', (s) => { s.properties.slug.default = 'x'; }, /\/properties\/slug\/default/],
  ['custom keywords', (s) => { s['x-uniqueBy'] = 'slug'; }, /\/x-uniqueBy: \(absent\) -> "slug"/],
];

for (const [name, mutate, expected] of SEMANTIC_CHANGES) {
  test(`changing ${name} without a new version is a violation`, () => {
    const violations = gate(changed(mutate));
    assert.equal(violations.length, 1);
    assert.equal(violations[0].kind, 'changed-without-bump');
    assert.equal(violations[0].file, FILE);
    assert.match(violations[0].detail, expected);
  });
}

test('properties literally named "title" or "description" are data, not annotations', () => {
  assert.deepEqual(stripAnnotations({ properties: { title: { type: 'string', title: 'T' }, description: { type: 'string' } } }), {
    properties: { title: { type: 'string' }, description: { type: 'string' } },
  });
  const renamed = changed((s) => {
    delete s.properties.title;
    s.properties.description = { type: 'string' };
  });
  assert.equal(gate(renamed).length, 1, 'renaming the "title" property is a contract change');
  const retyped = changed((s) => (s.properties.title.type = 'number'));
  assert.match(gate(retyped)[0].detail, /\/properties\/title\/type: "string" -> "number"/);
});

test('nested schemas are walked: items, allOf, $defs, if/then', () => {
  const nested = schema({
    type: 'array',
    items: { $ref: '#/$defs/entry', description: 'an entry' },
    $defs: { entry: { type: 'object', title: 'Entry', properties: { n: { type: 'number', maximum: 10 } } } },
    allOf: [{ if: { properties: { n: { const: 1 } } }, then: { required: ['n'], $comment: 'one' } }],
  });
  const annotated = structuredClone(nested);
  annotated.items.description = 'changed';
  annotated.$defs.entry.title = 'Changed';
  annotated.allOf[0].then.$comment = 'changed';
  assert.deepEqual(gate(annotated, nested), []);

  const deeper = structuredClone(nested);
  deeper.$defs.entry.properties.n.maximum = 5;
  assert.match(gate(deeper, nested)[0].detail, /\/\$defs\/entry\/properties\/n\/maximum: 10 -> 5/);

  const inThen = structuredClone(nested);
  inThen.allOf[0].then.required = ['n', 'm'];
  assert.match(gate(inThen, nested)[0].detail, /\/allOf\/0\/then\/required\/1/);
});

test('a semantic change with a version bump passes', () => {
  const bumped = changed((s) => {
    s.$id = `${BASE}content/thing/v2.json`;
    s.properties.slug.maxLength = 60;
  });
  assert.deepEqual(gate(bumped), []);
});

test('keeping the file but renaming the $id path is a violation', () => {
  const renamed = changed((s) => (s.$id = `${BASE}content/other/v1.json`));
  const [v] = gate(renamed);
  assert.equal(v.kind, 'bad-version-move');
  assert.match(v.detail, /only a version bump/);
});

test('versions only go up', () => {
  const base = schema({ type: 'string' }, 3);
  const lower = schema({ type: 'string' }, 2);
  const [v] = gate(lower, base);
  assert.equal(v.kind, 'bad-version-move');
  assert.match(v.detail, /v3 to v2/);
});

test('new and deleted contracts are fine', () => {
  const added = schema({ type: 'string' }, 1, 'content/new');
  assert.deepEqual(compareSchemaSets({ [FILE]: original }, { [FILE]: original, 'contracts/content/new.schema.json': added }), []);
  assert.deepEqual(compareSchemaSets({ [FILE]: original, 'contracts/content/new.schema.json': added }, { [FILE]: original }), []);
});

test('a contract that moves files is still compared by $id', () => {
  const moved = changed((s) => (s.properties.slug.maxLength = 1));
  const violations = compareSchemaSets({ [FILE]: original }, { 'contracts/content/moved.schema.json': moved });
  assert.equal(violations.length, 1);
  assert.equal(violations[0].file, 'contracts/content/moved.schema.json');
});

test('generated and editor-bundle schemas are exempt', () => {
  const genBase = { $id: `${BASE}generated/route-paths.json`, enum: ['/a'] };
  const genHead = { $id: `${BASE}generated/route-paths.json`, enum: ['/a', '/b'] };
  const edBase = schema({ type: 'string' });
  const edHead = schema({ type: 'number' });
  assert.deepEqual(
    compareSchemaSets(
      { 'contracts/generated/route-paths.json': genBase, 'contracts/editor/content/thing.schema.json': edBase },
      { 'contracts/generated/route-paths.json': genHead, 'contracts/editor/content/thing.schema.json': edHead }
    ),
    []
  );
});

test('Windows path separators are normalized', () => {
  const head = changed((s) => (s.properties.slug.maxLength = 1));
  const [v] = compareSchemaSets({ 'contracts\\content\\thing.schema.json': original }, { 'contracts\\content\\thing.schema.json': head });
  assert.equal(v.file, FILE);
});

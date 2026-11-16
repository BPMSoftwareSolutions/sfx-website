// @ts-check
/**
 * Builds the validation qualification corpus: the case documents test/fixtures/authoring-cases/vf-*.json and the corpus
 * manifest test/fixtures/authoring-validation-corpus.json (contract workbench/authoring/validation-corpus).
 *
 *   node scripts/authoring/import-validation-suite.mjs <path to a JSON-Schema-Test-Suite checkout>
 *
 * The checkout must be at the commit the evaluation profile pins (src/policy/authoring-evaluation.json corpus.commit):
 * the script reads it with git and refuses any other. A suite test group becomes one case document whose declared input
 * schema is the group's schema exactly as the suite writes it, whose proof cases are the group's tests whose instance is
 * an object (the authoring document's proof inputs are objects, workbench/authoring-defs case), and whose expectation is
 * the suite's own verdict, with the suite's commit, file, group and test as its provenance. A group applies when its
 * compatibility range includes Draft 2020-12 and its schema is an object (a declared contract is). Format and content
 * files, the legacy files and the optional and proposal directories are not read: the profile treats format and content
 * as annotations. A group whose schema refers to a resource the schema does not hold needs a fetch the profile forbids
 * (references.fetch, unresolved invalid): its case expects the schema state invalid, justified by the profile, not by the
 * suite. The hand-written cases below (vendor extensions, earlier-draft keywords, annotations, malformed schemas, another
 * dialect) carry a section of the specification as provenance. This script only writes data: the expectations are the
 * suite's and the specification's, never an implementation's output.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CASES = path.join(ROOT, 'test/fixtures/authoring-cases');
const profile = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/authoring-evaluation.json'), 'utf8'));
const checkout = process.argv[2];
if (!checkout) throw new Error('usage: node scripts/authoring/import-validation-suite.mjs <JSON-Schema-Test-Suite checkout>');
const head = execFileSync('git', ['-C', checkout, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (head !== profile.corpus.commit) throw new Error(`the checkout is at ${head}, the evaluation profile pins ${profile.corpus.commit}`);

const CORE = 'draft-bhutton-json-schema-01';
const VALIDATION = 'draft-bhutton-json-schema-validation-01';
const dialectToken = Number(profile.corpus.dialect);
const applies = (/** @type {string | undefined} */ range) =>
  !range || range.split(',').every((raw) => {
    const token = raw.trim();
    if (token.startsWith('<=')) return dialectToken <= Number(token.slice(2));
    if (token.startsWith('=')) return dialectToken === Number(token.slice(1));
    return dialectToken >= Number(token);
  });
const isObject = (/** @type {unknown} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Whether a schema refers to a resource it does not hold (its own $id values, resolved, are what it holds). @param {unknown} schema */
function refersOutside(schema) {
  const held = new Set(['json-schema:///x']);
  /** @type {[string, string][]} */
  const refs = [];
  const walk = (/** @type {any} */ s, /** @type {string} */ base) => {
    if (s === null || typeof s !== 'object') return;
    if (Array.isArray(s)) return s.forEach((x) => walk(x, base));
    let b = base;
    if (typeof s.$id === 'string') {
      try {
        b = new URL(s.$id, base).href.split('#')[0];
        held.add(b);
      } catch { /* an $id that is no URI is the evaluator's to refuse */ }
    }
    for (const k of ['$ref', '$dynamicRef']) if (typeof s[k] === 'string') refs.push([s[k], b]);
    for (const [k, v] of Object.entries(s)) if (k !== 'enum' && k !== 'const') walk(v, b);
  };
  walk(schema, 'json-schema:///x');
  return refs.some(([r, b]) => {
    try {
      return !held.has(new URL(r, b).href.split('#')[0]);
    } catch {
      return true;
    }
  });
}

const template = JSON.parse(fs.readFileSync(path.join(CASES, 'standard-schema-vocabulary.json'), 'utf8')).submit.json;
delete template.proof;
delete template.contracts.input;

/** @param {string} text */
const label = (text) => text.replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);

/**
 * @param {{caseId: string, subject: string, description: string, schema: any, proofs: {name: string, input: any, valid?: boolean, provenance?: any}[], expectSchema?: string, schemaProvenance?: any}} c
 */
function build(c) {
  const doc = structuredClone(template);
  doc.feature.capabilityId = c.caseId;
  doc.contracts.input = { contractId: `${c.caseId}-request.v1`, schema: c.schema };
  doc.contracts.output.contractId = `${c.caseId}-outcome.v1`;
  doc.proof = { cases: c.proofs.map((p) => ({ name: p.name, input: p.input })) };
  const expect = /** @type {any} */ ({ import: 'stored' });
  const verdicts = c.proofs.filter((p) => p.valid !== undefined);
  if (verdicts.length) expect.cases = Object.fromEntries(verdicts.map((p) => [p.name, p.valid ? 'valid' : 'invalid']));
  if (c.expectSchema) expect.schema = c.expectSchema;
  if (verdicts.length || c.expectSchema) {
    expect.provenance = {};
    if (c.expectSchema) expect.provenance.schema = c.schemaProvenance;
    if (verdicts.length) expect.provenance.cases = Object.fromEntries(verdicts.map((p) => [p.name, p.provenance]));
  }
  return { caseId: c.caseId, corpora: [profile.corpus.name], subject: c.subject.slice(0, 200), description: c.description.slice(0, 1000), submit: { json: doc }, expect, checks: [] };
}

/** @type {{caseId: string, proofs: string[]}[]} */
const manifest = [];
/** @param {any} caseDoc */
function emit(caseDoc) {
  fs.writeFileSync(path.join(CASES, `${caseDoc.caseId}.json`), `${JSON.stringify(caseDoc, null, 2)}\n`);
  manifest.push({ caseId: caseDoc.caseId, proofs: caseDoc.submit.json.proof.cases.map((/** @type {any} */ p) => p.name) });
}

for (const f of fs.readdirSync(CASES)) if (/^vf-/.test(f)) fs.rmSync(path.join(CASES, f));

// ------------------------------------------------------------------ the pinned corpus
const dir = path.join(checkout, 'validation/tests');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !f.startsWith('format') && !f.includes('legacy') && !['content.json', 'vocabulary.json', 'disallow.json', 'extends.json'].includes(f)).sort();
let groups = 0;
let outside = 0;
for (const file of files) {
  const doc = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  let n = 0;
  for (const group of doc.tests) {
    if (!applies(group.compatibility)) continue;
    n += 1;
    if (!isObject(group.schema)) continue;
    const objects = group.tests.filter((/** @type {any} */ t) => isObject(t.data));
    if (!objects.length) continue;
    const away = refersOutside(group.schema);
    if (away) outside += 1;
    const base = file.replace(/\.json$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const caseId = `vf-suite-${base}-${String(n).padStart(3, '0')}`;
    emit(
      build({
        caseId,
        subject: `${file.replace(/\.json$/, '')}: ${group.description}`,
        description: `JSON-Schema-Test-Suite ${profile.corpus.commit.slice(0, 12)}, validation/tests/${file}, "${group.description}": the group's schema as the suite writes it, with the suite's verdict for each of its object instances.`,
        schema: group.schema,
        expectSchema: away ? 'invalid' : undefined,
        schemaProvenance: away ? { kind: 'profile', pointer: '/references/unresolved' } : undefined,
        proofs: objects.map((/** @type {any} */ t, /** @type {number} */ i) => ({
          name: `${String(i + 1).padStart(2, '0')} ${label(t.description)}`.trim(),
          input: t.data,
          valid: away ? undefined : t.valid,
          provenance: away ? undefined : { kind: 'suite', commit: profile.corpus.commit, file, group: group.description, test: t.description },
        })),
      })
    );
    groups += 1;
  }
}

// ------------------------------------------------------------------ the specification's own cases
const spec = (/** @type {string} */ document, /** @type {string} */ section, /** @type {string} */ note) => ({ kind: 'specification', document, section, note });
/** @type {{id: string, subject: string, description: string, schema: any, expectSchema?: string, schemaProvenance?: any, tests: [string, any, boolean | undefined, any][]}[]} */
const adversarial = [
  {
    id: 'vendor-nullable', subject: 'vendor extension nullable', description: 'nullable is not a Draft 2020-12 keyword: it is an unknown keyword, an annotation. A string that may be null is not declared by it.',
    schema: { type: 'object', properties: { a: { type: 'string', nullable: true } } },
    tests: [
      ['null under a string with nullable', { a: null }, false, spec(VALIDATION, '6.1.1', 'type string refuses null; an unknown keyword (Core 6.5) adds nothing')],
      ['a string', { a: 'x' }, true, spec(VALIDATION, '6.1.1', 'type string accepts a string')],
    ],
  },
  {
    id: 'vendor-async', subject: 'vendor extension $async', description: '$async is not a Draft 2020-12 keyword: an annotation. The schema is evaluated as any other.',
    schema: { $async: true, type: 'object', properties: { a: { type: 'string' } } },
    tests: [
      ['a string', { a: 'x' }, true, spec(CORE, '6.5', '$async is an unknown keyword, an annotation')],
      ['a number', { a: 1 }, false, spec(VALIDATION, '6.1.1', 'type string refuses a number')],
    ],
  },
  {
    id: 'earlier-dependencies', subject: 'earlier-draft dependencies', description: 'dependencies was replaced by dependentRequired and dependentSchemas: in Draft 2020-12 it is an annotation (the meta-schema keeps only its value shape).',
    schema: { type: 'object', dependencies: { a: ['b'] } },
    tests: [
      ['a without b', { a: 1 }, true, spec(CORE, '6.5', 'dependencies is not in the Draft 2020-12 vocabularies: an unknown keyword, an annotation')],
      ['neither', {}, true, spec(CORE, '6.5', 'an annotation asserts nothing')],
    ],
  },
  {
    id: 'earlier-additionalitems', subject: 'earlier-draft additionalItems', description: 'additionalItems was replaced by items beside prefixItems: in Draft 2020-12 it is an annotation.',
    schema: { type: 'object', properties: { l: { prefixItems: [{ type: 'string' }], additionalItems: false } } },
    tests: [
      ['a second item', { l: ['a', 'b'] }, true, spec(CORE, '6.5', 'additionalItems is an unknown keyword, an annotation')],
      ['a first item that is no string', { l: [1] }, false, spec(CORE, '10.3.1.1', 'prefixItems applies its subschema to the first item')],
    ],
  },
  {
    id: 'earlier-recursive', subject: 'earlier-draft $recursiveAnchor and $recursiveRef', description: '$recursiveAnchor and $recursiveRef belong to Draft 2019-09: in Draft 2020-12 they are annotations.',
    schema: { $recursiveAnchor: true, type: 'object', properties: { a: { $recursiveRef: '#', type: 'object' } } },
    tests: [
      ['an object under a', { a: { a: 1 } }, true, spec(CORE, '6.5', '$recursiveRef is an unknown keyword, an annotation: only type object applies')],
      ['a non-object under a', { a: 1 }, false, spec(VALIDATION, '6.1.1', 'type object refuses a number')],
    ],
  },
  {
    id: 'earlier-id', subject: 'earlier-draft id', description: 'id was renamed $id: in Draft 2020-12 it is an annotation and identifies nothing.',
    schema: { id: 'urn:example:request', type: 'object', properties: { a: { type: 'integer' } } },
    tests: [
      ['an integer', { a: 1 }, true, spec(CORE, '6.5', 'id is an unknown keyword, an annotation')],
      ['a string', { a: 'x' }, false, spec(VALIDATION, '6.1.1', 'type integer refuses a string')],
    ],
  },
  {
    id: 'format-annotation', subject: 'format is an annotation', description: 'Under the format-annotation vocabulary format is never asserted: a string that is no e-mail address and no date-time is valid.',
    schema: { type: 'object', properties: { e: { type: 'string', format: 'email' }, d: { type: 'string', format: 'date-time' } } },
    tests: [
      ['strings that are neither', { e: 'not an address', d: 'not a time' }, true, spec(VALIDATION, '7.2.1', 'format-annotation: format produces an annotation and asserts nothing')],
      ['a number for a string format', { e: 1 }, false, spec(VALIDATION, '6.1.1', 'type string refuses a number')],
    ],
  },
  {
    id: 'content-annotation', subject: 'content keywords are annotations', description: 'contentEncoding, contentMediaType and contentSchema are annotations: a string that is not base64 JSON is valid.',
    schema: { type: 'object', properties: { c: { type: 'string', contentEncoding: 'base64', contentMediaType: 'application/json', contentSchema: { type: 'integer' } } } },
    tests: [
      ['a string that is not base64', { c: '@@@' }, true, spec(VALIDATION, '8.2', 'content keywords are annotations; implementations MAY but need not assert them, and this profile does not')],
      ['a number', { c: 1 }, false, spec(VALIDATION, '6.1.1', 'type string refuses a number')],
    ],
  },
  {
    id: 'meta-data-annotations', subject: 'meta-data keywords are annotations', description: 'title, description, default, examples, deprecated, readOnly and writeOnly assert nothing: a default that violates the schema does not make the schema refuse an instance.',
    schema: { type: 'object', properties: { a: { type: 'string', title: 't', description: 'd', default: 5, examples: [1], deprecated: true, readOnly: true, writeOnly: true } } },
    tests: [
      ['a string', { a: 'x' }, true, spec(VALIDATION, '9', 'meta-data keywords produce annotations only')],
      ['a number', { a: 1 }, false, spec(VALIDATION, '6.1.1', 'type string refuses a number')],
    ],
  },
  {
    id: 'boolean-subschemas', subject: 'boolean subschemas', description: 'true accepts every instance and false refuses every instance wherever a subschema may stand.',
    schema: { type: 'object', properties: { a: true, b: false } },
    tests: [
      ['a member under true', { a: 1 }, true, spec(CORE, '4.3.2', 'the boolean schema true always passes')],
      ['a member under false', { b: 1 }, false, spec(CORE, '4.3.2', 'the boolean schema false always fails')],
      ['neither member', {}, true, spec(CORE, '10.3.2.1', 'properties applies only to members present')],
    ],
  },
  {
    id: 'multipleof-exact', subject: 'multipleOf is exact', description: 'multipleOf holds when division by the keyword value gives an integer: 0.07 is a multiple of 0.01 (seven times) whatever binary floating point makes of the quotient.',
    schema: { type: 'object', properties: { n: { type: 'number', multipleOf: 0.01 } } },
    tests: [
      ['0.07', { n: 0.07 }, true, spec(VALIDATION, '6.2.1', 'the value is valid when division by the keyword value results in an integer')],
      ['0.075', { n: 0.075 }, false, spec(VALIDATION, '6.2.1', '7.5 is not an integer')],
    ],
  },
  {
    id: 'unknown-keyword-value', subject: 'an unknown keyword holds no schema', description: 'The value of an unknown keyword is data: nothing in it is a schema, a keyword or an identifier.',
    schema: { type: 'object', unknownThing: { type: 5, $ref: '#/nowhere', $id: 'urn:x:y' }, properties: { a: { type: 'string' } } },
    tests: [
      ['a string', { a: 'x' }, true, spec(CORE, '6.5', 'an unknown keyword is an annotation; its value is not interpreted')],
      ['a number', { a: 1 }, false, spec(VALIDATION, '6.1.1', 'type string refuses a number')],
    ],
  },
  {
    id: 'reference-outside', subject: 'a reference outside the document', description: 'A reference to a resource the schema does not hold is never fetched: the schema is invalid.',
    schema: { type: 'object', properties: { a: { $ref: 'https://example.test/schemas/other.json' } } },
    expectSchema: 'invalid', schemaProvenance: { kind: 'profile', pointer: '/references/unresolved' },
    tests: [['any object', { a: 1 }, undefined, undefined]],
  },
  {
    id: 'reference-pointer-missing', subject: 'a pointer reference to nothing', description: 'A JSON pointer reference that points to no schema of the document is invalid.',
    schema: { type: 'object', properties: { a: { $ref: '#/$defs/missing' } } },
    expectSchema: 'invalid', schemaProvenance: { kind: 'profile', pointer: '/references/unresolved' },
    tests: [['any object', { a: 1 }, undefined, undefined]],
  },
  {
    id: 'dialect-other', subject: 'another dialect', description: 'A schema that names another dialect than the profile is unsupported: it is not evaluated as Draft 2020-12.',
    schema: { $schema: 'http://json-schema.org/draft-07/schema#', type: 'object', properties: { a: { type: 'string' } } },
    expectSchema: 'unsupported', schemaProvenance: spec(CORE, '8.1.1', '$schema names the dialect; an implementation that does not support it must not evaluate the schema as another'),
    tests: [['any object', { a: 1 }, undefined, undefined]],
  },
  {
    id: 'malformed-type', subject: 'malformed type value', description: 'The value of type is a type name or an array of them: 5 is neither, so the schema is not a valid Draft 2020-12 schema.',
    schema: { type: 'object', properties: { a: { type: 5 } } },
    expectSchema: 'invalid', schemaProvenance: spec(VALIDATION, '6.1.1', 'the value of type MUST be either a string or an array of strings'),
    tests: [['any object', { a: 1 }, undefined, undefined]],
  },
  {
    id: 'malformed-required-duplicate', subject: 'required with a duplicate', description: 'The elements of required must be unique.',
    schema: { type: 'object', required: ['a', 'a'] },
    expectSchema: 'invalid', schemaProvenance: spec(VALIDATION, '6.5.3', 'elements of the required array MUST be unique'),
    tests: [['any object', { a: 1 }, undefined, undefined]],
  },
  {
    id: 'malformed-unreached-defs', subject: 'malformed keyword under an unreferenced $defs', description: 'A schema is valid only when every subschema is, reached by evaluation or not.',
    schema: { type: 'object', $defs: { never: { minLength: -1 } } },
    expectSchema: 'invalid', schemaProvenance: spec(CORE, '8.1.1', 'a schema must be valid against its dialect meta-schema throughout; minLength is a non-negative integer (Validation 6.3.2)'),
    tests: [['any object', { a: 1 }, undefined, undefined]],
  },
  {
    id: 'malformed-pattern', subject: 'a pattern that is no regular expression', description: 'pattern must be a regular expression (ECMA-262): an unclosed group is not.',
    schema: { type: 'object', properties: { a: { type: 'string', pattern: '(' } } },
    expectSchema: 'invalid', schemaProvenance: spec(VALIDATION, '6.3.3', 'the value of pattern SHOULD be a valid regular expression according to the ECMA-262 regular expression dialect'),
    tests: [['any object', { a: 'x' }, undefined, undefined]],
  },
];
for (const a of adversarial) {
  emit(
    build({
      caseId: `vf-spec-${a.id}`, subject: `Qualification case: ${a.subject}`, description: a.description, schema: a.schema, expectSchema: a.expectSchema, schemaProvenance: a.schemaProvenance,
      proofs: a.tests.map(([name, input, valid, provenance], i) => ({ name: `${String(i + 1).padStart(2, '0')} ${label(name)}`, input, valid, provenance })),
    })
  );
}

manifest.sort((a, b) => (a.caseId < b.caseId ? -1 : a.caseId > b.caseId ? 1 : 0));
fs.writeFileSync(
  path.join(ROOT, 'test/fixtures/authoring-validation-corpus.json'),
  `${JSON.stringify({ id: profile.corpus.name, corpus: { name: profile.corpus.name, commit: profile.corpus.commit }, cases: manifest }, null, 2)}\n`
);
console.log(`${groups} suite groups (${outside} refer outside their document), ${adversarial.length} specification cases, ${manifest.length} required cases`);

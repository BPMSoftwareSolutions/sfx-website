#!/usr/bin/env node
// @ts-check
/**
 * Offline, deterministic builder for incident operations' query capabilities (docs/incident-operations-plan.md 3.5,
 * 7.6, section 11 U19 to U21): read-service-conditions, list-incidents, read-incident, list-rehearsals, read-rehearsal
 * and read-run-advisory; and the program board's decision query read-program-decision (track PA, docs/consumer-stability-
 * audit.md F02: the latest program-decision.v1 the estate retained about the caller's progression through a program, its
 * own family's words and promise ids). Each is declared from DSL over three ports: a transformation that composes the request of the
 * estate's own reader (sql-database-reader, on the DATA_SOURCE sfx-identity-database, with one statement of sql/), the
 * reader invoked by its declared PROVIDER (generic-capability-invocation.v1), and a transformation that returns the
 * reader's value. The statements read the caller's retained runs' outcomes in the run evidence store and write nothing.
 * Nothing is sent and nothing is read from the estate here: every file written is the exact input of one capability call
 * the owner makes through the installed CLI (`sfx-api capability observe <capability> --input @<file> --json`), in the
 * order manifest.json lists, one flight per capability, each approved by the owner at its own plan digest.
 *
 *   node queries.mjs check
 *       The reader's declared input still digests to the value read from the estate; every declared text uses only
 *       keywords the estate's validator enforces (FE7); each prepare request holds to the reader's input contract and
 *       each first call to its capability's input contract; the committed DSL sources and manifest.json are exactly
 *       what this file builds from wiring.json, sql/ and the catalog.
 *   node queries.mjs sources
 *       Writes the DSL sources and manifest.json (the declarations by digest, each flight's plan digest and effects, and
 *       the order of calls): what the owner approves.
 *   node queries.mjs build <out dir>
 *       Writes every call file manifest.json lists (compile checks, then each flight's seven calls), after check holds.
 *   node queries.mjs readback <capabilityId> <saved outcome json>
 *       7.6's closing check: the outcome a first call answered (as `--json` printed it, or a fly run's output holding
 *       it) satisfies the capability's outcome contract as flown, its records each their own record contract.
 *
 * Contracts (../contracts.mjs): wiring.json is gcp-integration/query-wiring and limits.json gcp-integration/limits,
 * validated before anything else is read; every capability input is gcp-integration/estate-call (v2), every flight's
 * promise and plan gcp-integration/flight-promise and flight-plan (v2), manifest.json gcp-integration/query-build-manifest,
 * each validated before anything is written; the estate's contracts are read from this repository's catalog by $id
 * (contracts/external/sfx-estate/). The declared text of a contract is its schema without $schema, $id and annotations,
 * with every $ref inlined and each record contract named by its identity ({type object, contractId const}): the estate
 * checks that a record names its contract, and the record's own laws are enforced where it is written and again at the
 * read-back (FE7: whether a $ref resolves in the estate is not shown, so the declared text carries none).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { contractId, estateSchema, violations } from '../contracts.mjs';
import { readLimits } from '../config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const at = (/** @type {string} */ f) => (path.isAbsolute(f) ? f : path.join(HERE, f));
const read = (/** @type {string} */ f) => fs.readFileSync(at(f), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
/** @param {string} m @returns {never} */
const fail = (m) => { console.error(`FAILED: ${m}`); process.exit(1); };
/** The value, when it satisfies the named contract; otherwise the build fails, naming each rule broken (never a value). @template T @param {string} name @param {T} value @param {string} label @returns {T} */
const holds = (name, value, label) => {
  const broken = violations(name, value);
  if (broken.length) fail(`${label} violates ${contractId(name)}:\n  ${broken.join('\n  ')}`);
  return value;
};
const sha = (/** @type {string} */ s) => crypto.createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');

const wiring = holds('query-wiring', JSON.parse(read('wiring.json')), 'scripts/gcp-integration/queries/wiring.json');
const limits = readLimits('nothing is built or written');
const OWNER = wiring.owner;
const MANIFEST = 'manifest.json';
/** The catalog name of an estate contract ($id .../sfx-estate/<name>/vN.json), as contracts.mjs names it. @param {string} id */
const estateName = (id) => `sfx-estate/${id.split('/').slice(-2)[0]}`;

// ------------------------------------------------------------------ declared text
// The keywords the estate's validator enforces (FE7, docs/records/incident-evidence-2026-11-14.json fe7.keywords); it
// refuses a value whose schema carries any other (every x- keyword, patternProperties, propertyNames, ...).
const ENFORCED = new Set(['type', 'const', 'enum', 'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'minItems', 'maxItems', 'uniqueItems', 'items', 'contains', 'required', 'properties', 'additionalProperties', 'minProperties', 'maxProperties', 'allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else']);
const ANNOTATIONS = new Set(['title', 'description', '$comment', 'examples', 'default']);
const SCHEMA_MAPS = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']);
const SCHEMA_VALUES = new Set(['items', 'additionalItems', 'contains', 'not', 'if', 'then', 'else', 'additionalProperties', 'unevaluatedProperties', 'unevaluatedItems', 'propertyNames', 'contentSchema']);
const SCHEMA_ARRAYS = new Set(['allOf', 'anyOf', 'oneOf', 'prefixItems']);
/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** A record contract: a schema whose root names its contract by a const contractId. @param {Record<string, any>} s */
const recordIdOf = (s) => (typeof s?.properties?.contractId?.const === 'string' && s.$id ? s.properties.contractId.const : null);

/**
 * The declared form of one schema position: annotations dropped, $defs dropped (every reference is inlined), each $ref
 * replaced by what it names, read in the document it names; a whole record contract other than the root is its identity.
 * @param {unknown} node @param {Record<string, any>} doc the document node is read in @param {string} root the $id being declared @param {string[]} trail
 * @returns {any}
 */
function declared(node, doc, root, trail) {
  if (!isObject(node)) return node;
  /** @type {Record<string, any>} */
  let out = {};
  for (const [k, v] of Object.entries(node)) {
    if (ANNOTATIONS.has(k) || k === '$defs' || k === '$schema' || k === '$id') continue;
    if (k === '$ref') continue;
    if (SCHEMA_MAPS.has(k) && isObject(v)) out[k] = Object.fromEntries(Object.entries(v).map(([n, x]) => [n, declared(x, doc, root, trail)]));
    else if (SCHEMA_VALUES.has(k)) out[k] = Array.isArray(v) ? v.map((x) => declared(x, doc, root, trail)) : declared(v, doc, root, trail);
    else if (SCHEMA_ARRAYS.has(k) && Array.isArray(v)) out[k] = v.map((x) => declared(x, doc, root, trail));
    else out[k] = v;
  }
  if (typeof node.$ref !== 'string') return out;
  const [url, fragment = ''] = node.$ref.split('#');
  const target = url ? estateSchema(url) : doc;
  const key = `${url || doc.$id}#${fragment}`;
  if (trail.includes(key)) fail(`${root}: a reference cycle through ${key}`);
  /** @type {any} */
  let inlined;
  const record = recordIdOf(target);
  if (url && !fragment && record && url !== root) inlined = { type: 'object', required: ['contractId'], properties: { contractId: { const: record } } };
  else {
    let at_ = /** @type {any} */ (target);
    for (const token of fragment.split('/').filter(Boolean)) at_ = at_?.[token.replace(/~1/g, '/').replace(/~0/g, '~')];
    if (at_ === undefined) fail(`${root}: ${node.$ref} names nothing`);
    inlined = declared(at_, target, root, [...trail, key]);
  }
  return Object.keys(out).length ? { allOf: [inlined, out] } : inlined;
}

/** Every keyword the declared text uses, at schema positions only. @param {unknown} node @param {Set<string>} found */
function keywordsOf(node, found = new Set()) {
  if (!isObject(node)) return found;
  for (const [k, v] of Object.entries(node)) {
    found.add(k);
    if (SCHEMA_MAPS.has(k) && isObject(v)) Object.values(v).forEach((x) => keywordsOf(x, found));
    else if (SCHEMA_VALUES.has(k)) (Array.isArray(v) ? v : [v]).forEach((x) => keywordsOf(x, found));
    else if (SCHEMA_ARRAYS.has(k) && Array.isArray(v)) v.forEach((x) => keywordsOf(x, found));
  }
  return found;
}

/** The text the estate declares for a contract of the catalog. @param {string} id */
function declaredText(id) {
  const text = JSON.stringify(declared(estateSchema(id), estateSchema(id), id, []));
  const refused = [...keywordsOf(JSON.parse(text))].filter((k) => !ENFORCED.has(k));
  if (refused.length) fail(`${id}: its declared text uses ${refused.join(', ')}, which the estate's validator refuses (FE7)`);
  return text;
}

// ------------------------------------------------------------------ DSL sources
/** The statement as the reader runs it: its comment lines dropped, ASCII only. @param {any} c */
function statementOf(c) {
  const text = read(c.statement).split('\n').filter((l) => !/^\s*--/.test(l)).join('\n').trim();
  if (/[^\x09\x0a\x20-\x7e]/.test(text)) fail(`${c.statement} is not printable ASCII`);
  if (!/^SET NOCOUNT ON;/.test(text)) fail(`${c.statement} does not begin with SET NOCOUNT ON;`);
  return text;
}

/** The reader's request the prepare port composes (its input is the capability's whole input). @param {string} statement */
const dispatchRequest = (statement) => ({ dataSource: wiring.reader.dataSource, statement, resultColumn: wiring.reader.resultColumn });

/** @param {any} c */
function dslOf(c) {
  const id = c.capabilityId, lit = (/** @type {unknown} */ value) => ({ op: 'literal', value });
  const request = holds('sfx-estate/sql-database-reader-request', dispatchRequest(statementOf(c)), `${c.capabilityId}'s prepare request`);
  const prepare = { expression: { op: 'object', fields: { executionTarget: lit(wiring.reader.capabilityId), executionNamespace: lit('sidefx:capabilities'), executionScenario: lit(wiring.reader.capabilityId), inputType: lit('json'), dispatchRequest: { op: 'object', fields: { dataSource: lit(request.dataSource), statement: lit(request.statement), resultColumn: lit(request.resultColumn), input: { op: 'path', from: 'input', path: '' } } } } } };
  const store = { providerId: wiring.reader.providerId, authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace', scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
  const ret = { expression: { op: 'path', from: 'input', path: 'result.value' } };
  const lines = [
    `capability ${id}`, `intent: ${c.intent}`, `outcome: ${c.outcome}`, ...c.inquiries.map((/** @type {string} */ q) => `inquiry: ${q}`),
    `input contract ${c.inputContract.id} ${declaredText(c.inputContract.schema)}`,
    `output contract ${c.outputContract.id} ${declaredText(c.outputContract.schema)}`,
    'cli display outcome as json',
    `scenario ${id} root terminal`, `given: ${c.given}`, `when: ${c.when}`, `then: ${c.then}`,
    ...['prepare', 'store', 'return'].map((p) => `operation ${id}.${p} kind invoke-port port ${id}-${p}`),
    `platform bind ${id}-prepare`, `platform: ${wiring.ports.prepare}`, `config: ${JSON.stringify(prepare)}`,
    `platform bind ${id}-store`, `platform: ${wiring.ports.store}`, `config: ${JSON.stringify(store)}`,
    `platform bind ${id}-return`, `platform: ${wiring.ports.return}`, `config: ${JSON.stringify(ret)}`,
  ];
  const source = `${lines.join('\n')}\n`;
  if (/[^\x0a\x20-\x7e]/.test(source)) fail(`${c.dsl} would not be printable ASCII`);
  if (source.length > limits.dslMaxChars) fail(`${c.dsl} would exceed compile-capability-dsl's ${limits.dslMaxChars} characters`);
  return source;
}

// ------------------------------------------------------------------ flights
const verify = (/** @type {string} */ kind) => ({ verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: kind, includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } });
const step = (/** @type {string} */ stepId, /** @type {string} */ capabilityId, /** @type {string} */ historicalBasis, /** @type {unknown} */ input, /** @type {string[]} */ obligationIds, /** @type {string} */ path_, /** @type {string} */ equals) => ({ stepId, capabilityId, historicalBasis, input, obligationIds, expect: { path: path_, equals } });
const BASIS = {
  declare: 'flight F2 (gcp-opentofu-capabilities-r1, fly run 909d62c0, 2026-11-12) declared plan-gcp-infrastructure and apply-gcp-infrastructure-plan from DSL through apply-declared-change with read-harness-authoring-state verification; read-violation-ledger and read-principal-html-receipts are declared the same shape, a transformation composing the request of sql-database-reader on sfx-identity-database, the reader, and a transformation returning its value',
  variants: 'flight F2 reconciled PLANNED/PLAN_FAILED and APPLIED/APPLY_FAILED with model-reconcile-scenario-variants',
  document: 'flight F2 proved each declared capability with read-declared-capability-document (its third operation\'s port)',
  conformance: 'flight F2 read its capabilities CONFORMANT with read-topology-conformance; list-agent-memories binds its store on generic-capability-invocation.v1 to the PROVIDER sql-database-reader and reads CONFORMANT (its details, 2026-11-14)',
};

/** Files of one command, by name: nothing is written until every one of them, and the manifest, holds. */
const pending = new Map();
/** @param {string} file @param {string} capabilityId @param {unknown} input */
const putInput = (file, capabilityId, input) => { holds('estate-call', { capabilityId, input }, `${file} (the input of ${capabilityId})`); pending.set(file, JSON.stringify(input)); };

/** The words each family of query names its flights with (query-wiring capability family; absent: incident-query). */
const FAMILY = /** @type {Record<string, string>} */ ({ 'incident-query': 'Incident operations query', 'program-decision': 'Program decision query' });

/** @param {any} c @param {string} source */
function flightOf(c, source) {
  const tag = wiring.tag, id = c.capabilityId, family = c.family ?? 'incident-query';
  const promiseId = `${family}-${id}-${tag}`, agentId = promiseId;
  if (promiseId.length > 60) fail(`promise id over 60 characters: ${promiseId}`);
  const input = holds(estateName(c.inputContract.schema), c.firstCall.input, `${id}'s first call`);
  const inText = declaredText(c.inputContract.schema), outText = declaredText(c.outputContract.schema);
  const variants = c.variants.map((/** @type {any} */ v) => v.variantId);
  const obligations = [
    { obligationId: 'O1', statement: `${id} is declared from ${c.dsl} (sha256 ${sha(source)}) with its variants ${variants.join(', ')}, its document read back and CONFORMANT; its input ${c.inputContract.id} and outcome ${c.outputContract.id} are declared with it (declared texts sha256 ${sha(inText)} and ${sha(outText)}).`, evidence: `COMMITTED x2; portId ${id}-return; CONFORMANT` },
    { obligationId: 'O2', statement: `${id} answers ${c.outputContract.id} ${c.firstCall.expect} for the owner: ${c.firstCall.basis}.`, evidence: `$.status ${c.firstCall.expect}; the outcome read back against ${c.outputContract.id} (queries.mjs readback)` },
  ];
  const steps = [
    step(`declare-${id}`, 'apply-declared-change', BASIS.declare, { contractId: 'declared-change.v1', changeKind: 'capability-from-dsl', payload: { contractId: 'capability-from-dsl-change.v1', source, isMcpTooling: false, ...verify('capability-from-dsl') } }, ['O1'], '$.disposition', 'COMMITTED'),
    step(`variants-${id}`, 'model-reconcile-scenario-variants', BASIS.variants, { capability_id: id, scenario: id, variants: JSON.stringify(c.variants) }, ['O1'], '$.status', 'COMMITTED'),
    step(`prove-${id}-declared`, 'read-declared-capability-document', BASIS.document, { capabilityId: id }, ['O1'], '$.document.scenarios[0].operations[2].portId', `${id}-return`),
    step(`prove-${id}-conformant`, 'read-topology-conformance', BASIS.conformance, { capabilityId: id }, ['O1'], '$.capabilities[0].conformanceStatus', 'CONFORMANT'),
    step(`first-call-${id}`, id, `discovery: the first call of ${id}. ${c.firstCall.basis}`, input, ['O2'], '$.status', c.firstCall.expect),
  ];
  const header = { stepId: 'plan-header', contractId: 'estate-flight-plan.v1', promiseId, flightType: 'execution', workClass: 'capability-build', unknowns: [] };
  holds('flight-plan', { header, steps }, `${c.flight}'s plan`);
  const stepsJson = JSON.stringify([header, ...steps]);
  if (stepsJson.length > limits.flightStepsChars) fail(`${c.flight}'s steps are ${stepsJson.length} characters, over the ${limits.flightStepsChars}-character flight limit`);
  const objective = `${FAMILY[family]} ${c.flight} (${c.request}): declare ${id} from DSL over sql-database-reader on ${wiring.reader.dataSource}, read it back, prove it CONFORMANT and call it once as the owner.`;
  const statement = `${FAMILY[family]} ${c.flight} (${c.request}): ${id} is declared in the estate from DSL, read back and CONFORMANT, and answers ${c.outputContract.id} for the owner. It reads the caller's retained runs' outcomes in the run evidence store through sql-database-reader on ${wiring.reader.dataSource} and writes nothing.`;
  const promise = holds('flight-promise', { contractId: 'flight-promise.v1', promiseId, workClass: 'capability-build', statement, obligations }, `${c.flight}'s promise`);
  const planDigest = sha(`${objective}\u0000${stepsJson}`);
  const code = c.flight;
  const files = [
    [`${code}-1-promise.json`, 'apply-declared-change', { contractId: 'declared-change.v1', changeKind: 'content-artifact-change', payload: { contractId: 'content-artifact-change.v1', artifactKind: `flight-promise:${promiseId}`, text: JSON.stringify(promise), ...verify('content-artifact-change') } }, '$.disposition = COMMITTED'],
    [`${code}-2-record.json`, 'record-flight-plan', { principalId: OWNER, agentId, objective, stepsJson }, `$.status = RECORDED; planDigest = ${planDigest} (anything else: stop, approve nothing); keep planRevision`],
    [`${code}-3-review.json`, 'review-flight-plan', { principalId: OWNER, agentId, promiseId }, '$.verdict = CONFORMANT, findingCount 0'],
    [`${code}-4-report.json`, 'generate-flight-plan-report-md', { principalId: OWNER, agentId }, 'the report; the owner reads it before approving'],
    [`${code}-5-approve.template.json`, 'approve-flight-plan', { principalId: OWNER, agentId, planDigest: '<planDigest from the record output>', ownerStatement: '<the owner\'s own words>' }, `$.clearanceStatus = CLEARED for planDigest ${planDigest}`],
    [`${code}-6-fly.template.json`, 'fly-flight-plan', { principalId: OWNER, agentId, promiseId, planRevision: '<planRevision from the record output>' }, `$.status = COMPLETE, ${steps.length} of ${steps.length} steps PASSED`],
    [`${code}-7-closure.json`, 'read-flight-closure', { promiseId }, '$.verdict = PROMISE_CLOSED'],
  ];
  const effects = [
    `Declares one new capability in the estate, ${id}, from ${c.dsl}: its root scenario with the variants ${variants.join(', ')}; three ports, ${id}-prepare and ${id}-return on ${wiring.ports.prepare} and ${id}-store on ${wiring.ports.store} bound to the PROVIDER ${wiring.reader.providerId}; and two new contracts, ${c.inputContract.id} and ${c.outputContract.id}. Not MCP tooling: it is not offered to agents.`,
    'Changes no other declaration: no DEPENDENCY, PROVIDER, mechanic, runner binding, DATA_SOURCE or database object, and no existing capability or contract.',
    `Writes what every flight writes in the chain: the promise ${promiseId} as a content artifact, the flight plan of agent ${agentId} with its review, the approval at this digest, the flight recording and its closure.`,
    `Runs ${id} once as the owner (step first-call-${id}): one statement on ${wiring.reader.dataSource} that reads the owner's own retained runs in the run evidence store and writes nothing; it must answer ${c.firstCall.expect}.`,
    'Admits no other run. The workbench can invoke it only once its policy/workbench action is added as a data edit of its own, behind the person\'s approval; viewing or polling never admits it.',
  ];
  return { code, capabilityId: id, request: c.request, agentId, promiseId, objective, planDigest, steps: steps.map((s) => s.stepId), stepsJsonChars: stepsJson.length, effects, files, inText, outText };
}

/** Everything one build derives: DSL sources, flights, the manifest. */
function derive() {
  const readerText = declaredText(wiring.reader.inputContract.schema);
  if (sha(readerText) !== wiring.reader.inputContract.knownSchemaDigest) fail(`the catalog's ${wiring.reader.inputContract.id} digests to ${sha(readerText)}, not the declared ${wiring.reader.inputContract.knownSchemaDigest}`);
  const built = wiring.capabilities.map((/** @type {any} */ c) => {
    const source = dslOf(c);
    return { c, source, flight: flightOf(c, source) };
  });
  const order = [];
  for (const { c, flight } of built) {
    order.push({ file: `C-compile-${c.capabilityId}.json`, capability: 'compile-capability-dsl', expect: `COMPILED with no diagnostics (read only; before ${c.flight})` });
    for (const [file, capability, , expect] of flight.files) order.push({ file, capability, expect });
    order.push({ file: `queries.mjs readback ${c.capabilityId} <the fly run's output, saved>`, capability: c.capabilityId, expect: `the first call's outcome holds to ${c.outputContract.id}: the unit closes (7.6)` });
  }
  const manifest = holds('query-build-manifest', {
    $schema: '../../../contracts/editor/gcp-integration/query-build-manifest.schema.json',
    tag: wiring.tag, limit: limits.flightStepsChars, owner: OWNER,
    reader: { capabilityId: wiring.reader.capabilityId, dataSource: wiring.reader.dataSource, inputSchemaDigest: sha(readerText) },
    declarations: built.map(({ c, source, flight }) => ({
      capabilityId: c.capabilityId, dsl: c.dsl, dslChars: source.length, dslDigest: sha(source), statementDigest: sha(statementOf(c)),
      inputContract: { id: c.inputContract.id, schema: c.inputContract.schema, declaredTextDigest: sha(flight.inText) },
      outputContract: { id: c.outputContract.id, schema: c.outputContract.schema, declaredTextDigest: sha(flight.outText) },
      variants: c.variants.map((/** @type {any} */ v) => v.variantId),
    })),
    flights: built.map(({ flight }) => { const { files: _files, inText: _i, outText: _o, ...f } = flight; return f; }),
    order,
  }, MANIFEST);
  return { built, manifest, manifestText: `${JSON.stringify(manifest, null, 2)}\n` };
}

// ------------------------------------------------------------------ commands
function check() {
  const { built, manifestText } = derive();
  const results = [
    [`the reader's declared input digests to ${wiring.reader.inputContract.knownSchemaDigest.slice(0, 12)}`, true],
    ['every declared text uses only keywords the estate enforces (FE7)', true],
    ['each prepare request holds to sql-database-reader-request.v1, each first call to its input contract', true],
    ...built.map(({ c, source }) => [`${c.dsl} equals what wiring.json, ${c.statement} and the catalog build`, fs.existsSync(at(c.dsl)) && read(c.dsl) === source]),
    [`${MANIFEST} equals what the sources build`, fs.existsSync(at(MANIFEST)) && read(MANIFEST) === manifestText],
  ];
  for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (results.some(([, ok]) => !ok)) fail('run `node queries.mjs sources` and review the difference');
}

function sources() {
  const { built, manifest, manifestText } = derive();
  for (const { c, source } of built) fs.writeFileSync(at(c.dsl), source);
  fs.writeFileSync(at(MANIFEST), manifestText);
  for (const f of manifest.flights) console.log(`${f.code} ${f.capabilityId}: plan digest ${f.planDigest} (${f.steps.length} steps, ${f.stepsJsonChars} characters)`);
  console.log(`wrote ${built.map(({ c }) => c.dsl).join(', ')} and ${MANIFEST}`);
}

/** @param {string} out */
function build(out) {
  const { built, manifestText } = derive();
  for (const { c } of built) if (!fs.existsSync(at(c.dsl)) || read(c.dsl) !== dslOf(c)) fail(`${c.dsl} is not what the sources build: run \`node queries.mjs sources\` first`);
  if (!fs.existsSync(at(MANIFEST)) || read(MANIFEST) !== manifestText) fail(`${MANIFEST} is not what the sources build: run \`node queries.mjs sources\` first`);
  for (const { c, source, flight } of built) {
    putInput(`C-compile-${c.capabilityId}.json`, 'compile-capability-dsl', { source });
    for (const [file, capability, input] of flight.files) putInput(file, capability, input);
  }
  pending.set(MANIFEST, manifestText);
  fs.mkdirSync(out, { recursive: true });
  for (const [file, text] of pending) fs.writeFileSync(path.join(out, file), text);
  console.log(`wrote ${pending.size} files to ${out}`);
}

/** The first object in a saved CLI answer whose contractId is the one sought (members may hold JSON text). @param {unknown} v @param {string} id @returns {any} */
function findOutcome(v, id) {
  if (typeof v === 'string' && v.trimStart().startsWith('{')) { try { return findOutcome(JSON.parse(v), id); } catch { return null; } }
  if (!v || typeof v !== 'object') return null;
  if (/** @type {any} */ (v).contractId === id) return v;
  for (const x of Object.values(v)) { const r = findOutcome(x, id); if (r) return r; }
  return null;
}

/** @param {string} capabilityId @param {string} file */
function readback(capabilityId, file) {
  const c = wiring.capabilities.find((/** @type {any} */ x) => x.capabilityId === capabilityId);
  if (!c) fail(`${capabilityId} is not a capability of wiring.json`);
  const outcome = findOutcome(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')), c.outputContract.id);
  if (!outcome) fail(`no ${c.outputContract.id} outcome in ${file}`);
  holds(estateName(c.outputContract.schema), outcome, `the ${c.outputContract.id} outcome in ${file}`);
  console.log(`PASS  ${capabilityId}: ${c.outputContract.id} ${outcome.status} holds to its contract as flown, every record to its own`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'check' && rest.length === 0) check();
else if (cmd === 'sources' && rest.length === 0) sources();
else if (cmd === 'build' && rest.length === 1) build(rest[0]);
else if (cmd === 'readback' && rest.length === 2) readback(rest[0], rest[1]);
else fail('usage: node queries.mjs check | sources | build <out dir> | readback <capabilityId> <saved outcome json>');

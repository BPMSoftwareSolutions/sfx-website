// @ts-check
/**
 * The consumer's deterministic authoring invariant (the owner, 2026-11-17: "We need to create a deterministic
 * foundational invariant for capability authoring in the consumer application that does not depend on anything in the
 * estate database."). Ring 0 over a stand-in connection that keeps what it is sent, as a database keeps it:
 *
 * - the same request sends the same statements, byte for byte (determinism);
 * - a port binding is written verbatim, whatever its form: the module decides none of it;
 * - the read-back compares the hash of each port's stored bytes with the digest of the bytes the consumer wrote: a
 *   port stored differently, or missing, refuses the declaration;
 * - a request the module cannot honour refuses before anything is sent.
 *
 * That no statement calls an estate procedure is the policy contract's rule (contracts/policy/estate-authoring), held
 * at load; the request's shape is its contract's (contracts/workbench/estate-authoring-request). Neither is restated.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createEstateAuthoring, semanticText, AUTHORING_OWNER_NAMESPACE } from '../../src/server/workbench/estate-authoring.js';
import { estateAuthoringPolicy } from '../../src/policy/estate-authoring.js';
import { contractId, contractValidator } from '../helpers/contracts.js';

/** The request contract's own example: the test's data is the contract's. */
const REQUEST = /** @type {any} */ (contractValidator().getSchema(contractId('workbench/estate-authoring-request.schema.json')))?.schema.examples[0];

const sha256 = (/** @type {string} */ t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const escape = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Each statement the policy holds, as the pattern its filled form matches. */
const MATCHERS = Object.entries(estateAuthoringPolicy.statements)
  .map(([name, template]) => /** @type {const} */ ([name, new RegExp(`^${template.split(/\{\w+\}/).map(escape).join('[\\s\\S]*?')}$`)]));

/** The providers the example names by reference, as a database that declares them answers. @returns {{providerId: string, digest: string, labelled: boolean}[]} */
const declaredProviders = () => REQUEST.providers.filter((/** @type {any} */ p) => p.definitionDigest).map((/** @type {any} */ p) => ({ providerId: p.providerId, digest: p.definitionDigest, labelled: true }));

/**
 * A stand-in database: it answers each policy statement with fresh keys, keeps every semantic definition's bytes, holds
 * the providers it declares already, and answers the read-back from what it kept — the SHA-256 of each port's stored
 * bytes, in the order the ports were written.
 * @param {{tamper?: (rows: {ordinal: number, operationId: string, portId: string, digest: string}[]) => unknown[], providers?: unknown[]}} [options]
 */
function standIn({ tamper = (rows) => rows, providers = declaredProviders() } = {}) {
  const seen = /** @type {string[]} */ ([]);
  /** @type {{kind: string, id: string, text: string}[]} */
  const kept = [];
  let key = 100;
  const rows = (/** @type {unknown[][]} */ r) => ({ errors: [], resultSets: [{ columns: [], rows: r }] });
  const executeBatch = async (/** @type {any} */ input) => {
    const sql = String(input.sql);
    seen.push(sql);
    const names = MATCHERS.filter(([, re]) => re.test(sql)).map(([name]) => name);
    assert.equal(names.length, 1, `every statement sent is exactly one of the policy's: ${sql.slice(0, 80)}`);
    switch (names[0]) {
      case 'putSemanticObject': {
        const text = Buffer.from(/** @type {RegExpMatchArray} */ (sql.match(/0x([0-9a-f]+)/))[1], 'hex').toString('utf8');
        const parsed = JSON.parse(text);
        kept.push({ kind: parsed['address.kind'], id: parsed['address.id'], text });
        return rows([[++key, ++key]]);
      }
      case 'readProviders':
        return rows([[JSON.stringify(providers)]]);
      case 'readBackPorts': {
        const ports = kept.filter((k) => k.kind === 'PORT');
        const written = ports.map((p, i) => ({ ordinal: i, operationId: `${REQUEST.capabilityId}.operation.${i + 1}`, portId: p.id, digest: `sha256:${sha256(p.text)}`, selected: true }));
        return rows([[JSON.stringify(tamper(written))]]);
      }
      default:
        return rows([[++key, ++key, ++key]]);
    }
  };
  return { executeBatch, seen, kept };
}

const deps = (/** @type {ReturnType<typeof standIn>} */ stand) => ({
  connection: { server: 'estate-sql.example.test', database: 'sidefx', user: null, password: null },
  identity: { endpoint: null, header: null }, clientId: null,
  policy: estateAuthoringPolicy,
  logger: { info: () => {}, warn: () => {} },
  executeBatch: /** @type {any} */ (stand.executeBatch),
  tokenSource: async () => ({ token: 'entra-token', expiresOnMs: Date.now() + 3600000 }),
});

test('the same request sends the same statements, byte for byte, and declares one operation and port per flow entry', async () => {
  const first = standIn();
  const second = standIn();
  const one = await createEstateAuthoring(deps(first)).author(REQUEST, 'probe');
  const two = await createEstateAuthoring(deps(second)).author(REQUEST, 'probe');
  assert.equal(one.disposition, 'declared', JSON.stringify(one));
  assert.equal(two.disposition, 'declared');
  assert.deepEqual(first.seen, second.seen, 'identical statements for the identical request');
  assert.equal(one.documentDigest, two.documentDigest, 'the document digest is a function of the request alone');
  assert.equal(one.operations.length, REQUEST.flow.length, 'one operation per flow entry, no plumbing added');
  assert.equal(one.ports.length, REQUEST.flow.length, 'every port read back');
  assert.deepEqual(one.providers, [...new Set(REQUEST.flow.map((/** @type {any} */ f) => f.providerId))], 'the providers the flow names, once each');
});

test('each port binding is written verbatim, whatever its form', async () => {
  const statementForm = { platformCapabilityId: 'sfx-estate-run-statement-port.v1', configuration: { statement: 'SELECT 1 AS value', resultPath: 'value', nested: { kept: [1, 'two', null] } } };
  const request = { ...REQUEST, flow: REQUEST.flow.map((/** @type {any} */ f, /** @type {number} */ i) => (i === 1 ? { ...f, port: statementForm } : f)) };
  const stand = standIn();
  const result = await createEstateAuthoring(deps(stand)).author(request, 'probe');
  assert.equal(result.disposition, 'declared', JSON.stringify(result));
  const ports = stand.kept.filter((k) => k.kind === 'PORT').map((k) => JSON.parse(k.text).semantics);
  assert.deepEqual(ports.map((p) => ({ platformCapabilityId: p.platformCapabilityId, configuration: p.configuration })), request.flow.map((/** @type {any} */ f) => f.port));
});

test('an operation that calls no provider is written and read back like any other, and names none', async () => {
  const answer = { op: 'answer', port: { platformCapabilityId: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'path', from: 'input', path: 'result' } } } };
  const request = { ...REQUEST, flow: [...REQUEST.flow, answer] };
  const stand = standIn();
  const result = await createEstateAuthoring(deps(stand)).author(request, 'probe');
  assert.equal(result.disposition, 'declared', JSON.stringify(result));
  assert.equal(result.ports.length, request.flow.length);
  assert.deepEqual(result.operations.at(-1), { op: 'answer', operationPk: result.operations.at(-1).operationPk, portVersionPk: result.operations.at(-1).portVersionPk, ordinal: request.flow.length - 1 });
});

test('a port stored with other bytes, not the version the kernel selects, or not stored, refuses the declaration', async () => {
  for (const tamper of [
    (/** @type {any[]} */ rows) => rows.map((r, i) => (i === 2 ? { ...r, digest: `sha256:${sha256('other bytes')}` } : r)),
    (/** @type {any[]} */ rows) => rows.slice(1),
    (/** @type {any[]} */ rows) => rows.map((r, i) => (i < 2 ? { ...r, ordinal: 1 - i } : r)),
    (/** @type {any[]} */ rows) => rows.map((r, i) => (i === 4 ? { ...r, selected: false } : r)),
    () => [],
  ]) {
    const result = await createEstateAuthoring(deps(standIn({ tamper }))).author(REQUEST, 'probe');
    assert.equal(result.disposition, 'refused');
    assert.equal(result.code, 'AUTHORING_PORTS_DIVERGENT');
  }
});

test('a provider named by reference is verified and never written; a new one is declared', async () => {
  const stand = standIn();
  const result = await createEstateAuthoring(deps(stand)).author(REQUEST, 'probe');
  assert.equal(result.disposition, 'declared', JSON.stringify(result));
  const written = stand.kept.filter((k) => k.kind === 'PROVIDER').map((k) => k.id);
  assert.deepEqual(written, REQUEST.providers.filter((/** @type {any} */ p) => p.catalog).map((/** @type {any} */ p) => p.providerId), 'only the new provider is written');
});

test('a provider the estate declares otherwise, or without a label, refuses before anything is written', async () => {
  const [first, ...rest] = declaredProviders();
  for (const providers of [
    [{ ...first, digest: `sha256:${sha256('another definition')}` }, ...rest],
    [{ ...first, labelled: false }, ...rest],
    rest,
  ]) {
    const stand = standIn({ providers });
    const result = await createEstateAuthoring(deps(stand)).author(REQUEST, 'probe');
    assert.equal(result.disposition, 'refused');
    assert.equal(result.code, 'AUTHORING_PROVIDER_DIVERGENT');
    assert.equal(stand.seen.length, 1, 'only the providers were read');
  }
});

test('a request the module cannot honour refuses before anything is sent', async () => {
  const [head, ...rest] = REQUEST.flow;
  for (const request of [
    { ...REQUEST, flow: [{ ...head, providerId: 'undeclared-provider' }, ...rest] },
    { ...REQUEST, flow: [head, { ...rest[0], op: head.op }, ...rest.slice(1)] },
    { ...REQUEST, providers: [...REQUEST.providers, REQUEST.providers[0]] },
  ]) {
    const stand = standIn();
    const result = await createEstateAuthoring(deps(stand)).author(request, 'probe');
    assert.equal(result.disposition, 'refused');
    assert.equal(result.code, 'AUTHORING_REQUEST_INVALID');
    assert.equal(stand.seen.length, 0, 'nothing was sent');
  }
});

test('the canonical semantic text is stable and content-addressed', () => {
  const text = semanticText('probe', 'PROVIDER', 'sidefx:providers', { providerId: 'probe' });
  assert.equal(text, '{"address.id":"probe","address.kind":"PROVIDER","address.namespace":"sidefx:providers","format":"sidefx-semantic-definition.v1","semantics":{"providerId":"probe"}}');
  assert.equal(AUTHORING_OWNER_NAMESPACE, `owner:sha256:${sha256('sfx-website-consumer-authoring')}`);
});

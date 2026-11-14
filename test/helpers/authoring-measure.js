// @ts-check
/**
 * The capability authoring's measurements (docs/capability-authoring-port-assessment.md, Contract-driven qualification):
 * the facts the observed contracts observed/authoring-* judge, taken independently of the consumer's own code. It
 * computes digests itself (its own canonical JSON and SHA-256), evaluates declared schemas with the reference
 * implementation (Ajv, Draft 2020-12) and holds them to the vocabulary contract with Ajv, digests the consumer artifact
 * (every file the image ships), maps the fake API's requests onto the established operation surface
 * (contracts/architecture/sfx-api-boundary) and searches the consumer artifact for identities. Nothing here decides
 * what is acceptable: the schemas do. Nothing imports src/lib/authoring.js or src/lib/json-schema.js.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Ajv2020Import from 'ajv/dist/2020.js';
import { ROOT_DIR } from '../../src/config.js';
import { contractId, contractValidator } from './contracts.js';

const Ajv2020 = /** @type {any} */ (Ajv2020Import).default ?? Ajv2020Import;

/** SHA-256 of a text's UTF-8 bytes, as sha256:<hex>. @param {string} text */
export const sha = (text) => `sha256:${crypto.createHash('sha256').update(text, 'utf8').digest('hex')}`;

/**
 * Canonical JSON, written here from its definition (contracts/workbench/authoring-defs: canonical-json.v1): object keys
 * in code-point order, no whitespace, arrays as given, absent members left out.
 * @param {unknown} v @returns {string}
 */
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    const o = /** @type {Record<string, unknown>} */ (v);
    const keys = Object.keys(o).filter((k) => o[k] !== undefined).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

/** @param {unknown} v */
export const canonicalDigest = (v) => sha(canonical(v));

/**
 * A concern's request text, from the grammar's definition of a check's request (a capability id and the concern's part),
 * recomputed here from a document as kept.
 * @param {any} doc @param {'feature'|'contracts'|'mechanic'|'proof'} concern
 */
export function requestTextOf(doc, concern) {
  const f = doc.feature;
  const id = f.capabilityId;
  const parts = {
    feature: { capabilityId: id, feature: { intent: f.intent, outcome: f.outcome, inquiries: f.inquiries, given: f.scenario.given, when: f.scenario.when, then: f.scenario.then } },
    contracts: { capabilityId: id, contracts: doc.contracts },
    mechanic: { capabilityId: id, profile: doc.profile, mechanic: doc.mechanic },
    proof: { capabilityId: id, inputContract: doc.contracts.input, proof: doc.proof },
    profile: { profile: doc.profile },
  };
  return canonical(parts[concern]);
}

/** Whether a submitted document names the supported grammar, by the grammar's own contract definition. @param {unknown} doc */
export function grammarSupported(doc) {
  const validate = contractValidator().getSchema(`${contractId('workbench/authoring-defs.schema.json')}#/$defs/grammar`);
  return !!doc && typeof doc === 'object' && !!validate && validate(/** @type {any} */ (doc).grammar) === true;
}

/**
 * Evaluate the declared schema independently of the consumer's vocabulary subset. Otherwise a consumer could
 * remove a keyword from its allowlist and suppress the very reference verdict that should expose that restriction.
 * @param {unknown} schema @param {unknown[]} instances
 * @returns {{vocabulary: 'absent'|'supported'|'unsupported', compiles: boolean, verdicts: ('valid'|'invalid'|'not-evaluated')[]}}
 */
export function reference(schema, instances) {
  const none = instances.map(() => /** @type {const} */ ('not-evaluated'));
  if (schema === undefined) return { vocabulary: 'absent', compiles: false, verdicts: none };
  const vocabulary = contractValidator().getSchema(contractId('workbench/authoring/vocabulary.schema.json'));
  const supported = !!vocabulary && vocabulary(schema);
  let validate;
  try {
    validate = new Ajv2020({ strict: false, allErrors: true }).compile(/** @type {any} */ (schema));
  } catch {
    return { vocabulary: supported ? 'supported' : 'unsupported', compiles: false, verdicts: none };
  }
  return { vocabulary: supported ? 'supported' : 'unsupported', compiles: true, verdicts: instances.map((i) => (validate(i) ? 'valid' : 'invalid')) };
}

/** Read a JSON pointer without interpreting capability identities. @param {any} value @param {string} pointer */
export function atPointer(value, pointer) {
  if (pointer === '') return value;
  for (const part of pointer.slice(1).split('/').map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'))) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, part)) return undefined;
    value = value[part];
  }
  return value;
}

/**
 * Evaluate a qualified contract against a value observed at a real consumer boundary. Acceptance lives in the
 * qualification schema and observed/authoring-contract-fidelity, never in a case-specific assertion.
 * @param {string} caseId @param {string} boundary @param {{id: string}} contract @param {unknown} value
 */
export function boundaryContract(caseId, boundary, contract, value) {
  const validate = contractValidator().getSchema(contract.id);
  if (!validate) throw new Error(`Unknown authoring qualification contract: ${contract.id}`);
  validate(value);
  return { caseId, boundary, contractId: contract.id, present: value !== undefined, errors: structuredClone(validate.errors ?? []) };
}

/** Consumer-owned verification facts, independent of a producer's current schema.
 * @param {any} args Actual stored/view values and the output/declaration served by the fake.
 */
export function verificationFacts({ caseId, check, view, candidate, delivered, producer, profile, runIds, reads, answers, checks, readRuns }) {
  const verification = check.evidence?.verification;
  const snapshot = verification?.contractSnapshot;
  const finalCall = delivered?.turns?.filter((/** @type {any} */ t) => t.action === 'CALL').at(-1);
  const pin = producer && { id: producer.id, revision: producer.revision, digest: canonicalDigest(producer.schema) };
  const same = (/** @type {any} */ a, /** @type {any} */ b) => a !== undefined && b !== undefined && canonical(a) === canonical(b);
  const errors = boundaryContract(caseId, 'verification', { id: contractId('workbench/authoring-verification.schema.json') }, verification).errors;
  let producerErrors = [{ message: 'No execution-pinned schema' }];
  if (producer) {
    try {
      const validate = new Ajv2020({ strict: false, allErrors: true }).compile(producer.schema);
      validate(check.evidence?.result);
      producerErrors = structuredClone(validate.errors ?? []);
    } catch { producerErrors = [{ message: 'Execution-pinned schema cannot be evaluated' }]; }
  }
  return {
    caseId, rendered: view.state,
    conformance: check.evidence?.conformance?.state ?? 'absent', minimumErrors: errors, producerErrors,
    snapshotPresent: !!snapshot,
    snapshotMatchesExecution: !!snapshot && same({ id: snapshot.id, revision: snapshot.revision, digest: snapshot.digest }, pin) && same(finalCall?.resultContract, pin),
    snapshotMatchesBytes: !!snapshot && snapshot.digest === canonicalDigest(snapshot.schema),
    snapshotObserved: !!snapshot && answers.some((/** @type {any} */ a) => a.status === 200 && same(a.body?.detail?.body, snapshot.schema) && a.body?.detail?.label === snapshot.id && a.body?.identity?.capabilityVersionPk === snapshot.revision),
    candidateMatches: verification?.subject?.candidateDigest === candidate.digest,
    requestMatches: !!verification && verification.subject?.requestDigest === check.requestDigest && verification.invocation?.requestDigest === check.requestDigest,
    profileMatches: !!verification && same(verification.subject?.profile, profile),
    invocationMatches: !!verification && reads > 0 && runIds.includes(verification.invocation?.runId) && verification.invocation?.outputDigest === canonicalDigest(delivered),
    obligationEvidenceMatches: !!verification && obligationEvidenceMatches(verification.obligations, verification.subject, checks, answers, readRuns),
    resultPreserved: delivered?.invocationResult?.result === undefined || same(check.evidence?.result, delivered.invocationResult.result),
  };
}

/** Fulfillment must be present at a pointer in authorized output for this candidate/profile.
 * These are generic evidence links, not a business-specific result interpreter.
 * @param {any[]} obligations @param {any} subject @param {any[]} checks @param {any[]} answers @param {Set<string>} readRuns
 */
export function obligationEvidenceMatches(obligations, subject, checks, answers, readRuns) {
  return Array.isArray(obligations) && obligations.every((obligation) => obligation.state !== 'fulfilled' ||
    (obligation.evidence?.length > 0 && obligation.evidence.every((ref) => {
      const origin = checks.find((c) => c.evidence?.runId === ref.runId);
      const output = answers.filter((a) => a.status === 200 && a.path === `/sfx/v1/runs/${ref.runId}/output`).at(-1)?.body?.output;
      const claim = typeof ref.pointer === 'string' ? atPointer(output?.invocationResult?.result, ref.pointer) : undefined;
      return readRuns.has(ref.runId) && !!output && origin?.evidence?.binding === 'exact' &&
        origin.candidateDigest === subject?.candidateDigest && !!subject?.profile &&
        canonical(origin.evidence?.verification?.subject?.profile) === canonical(subject.profile) &&
        ref.outputDigest === canonicalDigest(output) && claim?.id === obligation.id && claim?.state === obligation.state;
    })));
}

/** Read only the contracted structured carrier, never a substring in an objective.
 * @param {any} input
 */
export function carriedRequest(input) {
  const payload = input?.payload;
  if (typeof payload?.payload?.input === 'string') return payload.payload.input;
  if (typeof payload?.input === 'string') return payload.input;
  return undefined;
}

/** Independent copy projection for fixture-declared forms. No capability-specific renderer.
 * @param {any} source @param {{from:string,to:string}[]} rules
 */
export function projectedRequest(source, rules) {
  const result = {};
  const partsOf = (p) => p.slice(1).split('/').map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));
  const expand = (value, parts, indexes = []) => {
    if (!parts.length) return [{value, indexes}];
    const [head, ...tail] = parts;
    if (head === '*') return Array.isArray(value) ? value.flatMap((v, i) => expand(v, tail, [...indexes, String(i)])) : [];
    return value !== null && typeof value === 'object' && Object.hasOwn(value, head) ? expand(value[head], tail, indexes) : [];
  };
  for (const rule of rules) {
    for (const {value, indexes} of expand(source, partsOf(rule.from))) {
      let n = 0;
      const parts = partsOf(rule.to).map((p) => p === '*' ? indexes[n++] : p);
      if (parts.some((p) => p === undefined)) continue;
      let into = result;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!Object.hasOwn(into, parts[i])) Object.defineProperty(into, parts[i], {value: /^\d+$/.test(parts[i+1]) ? [] : {}, enumerable: true, configurable: true});
        into = into[parts[i]];
      }
      Object.defineProperty(into, parts.at(-1), {value: structuredClone(value), enumerable: true, configurable: true});
    }
  }
  return canonical(result);
}

/**
 * The output contract identifies invocationResult as the final CALL's result. Measure its input and target against
 * the check, including later calls without a usable input. Do not search backward for a convenient matching call.
 * @param {any} output @param {string} requestText @param {string | undefined} retainedTarget
 */
export function resultAssociation(output, requestText, retainedTarget) {
  const call = Array.isArray(output?.turns) ? output.turns.filter((/** @type {any} */ t) => t?.action === 'CALL').at(-1) : undefined;
  const sent = typeof call?.input?.input === 'string' ? call.input.input : call?.input?.payload?.input;
  const target = output?.invocationResult?.executionTarget;
  return {
    resultRequestDigests: typeof sent === 'string' && target ? [...new Set([sha(requestText), sha(sent)])] : [],
    resultTargets: typeof target === 'string' && typeof call?.capability === 'string' && retainedTarget
      ? [...new Set([target, call.capability, retainedTarget])] : [],
  };
}

/**
 * Every leaf of a JSON value by its pointer, with its canonical text (an empty object or array is a leaf).
 * @param {unknown} v @param {string} [at] @param {Map<string, string>} [out]
 */
export function leaves(v, at = '', out = new Map()) {
  const esc = (/** @type {string} */ k) => k.replace(/~/g, '~0').replace(/\//g, '~1');
  if (Array.isArray(v) && v.length) v.forEach((x, i) => leaves(x, `${at}/${i}`, out));
  else if (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) for (const [k, x] of Object.entries(v)) leaves(x, `${at}/${esc(k)}`, out);
  else out.set(at, canonical(v));
  return out;
}

/** What was submitted and is not stored the same (lost), and what is stored and was not submitted (added). @param {unknown} submitted @param {unknown} stored */
export function difference(submitted, stored) {
  const a = leaves(submitted);
  const b = leaves(stored);
  return { lost: [...a].filter(([p, v]) => b.get(p) !== v).map(([p]) => p), added: [...b].filter(([p, v]) => a.get(p) !== v).map(([p]) => p) };
}

/** The files the image ships (Dockerfile: package.json, server.js, src and public), relative to the repository. */
function consumerFiles() {
  /** @type {string[]} */
  const out = ['package.json', 'server.js'];
  /** @param {string} dir */
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT_DIR, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else out.push(rel);
    }
  };
  walk('src');
  walk('public');
  return out.sort();
}

/** The consumer artifact's digest: every shipped file's path and SHA-256, in path order. */
export function consumerDigest() {
  const lines = consumerFiles().map((f) => `${f}\u0000${crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT_DIR, f))).digest('hex')}`);
  return sha(lines.join('\n'));
}

/**
 * Where any of the given identities appears in the consumer artifact, as "<identity> in <file>" (case-insensitive).
 * @param {string[]} identities
 */
export function mentionsOf(identities) {
  const wanted = [...new Set(identities.filter((s) => s.length >= 6))];
  /** @type {string[]} */
  const found = [];
  for (const f of consumerFiles()) {
    const text = fs.readFileSync(path.join(ROOT_DIR, f), 'latin1').toLowerCase();
    for (const s of wanted) if (text.includes(s.toLowerCase())) found.push(`${s} in ${f}`);
  }
  return found;
}

/** The established operations, by method and path pattern (contracts/architecture/sfx-api-boundary). */
function establishedOperations() {
  const schema = /** @type {any} */ (contractValidator().getSchema(contractId('architecture/sfx-api-boundary.schema.json')))?.schema;
  const prefix = schema.properties.prefix.const;
  return Object.entries(/** @type {Record<string, any>} */ (schema.properties.operations.properties)).map(([name, op]) => ({
    name,
    method: op.properties.method.const,
    pattern: new RegExp(`^${(prefix + op.properties.path.const).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{[^}]+\\?\}/g, '[^/]+').replace(/\{[^}]+\}/g, '[^/]+')}$`),
  }));
}

/**
 * The operations a list of fake API requests used, and the requests that match none.
 * @param {{method: string, path: string}[]} requests
 */
export function operationsOf(requests) {
  const ops = establishedOperations();
  /** @type {Set<string>} */
  const used = new Set();
  /** @type {Set<string>} */
  const unknown = new Set();
  for (const r of requests) {
    const p = r.path.split('?')[0];
    const op = ops.find((o) => o.method === r.method && o.pattern.test(p));
    if (op) used.add(op.name);
    // Named by its shape, not its run: one entry per operation the drive used outside the established surface.
    else unknown.add(`${r.method} ${p.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '{runId}')}`);
  }
  return { operations: [...used].sort(), unknown: [...unknown].sort() };
}

// ---- F (the foundation: workbench/authoring-case v4)

/**
 * The request a final CALL received, as text: its input's `input` member, or its payload's (the correlation grammar),
 * text byte-for-byte as resultAssociation reads it, and a structured value (workbench/authoring-case v4 structured) as
 * its canonical JSON text, computed here. Undefined when the call received none.
 * @param {any} call
 * @returns {string | undefined}
 */
export function receivedText(call) {
  const input = call?.input;
  if (input === null || typeof input !== 'object') return undefined;
  const value = input.input !== undefined ? input.input : input.payload?.input;
  if (typeof value === 'string') return value;
  return value !== null && typeof value === 'object' ? canonical(value) : undefined;
}

/**
 * resultAssociation, with the final call's request read by receivedText: the same facts for a request received as text,
 * and a structured request measured by its canonical text instead of missed.
 * @param {any} output @param {string} requestText @param {string | undefined} retainedTarget
 */
export function finalCallAssociation(output, requestText, retainedTarget) {
  const call = Array.isArray(output?.turns) ? output.turns.filter((/** @type {any} */ t) => t?.action === 'CALL').at(-1) : undefined;
  const sent = receivedText(call);
  const target = output?.invocationResult?.executionTarget;
  return {
    resultRequestDigests: typeof sent === 'string' && target ? [...new Set([sha(requestText), sha(sent)])] : [],
    resultTargets: typeof target === 'string' && typeof call?.capability === 'string' && retainedTarget
      ? [...new Set([target, call.capability, retainedTarget])] : [],
  };
}

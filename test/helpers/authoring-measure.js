// @ts-check
/**
 * The capability authoring's measurements (docs/capability-authoring-port-assessment.md, Contract-driven qualification):
 * the facts the observed contracts observed/authoring-* judge, taken independently of the consumer's own code. It
 * computes digests itself (its own canonical JSON and SHA-256), evaluates declared schemas with the reference
 * implementation the evaluation profile declares (src/policy/authoring-evaluation.json: @hyperjump/json-schema, its exact version),
 * digests the consumer artifact
 * (every file the image ships), maps the fake API's requests onto the established operation surface
 * (contracts/architecture/sfx-api-boundary) and searches the consumer artifact for identities. Nothing here decides
 * what is acceptable: the schemas do. Nothing imports src/lib/authoring.js or src/lib/json-schema.js.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { contractId, contractValidator } from './contracts.js';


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

/** The evaluation profile (policy authoring-evaluation) as shipped, held to its contract: the one statement of the semantics. */
export function evaluationProfile() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'src/policy/authoring-evaluation.json'), 'utf8'));
  const validate = contractValidator().getSchema('https://www.sidefx.io/contracts/policy/authoring-evaluation/v1.json');
  if (!validate || !validate(data)) throw new Error(`The evaluation profile violates its contract: ${JSON.stringify(validate?.errors ?? 'unknown contract')}`);
  return data;
}

/** The reference implementation's installed version and the version the lockfile locks, read from the files themselves. @param {string} name */
function installedVersions(name) {
  const installed = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'node_modules', name, 'package.json'), 'utf8')).version;
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package-lock.json'), 'utf8')).packages?.[`node_modules/${name}`]?.version;
  return { installed, lock };
}

/** @type {{profile: any, hyperjump: any} | undefined} */
let configured;

/**
 * The reference evaluator, configured exactly as the evaluation profile declares: its package at the declared version
 * (the installed one and the lockfile's must both equal it: a mismatch fails the measurement, it is never tolerated),
 * loaded from the declared module, with no retrieval of any kind (see reference()).
 */
export async function referenceConfiguration() {
  if (configured) return configured;
  const profile = evaluationProfile();
  const declared = profile.reference;
  const { installed, lock } = installedVersions(declared.package);
  if (installed !== declared.version || lock !== declared.version) {
    throw new Error(`Reference configuration mismatch: the profile declares ${declared.package}@${declared.version}, node_modules holds ${installed}, package-lock.json locks ${lock}`);
  }
  const hyperjump = await import(declared.module);
  configured = { profile, hyperjump };
  return configured;
}

let registered = 0;

/**
 * Evaluate the declared schema with the profile's reference implementation, independently of the consumer. The states
 * are the profile's: absent; unsupported (a dialect the profile does not name); invalid (the reference cannot evaluate
 * it: a malformed keyword value, a reference to anything outside the document, ...); evaluable, with a verdict per
 * instance. The reference never fetches: the schema is registered locally under a private URI, the global fetch is
 * replaced by a refusal while it runs, and a reference to any other resource is therefore unresolved (invalid). A verdict
 * is a boolean; anything else is a configuration mismatch and throws.
 * @param {unknown} schema @param {unknown[]} instances
 * @returns {Promise<{schema: 'absent'|'evaluable'|'invalid'|'unsupported', compiles: boolean, verdicts: ('valid'|'invalid'|'not-evaluated')[]}>}
 */
export async function reference(schema, instances) {
  const none = instances.map(() => /** @type {const} */ ('not-evaluated'));
  if (schema === undefined) return { schema: 'absent', compiles: false, verdicts: none };
  const { profile, hyperjump } = await referenceConfiguration();
  const dialect = profile.dialect.id;
  const named = schema !== null && typeof schema === 'object' && !Array.isArray(schema) ? /** @type {any} */ (schema).$schema : undefined;
  if (named !== undefined && named !== dialect && named !== `${dialect}#`) return { schema: 'unsupported', compiles: false, verdicts: none };
  const uri = `https://qualification.invalid/schema-${registered++}`;
  const realFetch = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => { throw new Error('retrieval is not permitted by the evaluation profile'); });
  try {
    /** @type {any} */
    let check;
    try {
      hyperjump.registerSchema(structuredClone(schema), uri, dialect);
      check = await hyperjump.validate(uri);
    } catch {
      return { schema: 'invalid', compiles: false, verdicts: none };
    }
    const verdicts = [];
    for (const instance of instances) {
      const result = check(structuredClone(instance));
      const verdict = typeof result === 'boolean' ? result : result?.valid;
      if (typeof verdict !== 'boolean') throw new Error(`Reference configuration mismatch: the validator returned ${typeof result}, not a verdict`);
      verdicts.push(/** @type {const} */ (verdict ? 'valid' : 'invalid'));
    }
    return { schema: 'evaluable', compiles: true, verdicts };
  } finally {
    globalThis.fetch = realFetch;
    try { hyperjump.unregisterSchema(uri); } catch { /* nothing registered */ }
  }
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
export async function verificationFacts({ caseId, check, view, candidate, delivered, producer, profile, runIds, reads, answers, checks, readRuns }) {
  const verification = check.evidence?.verification;
  const snapshot = verification?.contractSnapshot;
  const finalCall = delivered?.turns?.filter((/** @type {any} */ t) => t.action === 'CALL').at(-1);
  const pin = producer && { id: producer.id, revision: producer.revision, digest: canonicalDigest(producer.schema) };
  const same = (/** @type {any} */ a, /** @type {any} */ b) => a !== undefined && b !== undefined && canonical(a) === canonical(b);
  const errors = boundaryContract(caseId, 'verification', { id: contractId('workbench/authoring-verification.schema.json') }, verification).errors;
  let producerErrors = [{ message: 'No execution-pinned schema' }];
  if (producer) {
    const result = check.evidence?.result;
    const judged = await reference(producer.schema, result === undefined ? [] : [JSON.parse(JSON.stringify(result))]);
    producerErrors = result === undefined ? [{ message: 'No result to judge' }] : judged.schema !== 'evaluable' ? [{ message: 'Execution-pinned schema cannot be evaluated' }] : judged.verdicts[0] === 'valid' ? [] : [{ message: 'The result violates the execution-pinned schema' }];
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

/** The validation qualification corpus manifest (workbench/authoring/validation-corpus) the profile points to, held to its contract. */
export function validationCorpus() {
  const profile = evaluationProfile();
  const data = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, profile.corpus.manifest), 'utf8'));
  const validate = contractValidator().getSchema(contractId('workbench/authoring/validation-corpus.schema.json'));
  if (!validate || !validate(data)) throw new Error(`The validation corpus manifest violates its contract: ${JSON.stringify(validate?.errors ?? 'unknown contract')}`);
  return data;
}

/**
 * The facts observed/authoring-validation-corpus judges: for the manifest, whether it pins the commit the profile pins and
 * whether any case document declaring membership is unlisted; for each required case, what the observation run found, evaluated and
 * justified. Computed from the records the generic driver observed, never from an implementation's own claim.
 * @param {any} corpus the manifest @param {any[]} caseDocuments every case document the driver read
 * @param {Map<string, {imported: boolean, recorded: any[], proofs: string[]}>} validations by case id
 * @returns {{label: string, value: Record<string, unknown>}[]}
 */
export function validationCorpusFacts(corpus, caseDocuments, validations) {
  const profile = evaluationProfile();
  const listed = new Set(corpus.cases.map((/** @type {any} */ c) => c.caseId));
  const mapped = { supported: 'evaluable', invalid: 'invalid', unsupported: 'unsupported', absent: 'absent' };
  /** @type {{label: string, value: Record<string, unknown>}[]} */
  const facts = [{
    label: 'the corpus manifest',
    value: {
      subject: 'manifest', manifestCommit: corpus.corpus.commit, profileCommit: profile.corpus.commit,
      commitsEqual: corpus.corpus.commit === profile.corpus.commit, cases: corpus.cases.length,
      caseDocumentsNotListed: caseDocuments.filter((c) => c.corpora.includes(corpus.id) && !listed.has(c.caseId)).map((c) => c.caseId),
    },
  }];
  for (const required of corpus.cases) {
    const document = caseDocuments.find((c) => c.caseId === required.caseId);
    const seen = validations.get(required.caseId);
    const records = seen?.recorded ?? [];
    const names = new Set(seen?.proofs ?? []);
    const byName = new Map(records.map((/** @type {any} */ r) => [r.case, r]));
    const expectedSchema = (/** @type {any} */ r) => r.expectedSchema ?? 'evaluable';
    facts.push({
      label: `case ${required.caseId}`,
      value: {
        subject: 'case', caseId: required.caseId, found: !!document, member: document?.corpora.includes(corpus.id) === true, imported: seen?.imported === true,
        proofsRequired: required.proofs.length, proofsEvaluated: required.proofs.filter((/** @type {string} */ p) => byName.has(p)).length,
        missingProofs: required.proofs.filter((/** @type {string} */ p) => !names.has(p)),
        unevaluatedProofs: required.proofs.filter((/** @type {string} */ p) => {
          const r = byName.get(p);
          return !r || (r.schema === 'evaluable' && !['valid', 'invalid'].includes(r.stored));
        }),
        withoutExpectation: required.proofs.filter((/** @type {string} */ p) => {
          const r = byName.get(p);
          return !!r && r.expected === undefined && !['invalid', 'unsupported'].includes(r.expectedSchema);
        }),
        withoutProvenance: required.proofs.filter((/** @type {string} */ p) => {
          const r = byName.get(p);
          return !!r && ((r.expected !== undefined && !r.provenance) || (r.expectedSchema !== undefined && !r.schemaProvenance));
        }),
        unexpectedSchemaState: required.proofs.filter((/** @type {string} */ p) => {
          const r = byName.get(p);
          return !!r && /** @type {any} */ (mapped)[r.schemaStored] !== expectedSchema(r);
        }),
        unlistedProofs: [...names].filter((n) => !required.proofs.includes(n)),
      },
    });
  }
  return facts;
}

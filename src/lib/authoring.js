// @ts-check
/**
 * Capability authoring, grammar sidefx-capability-authoring v1 (docs/capability-authoring-port-assessment.md; Ring 0,
 * pure). The one generic mechanism every capability draft goes through, whatever its capability, business subject,
 * provider, language or profile: typed documents in, explicit edits, a reproducible candidate out, with its digests and
 * diagnostics. Nothing here selects behaviour by a capability's identity, and nothing confers execution, admission or
 * fulfillment authority: there is no readiness here, only what the document says and what is missing from it.
 *
 * Adapted, not copied, from the capability composition components of the SideFX platform repository
 * (tools/capability-composition/components at revision 1b56b2a92592085f5d3e81bfa19891bb918081f0, read 2026-11-14):
 *   feature.mjs composeFeature      ->  featureDiagnostics, featureText (the line form, its digest)
 *   contracts.mjs composeContracts  ->  contractsDiagnostics, discriminatorOf (the variants' discriminator)
 *   proof.mjs composeProof          ->  proofDiagnostics (each case's input held to the declared input contract)
 *   draft.mjs composeDraft          ->  digest binding only (candidate and request digests); no readiness
 * What did not cross (the assessment's boundary table): SQL JSON semantics (lax values, truncation, case-insensitive
 * collation, trailing-space comparison), the profile's restrictions (exactly three inquiries, scalar expectations, at
 * most twenty cases, one writer's identifier rule), every estate read, the compiler, the scaffold, the SQL mechanic, the
 * clone's rewriting and its success without fidelity documents (P02), and the draft's self-declared readiness (P03).
 * Partial structural checks are replaced by complete evaluation of the declared schema (P01: ./json-schema.js, for the
 * vocabulary contracts/workbench/authoring/vocabulary states, its keywords injected by the caller).
 *
 * Digest domains (P04), named in contracts/workbench/authoring-defs: canonical-json.v1 for documents, schemas, cases and
 * requests (./composition.js canonicalJson, UTF-8, SHA-256), utf8-text.v1 for a text's exact bytes (the feature's line
 * form, a source artifact, a request text as an estate call received it). No policy is imported: every bound is injected.
 */
import crypto from 'node:crypto';
import { canonicalJson } from './composition.js';

export { canonicalJson };

/**
 * @typedef {{id: 'sidefx-capability-authoring', version: 1}} Grammar
 * @typedef {{given?: string, when?: string, then?: string}} Scenario
 * @typedef {{capabilityId?: string, intent?: string, outcome?: string, inquiries: string[], scenario: Scenario}} Feature
 * @typedef {{contractId?: string, schema?: Record<string, unknown>}} DeclaredContract
 * @typedef {{variantId: string, classification: 'success'|'failure'}} Variant
 * @typedef {{input: DeclaredContract, output: DeclaredContract, variants: Variant[]}} Contracts
 * @typedef {{mediaType: string, text: string}} Source
 * @typedef {{role: string, ref: string}} Reference
 * @typedef {{language?: string, provider?: string, source?: Source, references: Reference[]}} Mechanic
 * @typedef {{name: string, input: Record<string, unknown>, expect?: {path: string, equals: unknown}}} ProofCase
 * @typedef {{
 *   grammar: Grammar, profile: {id: string} | null, feature: Feature, contracts: Contracts, mechanic: Mechanic,
 *   proof: {cases: ProofCase[]},
 * }} AuthoringDocument
 * @typedef {'grammar'|'feature'|'contracts'|'mechanic'|'proof'} Concern
 * @typedef {'feature'|'contracts'|'mechanic'|'proof'} CheckConcern
 * @typedef {{concern: Concern, code: string, pointer: string, keyword?: string, at?: string}} Diagnostic
 * @typedef {{domain: 'canonical-json.v1'|'utf8-text.v1', digest: string, bytes?: number}} Artifact
 * @typedef {'absent'|'supported'|'unsupported'|'invalid'} SchemaState
 * @typedef {'valid'|'invalid'|'unvalidated'|'unavailable'} CaseState
 * @typedef {{
 *   grammar: Grammar, digest: string, artifacts: Partial<Record<'feature'|'input'|'output'|'source'|'proof', Artifact>>,
 *   discriminator?: string, schemas: {input: SchemaState, output: SchemaState},
 *   cases: {name: string, state: CaseState, errors?: number}[], diagnostics: Diagnostic[], complete: boolean,
 * }} Candidate
 * @typedef {{ok: true} | {ok: false, unsupported: {pointer: string, keyword: string}[]}} VocabularyVerdict
 *   A declared schema held to contracts/workbench/authoring/vocabulary: the places and keywords it refused.
 * @typedef {import('./json-schema.js').Evaluation} Evaluation
 * @typedef {{
 *   vocabulary: (schema: unknown) => VocabularyVerdict,
 *   evaluate: (schema: unknown, instances: unknown[]) => Evaluation,
 * }} Judges
 *   What construction is handed: the vocabulary's generated validator and the evaluator bound to its keywords and the
 *   policy's time bound (the server wires both; src/server/workbench/authoring.js).
 */

/** The grammar this module implements. */
export const GRAMMAR = Object.freeze(/** @type {Grammar} */ ({ id: 'sidefx-capability-authoring', version: 1 }));

/** The concerns a person can ask the estate to check, in the page's order. */
export const CHECK_CONCERNS = Object.freeze(/** @type {CheckConcern[]} */ (['feature', 'contracts', 'mechanic', 'proof']));

/** SHA-256 of a text's exact UTF-8 bytes, as sha256:<hex> (utf8-text.v1). @param {string} text */
export const sha256 = (text) => `sha256:${crypto.createHash('sha256').update(text, 'utf8').digest('hex')}`;

/** A value's canonical-json.v1 digest. @param {unknown} value */
export const canonicalDigest = (value) => sha256(canonicalJson(value));

/** The UTF-8 length of a text. @param {string} text */
const bytesOf = (text) => Buffer.byteLength(text, 'utf8');

/** An empty document: an empty draft is a draft (revision 0). @returns {AuthoringDocument} */
export function emptyDocument() {
  return {
    grammar: { ...GRAMMAR },
    profile: null,
    feature: { inquiries: [], scenario: {} },
    contracts: { input: {}, output: {}, variants: [] },
    mechanic: { references: [] },
    proof: { cases: [] },
  };
}

/** Whether a document names the grammar this module implements (an import names any grammar it likes). @param {unknown} doc */
export function namesSupportedGrammar(doc) {
  const g = doc && typeof doc === 'object' ? /** @type {any} */ (doc).grammar : undefined;
  return !!g && typeof g === 'object' && g.id === GRAMMAR.id && g.version === GRAMMAR.version;
}

/**
 * The candidate's digest: canonical-json.v1 over the whole authoring document. The draft's title, ids, times, origin
 * and checks are not in the document, so a rename or a check never changes it, and the same document always makes the
 * same digest wherever it was written.
 * @param {AuthoringDocument} doc
 */
export const documentDigest = (doc) => canonicalDigest(doc);

/** A JSON pointer segment. @param {string|number} s */
const esc = (s) => String(s).replace(/~/g, '~0').replace(/\//g, '~1');

// ------------------------------------------------------------------ feature

/**
 * The feature's line form under grammar v1 (feature.mjs's header and scenario, with any number of inquiries): the
 * capability, intent, outcome and each inquiry, then given, when and then, one per line. Undefined while any member is
 * missing. Its digest is utf8-text.v1 over exactly this text.
 * @param {Feature} f
 */
export function featureText(f) {
  const s = f.scenario;
  if (!f.capabilityId || !f.intent || !f.outcome || !s.given || !s.when || !s.then) return undefined;
  return [`capability ${f.capabilityId}`, `intent: ${f.intent}`, `outcome: ${f.outcome}`, ...f.inquiries.map((q) => `inquiry: ${q}`), `given: ${s.given}`, `when: ${s.when}`, `then: ${s.then}`].join('\n');
}

/** @param {Feature} f @returns {Diagnostic[]} */
function featureDiagnostics(f) {
  /** @type {Diagnostic[]} */
  const d = [];
  const need = (/** @type {unknown} */ v, /** @type {string} */ code, /** @type {string} */ pointer) => {
    if (v === undefined) d.push({ concern: 'feature', code, pointer });
  };
  need(f.capabilityId, 'capability-id-required', '/feature/capabilityId');
  need(f.intent, 'intent-required', '/feature/intent');
  need(f.outcome, 'outcome-required', '/feature/outcome');
  need(f.scenario.given, 'given-required', '/feature/scenario/given');
  need(f.scenario.when, 'when-required', '/feature/scenario/when');
  need(f.scenario.then, 'then-required', '/feature/scenario/then');
  f.inquiries.forEach((q, i) => {
    if (f.inquiries.indexOf(q) !== i) d.push({ concern: 'feature', code: 'inquiry-duplicate', pointer: `/feature/inquiries/${i}` });
  });
  return d;
}

// ------------------------------------------------------------------ contracts

/** A contract id that names its version (…​.v<n>), as every SideFX contract id does. */
const VERSIONED = /\.v[0-9]+$/;

/**
 * The outcome property that names every declared variant (contracts.mjs discriminatorOf, without SQL semantics): a
 * property whose const is a variant id, or whose enum holds every variant id, for every variant; required properties
 * first, then by name in code-point order. Undefined when none does.
 * @param {Record<string, unknown> | undefined} schema @param {Variant[]} variants
 * @returns {{name: string, required: boolean} | undefined}
 */
export function discriminatorOf(schema, variants) {
  if (!schema || !variants.length) return undefined;
  const props = schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties) ? /** @type {Record<string, any>} */ (schema.properties) : {};
  const required = Array.isArray(schema.required) ? schema.required : [];
  const covers = (/** @type {any} */ p) =>
    p !== null && typeof p === 'object' && !Array.isArray(p) && variants.every((v) => p.const === v.variantId || (Array.isArray(p.enum) && p.enum.includes(v.variantId)));
  const found = Object.keys(props)
    .filter((name) => covers(props[name]))
    .map((name) => ({ name, required: required.includes(name) }))
    .sort((a, b) => Number(b.required) - Number(a.required) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return found[0];
}

/**
 * One declared schema's state and diagnostics, and (for the input) each case's verdict.
 * @param {'input'|'output'} which @param {DeclaredContract} c @param {Judges} judges @param {unknown[]} instances
 * @returns {{state: SchemaState, diagnostics: Diagnostic[], evaluation?: Evaluation}}
 */
function judgeSchema(which, c, judges, instances) {
  const base = `/contracts/${which}/schema`;
  if (c.schema === undefined) return { state: 'absent', diagnostics: [{ concern: 'contracts', code: 'schema-required', pointer: base }] };
  /** @type {Diagnostic[]} */
  const diagnostics = [];
  if (c.schema.type !== 'object') diagnostics.push({ concern: 'contracts', code: 'schema-not-object', pointer: `${base}/type` });
  const verdict = judges.vocabulary(c.schema);
  if (verdict.ok === false) {
    for (const u of verdict.unsupported) diagnostics.push({ concern: 'contracts', code: 'schema-unsupported', pointer: `${base}${u.pointer}`, keyword: u.keyword });
    return { state: 'unsupported', diagnostics };
  }
  const evaluation = judges.evaluate(c.schema, instances);
  if (evaluation.state === 'invalid') return { state: 'invalid', diagnostics: [...diagnostics, { concern: 'contracts', code: 'schema-invalid', pointer: base }] };
  return { state: 'supported', diagnostics, evaluation };
}

// ------------------------------------------------------------------ construction

/**
 * The candidate of a document: deterministic, so the same document always makes the same candidate (the digest, the
 * artifacts, the states and the diagnostics, in a fixed order). A schema whose evaluation passed its time bound is the
 * one exception: its cases are unavailable, and say so.
 * @param {AuthoringDocument} doc @param {Judges} judges
 * @returns {Candidate}
 */
export function construct(doc, judges) {
  /** @type {Diagnostic[]} */
  const diagnostics = [];
  /** @type {Candidate['artifacts']} */
  const artifacts = {};

  // Feature.
  const fd = featureDiagnostics(doc.feature);
  diagnostics.push(...fd);
  const text = featureText(doc.feature);
  if (text !== undefined && fd.length === 0) artifacts.feature = { domain: 'utf8-text.v1', digest: sha256(text), bytes: bytesOf(text) };

  // Contracts.
  const { input, output, variants } = doc.contracts;
  for (const which of /** @type {const} */ (['input', 'output'])) {
    const c = doc.contracts[which];
    if (c.contractId === undefined) diagnostics.push({ concern: 'contracts', code: 'contract-id-required', pointer: `/contracts/${which}/contractId` });
    else if (!VERSIONED.test(c.contractId)) diagnostics.push({ concern: 'contracts', code: 'contract-id-unversioned', pointer: `/contracts/${which}/contractId` });
  }
  if (input.contractId !== undefined && input.contractId === output.contractId) diagnostics.push({ concern: 'contracts', code: 'contract-ids-not-distinct', pointer: '/contracts/output/contractId' });
  const cases = doc.proof.cases;
  const inputJudged = judgeSchema('input', input, judges, cases.map((k) => k.input));
  const outputJudged = judgeSchema('output', output, judges, []);
  diagnostics.push(...inputJudged.diagnostics, ...outputJudged.diagnostics);
  if (input.schema !== undefined) artifacts.input = { domain: 'canonical-json.v1', digest: canonicalDigest(input.schema) };
  if (output.schema !== undefined) artifacts.output = { domain: 'canonical-json.v1', digest: canonicalDigest(output.schema) };
  variants.forEach((v, i) => {
    if (variants.findIndex((w) => w.variantId === v.variantId) !== i) diagnostics.push({ concern: 'contracts', code: 'variant-duplicate', pointer: `/contracts/variants/${i}/variantId` });
  });
  let discriminator;
  if (variants.length) {
    if (!variants.some((v) => v.classification === 'success')) diagnostics.push({ concern: 'contracts', code: 'variant-success-missing', pointer: '/contracts/variants' });
    if (output.schema !== undefined) {
      const found = discriminatorOf(output.schema, variants);
      if (!found) diagnostics.push({ concern: 'contracts', code: 'discriminator-missing', pointer: '/contracts/output/schema/properties' });
      else {
        discriminator = found.name;
        if (!found.required) diagnostics.push({ concern: 'contracts', code: 'discriminator-optional', pointer: `/contracts/output/schema/properties/${esc(found.name)}` });
      }
    }
  }

  // Mechanic: references and an artifact, as data.
  if (doc.profile === null) diagnostics.push({ concern: 'mechanic', code: 'profile-required', pointer: '/profile' });
  if (!doc.mechanic.source && doc.mechanic.references.length === 0) diagnostics.push({ concern: 'mechanic', code: 'mechanic-empty', pointer: '/mechanic' });
  if (doc.mechanic.source) artifacts.source = { domain: 'utf8-text.v1', digest: sha256(doc.mechanic.source.text), bytes: bytesOf(doc.mechanic.source.text) };

  // Proof: each case's input against the declared input contract, completely or not at all.
  if (cases.length === 0) diagnostics.push({ concern: 'proof', code: 'cases-required', pointer: '/proof/cases' });
  else artifacts.proof = { domain: 'canonical-json.v1', digest: canonicalDigest(cases) };
  /** @type {Candidate['cases']} */
  const caseStates = cases.map((k, i) => {
    if (cases.findIndex((o) => o.name === k.name) !== i) diagnostics.push({ concern: 'proof', code: 'case-name-duplicate', pointer: `/proof/cases/${i}/name` });
    const ev = inputJudged.evaluation;
    if (inputJudged.state !== 'supported' || !ev) {
      diagnostics.push({ concern: 'proof', code: 'case-input-unvalidated', pointer: `/proof/cases/${i}/input` });
      return { name: k.name, state: /** @type {CaseState} */ ('unvalidated') };
    }
    if (ev.state !== 'supported') {
      diagnostics.push({ concern: 'proof', code: 'case-evaluation-unavailable', pointer: `/proof/cases/${i}/input` });
      return { name: k.name, state: /** @type {CaseState} */ ('unavailable') };
    }
    const r = ev.results[i];
    if (r.valid) return { name: k.name, state: /** @type {CaseState} */ ('valid') };
    diagnostics.push({ concern: 'proof', code: 'case-input-invalid', pointer: `/proof/cases/${i}/input`, at: r.errors[0]?.at ?? '', ...(r.errors[0] ? { keyword: r.errors[0].keyword } : {}) });
    return { name: k.name, state: /** @type {CaseState} */ ('invalid'), errors: Math.max(1, r.errors.length) };
  });

  return {
    grammar: { ...GRAMMAR },
    digest: documentDigest(doc),
    artifacts,
    ...(discriminator !== undefined ? { discriminator } : {}),
    schemas: { input: inputJudged.state, output: outputJudged.state },
    cases: caseStates,
    diagnostics,
    complete: diagnostics.length === 0,
  };
}

// ------------------------------------------------------------------ requests to the estate (checks)

/**
 * The request a check of one concern sends to the estate: the concern's part of the document as the estate's
 * composition capabilities read a request (a capability id and that part), as canonical-json.v1 text. The estate call
 * receives exactly this text as its input; its digest (utf8-text.v1 over the text) is what binds the estate's answer to
 * this candidate. Members not written yet are absent, never invented.
 * @param {AuthoringDocument} doc @param {CheckConcern} concern
 * @returns {{text: string, digest: string}}
 */
export function requestOf(doc, concern) {
  const id = doc.feature.capabilityId;
  const f = doc.feature;
  /** @type {Record<string, unknown>} */
  const request =
    concern === 'feature'
      ? { capabilityId: id, feature: { intent: f.intent, outcome: f.outcome, inquiries: f.inquiries, given: f.scenario.given, when: f.scenario.when, then: f.scenario.then } }
      : concern === 'contracts'
        ? { capabilityId: id, contracts: doc.contracts }
        : concern === 'mechanic'
          ? { capabilityId: id, profile: doc.profile, mechanic: doc.mechanic }
          : { capabilityId: id, inputContract: doc.contracts.input, proof: doc.proof };
  const text = canonicalJson(request);
  return { text, digest: sha256(text) };
}

// ------------------------------------------------------------------ evidence (P02, P03)

/**
 * What a run's output says about one check (the estate's own record of its calls): the call that received exactly the
 * check's request text, and that capability's own result. Reads the output only; judges nothing in the result.
 *   exact        a call received exactly the request text, and the output carries that capability's result
 *   no-result    a call received exactly the request text, but the output carries no result of that capability
 *   other-input  the run called a capability with another request text: the estate judged something else
 *   no-call      the run called no capability with a request text
 * The request text a call received is its input's `input` member (or its payload's): the estate's composition
 * capabilities take {input: <request text>} (their declared request contracts, read 2026-11-14).
 * @param {Record<string, any>} output the run's output, as delivered @param {string} requestText
 * @returns {{binding: 'exact'|'no-result'|'other-input'|'no-call', target?: string, callDigest?: string, result?: Record<string, unknown>}}
 */
export function bindingOf(output, requestText) {
  const turns = Array.isArray(output.turns) ? output.turns : [];
  /** @param {any} t @returns {string | undefined} */
  const sent = (t) => {
    const i = t && typeof t.input === 'object' && t.input !== null ? t.input : undefined;
    const v = i && typeof i.input === 'string' ? i.input : i && i.payload && typeof i.payload === 'object' && typeof i.payload.input === 'string' ? i.payload.input : undefined;
    return v;
  };
  const calls = turns.filter((/** @type {any} */ t) => t && t.action === 'CALL' && typeof t.capability === 'string' && sent(t) !== undefined);
  if (!calls.length) return { binding: 'no-call' };
  const exact = calls.filter((/** @type {any} */ t) => sent(t) === requestText);
  if (!exact.length) return { binding: 'other-input', target: calls.at(-1).capability, callDigest: sha256(/** @type {string} */ (sent(calls.at(-1)))) };
  const call = exact.at(-1);
  const inv = output.invocationResult;
  const result = inv && typeof inv === 'object' && inv.executionTarget === call.capability && inv.result && typeof inv.result === 'object' && !Array.isArray(inv.result) ? inv.result : undefined;
  return { binding: result ? 'exact' : 'no-result', target: call.capability, callDigest: sha256(requestText), ...(result ? { result } : {}) };
}

/**
 * A check as the draft page draws it, from what is kept and what the conversation says of its turn (contracts/workbench/
 * authoring-defs evidenceState). Exact evidence is about the candidate it was asked about: bound when that is the
 * candidate as it stands, stale otherwise. Nothing else is ever drawn as about the candidate.
 * @param {{candidateDigest: string, evidence?: {binding: string, resultOmitted?: true}}} check
 * @param {string} current the candidate's digest now
 * @param {string | undefined} phase the turn's phase in its conversation (undefined when the turn is gone)
 * @param {boolean} [unreadable] the run's output could not be read just now
 * @returns {'proposed'|'running'|'bound'|'stale'|'unbound'|'incomplete'|'ended'|'unavailable'}
 */
export function evidenceState(check, current, phase, unreadable = false) {
  const e = check.evidence;
  if (e) {
    if (e.binding === 'other-input' || e.binding === 'no-call') return 'unbound';
    if (e.binding === 'no-result' || e.resultOmitted) return 'incomplete';
    return check.candidateDigest === current ? 'bound' : 'stale';
  }
  if (phase === 'ready') return 'proposed';
  if (phase === 'admitting' || phase === 'running') return 'running';
  if ((phase === 'completed' || phase === 'failed') && unreadable) return 'unavailable';
  return 'ended';
}

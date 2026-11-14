// @ts-check
/**
 * Profile definitions and candidate assessments (docs/authoring-conformance-plan.md 6.5; Ring 0, pure): a reusable
 * profile definition, delivered by an approved profile check and retained apart from any candidate, and the candidate
 * assessment, scoped to one candidate, request, profile revision and its read-back evidence. Generic: no profile,
 * obligation or form is named here; definitions arrive as data in the consumer's grammar (contracts/workbench/
 * authoring-profile v1) and the assessment is the newest verification record of a profile check
 * (contracts/workbench/authoring-verification v1 profileState).
 *
 *   deliveryOf    a profile check's kept result read as a delivery of the document's profile definition, or the reason
 *                 it is not one: outside the delivery grammar, a definition that is not the profile's id and revision,
 *                 a profile digest that is not the canonical digest of the definition, or another profile than the one
 *                 the check asked about
 *   verdictOf     the same for a check's kept evidence: only an exact answer delivers; a result too large to keep cannot
 *                 be read, and an answer the consumer judged nonconforming (its producer contract or the consumer
 *                 minimum violated) delivers nothing
 *   assessmentsOf every assessment a draft's checks hold, newest first: each profile check whose evidence carries a
 *                 verification record the consumer accepted (exact, conforming, about that very check) and whose answer
 *                 delivered the definition of the profile it was verified against; each verified only for the current
 *                 candidate and the current selection's profile pin (or no profile selection), stale otherwise, always
 *                 with its original subject (historical evidence is kept and marked, never reinterpreted)
 *   assessmentOf  the candidate's assessment: the newest of those, or unresolved when there is none
 */
import { canonicalDigest } from './authoring.js';

/**
 * @typedef {import('./authoring.js').CheckConcern} CheckConcern
 * @typedef {import('./authoring-projection.js').Rule} Rule
 * @typedef {{id: string, revision: string, digest: string}} ProfilePin
 *   authoring-profile v1 pin: a definition's id, revision and the canonical-json.v1 digest of the definition.
 * @typedef {{contractId?: string, schema?: Record<string, unknown> | boolean, projection: Rule[]}} ProfileForm
 * @typedef {{id: string, description?: string}} DeclaredObligation
 * @typedef {{id: string, revision: string, forms?: Partial<Record<CheckConcern, ProfileForm>>, obligations?: DeclaredObligation[]}} ProfileDefinition
 * @typedef {{profile: ProfilePin, definition: ProfileDefinition}} Delivery
 *   authoring-profile v1 delivery: a profile check's result read in the consumer's grammar.
 * @typedef {{source: 'grammar'} | {source: 'profile', profile: ProfilePin}} Selection
 *   authoring-profile v1 selection: a draft's request forms.
 * @typedef {'result-omitted'|'not-a-delivery'|'definition-mismatch'|'digest-mismatch'|'profile-mismatch'|'nonconforming'} DeliveryRefusal
 *   authoring-profile v1 refusal. result-omitted: the result was too large to keep, so nothing can be read from it;
 *   not-a-delivery: outside the delivery grammar; definition-mismatch: definition.id or revision is not profile's;
 *   digest-mismatch: profile.digest is not the definition's canonical digest; profile-mismatch: not the document's
 *   profile id the check asked about; nonconforming: the answer violated its pinned producer contract or the consumer
 *   minimum, so the consumer acts on nothing it delivered.
 * @typedef {{ok: true, delivery: Delivery} | {ok: false, reason: DeliveryRefusal, profile?: ProfilePin}} DeliveryVerdict
 *   profile: the pin the answer named, once it holds the delivery grammar.
 * @typedef {(delivery: Delivery) => boolean} DeliveryGrammar
 *   Whether a value holds the delivery grammar (authoring-profile v1 pin and definition, checked by its generated validator).
 * @typedef {{candidateDigest: string, requestDigest: string, profile: ProfilePin}} Subject
 * @typedef {{runId: string, outputDigest: string, pointer: string}} ObligationEvidence
 * @typedef {{id: string, state: 'pending'|'fulfilled'|'refused'|'unavailable', evidence: ObligationEvidence[]}} Obligation
 * @typedef {{
 *   subject: Subject, invocation: {runId: string, requestDigest: string, outputDigest: string},
 *   contractSnapshot: {id: string, revision: string, digest: string, schema: unknown}, obligations: Obligation[],
 * }} VerificationRecord
 *   authoring-verification v1: the consumer minimum kept with a check's evidence.
 * @typedef {{state: 'unresolved'}
 *   | {state: 'verified'|'stale', subject: Subject, profile: ProfilePin, obligations: Obligation[], evidence: {runId: string, outputDigest: string}}} ProfileState
 *   authoring-verification v1 profileState.
 * @typedef {{
 *   checkId: string, concern: string, candidateDigest: string, requestDigest: string,
 *   evidence?: {binding: string, runId: string, outputDigest: string, result?: unknown, resultOmitted?: boolean,
 *     conformance?: {state: string}, minimum?: {state: string}, verification?: VerificationRecord},
 * }} KeptCheck
 *   The members of a kept check (workbench/authoring-check v1) the profiles read.
 * @typedef {{check: KeptCheck, state: string}} DrawnCheck
 * @typedef {{profile: ProfilePin, definition: ProfileDefinition}} RetainedDefinition
 */

/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Whether two pins name the same definition: id, revision and digest.
 * @param {ProfilePin | undefined | null} a @param {ProfilePin | undefined | null} b
 */
export const samePin = (a, b) => !!a && !!b && a.id === b.id && a.revision === b.revision && a.digest === b.digest;

/**
 * Whether two selections choose the same forms.
 * @param {Selection} a @param {Selection} b
 */
export const sameSelection = (a, b) => (a.source === 'grammar' ? b.source === 'grammar' : b.source === 'profile' && samePin(a.profile, b.profile));

/**
 * A profile check's kept result, read as a delivery of the document's profile definition, or why it is not one. Only
 * the two members of the delivery grammar are read; any other member of the producer's result is not.
 * @param {unknown} result the check's kept result (evidence.result)
 * @param {string | undefined} profileId the document's profile id the check asked about
 * @param {DeliveryGrammar} grammar whether a value holds the delivery grammar (its generated validator)
 * @returns {DeliveryVerdict}
 */
export function deliveryOf(result, profileId, grammar) {
  if (!isObject(result) || !isObject(result.profile) || !isObject(result.definition)) return { ok: false, reason: 'not-a-delivery' };
  /** @type {Delivery} */
  const delivery = structuredClone({ profile: /** @type {ProfilePin} */ (result.profile), definition: /** @type {ProfileDefinition} */ (result.definition) });
  if (!grammar(delivery)) return { ok: false, reason: 'not-a-delivery' };
  const { profile, definition } = delivery;
  if (definition.id !== profile.id || definition.revision !== profile.revision) return { ok: false, reason: 'definition-mismatch', profile };
  if (canonicalDigest(definition) !== profile.digest) return { ok: false, reason: 'digest-mismatch', profile };
  if (profile.id !== profileId) return { ok: false, reason: 'profile-mismatch', profile };
  return { ok: true, delivery };
}

/**
 * What a check's kept evidence delivers: null when it is not an exact answer (nothing was answered to the request it
 * sent), else the delivery verdict of its result. A result too large to keep cannot be read, and an answer the consumer
 * judged nonconforming delivers nothing the consumer acts on.
 * @param {KeptCheck['evidence']} evidence @param {string | undefined} profileId @param {DeliveryGrammar} grammar
 * @returns {DeliveryVerdict | null}
 */
export function verdictOf(evidence, profileId, grammar) {
  if (evidence?.binding !== 'exact') return null;
  if (evidence.resultOmitted || evidence.result === undefined) return { ok: false, reason: 'result-omitted' };
  const verdict = deliveryOf(evidence.result, profileId, grammar);
  if (evidence.conformance?.state === 'violates' || evidence.minimum?.state === 'violated') {
    const named = verdict.ok === true ? verdict.delivery.profile : verdict.ok === false ? verdict.profile : undefined;
    return { ok: false, reason: 'nonconforming', ...(named ? { profile: named } : {}) };
  }
  return verdict;
}

/**
 * The verification record a profile check's evidence carries when the consumer accepted it as an assessment: an exact
 * answer whose result conformed to its pinned producer schema and met the consumer minimum, and whose record is about
 * this very check (its candidate and request, and the run its evidence was read from). The record's invocation names
 * the output by its canonical-json.v1 digest of the whole run output, the evidence's own outputDigest digests the bytes as
 * delivered, another fact, and the kept evidence holds only the result: so the output is not compared here (the record is built by the
 * consumer from this same evidence, src/lib/authoring-evidence.js, and names it). Null otherwise.
 * @param {KeptCheck} check @returns {VerificationRecord | null}
 */
export function acceptedRecordOf(check) {
  const e = check.evidence;
  const v = e?.verification;
  if (!e || !v || e.binding !== 'exact' || e.conformance?.state !== 'conforms' || e.minimum?.state !== 'met') return null;
  const about = v.subject.candidateDigest === check.candidateDigest && v.subject.requestDigest === check.requestDigest && v.invocation.requestDigest === check.requestDigest && v.invocation.runId === e.runId;
  return about ? v : null;
}

/**
 * Every assessment the draft's checks as drawn (newest first) hold, newest first: each profile check with an accepted
 * verification record whose answer delivered the definition of the profile it was verified against (an approved
 * profile check resolves a definition and assesses a candidate together). Each is verified only for the current
 * candidate and the current selection's profile pin (or no profile selection), stale otherwise, always with its
 * original subject. Its obligations are the record's, then each obligation the definition of its profile pin declares
 * and nothing claimed, pending without evidence (fulfilment is the producer's claim, never inferred).
 * @param {DrawnCheck[]} drawn @param {string} current the candidate's digest now @param {Selection} selection
 * @param {(delivery: Delivery, check: KeptCheck) => boolean} grammar the delivery grammar, for one check's answer
 * @param {RetainedDefinition[]} [retained] the person's retained definitions (declared obligations by pin)
 * @returns {Exclude<ProfileState, {state: 'unresolved'}>[]}
 */
export function assessmentsOf(drawn, current, selection, grammar, retained = []) {
  /** @type {Exclude<ProfileState, {state: 'unresolved'}>[]} */
  const out = [];
  for (const { check } of drawn) {
    if (check.concern !== 'profile') continue;
    const v = acceptedRecordOf(check);
    if (!v || !deliveryOf(check.evidence?.result, v.subject.profile.id, (d) => grammar(d, check)).ok) continue;
    const verified = v.subject.candidateDigest === current && (selection.source !== 'profile' || samePin(v.subject.profile, selection.profile));
    const claimed = new Set(v.obligations.map((o) => o.id));
    const declared = retained.find((r) => samePin(r.profile, v.subject.profile))?.definition.obligations ?? [];
    out.push({
      state: verified ? 'verified' : 'stale',
      subject: structuredClone(v.subject),
      profile: structuredClone(v.subject.profile),
      obligations: [...structuredClone(v.obligations), ...declared.filter((o) => !claimed.has(o.id)).map((o) => ({ id: o.id, state: /** @type {const} */ ('pending'), evidence: [] }))],
      // The read-back run and its output, as the record names them (the output by its canonical digest).
      evidence: { runId: v.invocation.runId, outputDigest: v.invocation.outputDigest },
    });
  }
  return out;
}

/**
 * The candidate's profile assessment: the newest of assessmentsOf, or unresolved when there is none (an imported or
 * copied draft, or one whose profile checks delivered nothing the consumer accepted).
 * @param {DrawnCheck[]} drawn @param {string} current @param {Selection} selection
 * @param {(delivery: Delivery, check: KeptCheck) => boolean} grammar @param {RetainedDefinition[]} [retained]
 * @returns {ProfileState}
 */
export function assessmentOf(drawn, current, selection, grammar, retained = []) {
  return assessmentsOf(drawn, current, selection, grammar, retained)[0] ?? { state: 'unresolved' };
}

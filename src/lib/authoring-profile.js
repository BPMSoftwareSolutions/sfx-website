// @ts-check
/**
 * Profile definitions and candidate assessments (docs/authoring-conformance-plan.md 6.5; Ring 0, pure): a reusable
 * profile definition, delivered by an approved profile check and retained apart from any candidate, and the candidate
 * assessment, scoped to one candidate, request, profile revision and its read-back evidence. Generic: no profile,
 * obligation or form is named here; definitions arrive as data in the consumer's grammar (contracts/workbench/
 * authoring-profile v1) and the assessment is the newest verification record of a profile check
 * (contracts/workbench/authoring-verification v1 profileState).
 *
 * The PR track fills these. Until then no delivery is accepted (nothing is retained) and every candidate is unresolved,
 * which is the truthful state before any profile check is verified.
 */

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
 * @typedef {'not-a-delivery'|'definition-mismatch'|'digest-mismatch'|'profile-mismatch'} DeliveryRefusal
 *   not-a-delivery: outside the delivery grammar; definition-mismatch: definition.id or revision is not profile's;
 *   digest-mismatch: profile.digest is not the definition's canonical digest; profile-mismatch: not the document's
 *   profile id the check asked about.
 * @typedef {{ok: true, delivery: Delivery} | {ok: false, reason: DeliveryRefusal}} DeliveryVerdict
 * @typedef {{candidateDigest: string, requestDigest: string, profile: ProfilePin}} Subject
 * @typedef {{id: string, state: 'pending'|'fulfilled'|'refused'|'unavailable', evidence: {runId: string, outputDigest: string, pointer: string}[]}} Obligation
 * @typedef {{state: 'unresolved'}
 *   | {state: 'verified'|'stale', subject: Subject, profile: ProfilePin, obligations: Obligation[], evidence: {runId: string, outputDigest: string}}} ProfileState
 *   authoring-verification v1 profileState.
 * @typedef {{check: {concern: string, candidateDigest: string, evidence?: Record<string, any>}, state: string}} DrawnCheck
 */

/**
 * A profile check's kept result, read as a delivery of the document's profile definition, or why it is not one.
 * @param {unknown} result the check's kept result (evidence.result)
 * @param {string} profileId the document's profile id the check asked about
 * @param {(definition: unknown) => boolean} grammar whether a value holds the delivery grammar (its generated validator)
 * @returns {DeliveryVerdict}
 */
export function deliveryOf(result, profileId, grammar) {
  void result;
  void profileId;
  void grammar;
  return { ok: false, reason: 'not-a-delivery' };
}

/**
 * The candidate's profile assessment, from the draft's checks as drawn (newest first): the newest profile check whose
 * evidence carries a verification record, verified only for the current candidate and the current selection's profile
 * pin, stale otherwise; unresolved when there is none.
 * @param {DrawnCheck[]} drawn @param {string} current the candidate's digest now @param {Selection} selection
 * @returns {ProfileState}
 */
export function assessmentOf(drawn, current, selection) {
  void drawn;
  void current;
  void selection;
  return { state: 'unresolved' };
}

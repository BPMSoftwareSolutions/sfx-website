// @ts-check
/**
 * Capability authoring evidence (docs/authoring-conformance-plan.md 6.2, 6.4; Ring 0, pure): what a run's output says
 * about one check, what verifies it, and how the draft page draws a check from what is kept. Generic: nothing here names
 * a capability, a producer member or a profile; where estate data is read, the pointer is injected (policy/workbench
 * authoring.verification). Nothing confers admission or fulfilment: correlation is not verification.
 *
 *   bindingOf      the FINAL CALL alone (no backward search): the request it received (text byte-for-byte, a structured
 *                  payload by its canonical-json.v1 text), its target, that call's own result, and its execution
 *                  association, read from that turn only through the injected pointers
 *   snapshotOf     the execution-pinned producer schema from the established scenario read's answer, accepted only when
 *                  it names the pinned contract, at the pinned revision, with the pinned canonical digest
 *   conformanceOf  the kept result against that schema, by the consumer's own evaluator (the injected judges)
 *   minimumOf      the consumer verification minimum (contracts/workbench/authoring-verification v1): the record built
 *                  from the evidence, held to its generated validator; a producer schema never lowers it
 *   evidenceState  exact evidence is correlated until a verification record conforms; then bound for the current
 *                  candidate, stale for an earlier one; nonconforming when the result or the minimum is refused (the
 *                  result preserved)
 */
import { canonicalDigest, canonicalJson, sha256 } from './authoring.js';
import { resolvePointer } from './projection.js';

/**
 * @typedef {'exact'|'no-result'|'other-input'|'no-call'} BindingKind
 * @typedef {'proposed'|'running'|'bound'|'stale'|'correlated'|'nonconforming'|'unbound'|'incomplete'|'ended'|'unavailable'} DrawnState
 *   contracts/workbench/authoring-check v1 state: one enum, everywhere.
 * @typedef {{id: string, revision: string, digest: string}} Pin
 *   An identity the estate names as data (a producer contract, a profile definition).
 * @typedef {{resultContract: string, profile: string}} ExecutionPointers
 *   Where the final CALL turn names its execution association (policy/workbench authoring.verification.execution).
 * @typedef {{resultContract?: Pin, profile?: Pin}} Execution
 *   What the final CALL turn associates its execution with (authoring-check v1 execution); absent members: no association.
 * @typedef {{id: string, revision: string, digest: string, schema: Record<string, unknown> | boolean}} Snapshot
 *   The execution-pinned producer schema as the established scenario read answered it (authoring-check v1 snapshot).
 * @typedef {{at: string, keyword: string}} Finding
 * @typedef {'execution-contract-absent'|'snapshot-unavailable'|'snapshot-mismatch'|'snapshot-too-large'|'schema-unsupported'|'schema-invalid'|'evaluation-unavailable'} ConformanceReason
 * @typedef {{state: 'conforms'|'violates'|'unavailable', reason?: ConformanceReason, errors?: Finding[]}} Conformance
 * @typedef {'execution-profile-absent'|'snapshot-absent'|'profile-mismatch'|'obligation-claims-malformed'|'record-invalid'} MinimumReason
 * @typedef {{state: 'met'|'violated'|'unavailable', reason?: MinimumReason, problems?: Finding[]}} Minimum
 * @typedef {'pending'|'fulfilled'|'refused'|'unavailable'} ObligationState
 * @typedef {{id: string, state: ObligationState, evidence: {runId: string, outputDigest: string, pointer: string}[]}} Obligation
 * @typedef {{
 *   subject: {candidateDigest: string, requestDigest: string, profile: Pin},
 *   invocation: {runId: string, requestDigest: string, outputDigest: string},
 *   contractSnapshot: Snapshot,
 *   obligations: Obligation[],
 * }} Verification
 *   A record valid against contracts/workbench/authoring-verification v1 (its generated validator decides).
 * @typedef {{
 *   runId: string, readAt: string, outputDigest: string, binding: BindingKind, target?: string, callDigest?: string,
 *   result?: Record<string, unknown>, resultDigest?: string, resultOmitted?: true,
 *   execution?: Execution, snapshot?: Snapshot, conformance?: Conformance, minimum?: Minimum, verification?: Verification,
 * }} Evidence
 *   What a check keeps once its run's output was read (authoring-check v1 evidence). Written once, never rewritten.
 * @typedef {{binding: BindingKind, target?: string, callDigest?: string, result?: Record<string, unknown>, execution?: Execution}} Binding
 * @typedef {{candidateDigest: string, evidence?: Evidence}} DrawnCheck
 * @typedef {((data: unknown) => boolean) & {errors?: {instancePath: string, keyword: string}[] | null}} RecordValidator
 *   The generated validator of contracts/workbench/authoring-verification v1 (src/generated/validators).
 */

/** The longest finding list a conformance or a minimum keeps (authoring-check v1 conformance/minimum maxItems). */
const FINDINGS_MAX = 50;
/** An identifier's syntax (workbench/authoring-defs v1 identifier): a call target outside it is not readable. */
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,199}$/;
/** A canonical digest's syntax (workbench/authoring-defs v1 digest). */
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** The obligation states a claim may name (workbench/authoring-verification v1 obligation state). */
const OBLIGATION_STATES = new Set(['pending', 'fulfilled', 'refused', 'unavailable']);
/** An obligation id's syntax, as a definition declares one (workbench/authoring-profile v1 obligation id). */
const OBLIGATION_ID = /^[^\u0000-\u001f\u007f]{1,200}$/;

/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const bounded = (v) => typeof v === 'string' && v.length >= 1 && v.length <= 200;
/** @param {string} at @param {string} keyword @returns {Finding} */
const finding = (at, keyword) => ({ at: at.slice(0, 2000), keyword: keyword.slice(0, 200) });

/**
 * A pin the estate names, held to the consumer's own grammar (authoring-check v1 pin): an id and a revision as text and
 * a canonical digest. Anything else is no pin (a revision written as a number is outside the grammar, not coerced).
 * @param {unknown} v @returns {Pin | undefined}
 */
function pinOf(v) {
  if (!isObject(v) || !bounded(v.id) || !bounded(v.revision) || typeof v.digest !== 'string' || !DIGEST.test(v.digest)) return undefined;
  return { id: v.id, revision: v.revision, digest: v.digest };
}

/**
 * The request a CALL turn received, as text: its input's `input` member, else its payload's (the estate's composition
 * capabilities take {input: <request>}: their declared request contracts, read 2026-11-14). Text is kept byte-for-byte;
 * a structured value (an object or an array) by its canonical-json.v1 text. Anything else is no readable request.
 * @param {Record<string, any>} turn @returns {string | undefined}
 */
function receivedOf(turn) {
  const input = turn.input;
  if (!isObject(input)) return undefined;
  const value = input.input !== undefined ? input.input : isObject(input.payload) ? input.payload.input : undefined;
  if (typeof value === 'string') return value;
  return value !== null && typeof value === 'object' ? canonicalJson(value) : undefined;
}

/**
 * The execution association a CALL turn names, at the injected pointers; a member that is not a pin is absent.
 * @param {Record<string, any>} turn @param {ExecutionPointers} pointers @returns {Execution}
 */
function executionOf(turn, pointers) {
  const resultContract = pinOf(resolvePointer(turn, pointers.resultContract));
  const profile = pinOf(resolvePointer(turn, pointers.profile));
  return { ...(resultContract ? { resultContract } : {}), ...(profile ? { profile } : {}) };
}

/**
 * What a run's output says about one check: the FINAL CALL alone (the estate's own record of its calls). An earlier
 * call is kept in the output for inspection, never borrowed for a later result.
 *   exact        the final call received exactly the request, and the output carries that capability's result
 *   no-result    the final call received exactly the request, but the output carries no result of its capability
 *   other-input  the final call received another request: the estate judged something else
 *   no-call      there is no CALL, or the final one names no readable request or target
 * The execution association is read from the final call's own turn (pointers injected from policy), and only when it
 * received exactly the request. The run's own result (its invocationResult), when it has one, is returned whatever the
 * binding, so it is preserved as delivered: the binding alone says what it is about, and only exact makes it about this
 * request.
 * @param {Record<string, any>} output the run's output, as delivered
 * @param {string} requestText the check's exact request text
 * @param {ExecutionPointers} pointers where the final CALL turn names its execution association (policy)
 * @returns {Binding}
 */
export function bindingOf(output, requestText, pointers) {
  const inv = output.invocationResult;
  const ran = isObject(inv) && isObject(inv.result) ? { result: /** @type {Record<string, unknown>} */ (inv.result) } : {};
  const turns = Array.isArray(output.turns) ? output.turns : [];
  const call = turns.filter((/** @type {unknown} */ t) => isObject(t) && t.action === 'CALL').at(-1);
  if (!call) return { binding: 'no-call', ...ran };
  const received = receivedOf(call);
  const target = call.capability;
  if (received === undefined || typeof target !== 'string' || !IDENTIFIER.test(target)) return { binding: 'no-call', ...ran };
  const callDigest = sha256(received);
  if (received !== requestText) return { binding: 'other-input', target, callDigest, ...ran };
  const execution = executionOf(call, pointers);
  const exact = isObject(inv) && inv.executionTarget === target && 'result' in ran;
  return { binding: exact ? 'exact' : 'no-result', target, callDigest, execution, ...ran };
}

/**
 * The execution-pinned producer schema from the established scenario read's answer (external/sfx-api/scenario v1, read
 * with detailId contract:<revision>): accepted only when its detail names the pinned contract (label), at the pinned
 * revision (the detail's definitionPk, else the answer's capabilityVersionPk, compared as text) and its body's
 * canonical-json.v1 digest is the pinned digest. A body past the bound is not kept, so it cannot pin anything.
 * @param {unknown} body the scenario answer, as the client validated it
 * @param {Pin} pin the execution's resultContract
 * @param {number} maxBytes the snapshot's bound (policy authoring.verification.snapshotMaxBytes), canonical bytes
 * @returns {{ok: true, snapshot: Snapshot} | {ok: false, reason: 'snapshot-mismatch'|'snapshot-too-large'}}
 */
export function snapshotOf(body, pin, maxBytes) {
  const detail = isObject(body) ? body.detail : undefined;
  if (!isObject(detail) || !Object.hasOwn(detail, 'body')) return { ok: false, reason: 'snapshot-mismatch' };
  const schema = detail.body;
  if (!isObject(schema) && typeof schema !== 'boolean') return { ok: false, reason: 'snapshot-mismatch' };
  const named = detail.definitionPk ?? (isObject(body) && isObject(body.identity) ? body.identity.capabilityVersionPk : undefined);
  const revision = typeof named === 'string' || typeof named === 'number' ? String(named) : undefined;
  if (detail.label !== pin.id || revision !== pin.revision) return { ok: false, reason: 'snapshot-mismatch' };
  const text = canonicalJson(schema);
  if (Buffer.byteLength(text, 'utf8') > maxBytes) return { ok: false, reason: 'snapshot-too-large' };
  if (sha256(text) !== pin.digest) return { ok: false, reason: 'snapshot-mismatch' };
  return { ok: true, snapshot: { id: pin.id, revision: pin.revision, digest: pin.digest, schema } };
}

/**
 * The kept result against the snapshot's schema, by the consumer's own evaluator: conforms, violates (its first 50
 * findings), or unavailable with why (a keyword the vocabulary does not hold, a schema that does not compile, an
 * evaluation past its bound). A schema of true conforms; it never lowers the consumer minimum (minimumOf).
 * @param {unknown} result @param {Record<string, unknown> | boolean} schema
 * @param {import('./authoring.js').Judges} judges
 * @returns {Conformance}
 */
export function conformanceOf(result, schema, judges) {
  if (typeof schema !== 'boolean' && !judges.vocabulary(schema).ok) return { state: 'unavailable', reason: 'schema-unsupported' };
  const evaluation = judges.evaluate(schema, [result]);
  if (evaluation.state === 'invalid') return { state: 'unavailable', reason: 'schema-invalid' };
  if (evaluation.state === 'unsupported') return { state: 'unavailable', reason: 'schema-unsupported' };
  if (evaluation.state === 'unavailable') return { state: 'unavailable', reason: 'evaluation-unavailable' };
  const verdict = evaluation.results[0];
  if (verdict?.valid) return { state: 'conforms' };
  const errors = (verdict?.errors ?? []).slice(0, FINDINGS_MAX).map((e) => finding(String(e.at), String(e.keyword)));
  return { state: 'violates', errors: errors.length ? errors : [finding('', 'false')] };
}

/**
 * The obligations a producer's result claims at the injected pointer ([{id, state}]), each with the evidence of its
 * claim (this run, this output, the claim's own pointer), or the findings that make the claims malformed. No claims
 * member is no claim; anything but an array of distinct {id, state} is malformed.
 * @param {unknown} result @param {string} pointer @param {{runId: string, outputDigest: string}} run
 * @returns {{ok: true, obligations: Obligation[]} | {ok: false, problems: Finding[]}}
 */
function claimsOf(result, pointer, run) {
  const claims = resolvePointer(result, pointer);
  if (claims === undefined) return { ok: true, obligations: [] };
  if (!Array.isArray(claims)) return { ok: false, problems: [finding(pointer, 'type')] };
  /** @type {Finding[]} */
  const problems = [];
  const seen = new Set();
  claims.forEach((claim, i) => {
    const at = `${pointer}/${i}`;
    if (!isObject(claim)) problems.push(finding(at, 'type'));
    else if (typeof claim.id !== 'string' || !OBLIGATION_ID.test(claim.id)) problems.push(finding(`${at}/id`, 'id'));
    else if (!OBLIGATION_STATES.has(claim.state)) problems.push(finding(`${at}/state`, 'enum'));
    else if (seen.has(claim.id)) problems.push(finding(`${at}/id`, 'uniqueItems'));
    else seen.add(claim.id);
  });
  if (problems.length) return { ok: false, problems: problems.slice(0, FINDINGS_MAX) };
  return {
    ok: true,
    obligations: claims.map((claim, i) => ({ id: claim.id, state: claim.state, evidence: [{ runId: run.runId, outputDigest: run.outputDigest, pointer: `${pointer}/${i}` }] })),
  };
}

/**
 * The consumer verification minimum for exact evidence (contracts/workbench/authoring-verification v1): the record
 * built from what is kept, held to the record's generated validator.
 *   subject      the candidate and request the check asked about, and the execution profile pin: it must name the
 *                document's profile id (at the check's revision) and, when the person retained a definition with that
 *                id and revision, carry that definition's digest
 *   invocation   this run, the request its final call received, the canonical digest of the output as delivered
 *   snapshot     the execution-pinned producer schema (snapshotOf)
 *   obligations  the result's claims (at the injected pointer), each with its evidence; and every obligation the
 *                retained definition declares that the result does not claim, pending without evidence
 * No execution profile, or no snapshot: unavailable. A profile that is not the document's, malformed claims or an invalid
 * record: violated, with its findings. Valid: met, with the record.
 * @param {{
 *   candidateDigest: string, requestDigest: string, runId: string, callDigest: string, outputDigest: string,
 *   execution: Execution, snapshot?: Snapshot, result: unknown, documentProfileId: string | null,
 *   retained: {profile: Pin, definition: {obligations?: {id: string}[]}} | null, claimsPointer: string,
 * }} at
 * @param {RecordValidator} validate
 * @returns {{minimum: Minimum, verification?: Verification}}
 */
export function minimumOf(at, validate) {
  const profile = at.execution.profile;
  if (!profile) return { minimum: { state: 'unavailable', reason: 'execution-profile-absent' } };
  if (!at.snapshot) return { minimum: { state: 'unavailable', reason: 'snapshot-absent' } };
  if (profile.id !== at.documentProfileId) return { minimum: { state: 'violated', reason: 'profile-mismatch', problems: [finding('/subject/profile/id', 'const')] } };
  if (at.retained && at.retained.profile.digest !== profile.digest) {
    return { minimum: { state: 'violated', reason: 'profile-mismatch', problems: [finding('/subject/profile/digest', 'const')] } };
  }
  const claimed = claimsOf(at.result, at.claimsPointer, { runId: at.runId, outputDigest: at.outputDigest });
  if ('problems' in claimed) return { minimum: { state: 'violated', reason: 'obligation-claims-malformed', problems: claimed.problems } };
  const ids = new Set(claimed.obligations.map((o) => o.id));
  const declared = (at.retained?.definition.obligations ?? []).filter((o) => !ids.has(o.id)).map((o) => ({ id: o.id, state: /** @type {const} */ ('pending'), evidence: [] }));
  /** @type {Verification} */
  const record = {
    subject: { candidateDigest: at.candidateDigest, requestDigest: at.requestDigest, profile },
    invocation: { runId: at.runId, requestDigest: at.callDigest, outputDigest: at.outputDigest },
    contractSnapshot: at.snapshot,
    obligations: [...claimed.obligations, ...declared],
  };
  if (validate(record)) return { minimum: { state: 'met' }, verification: record };
  const problems = (validate.errors ?? []).slice(0, FINDINGS_MAX).map((e) => finding(String(e.instancePath), String(e.keyword)));
  return { minimum: { state: 'violated', reason: 'record-invalid', problems: problems.length ? problems : [finding('', 'schema')] } };
}

/** The canonical-json.v1 digest of a run's output as delivered (the verification record's invocation.outputDigest). */
export const outputDigestOf = (/** @type {unknown} */ output) => canonicalDigest(output);

/**
 * A check as the draft page draws it, from what is kept and what the conversation says of its turn
 * (contracts/workbench/authoring-check v1 state). Exact evidence is only correlated until its kept verification record
 * conforms; a kept result or record the producer's pinned schema or the consumer minimum refuses is nonconforming.
 * @param {DrawnCheck} check
 * @param {string} current the candidate's digest now
 * @param {string | undefined} phase the turn's phase in its conversation (undefined when the turn is gone)
 * @param {boolean} [unreadable] the run's output could not be read just now
 * @returns {DrawnState}
 */
export function evidenceState(check, current, phase, unreadable = false) {
  const e = check.evidence;
  if (e) {
    if (e.binding === 'other-input' || e.binding === 'no-call') return 'unbound';
    if (e.binding === 'no-result' || e.resultOmitted) return 'incomplete';
    if (e.conformance?.state === 'violates' || e.minimum?.state === 'violated') return 'nonconforming';
    if (e.verification && e.conformance?.state === 'conforms' && e.minimum?.state === 'met') return check.candidateDigest === current ? 'bound' : 'stale';
    return 'correlated';
  }
  if (phase === 'ready') return 'proposed';
  if (phase === 'admitting' || phase === 'running') return 'running';
  if ((phase === 'completed' || phase === 'failed') && unreadable) return 'unavailable';
  return 'ended';
}

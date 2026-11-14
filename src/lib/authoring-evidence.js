// @ts-check
/**
 * Capability authoring evidence (docs/authoring-conformance-plan.md 6.2, 6.4; Ring 0, pure): what a run's output says
 * about one check, and how the draft page draws a check from what is kept. Generic: nothing here names a capability, a
 * producer member or a profile; where estate data is read, the pointer is injected (policy/workbench
 * authoring.verification). Nothing confers admission or fulfilment: correlation is not verification.
 *
 * The conformance build's target (contracts/workbench/authoring-check v1; the EV track fills it):
 *   bindingOf      the FINAL CALL alone: its request (text byte-for-byte, a structured payload by its canonical-json.v1
 *                  text), its target and that call's own result, and its execution association read from that turn only
 *                  through the injected pointers
 *   evidenceState  exact evidence is correlated until a verification record conforms; then bound for the current
 *                  candidate, stale for an earlier one; nonconforming when the result or the minimum is refused
 * Until then both keep the port's behaviour (the last call that received exactly the request; exact evidence drawn
 * bound or stale).
 */
import { sha256 } from './authoring.js';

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
 * @typedef {{state: 'conforms'|'violates'|'unavailable', reason?: 'execution-contract-absent'|'snapshot-unavailable'|'snapshot-mismatch'|'evaluation-unavailable'|'schema-invalid', errors?: Finding[]}} Conformance
 * @typedef {{state: 'met'|'violated'|'unavailable', reason?: 'execution-profile-absent'|'snapshot-absent'|'profile-mismatch'|'obligation-claims-malformed'|'record-invalid', problems?: Finding[]}} Minimum
 * @typedef {Record<string, unknown>} Verification
 *   A record valid against contracts/workbench/authoring-verification v1 (its generated validator decides).
 * @typedef {{
 *   runId: string, readAt: string, outputDigest: string, binding: BindingKind, target?: string, callDigest?: string,
 *   result?: Record<string, unknown>, resultDigest?: string, resultOmitted?: true,
 *   execution?: Execution, snapshot?: Snapshot, conformance?: Conformance, minimum?: Minimum, verification?: Verification,
 * }} Evidence
 *   What a check keeps once its run's output was read (authoring-check v1 evidence). Written once, never rewritten.
 * @typedef {{binding: BindingKind, target?: string, callDigest?: string, result?: Record<string, unknown>, execution?: Execution}} Binding
 * @typedef {{candidateDigest: string, evidence?: Evidence}} DrawnCheck
 */

/**
 * What a run's output says about one check (the estate's own record of its calls).
 *   exact        the call received exactly the request text, and the output carries that capability's result
 *   no-result    the call received exactly the request text, but the output carries no result of that capability
 *   other-input  the call received another request: the estate judged something else
 *   no-call      the run called no capability with a readable request
 * The request a call received is its input's `input` member (or its payload's): the estate's composition capabilities
 * take {input: <request>} (their declared request contracts, read 2026-11-14).
 * @param {Record<string, any>} output the run's output, as delivered
 * @param {string} requestText the check's exact request text
 * @param {ExecutionPointers} [pointers] where the final CALL turn names its execution association (policy)
 * @returns {Binding}
 */
export function bindingOf(output, requestText, pointers) {
  void pointers; // read by the final-call correlation (EV); the port's correlation reads no association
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
 * A check as the draft page draws it, from what is kept and what the conversation says of its turn
 * (contracts/workbench/authoring-check v1 state).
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
    return check.candidateDigest === current ? 'bound' : 'stale';
  }
  if (phase === 'ready') return 'proposed';
  if (phase === 'admitting' || phase === 'running') return 'running';
  if ((phase === 'completed' || phase === 'failed') && unreadable) return 'unavailable';
  return 'ended';
}

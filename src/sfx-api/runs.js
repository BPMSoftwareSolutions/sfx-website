// @ts-check
/**
 * Objective runs through the declared SideFX API (docs/workbench-plan.md section 2; Ring 0): admitting a
 * person's approved objective to OV3 (admitRun, never retried, W2) and reading the run it started (readRun,
 * readRunOutput), always with that person's own bearer (W3). Every body sent and every answer read is
 * validated by its contract in contracts/external/sfx-api/ (H3, H4); only the composition root imports this
 * module (G1). A credential never reaches a disposition.
 *
 * Each operation turns the transport's outcome (./client.js) into one disposition, so no caller sees an HTTP
 * status it has to interpret, a refusal body or an unvalidated member:
 *
 *   admit       an answer: admitted, with the run id. 401: ended (the person's API session is over; nothing was
 *               admitted). Another 4xx refusal: refused, with its status and code, a failed dispatch's message
 *               being its code when shaped like one (IDEMPOTENCY_KEY_CONFLICT; nothing runs). A 5xx, a
 *               timeout, a network failure or an answer outside its contract: uncertain, because the request
 *               was sent and nothing settles whether the run exists (plan section 6; W2). A body its contract
 *               refuses: invalid-request, and nothing was sent.
 *   admitAction the same, for one approved run of a declared action, its body its own contract (action-<id>)
 *   payloadMembers  the members an action's body contract requires of its payload (the declared input's), so an action
 *               about a delivered turn takes them from that turn's outcome by name (the review's retrieval, U8)
 *   read        an answer naming the run asked for (both run ids): run, with the digest of its bytes; any other
 *   readOutput  run id: unavailable. 404: not-found. 401: ended. Anything else: unavailable.
 */

import { schemas } from '../generated/sfx-api.js';
import { failureOf } from './client.js';
import { admissionBodyOf, bytesOf } from '../lib/admission-body.js';

/**
 * @typedef {'timeout'|'network'|'status'|'not-json'|'too-large'|'contract'} UnavailableReason
 * @typedef {{kind: 'admitted', runId: string}
 *   | {kind: 'refused', status: number, code: string}
 *   | {kind: 'ended'}
 *   | {kind: 'uncertain', reason: UnavailableReason}
 *   | {kind: 'invalid-request'}} Admission
 *   admitted: the API answered a run id. refused: it answered a contracted 4xx refusal (nothing runs). ended: 401,
 *   the person's API session ended. uncertain: the request was sent and no answer settles it (a 5xx, a timeout,
 *   a network failure, an answer outside its contract), so the run may exist (W2). invalid-request: the body
 *   violated its contract and nothing was sent.
 * @typedef {{kind: 'run', run: Record<string, unknown> | null, digest: string}
 *   | {kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable', cause: import('./client.js').ReadFailure}} RunRead
 *   run: the run store's answer (external/sfx-api/run); null while the run's document isn't written yet.
 * @typedef {{kind: 'output', output: Record<string, unknown>, digest: string, text: string}
 *   | {kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable', cause: import('./client.js').ReadFailure}} OutputRead
 *   unavailable: with its cause (client.js ReadFailure: failed, contract, bound), and nothing of the answer (H4).
 *   output: the run's output (external/sfx-api/output), with the SHA-256 of the answer's bytes and the answer's exact text,
 *   which a caller keeps a part of verbatim (the run's structured outcome, Consumer Stability C09).
 */

/** A refusal code (contracts/external/sfx-api-defs.schema.json code), e.g. IDEMPOTENCY_KEY_CONFLICT. */
const REFUSAL_CODE = /^[A-Z][A-Z0-9_]{0,79}$/;

/**
 * A refusal's code as the turn records it: a failed dispatch answers the generic CELL_EXECUTION_FAILED with its
 * reason in message (external/sfx-api/refusal v2), so the message is the code when it is shaped like one.
 * @param {{code: string, message?: string}} refusal
 */
const refusalCode = (refusal) => (refusal.message && REFUSAL_CODE.test(refusal.message) ? refusal.message : refusal.code);

/**
 * A read that brought no answer, as its disposition.
 * @param {import('./client.js').Outcome} outcome
 * @returns {{kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable', cause: import('./client.js').ReadFailure}}
 */
function notRead(outcome) {
  if (outcome.kind === 'refused' && outcome.status === 404) return { kind: 'not-found' };
  if (outcome.kind === 'refused' && outcome.status === 401) return { kind: 'ended' };
  return { kind: 'unavailable', cause: failureOf(/** @type {any} */ (outcome)) };
}

/**
 * One admission's outcome as its disposition (the objective's and a declared action's alike, W2).
 * @param {import('./client.js').Outcome} outcome
 * @returns {Admission}
 */
function admissionOf(outcome) {
  if (outcome.kind === 'answer') return { kind: 'admitted', runId: /** @type {{runId: string}} */ (outcome.body).runId };
  if (outcome.kind === 'refused') {
    if (outcome.status === 401) return { kind: 'ended' };
    // A 5xx refusal comes from in front of the run store (a gateway, an outage): nothing settles whether the run exists.
    if (outcome.status >= 500) return { kind: 'uncertain', reason: 'status' };
    return { kind: 'refused', status: outcome.status, code: refusalCode(outcome) };
  }
  if (outcome.kind === 'unavailable') return { kind: 'uncertain', reason: outcome.reason };
  return { kind: 'invalid-request' };
}

/**
 * @param {{client: import('./client.js').SfxApiClient, policy: import('../policy/workbench.js').WorkbenchPolicy}} deps
 */
export function createRuns({ client, policy }) {
  const entry = policy.ov3;
  return {
    /**
     * Admit one approved objective to OV3, exactly once: the policy declares admitRun never retried, and the
     * caller records the outcome whatever it is (W2).
     * A turn that continues a kept continuation (docs/incident-operations-plan.md 7.8, RN3; U23) is admitted to the input
     * contract OV3 declares for it (policy ov3.continuationContract), with OV3's own conversation id and the person's
     * principal beside the original objective (external/sfx-api/admission v2).
     * A turn that carries its exact request as an attachment (an authoring check's, docs/authoring-conformance-plan.md 6.6)
     * is admitted to policy ov3.payloadContract with the objective, the person and the request text verbatim as
     * payload.input (external/sfx-api/admission v3). The complete serialized body is measured against policy
     * authoring.delivery.admissionMaxBytes first: over it, nothing is truncated and nothing is sent (invalid-request).
     * @param {{objective: string, token: string, idempotencyKey: string, continuation?: {conversationId: string, principalId: string}, attachment?: {text: string, principalId: string}}} req
     * @returns {Promise<Admission>}
     */
    async admit({ objective, token, idempotencyKey, continuation, attachment }) {
      // Everything but the objective is the policy's fixed entry; the admission contract pins the same values.
      const body = admissionBodyOf(entry, { objective, ...(continuation ? { continuation } : {}), ...(attachment ? { input: attachment.text, principalId: attachment.principalId } : {}) });
      if (attachment && bytesOf(body) > policy.authoring.delivery.admissionMaxBytes) return { kind: 'invalid-request' };
      return admissionOf(await client.call('admitRun', { answer: 'admitted', request: { contract: 'admission', body }, token, idempotencyKey }));
    },

    /**
     * Admit one approved run of a declared action, exactly once (docs/gcp-integration-plan.md 6.8, A1): the same
     * admitRun operation as the OV3 entry (never retried, W2), its body the action's own contract
     * (external/sfx-api/action-<id>: the capability, namespace and input contract the policy pins, and the payload the
     * person approved, mirrored from the declared input), validated before anything is sent: a body outside it is
     * invalid-request and nothing leaves. The dispositions are admit's. The capability always comes from the policy
     * (policy/workbench actions), never from the caller; an action the policy does not declare is invalid-request.
     * @param {{actionId: string, payload: Record<string, string | number | boolean>, token: string, idempotencyKey: string}} req
     * @returns {Promise<Admission>}
     */
    async admitAction({ actionId, payload, token, idempotencyKey }) {
      const declared = /** @type {Record<string, import('../policy/workbench.js').DeclaredAction>} */ (policy.actions)[actionId];
      if (!declared) return { kind: 'invalid-request' };
      const contract = /** @type {import('./client.js').ContractName} */ (`action-${actionId}`);
      const body = { object: 'capability', operation: 'observe', subject: declared.capability, namespace: declared.namespace, input: { contractId: declared.inputContract, payload } };
      return admissionOf(await client.call('admitRun', { answer: 'admitted', request: { contract, body }, token, idempotencyKey }));
    },

    /** The existing capability admission envelope, resolved and approved by the generic invocation service.
     * @param {{body: Record<string, unknown>, token: string, idempotencyKey: string, signal?: AbortSignal}} req
     * @returns {Promise<Admission>}
     */
    async admitDeclared({ body, token, idempotencyKey, signal }) {
      if (bytesOf(body) > policy.authoring.delivery.admissionMaxBytes) return { kind: 'invalid-request' };
      return admissionOf(await client.call('admitRun', { answer: 'admitted', request: { contract: 'declared-admission', body }, token, idempotencyKey, signal }));
    },

    /**
     * The members a declared action's body contract (external/sfx-api/action-<id>) requires of its payload: the declared
     * input's, mirrored. None for an action without a body contract.
     * @param {string} actionId
     * @returns {readonly string[]}
     */
    payloadMembers(actionId) {
      const schema = /** @type {any} */ (schemas)[`action-${actionId}`];
      const required = schema?.properties?.input?.properties?.payload?.required;
      return Array.isArray(required) ? required.filter((/** @type {unknown} */ m) => typeof m === 'string') : [];
    },

    /**
     * Read one run's state.
     * @param {{runId: string, token: string, signal?: AbortSignal}} req
     * @returns {Promise<RunRead>}
     */
    async read({ runId, token, signal }) {
      const outcome = await client.call('readRun', { answer: 'run', token, params: { runId }, signal });
      if (outcome.kind !== 'answer') return notRead(outcome);
      const body = /** @type {{runId: string, run: (Record<string, unknown> & {runId: string}) | null}} */ (outcome.body);
      // An answer about another run is never used (H4).
      if (body.runId !== runId || (body.run !== null && body.run.runId !== runId)) return { kind: 'unavailable', cause: 'contract' };
      return { kind: 'run', run: body.run, digest: outcome.digest };
    },

    /**
     * Read one run's output.
     * @param {{runId: string, token: string, signal?: AbortSignal}} req
     * @returns {Promise<OutputRead>}
     */
    async readOutput({ runId, token, signal }) {
      const outcome = await client.call('readRunOutput', { answer: 'output', token, params: { runId }, signal });
      if (outcome.kind !== 'answer') return notRead(outcome);
      const body = /** @type {{runId: string, output: Record<string, unknown>}} */ (outcome.body);
      if (body.runId !== runId) return { kind: 'unavailable', cause: 'contract' };
      return { kind: 'output', output: body.output, digest: outcome.digest, text: outcome.text };
    },
  };
}

/** @typedef {ReturnType<typeof createRuns>} Runs */

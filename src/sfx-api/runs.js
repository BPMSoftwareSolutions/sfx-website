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
 *   read        an answer naming the run asked for (both run ids): run, with the digest of its bytes; any other
 *   readOutput  run id: unavailable. 404: not-found. 401: ended. Anything else: unavailable.
 */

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
 *   | {kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable'}} RunRead
 *   run: the run store's answer (external/sfx-api/run); null while the run's document isn't written yet.
 * @typedef {{kind: 'output', output: Record<string, unknown>, digest: string}
 *   | {kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable'}} OutputRead
 *   output: the run's output (external/sfx-api/output), with the SHA-256 of the answer's bytes.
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
 * @returns {{kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable'}}
 */
function notRead(outcome) {
  if (outcome.kind === 'refused' && outcome.status === 404) return { kind: 'not-found' };
  if (outcome.kind === 'refused' && outcome.status === 401) return { kind: 'ended' };
  return { kind: 'unavailable' };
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
     * @param {{objective: string, token: string, idempotencyKey: string, continuation?: {conversationId: string, principalId: string}}} req
     * @returns {Promise<Admission>}
     */
    async admit({ objective, token, idempotencyKey, continuation }) {
      // Everything but the objective is the policy's fixed entry; the admission contract pins the same values.
      const body = {
        object: entry.object,
        operation: entry.operation,
        subject: entry.capability,
        namespace: entry.namespace,
        input: continuation
          ? { contractId: entry.continuationContract, payload: { conversationId: continuation.conversationId, objective, principalId: continuation.principalId } }
          : { contractId: entry.inputContract, payload: { objective } },
      };
      const outcome = await client.call('admitRun', { answer: 'admitted', request: { contract: 'admission', body }, token, idempotencyKey });
      if (outcome.kind === 'answer') return { kind: 'admitted', runId: /** @type {{runId: string}} */ (outcome.body).runId };
      if (outcome.kind === 'refused') {
        if (outcome.status === 401) return { kind: 'ended' };
        // A 5xx refusal comes from in front of the run store (a gateway, an outage): nothing settles whether the run exists.
        if (outcome.status >= 500) return { kind: 'uncertain', reason: 'status' };
        return { kind: 'refused', status: outcome.status, code: refusalCode(outcome) };
      }
      if (outcome.kind === 'unavailable') return { kind: 'uncertain', reason: outcome.reason };
      return { kind: 'invalid-request' };
    },

    /**
     * Read one run's state.
     * @param {{runId: string, token: string}} req
     * @returns {Promise<RunRead>}
     */
    async read({ runId, token }) {
      const outcome = await client.call('readRun', { answer: 'run', token, params: { runId } });
      if (outcome.kind !== 'answer') return notRead(outcome);
      const body = /** @type {{runId: string, run: (Record<string, unknown> & {runId: string}) | null}} */ (outcome.body);
      // An answer about another run is never used (H4).
      if (body.runId !== runId || (body.run !== null && body.run.runId !== runId)) return { kind: 'unavailable' };
      return { kind: 'run', run: body.run, digest: outcome.digest };
    },

    /**
     * Read one run's output.
     * @param {{runId: string, token: string}} req
     * @returns {Promise<OutputRead>}
     */
    async readOutput({ runId, token }) {
      const outcome = await client.call('readRunOutput', { answer: 'output', token, params: { runId } });
      if (outcome.kind !== 'answer') return notRead(outcome);
      const body = /** @type {{runId: string, output: Record<string, unknown>}} */ (outcome.body);
      if (body.runId !== runId) return { kind: 'unavailable' };
      return { kind: 'output', output: body.output, digest: outcome.digest };
    },
  };
}

/** @typedef {ReturnType<typeof createRuns>} Runs */

// @ts-check
/**
 * Objective runs through the declared SideFX API (docs/workbench-plan.md section 2; Ring 0): admitting a
 * person's approved objective to OV3 (admitRun, never retried, W2) and reading the run it started (readRun,
 * readRunOutput), always with that person's own bearer (W3). Every body sent and every answer read is
 * validated by its contract in contracts/external/sfx-api/ (H3, H4); only the composition root imports this
 * module (G1). A credential never reaches a disposition.
 *
 * FOUNDATION STUB: the interface below is fixed; agent A (engine) builds the operations.
 */

/**
 * @typedef {'timeout'|'network'|'status'|'not-json'|'too-large'|'contract'} UnavailableReason
 * @typedef {{kind: 'admitted', runId: string}
 *   | {kind: 'refused', status: number, code: string}
 *   | {kind: 'ended'}
 *   | {kind: 'uncertain', reason: UnavailableReason}
 *   | {kind: 'invalid-request'}} Admission
 *   admitted: the API answered a run id. refused: it answered a contracted refusal (nothing runs). ended: 401,
 *   the person's API session ended. uncertain: no contracted answer arrived after the request was sent, so the
 *   run may exist (W2). invalid-request: the body violated its contract and nothing was sent.
 * @typedef {{kind: 'run', run: Record<string, unknown> | null, digest: string}
 *   | {kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable'}} RunRead
 *   run: the run store's answer (external/sfx-api/run); null while the run's document isn't written yet.
 * @typedef {{kind: 'output', output: Record<string, unknown>, digest: string}
 *   | {kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable'}} OutputRead
 *   output: the run's output (external/sfx-api/output), with the SHA-256 of the answer's bytes.
 */

/**
 * @param {{client: import('./client.js').SfxApiClient, policy: import('../policy/workbench.js').WorkbenchPolicy}} deps
 */
export function createRuns(deps) {
  void deps;
  const notBuilt = () => Promise.reject(new Error('src/sfx-api/runs.js: not built yet (docs/workbench-plan.md, agent A)'));
  return {
    /** @param {{objective: string, token: string, idempotencyKey: string}} req @returns {Promise<Admission>} */
    admit: (req) => (void req, notBuilt()),
    /** @param {{runId: string, token: string}} req @returns {Promise<RunRead>} */
    read: (req) => (void req, notBuilt()),
    /** @param {{runId: string, token: string}} req @returns {Promise<OutputRead>} */
    readOutput: (req) => (void req, notBuilt()),
  };
}

/** @typedef {ReturnType<typeof createRuns>} Runs */

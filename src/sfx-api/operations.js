// @ts-check
/**
 * The incident operations' reads through the declared SideFX API (Ring 0; docs/incident-operations-plan.md 7.1, 7.4, 8;
 * U19, U20, U21): each a GET with the person's own bearer, each answer bounded by its operation's maxResponseBytes and
 * validated by its contract (contracts/external/sfx-api/{conditions,incidents,incident,rehearsals,rehearsal,advisory}),
 * each turned into one disposition, so no caller sees an HTTP status, a refusal body or an unvalidated member.
 *
 *   readServiceConditions  GET /service-conditions             (readServiceConditions, U20)
 *   readIncidents          GET /incidents                      (readIncidents, U19)
 *   readIncident           GET /incidents/{incidentId}         (readIncident, U19)
 *   readRehearsals         GET /rehearsals                     (readRehearsals, U19)
 *   readRehearsal          GET /rehearsals/{rehearsalId}       (readRehearsal, U19)
 *   readRunAdvisory        GET /runs/{runId}/advisory          (readRunAdvisory, U21)
 *
 * None of these reads is published yet: the shipped policy/sfx-api declares none, so each answers `not-published`
 * WITHOUT a call (the U8 precedent: src/sfx-api/events.js readPage). Only the crawls' policy declares them, against the
 * fake API, which answers each contract's examples. A 501 is not-published too.
 *
 * Every read answers `answer` (the body as validated, with the SHA-256 of its bytes), `not-published`, `not-found`
 * (404), `ended` (401: the person's API session is over) or `unavailable` (anything else: a timeout, a 5xx, an answer
 * past its bound or outside its contract). An answer that does not name what was asked for (another incident, rehearsal
 * or run) is unavailable and never partly used (H4).
 *
 * src/app.js is the only importer (G1) and hands these to the server's incident operations modules as read functions
 * only, so none of them can reach an admission (X2 by injection). Nothing here imports policy; the bounds are the
 * client's, injected.
 */

/**
 * The outcome of one operations read.
 * @typedef {{kind: 'answer', body: Record<string, any>, digest: string} | {kind: 'not-published'|'not-found'|'ended'|'unavailable'}} OperationsRead
 */
/**
 * The six reads, each a function of the person's bearer and, for one thing, its id.
 * @typedef {{
 *   readServiceConditions: (req: {token: string}) => Promise<OperationsRead>,
 *   readIncidents: (req: {token: string}) => Promise<OperationsRead>,
 *   readIncident: (req: {token: string, incidentId: string}) => Promise<OperationsRead>,
 *   readRehearsals: (req: {token: string}) => Promise<OperationsRead>,
 *   readRehearsal: (req: {token: string, rehearsalId: string}) => Promise<OperationsRead>,
 *   readRunAdvisory: (req: {token: string, runId: string}) => Promise<OperationsRead>,
 * }} OperationsReads
 */

/**
 * A read that brought no answer, as its disposition.
 * @param {import('./client.js').Outcome} outcome
 * @returns {OperationsRead}
 */
function notRead(outcome) {
  if (outcome.kind === 'refused' && outcome.status === 404) return { kind: 'not-found' };
  if (outcome.kind === 'refused' && outcome.status === 401) return { kind: 'ended' };
  if (outcome.kind === 'refused' && outcome.status === 501) return { kind: 'not-published' };
  return { kind: 'unavailable' };
}

/**
 * @param {{client: import('./client.js').SfxApiClient, logger: import('../lib/logger.js').Logger}} deps
 * @returns {OperationsReads}
 */
export function createOperationsReads({ client, logger }) {
  /**
   * One read: not-published without a call while the policy declares no such operation; otherwise the call, its
   * answer only when it names what was asked for.
   * @param {import('../policy/sfx-api.js').SfxApiOperationsReadName} operation
   * @param {import('./client.js').ContractName} answer
   * @param {string} token
   * @param {Partial<Record<import('../policy/sfx-api.js').SfxApiPathName, string>>} [params]
   * @param {(body: Record<string, any>) => boolean} [names] whether the answer names what was asked for
   * @returns {Promise<OperationsRead>}
   */
  async function read(operation, answer, token, params, names) {
    if (!client.declares(operation)) return { kind: 'not-published' };
    const outcome = await client.call(operation, { answer, token, ...(params ? { params } : {}) });
    if (outcome.kind !== 'answer') return notRead(outcome);
    const body = /** @type {Record<string, any>} */ (outcome.body);
    if (names && !names(body)) {
      logger.warn('sfx-api operations read refused', { operation, problems: ['the answer names another thing than was asked for'] });
      return { kind: 'unavailable' };
    }
    return { kind: 'answer', body, digest: outcome.digest };
  }

  return {
    readServiceConditions: ({ token }) => read('readServiceConditions', 'conditions', token),
    readIncidents: ({ token }) => read('readIncidents', 'incidents', token),
    readIncident: ({ token, incidentId }) => read('readIncident', 'incident', token, { incidentId }, (b) => b.incidentId === incidentId),
    readRehearsals: ({ token }) => read('readRehearsals', 'rehearsals', token),
    readRehearsal: ({ token, rehearsalId }) => read('readRehearsal', 'rehearsal', token, { rehearsalId }, (b) => b.rehearsalId === rehearsalId),
    readRunAdvisory: ({ token, runId }) => read('readRunAdvisory', 'advisory', token, { runId }, (b) => b.runId === runId),
  };
}

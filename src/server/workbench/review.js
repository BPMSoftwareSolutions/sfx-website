// @ts-check
/**
 * The review (docs/gcp-integration-plan.md sections 6.4 and 6.7, GD3, GD12, X3; Ring 0).
 *
 *   evidenceOf   at a run's end, one read each of its events and its graph (X2, W5), reduced to the bounded
 *                evidence snapshot: basis rows, timing (steps, the three situations) and provider attempts, each
 *                bounded by policy/workbench evidence. A read that fails is kept as unavailable, never retried
 *                silently (X5).
 *   page         on a Page view or Download, the delivered bytes read under the person's session (U8), served only
 *                when their SHA-256 equals a digest the retained outcome named (X3), kept in memory under the owner's
 *                principal and the run for review.pageCacheSeconds, never stored. Until U8 the read answers
 *                not-published.
 *
 * It is handed read functions only (X2).
 *
 * FOUNDATION STUB: reads nothing; evidence is unavailable and the page not published. Agent A implements it.
 */

/**
 * @typedef {{kind: 'events', events: Record<string, unknown>[], digest: string} | {kind: 'not-found'|'ended'|'unavailable'}} EventsRead
 * @typedef {{kind: 'graph', graphs: unknown[], digest: string} | {kind: 'not-found'|'ended'|'unavailable'}} GraphRead
 * @typedef {{kind: 'bytes', bytes: Buffer, contentType: string, digest: string} | {kind: 'not-published'|'not-found'|'ended'|'unavailable'}} DeliveryRead
 * @typedef {{
 *   readEvents: (req: {runId: string, token: string}) => Promise<EventsRead>,
 *   readGraph: (req: {runId: string, token: string}) => Promise<GraphRead>,
 *   readDelivery: (req: {runId: string, token: string}) => Promise<DeliveryRead>,
 * }} ReviewReads
 * @typedef {{state: 'verified', bytes: Buffer, contentType: string, digest: string, size: number}
 *   | {state: 'not-published'|'unavailable'|'none', digest?: string, size?: number}
 *   | {state: 'unverified', expected: string, read: string}} PageAnswer
 */

/**
 * @param {{
 *   reads: ReviewReads | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps  reads: null while SideFX sign-in is off.
 */
export function createReview({ reads, policy, logger, now }) {
  void reads, policy, logger;
  return {
    /**
     * The evidence a finished run keeps (workbench/journey evidence), read once.
     * @param {{runId: string, token: string, outcome?: Record<string, any>}} req
     * @returns {Promise<Record<string, any>>}
     */
    async evidenceOf(req) {
      void req;
      return { readAt: new Date(now()).toISOString(), state: 'unavailable' };
    },

    /**
     * The delivered page of a finished turn, verified (X3).
     * @param {{principalId: string, runId: string, token: string | null, outcome?: Record<string, any>}} req
     * @returns {Promise<PageAnswer>}
     */
    async page(req) {
      void req;
      return { state: 'none' };
    },
  };
}

/** @typedef {ReturnType<typeof createReview>} Review */

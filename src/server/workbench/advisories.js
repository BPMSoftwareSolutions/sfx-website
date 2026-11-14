// @ts-check
/**
 * The person's advisory (docs/incident-operations-plan.md RD8, RI10, RS4, RV3; screens 14 to 16): the person track's
 * server module. A working STUB at the foundation, Ring 0 where it reads and keeps: the advisory is a run-scoped read
 * under the person's own session, for their own run only (readRunAdvisory, U21), read with the run while it is open (the
 * service's AdvisorySeam, at most once per stateCacheSeconds with the run read), its last state kept with the turn once
 * at the run's end (operations-defs keptAdvisory, written by the service's finish, never rewritten: X6), and read again
 * on viewing for the latest turn whose run ended undelivered (onView). No advisory read is published (U21): it answers
 * not-published without a call, and then no advisory is shown and nothing is composed in its place (7.4).
 *
 *   RI10  statement by statement, each with the retained fact it rests on; an answer about another run is never used
 *         (H4: the read answers unavailable); a kept digest is shown only when the turn itself kept it (the person track
 *         draws that rule).
 *   RI16  an advisory and its statements never reach a log.
 *
 * Interface:
 *   createAdvisories({reads, policy, logger, now}) -> Advisories
 *     reads  {readRunAdvisory} | null: a read function only (X2), null while SideFX sign-in is off
 *   advisories.read({runId, token, principalId}) -> {view?, kept?} | null   the service's AdvisorySeam (service.js)
 *   advisories.onView({principalId, doc, token}) -> Map<turnId, view>      admin.js, when a conversation is viewed
 *   advisories.viewOf(turn) -> view | undefined                              a stored turn's kept advisory, as read
 *   view: workbench/operations/person#/$defs/advisory; kept: workbench/operations-defs#/$defs/keptAdvisory.
 */

/** @typedef {import('../../sfx-api/operations.js').OperationsReads} OperationsReads */
/**
 * @typedef {{
 *   read: (req: {runId: string, token: string, principalId: string}) => Promise<{view?: Record<string, any>, kept?: Record<string, any>} | null>,
 *   onView: (req: {principalId: string, doc: any, token: string | null}) => Promise<Map<string, Record<string, any>>>,
 *   viewOf: (turn: any) => Record<string, any> | undefined,
 * }} Advisories
 */

/**
 * @param {{
 *   reads: Pick<OperationsReads, 'readRunAdvisory'> | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Advisories}
 */
export function createAdvisories({ reads, policy, logger, now }) {
  void logger;
  const ops = policy.operations;

  /** The advisory within policy's bounds (RD8, X4). @param {Record<string, any>} advisory */
  const bounded = (advisory) => ({
    ...advisory,
    statements: /** @type {any[]} */ (advisory.statements).slice(0, ops.advisoryStatementsMax).map((s) => ({ ...s, text: Array.from(s.text).slice(0, ops.advisoryTextMaxChars).join(''), evidence: s.evidence.slice(0, ops.evidenceRefsMax) })),
  });

  return {
    async read({ runId, token }) {
      if (!reads) return null;
      const read = await reads.readRunAdvisory({ runId, token });
      // Not published, not found or ended: no advisory is shown and nothing is composed in its place (7.4).
      if (read.kind === 'not-published' || read.kind === 'not-found' || read.kind === 'ended') return null;
      if (read.kind !== 'answer') return { view: { state: 'unavailable' } };
      if (read.body.advisory === null) return null;
      const readAt = new Date(now()).toISOString();
      const advisory = bounded(read.body.advisory);
      return { view: { state: 'ok', advisory, readAt }, kept: { readAt, digest: read.digest, advisory } };
    },

    async onView() {
      // The person track: the conversation's latest turn whose run ended undelivered reads its advisory again (RD8).
      return new Map();
    },

    viewOf: (turn) => (turn.advisory ? { state: 'as-read', advisory: turn.advisory.advisory, readAt: turn.advisory.readAt } : undefined),
  };
}

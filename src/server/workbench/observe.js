// @ts-check
/**
 * The follower (docs/gcp-integration-plan.md sections 6.2 and 6.5, GD9, X2, X11; Ring 0): one per running run
 * per process. It follows the API's run event stream server-side with the person's bearer, reduces the frames to
 * the bounded progress snapshot (generically: no capability is named in code, X1), writes it to the turn at most
 * every observe.progressWriteSeconds and at the end, and answers the observation state the state answer repeats.
 *
 *   started   by the first page view or state poll of a running turn (and again by the next poll after it stopped)
 *   stopped   at the stream's end, at observe.maxSeconds, when nobody polled for observe.idleStopSeconds, and when
 *             the person's session ends (sign-out, a failed recheck, expiry; the stream's session-ended), so the
 *             bearer it holds in memory never outlives the session (X11). It never reconnects after session-ended.
 *
 * It is handed one read function (openStream) and the conversation writer: it has no admission path (X2). When
 * the stream is unavailable the run-state read continues as before (the service's refresh), so nothing the
 * workbench showed before is lost.
 *
 * FOUNDATION STUB: follows nothing and answers `unavailable`; agent A implements the follower behind this interface.
 */

/**
 * One frame of the stream reader (src/sfx-api/stream.js).
 * @typedef {{type: 'event', cursor: string, event: Record<string, unknown>}
 *   | {type: 'end', cursor?: string, state?: string}
 *   | {type: 'session-ended'}
 *   | {type: 'dropped', reason: string, cursor?: string}} StreamFrame
 * @typedef {(req: {runId: string, token: string, after?: string, signal: AbortSignal}) => AsyncIterable<StreamFrame>} OpenStream
 * @typedef {'following'|'reconnecting'|'unavailable'|'ended'} Observation
 * @typedef {{principalId: string, conversationId: string, turnId: string, runId: string, token: string, sessionExpiresAt: number, steps?: {key: string, label: string, capability?: string}[]}} FollowRequest
 *   steps: the service declaration's steps, when it names them (6.5 rule 3).
 * @typedef {(principalId: string, conversationId: string, turnId: string, progress: Record<string, any>) => Promise<void>} WriteProgress
 *   Writes the snapshot to the turn (workbench/journey progress) when the turn is still running.
 */

/**
 * @param {{
 *   openStream: OpenStream | null,
 *   writeProgress: WriteProgress,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps  openStream: null while SideFX sign-in is off.
 */
export function createObserver({ openStream, writeProgress, policy, logger, now }) {
  void openStream, writeProgress, policy, logger, now;
  return {
    /**
     * Follow a running turn's run, unless a follower already does; a poll also counts as interest (idleStop).
     * @param {FollowRequest} req
     */
    follow(req) {
      void req;
    },

    /** How the run is being followed. @param {string} runId @returns {Observation} */
    observation(runId) {
      void runId;
      return 'unavailable';
    },

    /** Stop every follower holding this person's bearer (X11). @param {string} principalId lower case */
    stopPrincipal(principalId) {
      void principalId;
    },

    /** Stop every follower (shutdown, tests). */
    stopAll() {},

    /** How many followers run now. */
    size() {
      return 0;
    },
  };
}

/** @typedef {ReturnType<typeof createObserver>} Observer */

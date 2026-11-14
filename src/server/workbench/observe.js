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
 * A new follower reads the run's stream from its start (the host replays every event of a run it holds), so the
 * reduction is the same whoever started it; its revisions continue the stored snapshot's, and it writes nothing until
 * it has caught up with what the stored snapshot had seen. A dropped stream is resumed after the last cursor read,
 * for observe.retrySeconds after the last frame, then the observation is unavailable (6.5).
 *
 * The reduction (6.5 rules 1–7), from the event kinds the API documents (external/sfx-api/event):
 *   1. every event counts (eventsSeen), moves the cursor and is the last event (kind and time); run.exited ends
 *      every step still running: failed when a failure testimony named one of its executions, else unknown
 *   2. a nested capability's admission (nested-capability-invocation.v1) opens or reopens the step of that capability,
 *      in order of first appearance, labeled by its declared name when the service's declaration was read, else its
 *      id; its return (execution-outcome-returned.v1, matched by rootExecutionId) closes it, done or failed by its
 *      disposition, once none of that capability's executions is still open
 *   3. no declaration names a route's steps in a form the events can be matched to yet, so steps appear as events
 *      name them (a seed list is accepted when one exists)
 *   4. no event carries a message (the API strips them), so the workbench shows none and writes none
 *   5. a sha256 digest in an event's payload (a graph capture's, a shape's payloadRef) is a kept row, labeled by the
 *      event's kind, once per digest
 *   6. nothing is inferred from time
 *   7. a run whose events name no capability shows what it can: events seen and the last event
 *   8. a record the estate carries in an event's payload, naming the contract id policy/workbench operations
 *      advisoryContract pins (docs/incident-operations-plan.md RD8: the person's advisory), is the run's latest carried
 *      record, with the event's time; found generically (src/lib/carried-record.js), and its own digests are the
 *      record's evidence, never rows the run kept (rule 5 skips it)
 * Every list is bounded by policy (observe.stepsMax, keptMax); a bound reached is kept truncated and says so (X4).
 */
import { recordNaming } from '../../lib/carried-record.js';

/**
 * One frame of the stream reader (src/sfx-api/stream.js).
 * @typedef {{type: 'event', cursor: string, event: Record<string, any>}
 *   | {type: 'end', cursor?: string, state?: string}
 *   | {type: 'session-ended'}
 *   | {type: 'dropped', reason: string, cursor?: string}} StreamFrame
 * @typedef {(req: {runId: string, token: string, after?: string, signal: AbortSignal}) => AsyncIterable<StreamFrame>} OpenStream
 * @typedef {'following'|'reconnecting'|'unavailable'|'ended'} Observation
 * @typedef {{key: string, label: string, capability?: string}} StepSeed
 * @typedef {{
 *   principalId: string, conversationId: string, turnId: string, runId: string, token: string, sessionExpiresAt: number | null,
 *   progress?: Record<string, any>, steps?: StepSeed[], labels?: Readonly<Record<string, string>>,
 * }} FollowRequest
 *   progress: the turn's stored snapshot (its revision continues). steps: the service declaration's steps, when it names
 *   them (6.5 rule 3). labels: declared names by capability id (6.5 rule 2).
 * @typedef {(principalId: string, conversationId: string, turnId: string, progress: Record<string, any>) => Promise<boolean>} WriteProgress
 *   Writes the snapshot to the turn (workbench/journey progress) when the turn is still running; false when it isn't.
 */

/** Drops after which the stream is not reopened: it would answer the same (6.5; external/sfx-api/event). */
const FINAL_DROPS = new Set(['not-found', 'refused', 'invalid', 'contract', 'too-large', 'limit']);
/** A disposition of a closed execution that is not success (execution-outcome-returned.v1 disposition). */
const FAILED = new Set(['failed', 'rejected', 'cancelled']);
/** A digest an event names: sha256 and lower-case hex, the kernel's form (6.5 rule 5). */
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** A step key and a capability id as the journey contract bounds them (workbench/journey progressStep). */
const KEY = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
/** An event kind as the journey contract bounds it (workbench/defs code). */
const KIND = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;

/** An API instant as the store keeps it (workbench/defs timestamp), or undefined. @param {unknown} v */
function instant(v) {
  if (typeof v !== 'string') return undefined;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? undefined : new Date(ms).toISOString();
}

/**
 * Every sha256 digest an event's payload names, at most three levels down (rule 5), never inside a carried record (rule 8).
 * @param {unknown} value @param {Set<string>} out @param {number} depth @param {unknown} [skip] the carried record
 */
function digestsIn(value, out, depth = 0, skip = undefined) {
  if (depth > 3 || value === null || typeof value !== 'object' || value === skip) return out;
  for (const v of Object.values(/** @type {Record<string, unknown>} */ (value))) {
    if (typeof v === 'string' && DIGEST.test(v)) out.add(v);
    else if (v && typeof v === 'object' && !Array.isArray(v)) digestsIn(v, out, depth + 1, skip);
  }
  return out;
}

/**
 * The reduction of a run's events to its progress (rules 1–8), kept by one follower.
 * @param {{stepsMax: number, keptMax: number}} bounds @param {StepSeed[]} [seeds]
 * @param {string | null} [carries] the contract id of the record an event may carry (rule 8; null: none is looked for)
 */
export function createReduction(bounds, seeds = [], carries = null) {
  /** @type {{key: string, label: string, capability?: string, state: 'pending'|'running'|'done'|'failed'|'unknown', startedAt?: string, endedAt?: string}[]} */
  const steps = seeds.slice(0, bounds.stepsMax).map((s) => ({ key: s.key, label: s.label, ...(s.capability ? { capability: s.capability } : {}), state: /** @type {const} */ ('pending') }));
  /** @type {{label: string, digest: string, at: string}[]} */
  const kept = [];
  const seen = new Set();
  /** Open executions: rootExecutionId -> step key. @type {Map<string, string>} */
  const roots = new Map();
  /** Executions a failure testimony named. @type {Set<string>} */
  const failedRoots = new Set();
  let eventsSeen = 0;
  /** @type {string | undefined} */
  let cursor;
  /** @type {{kind: string, at: string} | undefined} */
  let lastEvent;
  let truncated = false;
  /** The latest carried record and when its event was received (rule 8). @type {{record: Record<string, unknown>, at: string} | undefined} */
  let carried;

  /** @param {string} key */
  const stillOpen = (key) => [...roots.values()].includes(key);

  return {
    get eventsSeen() {
      return eventsSeen;
    },
    get cursor() {
      return cursor;
    },
    /** The latest record an event carried (rule 8), or undefined. */
    get carried() {
      return carried;
    },

    /**
     * Fold one validated event in.
     * @param {Record<string, any>} event @param {Readonly<Record<string, string>>} labels
     */
    add(event, labels) {
      eventsSeen += 1;
      cursor = String(event.cursor);
      const at = instant(event.at);
      if (at && KIND.test(event.kind)) lastEvent = { kind: event.kind, at };
      const payload = /** @type {Record<string, any>} */ (event.payload ?? {});
      const root = typeof payload.rootExecutionId === 'string' ? payload.rootExecutionId : undefined;

      if (event.kind === 'nested-capability-invocation.v1' && root) {
        const capability = payload.capabilityId;
        if (KEY.test(capability)) {
          let step = steps.find((s) => s.key === capability || s.capability === capability);
          if (!step && steps.length >= bounds.stepsMax) truncated = true;
          else if (!step) {
            step = { key: capability, label: labels[capability] ?? capability, capability, state: 'running', ...(at ? { startedAt: at } : {}) };
            steps.push(step);
          } else {
            step.state = 'running';
            if (!step.startedAt && at) step.startedAt = at;
            delete step.endedAt;
          }
          // Bounded by the events one follower reads (observe.maxEvents): each open execution is one of them.
          if (step) roots.set(root, step.key);
        }
      } else if (event.kind === 'execution-outcome-returned.v1' && root && roots.has(root)) {
        const key = /** @type {string} */ (roots.get(root));
        roots.delete(root);
        const failed = FAILED.has(payload.disposition) || failedRoots.has(root);
        failedRoots.delete(root);
        const step = steps.find((s) => s.key === key);
        if (step && !stillOpen(key)) {
          step.state = failed ? 'failed' : 'done';
          if (at) step.endedAt = at;
        }
      } else if (event.kind === 'execution-failure-testimony.v1' && root && roots.has(root)) {
        failedRoots.add(root);
      } else if (event.kind === 'run.exited') {
        for (const step of steps) {
          if (step.state !== 'running') continue;
          const own = [...roots].filter(([, k]) => k === step.key).map(([r]) => r);
          step.state = own.some((r) => failedRoots.has(r)) ? 'failed' : 'unknown';
        }
        roots.clear();
      }

      const record = carries ? recordNaming(payload, carries) : undefined;
      if (record && at) carried = { record, at };

      for (const digest of digestsIn(payload, new Set(), 0, record)) {
        if (seen.has(digest)) continue;
        seen.add(digest);
        if (kept.length >= bounds.keptMax) {
          truncated = true;
          continue;
        }
        if (at && KIND.test(event.kind)) kept.push({ label: event.kind, digest, at });
      }
    },

    /**
     * The snapshot as the turn stores it (workbench/journey progress), at a revision and time.
     * @param {number} revision @param {string} updatedAt
     */
    snapshot(revision, updatedAt) {
      return {
        revision,
        ...(cursor !== undefined ? { cursor } : {}),
        updatedAt,
        steps: steps.map((s) => ({ ...s })),
        kept: kept.map((k) => ({ ...k })),
        eventsSeen,
        ...(lastEvent ? { lastEvent: { ...lastEvent } } : {}),
        ...(truncated ? { truncated: /** @type {const} */ (true) } : {}),
      };
    },
  };
}

/**
 * @param {{
 *   openStream: OpenStream | null,
 *   writeProgress: WriteProgress,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 *   sleep?: (ms: number, signal: AbortSignal) => Promise<void>,
 * }} deps  openStream: null while SideFX sign-in is off.
 */
export function createObserver({ openStream, writeProgress, policy, logger, now, sleep = abortableSleep }) {
  const o = policy.observe;
  const iso = () => new Date(now()).toISOString();

  /**
   * @typedef {{
   *   runId: string, principalId: string, conversationId: string, turnId: string,
   *   token: string | null, sessionExpiresAt: number | null, labels: Readonly<Record<string, string>>,
   *   controller: AbortController, state: Observation, startedAt: number, lastPoll: number,
   *   reduction: ReturnType<typeof createReduction>, revision: number, catchUp: number,
   *   lastWrite: number, written: number, writing: Promise<void> | null, stopped: boolean,
   *   timer: ReturnType<typeof setInterval> | undefined,
   * }} Follower
   */
  /** Followers by run id. @type {Map<string, Follower>} */
  const followers = new Map();
  /**
   * How a run's last follower ended, so a poll does not start another for nothing: the stream said end; the session
   * ended (never again with the same session, X11); or it was unavailable (not before retrySeconds). It keeps the
   * stopped follower's reduction (bounded, and never its bearer), so the run's end records its last snapshot.
   * @type {Map<string, {at: number, why: 'end'|'session-ended'|'unavailable', sessionExpiresAt: number | null, observation: Observation, follower?: Follower}>}
   */
  const settled = new Map();

  /** @param {Follower} f */
  const snapshotOf = (f) => f.reduction.snapshot(f.revision, iso());

  /**
   * Write the snapshot when it changed since the last write, at most every progressWriteSeconds unless `final`.
   * @param {Follower} f @param {boolean} final
   */
  function flush(f, final) {
    if (f.writing) return;
    if (f.reduction.eventsSeen === f.written) return;
    if (f.reduction.eventsSeen < f.catchUp) return; // still replaying what the stored snapshot had seen
    if (!final && now() - f.lastWrite < o.progressWriteSeconds * 1000) return;
    f.revision += 1;
    f.lastWrite = now();
    f.written = f.reduction.eventsSeen;
    const progress = snapshotOf(f);
    f.writing = writeProgress(f.principalId, f.conversationId, f.turnId, progress)
      .then((stillRunning) => {
        if (!stillRunning && !f.stopped) stop(f, 'end');
      })
      .catch((err) => logger.warn('workbench progress not written', { runId: f.runId, conversationId: f.conversationId, turnId: f.turnId, error: err instanceof Error ? err.name : 'unknown' }))
      .finally(() => {
        f.writing = null;
        if (f.stopped) flush(f, true);
      });
  }

  /**
   * Stop a follower: it drops the bearer it held and writes what it read. `why` says whether to start another.
   * @param {Follower} f @param {'end'|'session-ended'|'unavailable'|'idle'} why
   */
  function stop(f, why) {
    if (f.stopped) return;
    f.stopped = true;
    clearInterval(f.timer);
    f.controller.abort();
    f.token = null;
    followers.delete(f.runId);
    if (why !== 'idle') {
      f.state = why === 'unavailable' ? 'unavailable' : 'ended';
      settled.set(f.runId, { at: now(), why, sessionExpiresAt: f.sessionExpiresAt, observation: f.state, follower: f });
    }
    for (const [runId, s] of settled) if (now() - s.at > o.maxSeconds * 1000) settled.delete(runId);
    logger.debug('workbench follower stopped', { runId: f.runId, conversationId: f.conversationId, turnId: f.turnId, disposition: why, events: f.reduction.eventsSeen });
    flush(f, true);
  }

  /** Its bounds, checked while the stream is quiet and at every frame. @param {Follower} f */
  function check(f) {
    if (f.stopped) return;
    const t = now();
    if (f.sessionExpiresAt !== null && t >= f.sessionExpiresAt) return stop(f, 'session-ended');
    if (t - f.startedAt > o.maxSeconds * 1000) return stop(f, 'unavailable');
    if (t - f.lastPoll > o.idleStopSeconds * 1000) return stop(f, 'idle');
    flush(f, false);
  }

  /** Follow until the stream ends, the session ends, or a bound is reached. @param {Follower} f */
  async function run(f) {
    const read = /** @type {OpenStream} */ (openStream);
    let lastGood = now();
    let attempt = 0;
    while (!f.stopped) {
      /** @type {StreamFrame | null} */
      let closing = null;
      const after = f.reduction.cursor;
      for await (const frame of read({ runId: f.runId, token: /** @type {string} */ (f.token), ...(after !== undefined ? { after } : {}), signal: f.controller.signal })) {
        if (f.stopped) return;
        if (frame.type !== 'event') {
          closing = frame;
          break;
        }
        lastGood = now();
        attempt = 0;
        f.state = 'following';
        f.reduction.add(frame.event, f.labels);
        if (f.reduction.eventsSeen >= o.maxEvents) {
          closing = { type: 'dropped', reason: 'limit' };
          break;
        }
        check(f);
      }
      if (f.stopped) return;
      if (closing?.type === 'end') return stop(f, 'end');
      if (closing?.type === 'session-ended' || (closing?.type === 'dropped' && closing.reason === 'ended')) return stop(f, 'session-ended');
      if (closing?.type === 'dropped' && FINAL_DROPS.has(closing.reason)) return stop(f, 'unavailable');
      // Dropped (network, timeout, silence, a gateway): resume after the last cursor, for retrySeconds after the last frame.
      if (now() - lastGood > o.retrySeconds * 1000) return stop(f, 'unavailable');
      f.state = 'reconnecting';
      await sleep(o.reconnectDelaysMs[Math.min(attempt, o.reconnectDelaysMs.length - 1)], f.controller.signal);
      attempt += 1;
      check(f);
    }
  }

  return {
    /**
     * Follow a running turn's run, unless a follower already does; a poll also counts as interest (idleStop).
     * @param {FollowRequest} req
     */
    follow(req) {
      const principalId = req.principalId.toLowerCase();
      const f = followers.get(req.runId);
      if (f) {
        if (f.principalId !== principalId) return;
        f.lastPoll = now();
        f.token = req.token;
        f.sessionExpiresAt = req.sessionExpiresAt;
        f.labels = req.labels ?? f.labels;
        return;
      }
      if (!openStream || !req.token) return;
      const done = settled.get(req.runId);
      if (done?.why === 'end') return;
      if (done?.why === 'session-ended' && done.sessionExpiresAt === req.sessionExpiresAt) return;
      if (done?.why === 'unavailable' && now() - done.at < o.retrySeconds * 1000) return;
      if (followers.size >= o.maxFollowers) return;
      if (req.sessionExpiresAt !== null && req.sessionExpiresAt <= now()) return;
      settled.delete(req.runId);
      const stored = req.progress;
      /** @type {Follower} */
      const follower = {
        runId: req.runId,
        principalId,
        conversationId: req.conversationId,
        turnId: req.turnId,
        token: req.token,
        sessionExpiresAt: req.sessionExpiresAt,
        labels: req.labels ?? {},
        controller: new AbortController(),
        state: 'following',
        startedAt: now(),
        lastPoll: now(),
        reduction: createReduction({ stepsMax: o.stepsMax, keptMax: o.keptMax }, req.steps, policy.operations.advisoryContract),
        revision: typeof stored?.revision === 'number' ? stored.revision : 0,
        catchUp: typeof stored?.eventsSeen === 'number' ? stored.eventsSeen : 0,
        lastWrite: -Infinity,
        written: 0,
        writing: null,
        stopped: false,
        timer: undefined,
      };
      // Its bounds are checked, and a quiet snapshot written, at the progress write interval.
      follower.timer = setInterval(() => check(follower), o.progressWriteSeconds * 1000);
      follower.timer.unref?.();
      followers.set(req.runId, follower);
      logger.debug('workbench follower started', { runId: req.runId, conversationId: req.conversationId, turnId: req.turnId });
      run(follower).catch((err) => {
        logger.error('workbench follower failed', { runId: req.runId, conversationId: req.conversationId, turnId: req.turnId, error: err instanceof Error ? err.name : 'unknown' });
        stop(follower, 'unavailable');
      });
    },

    /** How the run is being followed (no follower: unavailable, the state read continues). @param {string} runId @returns {Observation} */
    observation(runId) {
      return followers.get(runId)?.state ?? settled.get(runId)?.observation ?? 'unavailable';
    },

    /**
     * The run's latest snapshot, for the turn's end (null when nothing followed it).
     * @param {string} runId
     */
    latest(runId) {
      const f = followers.get(runId) ?? settled.get(runId)?.follower;
      if (!f || f.reduction.eventsSeen === 0 || f.reduction.eventsSeen < f.catchUp) return null;
      if (f.reduction.eventsSeen !== f.written) {
        f.revision += 1;
        f.written = f.reduction.eventsSeen;
      }
      return snapshotOf(f);
    },

    /**
     * The latest record the run's events carried (rule 8: the person's advisory, RD8), with when its event was received,
     * from its follower or its last one's kept reduction; undefined when none was observed.
     * @param {string} runId
     */
    carried(runId) {
      return (followers.get(runId) ?? settled.get(runId)?.follower)?.reduction.carried;
    },

    /** The run ended (its result is recorded): its follower stops. @param {string} runId */
    finished(runId) {
      const f = followers.get(runId);
      if (f) stop(f, 'end');
      else if (!settled.has(runId)) settled.set(runId, { at: now(), why: 'end', sessionExpiresAt: null, observation: 'ended' });
    },

    /** Stop every follower holding this person's bearer (X11). @param {string} principalId lower case */
    stopPrincipal(principalId) {
      for (const f of [...followers.values()]) if (f.principalId === principalId.toLowerCase()) stop(f, 'session-ended');
    },

    /** Stop every follower (shutdown, tests). */
    stopAll() {
      for (const f of [...followers.values()]) stop(f, 'idle');
    },

    /** How many followers run now. */
    size() {
      return followers.size;
    },
  };
}

/** A pause that ends early when the follower stops, and never keeps the process alive. @param {number} ms @param {AbortSignal} signal */
function abortableSleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(undefined);
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
    signal.addEventListener('abort', () => (clearTimeout(timer), resolve(undefined)), { once: true });
  });
}

/** @typedef {ReturnType<typeof createObserver>} Observer */

// @ts-check
/**
 * The person's advisory (docs/incident-operations-plan.md RD8, RI10, RS4, RV3; screens 14 to 16): the person track's
 * server module, Ring 0 where it reads, keeps and decides what a turn may show. The advisory is a run-scoped read under the
 * person's own session, for their own run only (readRunAdvisory, U21):
 *
 *   14  running   read with the run while it is open (the service's AdvisorySeam, at most once per stateCacheSeconds with
 *                 the run read itself), shown inside the running card. Each different answer (by its digest) moves the
 *                 run's advisory revision, which the state answer repeats (workbench/state v3), so an open page fetches
 *                 the card again when SideFX says something new while the run's progress stands still.
 *   15  kept      its last state kept with the turn once, at the run's end (operations-defs keptAdvisory, written by the
 *                 service's finish on a turn still running, never rewritten: W5, X6), and drawn from the store after.
 *   16  viewed    for the conversation's latest turn whose run ended undelivered, read again when the conversation is
 *                 viewed, as view data, never stored (4.5's change to W5); with, for every turn whose run ended
 *                 undelivered, what exists and what is missing as far as the turn's retained facts carry them, and its
 *                 next action (the person's to approve, when an outcome names one: A2, U11).
 *
 * A turn's run ended undelivered when it failed, or when a step its events showed failed or ended unknown (the run exited
 * without the step's end: journey stepState failed, unknown): the workbench's own retained facts, never an outcome code
 * (V7, X1). A step still running or pending in the kept snapshot is no such evidence (the snapshot may predate the run's
 * last events), so it alone never makes a turn undelivered; on an undelivered turn it is listed as missing, as it stands.
 *
 *   RI10  statement by statement, each with the fact it rests on. An answer about another run (the read's runId or the
 *         record's run) is never used (H4: unavailable). A statement is shown only when every digest it rests on is one
 *         the turn itself kept (a row its run kept, a digest its declared outcome named); the others are counted and the
 *         count is said, never hidden. The run fact names this run only, and the state fact is the service's state as
 *         answered (a code, shown as answered).
 *   RI16  an advisory and its statements never reach a log: lines name the run and a disposition only.
 *   X4    what is kept is bounded by policy/workbench operations (statements, a statement's text, its facts), and says so.
 *   6.4   not published (U21: the shipped policy declares no advisory read): nothing is shown on a running or a kept turn and
 *         nothing is composed in its place (7.4); an ended-undelivered turn's read says not published. Unavailable: what was
 *         last read, if anything, is shown as last read, never as current.
 *
 * Interface:
 *   createAdvisories({reads, policy, logger, now}) -> Advisories
 *     reads  {readRunAdvisory} | null: a read function only (X2), null while SideFX sign-in is off
 *   advisories.read({runId, token, principalId, turn}) -> {view?, kept?} | null   the service's AdvisorySeam (service.js)
 *   advisories.onView({principalId, doc, token}) -> Map<turnId, view>              admin.js, when a conversation is viewed
 *   advisories.viewOf(turn) -> view | undefined                                    a stored turn's kept advisory, as kept
 *   view: workbench/operations/person#/$defs/advisory; kept: workbench/operations-defs#/$defs/keptAdvisory.
 */

/** @typedef {import('../../sfx-api/operations.js').OperationsReads} OperationsReads */
/**
 * @typedef {{
 *   read: (req: {runId: string, token: string, principalId: string, turn?: Record<string, any>}) => Promise<{view?: Record<string, any>, kept?: Record<string, any>} | null>,
 *   onView: (req: {principalId: string, doc: any, token: string | null}) => Promise<Map<string, Record<string, any>>>,
 *   viewOf: (turn: any) => Record<string, any> | undefined,
 * }} Advisories
 */
/**
 * What one run's reads last showed while it ran: when, the answer's digest (null: nothing said), the advisory revision
 * (how many different answers were shown) and the last advisory shown, as it would be kept.
 * @typedef {{at: number, digest: string | null, revision: number, last?: Record<string, any>}} Live
 */

const DIGEST = /^sha256:[0-9a-f]{64}$/;

/**
 * The digests a turn itself kept (RI10's Ring 0 rule): the rows its run kept and the digests its declared outcome named.
 * @param {Record<string, any> | undefined} turn
 */
function keptBy(turn) {
  /** @type {unknown[]} */
  const values = [...(turn?.progress?.kept ?? []).map((/** @type {any} */ k) => k.digest), ...(turn?.outcome?.fields ?? []).map((/** @type {any} */ f) => f.value)];
  return new Set(/** @type {string[]} */ (values.filter((v) => typeof v === 'string' && DIGEST.test(v))));
}

/**
 * What the turn may show of an advisory (RI10): the statements every digest fact of which the turn kept, and how many
 * were withheld.
 * @param {Record<string, any>} advisory @param {Set<string>} kept
 */
function shown(advisory, kept) {
  const statements = /** @type {any[]} */ (advisory.statements).filter((s) => s.evidence.every((/** @type {any} */ e) => e.kind !== 'digest' || kept.has(e.value)));
  const withheld = advisory.statements.length - statements.length;
  return { advisory: { ...advisory, statements }, ...(withheld ? { withheld } : {}) };
}

/**
 * The frame's cohort (operations-defs cohort) from the record's own (operations-defs advisory cohort, an enum the advisory
 * contract pins): a rehearsal's advisory says it is one (RD12).
 * @param {Record<string, any>} advisory
 */
const cohortOf = (advisory) => (advisory.cohort === 'REHEARSAL' ? 'rehearsal' : 'service');

/** Step states that are evidence a step did not establish its result (journey stepState). */
const NOT_ESTABLISHED = new Set(['failed', 'unknown']);

/**
 * A turn whose run ended undelivered, as far as its retained facts carry it: it failed, or a step its events showed failed
 * or ended unknown.
 * @param {Record<string, any>} turn
 */
export const endedUndelivered = (turn) => Boolean(turn.result && turn.runId && (turn.result.runState === 'failed' || (turn.progress?.steps ?? []).some((/** @type {any} */ s) => NOT_ESTABLISHED.has(s.state))));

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
  const ops = policy.operations;
  const iso = () => new Date(now()).toISOString();
  /** Each running run's advisory as its reads last showed it (forgotten once the run is no longer followed). @type {Map<string, Live>} */
  const live = new Map();

  /** Forget runs read longer ago than a follower may follow one (policy observe.maxSeconds): they ended or nobody looks. */
  const prune = () => {
    const t = now();
    for (const [runId, entry] of live) if (t - entry.at > policy.observe.maxSeconds * 1000) live.delete(runId);
  };

  /**
   * The advisory within policy's bounds (RD8, X4), and whether a bound cut it.
   * @param {Record<string, any>} advisory
   */
  function bounded(advisory) {
    let truncated = advisory.statements.length > ops.advisoryStatementsMax;
    const statements = /** @type {any[]} */ (advisory.statements).slice(0, ops.advisoryStatementsMax).map((s) => {
      const points = Array.from(/** @type {string} */ (s.text));
      if (points.length > ops.advisoryTextMaxChars || s.evidence.length > ops.evidenceRefsMax) truncated = true;
      return { ...s, text: points.slice(0, ops.advisoryTextMaxChars).join(''), evidence: s.evidence.slice(0, ops.evidenceRefsMax) };
    });
    return { advisory: { ...advisory, statements }, truncated };
  }

  /**
   * One read of the run's advisory: the answer, bounded, as kept, or why there is none.
   * @param {string} runId @param {string} token
   * @returns {Promise<{kind: 'absent'} | {kind: 'not-published'} | {kind: 'none'} | {kind: 'unavailable'} | {kind: 'advisory', kept: Record<string, any>}>}
   */
  async function readOnce(runId, token) {
    const read = await /** @type {Pick<OperationsReads, 'readRunAdvisory'>} */ (reads).readRunAdvisory({ runId, token });
    if (read.kind === 'not-published') return { kind: 'not-published' };
    if (read.kind !== 'answer') {
      logger.debug('workbench advisory read', { runId, disposition: read.kind });
      return read.kind === 'not-found' || read.kind === 'ended' ? { kind: 'absent' } : { kind: 'unavailable' };
    }
    const advisory = read.body.advisory;
    if (advisory === null) return { kind: 'none' };
    // H4: a record about another run is never used, even partly.
    if (advisory.run !== runId) {
      logger.warn('workbench advisory names another run; not used', { runId });
      return { kind: 'unavailable' };
    }
    const b = bounded(advisory);
    return { kind: 'advisory', kept: { readAt: iso(), digest: read.digest, advisory: b.advisory, ...(b.truncated ? { truncated: true } : {}) } };
  }

  /**
   * An advisory as a turn shows it (workbench/operations/person read): only what the turn may show (RI10).
   * @param {Record<string, any>} kept keptAdvisory @param {Set<string>} digests the turn's own
   */
  const showing = (kept, digests) => ({ readAt: kept.readAt, cohort: cohortOf(kept.advisory), ...shown(kept.advisory, digests), ...(kept.truncated ? { truncated: true } : {}) });

  /** The last advisory shown, as last read (6.4 unavailable). @param {Record<string, any>} kept @param {Set<string>} digests */
  const lastRead = (kept, digests) => {
    const s = shown(kept.advisory, digests);
    return { readAt: kept.readAt, cohort: cohortOf(kept.advisory), advisory: s.advisory, ...(s.withheld ? { withheld: s.withheld } : {}) };
  };

  /** A stored turn's kept advisory, as kept (15). @param {Record<string, any>} turn */
  const keptRead = (turn) => (turn.advisory ? { state: 'as-read', when: 'kept', ...showing(turn.advisory, keptBy(turn)) } : undefined);

  /**
   * What exists and what is missing of a turn whose run ended undelivered (16), and its next action: the stored turn,
   * drawn (nothing is read).
   * @param {Record<string, any>} turn
   */
  function endedOf(turn) {
    return {
      request: { runId: turn.runId, ...(turn.admittedAt ? { admittedAt: turn.admittedAt } : {}) },
      exists: (turn.progress?.kept ?? []).map((/** @type {any} */ k) => ({ label: k.label, digest: k.digest, at: k.at })),
      missing: (turn.progress?.steps ?? [])
        .filter((/** @type {any} */ s) => s.state !== 'done')
        .map((/** @type {any} */ s) => ({ label: s.label, state: s.state, ...(s.startedAt ? { startedAt: s.startedAt } : {}) })),
      // No outcome names a next action yet (A2 waits for U11; ./actions.js proposedBy): said, and nothing runs on its own.
      next: { state: 'not-named' },
    };
  }

  return {
    async read({ runId, token, turn }) {
      if (!reads) return null;
      prune();
      const entry = live.get(runId);
      const digests = keptBy(turn);
      const got = await readOnce(runId, token);
      // Not published or not held: nothing is shown and nothing is composed in its place (7.4).
      if (got.kind === 'not-published' || got.kind === 'absent') return null;
      if (got.kind === 'none') {
        live.set(runId, { at: now(), digest: null, revision: entry?.revision ?? 0 });
        return null;
      }
      if (got.kind === 'unavailable') {
        // What was last read with this run is shown as last read, never as current, and is its last state at its end.
        if (!entry?.last) return { view: { read: { state: 'unavailable', when: 'running' } } };
        return { view: { read: { state: 'unavailable', when: 'running', revision: entry.revision, lastRead: lastRead(entry.last, digests) } }, kept: entry.last };
      }
      const revision = entry && entry.digest === got.kept.digest && entry.revision > 0 ? entry.revision : (entry?.revision ?? 0) + 1;
      live.set(runId, { at: now(), digest: got.kept.digest, revision, last: got.kept });
      return { view: { read: { state: 'ok', when: 'running', revision, ...showing(got.kept, digests) } }, kept: got.kept };
    },

    async onView({ doc, token }) {
      /** @type {Map<string, Record<string, any>>} */
      const out = new Map();
      const ended = /** @type {any[]} */ (doc.turns).filter(endedUndelivered);
      if (!ended.length) return out;
      for (const turn of ended) {
        const read = keptRead(turn);
        out.set(turn.turnId, { ended: endedOf(turn), ...(read ? { read } : {}) });
      }
      // RD8: the conversation's latest turn whose run ended undelivered reads its advisory again, as view data (never stored).
      const latest = ended[ended.length - 1];
      if (!reads || !token) return out;
      const got = await readOnce(latest.runId, token);
      const digests = keptBy(latest);
      const kept = latest.advisory;
      /** @type {Record<string, any>} */
      const read =
        got.kind === 'advisory' ? { state: 'ok', when: 'viewed', ...showing(got.kept, digests) }
        : got.kind === 'none' ? { state: 'none', when: 'viewed' }
        : got.kind === 'not-published' ? { state: 'not-published', when: 'viewed' }
        : { state: 'unavailable', when: 'viewed', ...(kept ? { lastRead: lastRead(kept, digests) } : {}) };
      out.set(latest.turnId, { ended: endedOf(latest), read });
      return out;
    },

    viewOf(turn) {
      const read = turn ? keptRead(turn) : undefined;
      return read ? { read } : undefined;
    },
  };
}

// @ts-check
/**
 * The person's advisory (docs/incident-operations-plan.md RD8, RI10, RS4, RV3; screens 14 to 16): the person track's
 * server module, Ring 0 where it decides what a turn may show and keeps. The advisory is the estate's facts carried in
 * the person's own run's existing events and output (U21), never a Host operation of its own (no /advisory read: the
 * boundary correction of 2026-11-14, docs/sfx-api-foundation-boundary.md). It is the record naming the contract id
 * policy/workbench operations.advisoryContract pins, found generically (src/lib/carried-record.js), and it reads nothing:
 *
 *   14  running   observed while the run is open, where its events carry it (the follower's rule 8,
 *                 src/server/workbench/observe.js), and shown inside the running card. Each different record (by its
 *                 digest) moves the run's advisory revision, which the state answer repeats (workbench/state v3), so an
 *                 open page fetches the card again when the estate says something new while the run's progress stands still.
 *   15  kept      at the run's end, the record its output carries, else the last its events carried, kept with the turn
 *                 once (operations-defs keptAdvisory, written by the service's finish on a turn still running, never
 *                 rewritten: W5, X6), with when it was observed; drawn from the store after, with its age.
 *   16  ended     for a turn whose run ended undelivered: what exists and what is missing as far as the turn's retained
 *                 facts carry them, its retained advisory with its age, and its next action (the person's to approve, when
 *                 an outcome names one: A2, U11). A fresh advisory after the run ended would be an approved
 *                 read-run-advisory query (3.5, U21): not declared, so not offered, and said.
 *
 * A turn's run ended undelivered when it failed, or when a step its events showed failed or ended unknown (the run exited
 * without the step's end: journey stepState failed, unknown): the workbench's own retained facts, never an outcome code
 * (V7, X1). A step still running or pending in the kept snapshot is no such evidence (the snapshot may predate the run's
 * last events), so it alone never makes a turn undelivered; on an undelivered turn it is listed as missing, as it stands.
 *
 *   RI10  statement by statement, each with the fact it rests on. A record about another run (its run member) or outside
 *         workbench/carried-advisory is never used (H4: unavailable, the last one shown as last read). A statement is shown only when every digest it rests on is one the turn itself kept (a row its run
 *         kept, a digest its declared outcome named); the others are counted and the count is said, never hidden.
 *   RI16  an advisory and its statements never reach a log: lines name the run and a disposition only.
 *   X4    what is kept is bounded by policy/workbench operations (statements, a statement's text, its facts), and says so.
 *
 * Interface:
 *   createAdvisories({policy, logger, now}) -> Advisories
 *   advisories.of({runId, turn, found}) -> {view?, kept?} | null   the service's AdvisorySeam: found is what the run carried
 *   advisories.onView({doc}) -> Map<turnId, view>                    admin.js, when a conversation is viewed (reads nothing)
 *   advisories.viewOf(turn) -> view | undefined                      a stored turn's kept advisory, as kept
 *   view: workbench/operations/person#/$defs/advisory; kept: workbench/operations-defs#/$defs/keptAdvisory.
 */
import crypto from 'node:crypto';
import { validate as validAdvisory } from '../../generated/validators/workbench-carried-advisory.js';

/**
 * @typedef {{
 *   of: (req: {runId: string, turn?: Record<string, any>, found?: {record: Record<string, unknown>, at: string}}) => {view?: Record<string, any>, kept?: Record<string, any>} | null,
 *   onView: (req: {doc: any}) => Map<string, Record<string, any>>,
 *   viewOf: (turn: any) => Record<string, any> | undefined,
 * }} Advisories
 */
/**
 * What one run's carried advisory last showed while it ran: when, the record's digest, the advisory revision (how many
 * different records were shown) and the last advisory shown, as it would be kept.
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
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Advisories}
 */
export function createAdvisories({ policy, logger, now }) {
  const ops = policy.operations;
  /** Each running run's advisory as it last showed (forgotten once the run is no longer followed). @type {Map<string, Live>} */
  const live = new Map();

  /** Forget runs seen longer ago than a follower may follow one (policy observe.maxSeconds): they ended or nobody looks. */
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
   * What a run carried, as kept, or why it is not used: a record about another run, or outside workbench/carried-advisory,
   * is never used (H4).
   * @param {string} runId @param {{record: Record<string, unknown>, at: string}} found
   * @returns {{kind: 'unavailable'} | {kind: 'advisory', kept: Record<string, any>}}
   */
  function keptOf(runId, found) {
    if (found.record.run !== runId) {
      logger.warn('workbench advisory names another run; not used', { runId });
      return { kind: 'unavailable' };
    }
    const b = bounded(/** @type {Record<string, any>} */ (found.record));
    if (!validAdvisory(b.advisory)) {
      logger.warn('workbench advisory outside its contract; not used', { runId });
      return { kind: 'unavailable' };
    }
    const digest = `sha256:${crypto.createHash('sha256').update(JSON.stringify(found.record)).digest('hex')}`;
    return { kind: 'advisory', kept: { readAt: found.at, digest, advisory: b.advisory, ...(b.truncated ? { truncated: true } : {}) } };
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

  /** A stored turn's kept advisory, as kept, with its age (15). @param {Record<string, any>} turn */
  const keptRead = (turn) => (turn.advisory ? { state: 'as-read', when: 'kept', ...showing(turn.advisory, keptBy(turn)) } : undefined);

  /**
   * What exists and what is missing of a turn whose run ended undelivered (16), its next action and the fresh advisory
   * query's state: the stored turn, drawn (nothing is read).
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
      // A fresh advisory is an approved read-run-advisory query (3.5, U21): no such capability is declared, so none is offered.
      fresh: { state: 'not-declared' },
    };
  }

  return {
    of({ runId, turn, found }) {
      prune();
      const entry = live.get(runId);
      const digests = keptBy(turn);
      // Nothing carried yet: nothing is shown and nothing is composed in its place (7.4).
      if (!found) return null;
      const got = keptOf(runId, found);
      if (got.kind === 'unavailable') {
        // What was last shown with this run is shown as last read, never as current, and is its last state at its end.
        if (!entry?.last) return { view: { read: { state: 'unavailable', when: 'running' } } };
        return { view: { read: { state: 'unavailable', when: 'running', revision: entry.revision, lastRead: lastRead(entry.last, digests) } }, kept: entry.last };
      }
      const revision = entry && entry.digest === got.kept.digest && entry.revision > 0 ? entry.revision : (entry?.revision ?? 0) + 1;
      const kept = entry && entry.digest === got.kept.digest && entry.last ? entry.last : got.kept;
      live.set(runId, { at: now(), digest: got.kept.digest, revision, last: kept });
      return { view: { read: { state: 'ok', when: 'running', revision, ...showing(kept, digests) } }, kept };
    },

    onView({ doc }) {
      /** @type {Map<string, Record<string, any>>} */
      const out = new Map();
      for (const turn of /** @type {any[]} */ (doc.turns).filter(endedUndelivered)) {
        const read = keptRead(turn);
        out.set(turn.turnId, { ended: endedOf(turn), ...(read ? { read } : {}) });
      }
      return out;
    },

    viewOf(turn) {
      const read = turn ? keptRead(turn) : undefined;
      return read ? { read } : undefined;
    },
  };
}

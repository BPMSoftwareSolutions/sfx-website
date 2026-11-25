// @ts-check
/**
 * The workbench service (docs/workbench-plan.md sections 4 and 6): one person's conversations and the life of
 * each turn, over the workbench store (./store.js) and OV3 runs (src/sfx-api/runs.js, injected). It never sees
 * a request: the admin (./admin.js) hands it the principal of the signed-in session and the bearer from the
 * sealed session, and turns each disposition below into a page, a redirect or a notice.
 *
 *   ready ──approve──▶ admitting ──admitted──▶ running ──run completed──▶ completed
 *     │                    │                             └──run failed────────▶ failed
 *     ├─cancel─▶ cancelled ├──4xx refusal─▶ refused
 *     └─newer objective─▶ superseded └──no settling answer (5xx, timeout, network, contract)─▶ uncertain
 *
 *   W1  only approve() admits, and only a `ready` turn that is its conversation's latest; a page view, a
 *       refresh or a state poll reads, and never admits.
 *   W2  approve() writes `admitting` conditionally (ifMatch) BEFORE the call, so a second approval of the same
 *       turn loses (conflict, or busy once the first is recorded) and admits nothing. The admission is never
 *       retried. An answer that never settles it is recorded `uncertain`, never success; a turn left
 *       `admitting` past admittingMaxSeconds (a restart during the call) is recorded uncertain (timeout).
 *   W3  admission and reads use the bearer the caller passes: the viewer's own, from their sealed session.
 *   W4  a running turn is refreshed by reading its run, at most once per stateCacheSeconds per run (one read
 *       in flight per run); every phase is a run state the API answered or a retained result.
 *   W5  an ended run's output is read once and kept as a bounded snapshot with its digest and read time, with
 *       the run's declared outcome beside it (docs/gcp-integration-plan.md J3) and its evidence, one read each of
 *       its events and graph (./review.js); past turns render from the store. The final capability's structured
 *       outcome is kept whole, its exact text as the run answered it, in its own document (./retained-outcomes.js,
 *       workbench/retained-outcome v1) written before the turn that references it by digest; nothing the API delivered
 *       is refused, cut or summarized (Consumer Stability C09; workbench/retained-result v1).
 *   X2  a running turn is followed (./observe.js: the run's event stream, read with the viewer's bearer, reduced
 *       to the progress the state answer's revision and observation repeat); following is a read, never an
 *       admission, and the follower holds the bearer only while the viewer's session lasts (X11).
 *   W6  every operation takes the principal from the session; the store keys by it.
 *   W7  objective length, title length, conversations per person, turns per conversation and admissions per
 *       rolling hour (counted from the person's turns) are bounded by policy.
 *   W9  log lines carry conversation, turn and run ids and dispositions, never an objective, title or reply.
 *
 * `updatedAt` records a conversation's last activity (an objective, an approval and its outcome, a run's end, a
 * cancel or restore), which orders and groups the sidebar; renaming, moving, pinning or archiving it doesn't
 * move it.
 *
 * The incident operations (docs/incident-operations-plan.md 7.3, 7.8, RD6, RD8) call out to their tracks' modules here,
 * never the other way round for anything that admits: the person's advisory, the estate's record carried in the run's
 * own events and output, is shown while the run is open and its last state kept with the turn once at the run's end (the
 * advisories seam, src/server/workbench/advisories.js; nothing is read for it); a
 * turn proposed for a track (proposeTurn: an act about an incident, a continuation of a kept continuation) waits for
 * the same approval as any other (W1); and a turn that continues a kept continuation is admitted with the OV3 entry's
 * continuation input contract (policy/workbench ov3.continuationContract, RN3).
 *
 * A composition's own conversation (docs/capability-composer-plan.md CD8) is an ordinary one that records the
 * composition (compositionId); each turn an ask composed keeps its provenance (compose: the candidate revision and
 * digest, the instruction). Its objective is the composed text, admitted verbatim like any other (W1).
 */
import crypto from 'node:crypto';
import { ContentConflictError, ContentContractError } from '../../store/content/documents.js';
import { createWorkbenchStore, documentId, principalOf } from './store.js';
import { createObserver } from './observe.js';
import { recordNaming } from '../../lib/carried-record.js';
import { isDeepStrictEqual } from 'node:util';
import { exactJson, jsonSpan, outcomeContract } from '../../lib/outcome.js';
import { resolvePointer } from '../../lib/projection.js';

/** @typedef {import('./store.js').Row} Row */
/** @typedef {import('../../policy/workbench.js').WorkbenchPolicy} WorkbenchPolicy */
/** @typedef {{runState?: string, elapsedSeconds?: number, unavailable?: true, observation?: import('./observe.js').Observation, advisory?: number}} Live */
/**
 * What one read of a running turn's run found: still running (its state, when the run document exists yet),
 * ended with the result to retain (and, beside OV3's output, the run's declared outcome and its evidence), or no
 * usable answer.
 * @typedef {{kind: 'live', runState?: string, advisory?: {view?: Record<string, any>, kept?: Record<string, any>} | null}
 *   | {kind: 'finished', result: Record<string, any>, outcome?: Record<string, any>, evidence?: Record<string, any>, advisory?: {view?: Record<string, any>, kept?: Record<string, any>} | null, keep?: {as: import('../../policy/workbench.js').DeclaredAction['keeps'] & string, output: Record<string, unknown>, digest: string}, retained?: import('./retained-outcomes.js').RetainedOutcome}
 *   | {kind: 'unavailable'}} RunStep
 */
/**
 * The person's advisory seam (docs/incident-operations-plan.md RD8; the person track's src/server/workbench/advisories.js):
 * the record naming policy/workbench operations.advisoryContract that the run itself carries (the boundary correction of
 * 2026-11-14: no advisory read exists or is invented), handed in as found: while the run is open, the latest its events
 * carried (the follower's rule 8), at most once per stateCacheSeconds with the run read itself; at its end, the one its
 * output carries, else the last its events carried. view: what the turn shows now (workbench/operations/person
 * advisory); kept: the advisory's state to keep with the turn when this is the run's end (operations-defs keptAdvisory).
 * Null when nothing is shown (the run carried none: nothing is composed in its place, 7.4). turn: the turn as the service
 * read it (with its run's latest progress and, at the end, its declared outcome), so the seam shows only a digest the turn
 * itself kept (RI10). view.read.revision: the run's advisory revision, which the state answer repeats (Live advisory,
 * workbench/state v3) so an open page swaps the running card when the estate says something new.
 * @typedef {{of: (req: {runId: string, turn?: Record<string, any>, found?: {record: Record<string, unknown>, at: string}}) => {view?: Record<string, any>, kept?: Record<string, any>} | null}} AdvisorySeam
 */
/**
 * Where a finished action turn's result is kept (H2; the person track): what its declared action keeps it as
 * (policy/workbench actions keeps, const in the contract), the person whose run it was (the viewer of their own
 * conversation, W6), and the run's output as read at its end with its digest. admin.js hands the health track's
 * conditions.keepEvaluation in for an evaluation and the kept query outcomes' keep (./captures.js) for the surface a
 * declared query answers (v7). Called once, by the finish that recorded the turn's end.
 * @typedef {{keep: (as: string, viewer: import('../viewer.js').Viewer, answer: {runId: string, digest: string, output: Record<string, unknown>}) => Promise<string>}} ResultsSeam
 */
/**
 * What the service knows of a running turn when it reads its run: the declared service it was composed from (the
 * outcome's declared meaning is read from that declaration) and when it was admitted (the evidence's timing).
 * @typedef {{turn: Record<string, any>, principalId: string}} RunContext
 */
/**
 * The declared meaning of an outcome variant from its actual producer and matching product contract.
 * @typedef {(producer: {capabilityId: string, contractId: string}, status: string, principalId: string, token: string) => Promise<string | undefined>} MeaningOf
 */
/**
 * Each finished turn's answer as drawn (./outcomes.js): its published view, the generic view or Markdown; the answer is
 * the turn's kept structured outcome when it kept one, with OV3's reply drawn beside it. Reads the views store only;
 * never the API.
 * @typedef {(turns: any[], principalId: string) => Promise<Map<string, import('./outcomes.js').DrawnAnswer>>} AnswersOf
 */

/** Phases that change without a post: the page polls while its latest turn is in one. */
export const IN_FLIGHT = new Set(['admitting', 'running']);

/** Write attempts before a conversation that keeps changing is reported as a conflict. */
const ATTEMPTS = 5;
export const HOUR_MS = 3_600_000;

// The value rules of contracts/workbench/defs.schema.json a retained snapshot keeps (code, capabilityId, digest,
// the text without control characters), so nothing outside them is ever offered to the store.
const CODE = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;
const CAPABILITY = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const NO_CONTROLS = /^[^\u0000-\u001f\u007f]*$/;
const INSTANT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,9})?Z$/;
// The value rules of contracts/workbench/journey.schema.json an outcome keeps (outcomeField name and revision value).
const FIELD_NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
const REVISION = /^[A-Za-z0-9][A-Za-z0-9:._+/=-]{0,159}$/;
/** OV3's conversation id bound (defs result.output.conversationId). */
const CONVERSATION_REF_MAX = 200;

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
/** @param {string} prefix @param {number} n */
const randomId = (prefix, n) => prefix + Array.from({ length: n }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

/** A string's length as JSON Schema counts it: in code points. @param {string} s */
export const lengthOf = (s) => Array.from(s).length;

/** At most `max` code points of `s`. @param {string} s @param {number} max */
const clip = (s, max) => (s.length <= max ? s : Array.from(s).slice(0, max).join(''));

/** @param {unknown} v @returns {v is string} */
const isText = (v) => typeof v === 'string' && v.length > 0;

/** A plain JSON object. @param {unknown} v */
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** @param {unknown} v @returns {v is number} */
const isCount = (v) => Number.isSafeInteger(v) && /** @type {number} */ (v) >= 0;

/** An API instant (up to nine fractional digits) as the store keeps it, or undefined. @param {unknown} v */
function instant(v) {
  if (typeof v !== 'string' || !INSTANT.test(v)) return undefined;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? undefined : new Date(ms).toISOString();
}

/** The conversation's latest turn. @param {any} doc */
export const latestOf = (doc) => doc.turns[doc.turns.length - 1];

/**
 * An objective as stored and admitted: line breaks as LF, surrounding blank space dropped. What the person then
 * approves is exactly this text (OI-02).
 * @param {string} raw
 */
export const normalizeObjective = (raw) => raw.replace(/\r\n?/g, '\n').trim();

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore,
 *   runs: import('../../sfx-api/runs.js').Runs | null,
 *   estate: import('../../sfx-api/estate.js').Estate | null,
 *   openStream?: import('./observe.js').OpenStream | null,
 *   review?: import('./review.js').Review,
 *   actions?: import('./actions.js').Actions,
 *   invocations?: import('./invocations.js').Invocations,
 *   approvalGuard?: ((principalId: string, conversationId: string, turnId: string) => Promise<boolean>) | null,
 *   otherAdmissions?: ((principalId: string, since: number) => Promise<number>) | null,
 *   meaningOf?: MeaningOf,
 *   answersOf?: AnswersOf,
 *   advisories?: AdvisorySeam | null,
 *   results?: ResultsSeam | null,
 *   retained?: import('./retained-outcomes.js').RetainedOutcomes,
 *   policy: WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps  runs and estate: null while SideFX sign-in is off. openStream, review, actions: the journey's engine
 *   (docs/gcp-integration-plan.md 6.2): the stream reader the follower of a running turn reads (./observe.js, built
 *   here because this service writes the progress it reduces), the evidence read once at a run's end (./review.js),
 *   and the declared actions (./actions.js, A1: an action turn is admitted through it). meaningOf: an outcome
 *   variant's declared meaning, from its producer's matching product declaration. answersOf: each finished turn's answer as drawn,
 *   so a conversation's page and a composition's OV3 panel draw the same answer one way (answers below). advisories: the
 *   person's advisory seam (AdvisorySeam; null: nothing is read). retained: where a finished turn's structured outcome is
 *   kept whole, apart from the conversation (./retained-outcomes.js; C09): without it, nothing of one is kept or referenced.
 *   otherAdmissions: the admissions a person made since a time through another workbench path (the Scene Builder's compositions),
 *   counted into the same hourly bound as their turns (W7).
 */
export function createWorkbenchService({ store: content, runs, estate, openStream = null, review, actions, invocations, meaningOf, answersOf, advisories = null, results = null, retained: retainedOutcomes, policy, logger, now, approvalGuard = null, otherAdmissions = null }) {
  const store = createWorkbenchStore({ store: content });
  // The follower of running turns (6.5): it writes the progress it reduces through this service only.
  const observer = createObserver({ openStream, writeProgress: (p, c, t, progress) => writeProgress(p, c, t, progress), policy, logger, now });
  const iso = () => new Date(now()).toISOString();

  /** The last read of each running run, reused for stateCacheSeconds (W4). @type {Map<string, {at: number, step: RunStep}>} */
  const observed = new Map();
  /** One read in flight per run: concurrent polls share it. @type {Map<string, Promise<RunStep>>} */
  const reading = new Map();
  /** Each person's catalog summary, reused for catalogCacheSeconds. @type {Map<string, {at: number, summary: Record<string, any>}>} */
  const catalogs = new Map();

  /**
   * A new turn, proposed for approval. Its idempotency key is minted now and sent with its one admission.
   * @param {string} objective @param {string} at @param {Record<string, any>} [service] the declared service it was composed from (journey serviceRef)
   * @param {Record<string, any>} [compose] the composition it was composed from (compose-defs askRef; docs/capability-composer-plan.md CD8)
   */
  const newTurn = (objective, at, service, compose) => ({ turnId: randomId('t', 10), objective, phase: 'ready', createdAt: at, idempotencyKey: crypto.randomUUID(), ...(service ? { service } : {}), ...(compose ? { compose } : {}) });

  /**
   * The person's advisory for a run (RD8): the record the run itself carries, through the seam; a failure of it never
   * fails the run's read. Nothing is read for it.
   * @param {string} runId @param {Record<string, any>} turn @param {Record<string, unknown>} [output] the run's output, at its end
   */
  function advisoryOf(runId, turn, output) {
    if (!advisories) return null;
    try {
      const inOutput = output ? recordNaming(output, policy.operations.advisoryContract) : undefined;
      const found = inOutput ? { record: inOutput, at: iso() } : observer.carried(runId);
      return advisories.of({ runId, turn, ...(found ? { found } : {}) });
    } catch (err) {
      logger.warn('workbench advisory not shown', { runId, error: err instanceof Error ? err.name : 'error' });
      return null;
    }
  }

  /**
   * A running turn with its run's latest progress as the follower holds it (the digests its run kept so far: RI10).
   * @param {string} runId @param {Record<string, any>} turn
   */
  const withProgress = (runId, turn) => {
    const latest = observer.latest(runId);
    return latest && (!turn.progress || latest.revision > turn.progress.revision) ? { ...turn, progress: latest } : turn;
  };

  /**
   * A conversation's title from its first objective: one line, at most titleMaxChars (cut at a word when it can
   * be, with an ellipsis).
   * @param {string} objective
   */
  function titleFrom(objective) {
    const flat = objective.replace(/\s+/g, ' ').trim();
    const max = policy.limits.titleMaxChars;
    if (lengthOf(flat) <= max) return flat;
    const cut = clip(flat, max - 1);
    const atWord = cut.replace(/\s+\S*$/, '');
    return `${(lengthOf(atWord) >= max / 2 ? atWord : cut).trimEnd()}…`;
  }

  /**
   * The objective as stored, or why it can't be (the composer shows the reason).
   * @param {string} raw
   * @returns {{objective: string} | {error: 'empty'|'too-long'}}
   */
  function objectiveFrom(raw) {
    const objective = normalizeObjective(raw);
    if (!objective) return { error: 'empty' };
    if (lengthOf(objective) > policy.limits.objectiveMaxChars) return { error: 'too-long' };
    return { objective };
  }

  /**
   * Apply `change` to the stored conversation and write it back conditionally; when another write got there
   * first, read it again and re-apply (so a change never overwrites one it didn't see).
   * @param {string} principalId @param {string} conversationId
   * @param {(doc: any) => any} change  the changed document (it may change its argument, a copy), or null for none
   * @returns {Promise<{doc: any, etag: string, changed: boolean} | null>} null when there is no such conversation
   * @throws {ContentConflictError} when it kept changing
   */
  async function update(principalId, conversationId, change) {
    for (let attempt = 1; ; attempt++) {
      const row = await store.get(principalId, conversationId);
      if (!row) return null;
      const next = change(structuredClone(row.doc));
      if (!next) return { ...row, changed: false };
      try {
        return { doc: next, etag: await store.replace(next, row.etag), changed: true };
      } catch (err) {
        if (!(err instanceof ContentConflictError) || attempt >= ATTEMPTS) throw err;
      }
    }
  }

  /**
   * `update`, with a conversation that kept changing reported as `conflict`.
   * @param {string} principalId @param {string} conversationId @param {(doc: any) => any} change
   */
  async function settle(principalId, conversationId, change) {
    try {
      return await update(principalId, conversationId, change);
    } catch (err) {
      if (err instanceof ContentConflictError) return /** @type {const} */ ('conflict');
      throw err;
    }
  }

  /**
   * Change the conversation's latest turn, when it is `turnId`: `change` answers the new turn, `true` when the
   * turn is already as asked (nothing to write), or null when it can't change (conflict, or busy while in flight).
   * @param {string} principalId @param {string} conversationId @param {string} turnId
   * @param {(turn: any) => any} change
   * @returns {Promise<'ok'|'busy'|'conflict'|'not-found'>}
   */
  async function changeLatest(principalId, conversationId, turnId, change) {
    /** @type {'ok'|'busy'|'conflict'} */
    let verdict = 'ok';
    const done = await settle(principalId, conversationId, (doc) => {
      verdict = 'ok';
      const latest = latestOf(doc);
      if (latest.turnId !== turnId) return (verdict = 'conflict'), null;
      const next = change(latest);
      if (next === true) return null;
      if (!next) return (verdict = IN_FLIGHT.has(latest.phase) ? 'busy' : 'conflict'), null;
      doc.turns[doc.turns.length - 1] = next;
      doc.updatedAt = iso();
      return doc;
    });
    if (done === null) return 'not-found';
    if (done === 'conflict') return 'conflict';
    return verdict;
  }

  /** How many admissions this person made in the last rolling hour, from their turns and the admissions other workbench paths
   * report (the Scene Builder's compositions), so one bound holds for all of them (W7). @param {string} principalId */
  async function admissionsInLastHour(principalId) {
    const since = now() - HOUR_MS;
    let count = otherAdmissions ? await otherAdmissions(principalId, since) : 0;
    for (const { doc } of await store.list(principalId)) {
      for (const turn of doc.turns) if (turn.approvedAt && Date.parse(turn.approvedAt) > since) count += 1;
    }
    return count;
  }

  // ---------------------------------------------------------------- what a finished run retains (W5)

  /**
   * One of OV3's turns as a retained step, or null when it has no turn number.
   * @param {unknown} value
   */
  function stepOf(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
    const s = /** @type {Record<string, unknown>} */ (value);
    if (!isCount(s.turn)) return null;
    /** @type {Record<string, unknown>} */
    const step = { turn: s.turn };
    for (const key of ['action', 'disposition', 'status']) if (typeof s[key] === 'string' && CODE.test(s[key])) step[key] = s[key];
    if (typeof s.capability === 'string' && CAPABILITY.test(s.capability)) step.capability = s.capability;
    if (isText(s.reason)) step.reason = clip(s.reason, policy.retained.reasonMaxChars);
    return step;
  }

  /**
   * The final capability's structured outcome as a turn keeps it (Consumer Stability C09; docs/consumer-stability-audit.md
   * F03; workbench/retained-outcome v1): the JSON object or array OV3's output carries at policy retained.structuredPointer,
   * whole, as its exact text in the answer the run gave (jsonSpan over the answer's own text, at /output and the pointer),
   * with its digest and size; the turn references it by that digest. Nothing is refused: the answer was within the delivery
   * bound (policy/sfx-api readRunOutput.maxResponseBytes) and this is a part of it. Should the text found not parse to the
   * value the client accepted, the value is written back exactly instead (exactJson). Undefined when the output carries no
   * object or array there.
   * @param {{output: Record<string, unknown>, text: string}} read
   * @returns {{json: string, digest: string, bytes: number, contractId?: string} | undefined}
   */
  function structuredOf(read) {
    const value = resolvePointer(read.output, policy.retained.structuredPointer);
    if (value === null || typeof value !== 'object') return undefined;
    const found = typeof read.text === 'string' ? jsonSpan(read.text, `/output${policy.retained.structuredPointer}`) : undefined;
    const json = found !== undefined && isDeepStrictEqual(JSON.parse(found), value) ? found : exactJson(value);
    const contractId = outcomeContract(value);
    return { json, digest: `sha256:${crypto.createHash('sha256').update(json, 'utf8').digest('hex')}`, bytes: Buffer.byteLength(json), ...(contractId ? { contractId } : {}) };
  }

  /**
   * The bounded snapshot of OV3's output a turn keeps: only strings, codes and counts where the conversation
   * contract expects them, each within the policy's bounds; the final capability's structured outcome is kept whole
   * apart (structuredOf) and referenced here by resultOf.
   * @param {Record<string, unknown>} o
   */
  function outputOf(o) {
    const { retained } = policy;
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const key of ['contractId', 'disposition', 'pursuitDisposition', 'objectiveFulfillment']) if (typeof o[key] === 'string' && CODE.test(o[key])) out[key] = o[key];
    if (isText(o.reason)) out.reason = clip(o.reason, retained.reasonMaxChars);
    const continuation = isPlain(o.continuation) ? /** @type {Record<string, any>} */ (o.continuation) : undefined;
    if (continuation && typeof continuation.contractId === 'string' && CODE.test(continuation.contractId) && typeof continuation.reason === 'string' && CODE.test(continuation.reason)) {
      const conversationId = continuation.resumeInput?.conversationId;
      out.continuation = { contractId: continuation.contractId, reason: continuation.reason,
        ...(isText(conversationId) && NO_CONTROLS.test(conversationId) ? { conversationId: clip(conversationId, CONVERSATION_REF_MAX) } : {}) };
    }
    if (isText(o.conversationId) && NO_CONTROLS.test(o.conversationId)) out.conversationId = clip(o.conversationId, CONVERSATION_REF_MAX);
    if (isText(o.reply)) {
      const reply = /** @type {string} */ (o.reply);
      const points = reply.length > retained.replyMaxChars ? Array.from(reply) : [];
      if (points.length > retained.replyMaxChars) {
        out.reply = points.slice(0, retained.replyMaxChars).join('');
        out.replyOmitted = points.length - retained.replyMaxChars;
      } else {
        out.reply = reply;
      }
    }
    if (isText(o.summary)) out.summary = clip(/** @type {string} */ (o.summary), retained.replyMaxChars);
    for (const key of ['turnCount', 'callsFailed', 'callsDeviated']) if (isCount(o[key])) out[key] = o[key];
    const turns = Array.isArray(o.turns) ? o.turns : [];
    const steps = turns.map(stepOf).filter(Boolean).slice(0, retained.stepsMax);
    out.steps = steps;
    if (turns.length > steps.length) out.stepsOmitted = turns.length - steps.length;
    return out;
  }

  /**
   * What an ended run retains: its end state, times, exit code and failure, the output snapshot with the reference to its
   * kept structured outcome (output.structured: digest, bytes, contract), and the digest of the answer it came from (the
   * output's, else the run's) with when it was read.
   * @param {Record<string, any>} run @param {string} runDigest @param {{output: Record<string, unknown>, digest: string} | null} output
   * @param {{digest: string, bytes: number, contractId?: string}} [structured] the kept structured outcome (structuredOf)
   */
  function resultOf(run, runDigest, output, structured) {
    /** @type {Record<string, any>} */
    const result = { readAt: iso(), runState: run.state === 'completed' ? 'completed' : 'failed' };
    const digest = output ? output.digest : runDigest;
    if (DIGEST.test(digest)) result.digest = digest;
    const startedAt = instant(run.startedAt);
    if (startedAt) result.startedAt = startedAt;
    const endedAt = instant(run.endedAt);
    if (endedAt) result.endedAt = endedAt;
    if (Number.isSafeInteger(run.exitCode)) result.exitCode = run.exitCode;
    const f = run.failure;
    if (f && typeof f === 'object') {
      /** @type {Record<string, string>} */
      const failure = {};
      if (typeof f.code === 'string' && CODE.test(f.code)) failure.code = f.code;
      if (isText(f.message)) failure.message = clip(f.message, policy.retained.reasonMaxChars);
      if (Object.keys(failure).length) result.failure = failure;
    }
    if (output) result.output = { ...outputOf(output.output), ...(structured ? { structured: { digest: structured.digest, bytes: structured.bytes, ...(structured.contractId ? { contractId: structured.contractId } : {}) } } : {}) };
    return result;
  }

  /**
   * The run's declared outcome as answered (docs/gcp-integration-plan.md 6.4, J3), beside OV3's output: the final
   * capability's structured outcome when OV3's output carries it (at policy retained.structuredPointer: the last call's
   * whole outcome document, which the turn's result keeps whole, structuredOf), else OV3's own output. Its contract, its
   * status (status, else disposition: the outcome variant) and the codes, digests, sizes and revisions at its top level
   * and one level down, bounded by evidence.fieldsMax: the run card's line and the evidence's basis, an index of the
   * document and never its place (C09). Generic: no variant or field is named (GD4); a value that is not a code, a
   * revision or a count is never kept here.
   * @param {Record<string, unknown>} output
   */
  function outcomeOf(output) {
    const found = resolvePointer(output, policy.retained.structuredPointer);
    const nested = isPlain(found) ? /** @type {Record<string, unknown>} */ (found) : undefined;
    const doc = nested && typeof nested.contractId === 'string' && CODE.test(nested.contractId) ? nested : output;
    /** @type {Record<string, any>} */
    const outcome = { fields: [] };
    if (typeof doc.contractId === 'string' && CODE.test(doc.contractId)) outcome.contractId = doc.contractId;
    const statusKey = ['status', 'disposition'].find((k) => typeof doc[k] === 'string' && CODE.test(/** @type {string} */ (doc[k])));
    if (statusKey) outcome.status = doc[statusKey];
    /** @param {string} name @param {unknown} value */
    const keep = (name, value) => {
      if (outcome.fields.length >= policy.evidence.fieldsMax || !FIELD_NAME.test(name)) return;
      if (Number.isSafeInteger(value) || (typeof value === 'string' && REVISION.test(value))) outcome.fields.push({ name, value });
    };
    for (const [name, value] of Object.entries(doc)) {
      if (name === 'contractId' || name === statusKey) continue;
      if (isPlain(value)) for (const [inner, v] of Object.entries(/** @type {Record<string, unknown>} */ (value))) keep(`${name}.${inner}`, v);
      else keep(name, value);
    }
    return outcome;
  }

  // ---------------------------------------------------------------- reading runs (W4)

  /**
   * One read of a run: its state, and when it ended, its output (once; a run that says it has none keeps none),
   * its declared outcome with the variant's declared meaning, and one read each of its events and graph reduced to
   * the evidence (W5; a read that fails is kept as unavailable, never retried silently, X5).
   * @param {string} runId @param {string} token @param {RunContext} ctx
   * @returns {Promise<RunStep>}
   */
  async function readStep(runId, token, ctx) {
    const runs_ = /** @type {import('../../sfx-api/runs.js').Runs} */ (runs);
    const read = await runs_.read({ runId, token });
    if (read.kind !== 'run') {
      logger.debug('workbench run read', { runId, disposition: read.kind });
      return { kind: 'unavailable' };
    }
    // Registered, but the run's document isn't written yet.
    if (read.run === null) return { kind: 'live', advisory: advisoryOf(runId, withProgress(runId, ctx.turn)) };
    const run = /** @type {Record<string, any>} */ (read.run);
    const state = typeof run.state === 'string' ? run.state : undefined;
    if (state !== 'completed' && state !== 'failed') return { kind: 'live', ...(state ? { runState: state } : {}), advisory: advisoryOf(runId, withProgress(runId, ctx.turn)) };
    /** @type {{output: Record<string, unknown>, digest: string, text: string} | null} */
    let output = null;
    if (run.output?.available !== false) {
      const out = await runs_.readOutput({ runId, token });
      if (out.kind === 'output') output = out;
      else if (out.kind !== 'not-found') {
        logger.debug('workbench run output read', { runId, disposition: out.kind });
        return { kind: 'unavailable' };
      }
    }
    // H2: what the finished turn keeps its run's result as, from its declared action (none for an objective turn).
    const keeps = actions?.keepsOf(ctx.turn);
    // C09: the final capability's structured outcome, whole, kept apart and referenced by the result (not for an artifact).
    const structured = output && keeps !== 'artifact' && retainedOutcomes ? structuredOf(output) : undefined;
    const kept = resultOf(run, read.digest, output, structured);
    // An artifact (U8, GD3: never stored): the turn is the reference; it keeps no output, and of the outcome its contract,
    // variant, digests and counts only, so no byte of the artifact reaches the store whatever form the estate answers.
    const { output: _artifact, ...referenced } = kept;
    const result = keeps === 'artifact' ? referenced : kept;
    /** @type {Record<string, any> | undefined} */
    let outcome;
    if (output) {
      outcome = outcomeOf(output.output);
      if (keeps === 'artifact') outcome.fields = outcome.fields.filter((/** @type {any} */ f) => Number.isSafeInteger(f.value) || DIGEST.test(f.value));
      const nested = resolvePointer(output.output, policy.retained.structuredPointer);
      const nestedSelected = isPlain(nested) && typeof /** @type {any} */ (nested).contractId === 'string' && CODE.test(/** @type {any} */ (nested).contractId);
      const capabilityId = nestedSelected ? resolvePointer(output.output, policy.retained.producerPointer) : ctx.turn.service?.capabilityId;
      if (typeof capabilityId === 'string' && CAPABILITY.test(capabilityId) && outcome.contractId && outcome.status && meaningOf) {
        const meaning = await meaningOf({ capabilityId, contractId: outcome.contractId }, outcome.status, ctx.principalId, token);
        if (meaning) outcome.meaning = meaning;
      }
    }
    const evidence = review ? await review.evidenceOf({ runId, token, outcome, admittedAt: ctx.turn.admittedAt, endedAt: result.endedAt, service: ctx.turn.service }) : undefined;
    // RD8: the advisory's last state at the run's end (its output's, else its events' last) is kept with the turn once (finish).
    const advisory = advisoryOf(runId, { ...withProgress(runId, ctx.turn), ...(outcome ? { outcome } : {}) }, output?.output);
    // H2: an evaluation or a query outcome is kept where its declared action says; an artifact is kept nowhere but the turn (U8).
    /** @type {import('./retained-outcomes.js').RetainedOutcome | undefined} */
    const retainedOutcome = structured && output && retainedOutcomes
      ? { id: retainedOutcomes.keyOf(ctx.principalId, runId), principalId: principalOf(ctx.principalId), runId, readAt: result.readAt, outputDigest: output.digest, pointer: policy.retained.structuredPointer, ...structured }
      : undefined;
    return { kind: 'finished', result, ...(outcome ? { outcome } : {}), ...(evidence ? { evidence } : {}), ...(advisory ? { advisory } : {}), ...(keeps && keeps !== 'artifact' && output ? { keep: { as: keeps, output: output.output, digest: output.digest } } : {}), ...(retainedOutcome ? { retained: retainedOutcome } : {}) };
  }

  /**
   * The run's latest step, read from the API at most once per stateCacheSeconds (W4).
   * @param {string} runId @param {string} token @param {RunContext} ctx
   * @returns {Promise<RunStep>}
   */
  async function stepOfRun(runId, token, ctx) {
    const t = now();
    const hit = observed.get(runId);
    if (hit && t - hit.at < policy.stateCacheSeconds * 1000) return hit.step;
    const inFlight = reading.get(runId);
    if (inFlight) return inFlight;
    const pending = readStep(runId, token, ctx);
    reading.set(runId, pending);
    try {
      const step = await pending;
      const at = now();
      for (const [id, entry] of observed) if (at - entry.at >= policy.stateCacheSeconds * 1000) observed.delete(id);
      observed.set(runId, { at, step });
      return step;
    } finally {
      reading.delete(runId);
    }
  }

  /**
   * Record an ended run's result on its turn (W5), once (X6: only a running turn takes one): with its declared
   * outcome, its evidence and the follower's last progress snapshot. A snapshot the conversation contract refuses
   * after all is kept without its output, outcome and evidence rather than lost. The write that records the end also keeps
   * the run's result where its declared action says (H2: step.keep, through the results seam), once: only the write that
   * changed the turn does, so a second reader of the same end keeps nothing.
   * @param {string} principalId @param {string} conversationId @param {string} turnId @param {Extract<RunStep, {kind: 'finished'}>} step
   * @param {import('../viewer.js').Viewer} [viewer] the person viewing their own conversation, whose run it was
   */
  async function finish(principalId, conversationId, turnId, step, viewer) {
    const { result } = step;
    /** @param {Record<string, any>} kept @param {Record<string, any>} journey the journey members the turn keeps beside its result */
    const write = (kept, journey) =>
      settle(principalId, conversationId, (doc) => {
        const i = doc.turns.findIndex((/** @type {any} */ t) => t.turnId === turnId);
        if (i < 0 || doc.turns[i].phase !== 'running') return null;
        const progress = doc.turns[i].runId ? observer.latest(doc.turns[i].runId) : null;
        const current = doc.turns[i].progress;
        doc.turns[i] = { ...doc.turns[i], phase: kept.runState, result: kept, ...journey, ...(progress && (!current || progress.revision > current.revision) ? { progress } : {}) };
        doc.updatedAt = iso();
        return doc;
      });
    // C09: the structured outcome's own document first, so a turn never references what the store does not hold.
    if (step.retained && retainedOutcomes) await retainedOutcomes.keep(step.retained);
    let done;
    try {
      done = await write(result, { ...(step.outcome ? { outcome: step.outcome } : {}), ...(step.evidence ? { evidence: step.evidence } : {}), ...(step.advisory?.kept ? { advisory: step.advisory.kept } : {}) });
    } catch (err) {
      if (!(err instanceof ContentContractError)) throw err;
      logger.warn('workbench run result outside its contract; kept without its output', { conversationId, turnId, problems: err.problems.slice(0, 5) });
      const { output: _output, failure: _failure, ...bare } = result;
      done = await write(bare, {});
    }
    const runId = done && done !== 'conflict' ? done.doc.turns.find((/** @type {any} */ t) => t.turnId === turnId)?.runId : undefined;
    if (runId) observer.finished(runId);
    if (done && done !== 'conflict' && done.changed) logger.info('workbench run ended', { conversationId, turnId, runId, phase: result.runState, ...(step.evidence ? { evidence: step.evidence.state } : {}) });
    if (done && done !== 'conflict' && done.changed && runId && step.keep) await keepResult(step.keep, runId, viewer, { conversationId, turnId });
    return done && done !== 'conflict' ? done.doc : null;
  }

  /**
   * Keep a finished action turn's result where its declared action says (H2), once, never failing the run's end: a result
   * the keeper refuses (outside its contract, past its bound) is logged by its disposition and not kept.
   * @param {{as: string, output: Record<string, unknown>, digest: string}} keep @param {string} runId
   * @param {import('../viewer.js').Viewer | undefined} viewer @param {{conversationId: string, turnId: string}} ids
   */
  async function keepResult(keep, runId, viewer, ids) {
    if (!results || !viewer) {
      logger.warn('workbench action result not kept', { ...ids, runId, kept: keep.as, disposition: results ? 'no-viewer' : 'no-keeper' });
      return;
    }
    try {
      const disposition = await results.keep(keep.as, viewer, { runId, digest: keep.digest, output: keep.output });
      logger.info('workbench action result kept', { ...ids, runId, kept: keep.as, disposition });
    } catch (err) {
      logger.warn('workbench action result not kept', { ...ids, runId, kept: keep.as, disposition: err instanceof ContentContractError ? 'contract' : 'error' });
    }
  }

  /**
   * Write the follower's snapshot to a turn that is still running, never an older revision over a newer one.
   * Progress is not activity: updatedAt doesn't move. False when the turn no longer runs (the follower then stops).
   * @type {import('./observe.js').WriteProgress}
   */
  async function writeProgress(principalId, conversationId, turnId, progress) {
    let running = false;
    const done = await settle(principalId, conversationId, (doc) => {
      running = false;
      const i = doc.turns.findIndex((/** @type {any} */ t) => t.turnId === turnId);
      if (i < 0 || doc.turns[i].phase !== 'running') return null;
      running = true;
      if (doc.turns[i].progress && doc.turns[i].progress.revision >= progress.revision) return null;
      doc.turns[i] = { ...doc.turns[i], progress };
      return doc;
    });
    return done !== null && done !== 'conflict' && running;
  }

  /**
   * Record a turn left admitting too long as uncertain: its admission's answer never reached the store (W2).
   * @param {string} principalId @param {string} conversationId @param {string} turnId
   */
  async function expireAdmitting(principalId, conversationId, turnId) {
    const done = await settle(principalId, conversationId, (doc) => {
      const i = doc.turns.findIndex((/** @type {any} */ t) => t.turnId === turnId);
      if (i < 0 || doc.turns[i].phase !== 'admitting') return null;
      doc.turns[i] = { ...doc.turns[i], phase: 'uncertain', uncertain: { reason: 'timeout' } };
      doc.updatedAt = iso();
      return doc;
    });
    if (done && done !== 'conflict' && done.changed) logger.warn('workbench admission never settled; recorded uncertain', { conversationId, turnId });
    return done && done !== 'conflict' ? done.doc : null;
  }

  return {
    objectiveFrom,
    admissionsInLastHour,

    /** Stop every follower holding this person's bearer: their session ended (X11). @param {string} principalId */
    sessionEnded(principalId) {
      observer.stopPrincipal(principalId.toLowerCase());
    },

    /**
     * One conversation of one person, as stored, or null (W6).
     * @param {string} principalId @param {string} conversationId
     * @returns {Promise<any | null>}
     */
    async get(principalId, conversationId) {
      return (await store.get(principalId, conversationId))?.doc ?? null;
    },

    /**
     * Every conversation of one person (archived ones included).
     * @param {string} principalId
     * @returns {Promise<any[]>}
     */
    async list(principalId) {
      return (await store.list(principalId)).map((row) => row.doc);
    },

    /**
     * Start a conversation with its first objective, proposed for approval (nothing runs).
     * @param {string} principalId
     * @param {{objective: string, projectId: string | null, service?: Record<string, any>, unit?: Record<string, any>, compositionId?: string, compose?: Record<string, any>, title?: string}} input
     *   service: the declared service the objective was composed from (journey serviceRef). unit: the program unit
     *   it was started for (journey unitRef). compositionId, compose: the composition whose own conversation this is,
     *   and what its first turn was composed from (docs/capability-composer-plan.md CD8). title: the conversation's
     *   title when its first objective would make a poor one (a composition's: the composition's title).
     * @returns {Promise<{disposition: 'created', conversationId: string} | {disposition: 'empty'|'too-long'|'limit-conversations'}>}
     */
    async start(principalId, { objective: raw, projectId, service, unit, compositionId, compose, title }) {
      const checked = objectiveFrom(raw);
      if ('error' in checked) return { disposition: checked.error };
      if ((await store.list(principalId)).length >= policy.limits.conversationsPerPrincipal) return { disposition: 'limit-conversations' };
      const at = iso();
      for (let attempt = 1; ; attempt++) {
        const conversationId = randomId('c', 12);
        const doc = {
          id: documentId(principalId, conversationId),
          principalId: principalOf(principalId),
          conversationId,
          title: titleFrom(title ?? checked.objective),
          projectId,
          pinned: false,
          archived: false,
          createdAt: at,
          updatedAt: at,
          turns: [newTurn(checked.objective, at, service, compose)],
          ...(unit ? { unit } : {}),
          ...(compositionId ? { compositionId } : {}),
        };
        try {
          await store.create(doc);
          logger.info('workbench conversation started', { conversationId, turnId: doc.turns[0].turnId });
          return { disposition: 'created', conversationId };
        } catch (err) {
          // A random id already taken: draw another.
          if (!(err instanceof ContentConflictError) || attempt >= ATTEMPTS) throw err;
        }
      }
    },

    /**
     * A follow-up objective: it supersedes a latest turn still waiting for approval, and is proposed itself.
     * @param {string} principalId @param {string} conversationId @param {string} raw
     * @param {Record<string, any>} [service] the declared service it was composed from (journey serviceRef)
     * @param {Record<string, any>} [compose] the composition it was composed from (compose-defs askRef; CD8)
     * @returns {Promise<'added'|'empty'|'too-long'|'limit-turns'|'busy'|'conflict'|'not-found'>}
     */
    async followUp(principalId, conversationId, raw, service, compose) {
      const checked = objectiveFrom(raw);
      /** @type {'added'|'empty'|'too-long'|'limit-turns'|'busy'} */
      let verdict = 'error' in checked ? checked.error : 'added';
      /** @type {string | undefined} */
      let turnId;
      const done = await settle(principalId, conversationId, (doc) => {
        if ('error' in checked) return null;
        const latest = latestOf(doc);
        if (IN_FLIGHT.has(latest.phase)) return (verdict = 'busy'), null;
        if (doc.turns.length >= policy.limits.turnsPerConversation) return (verdict = 'limit-turns'), null;
        verdict = 'added';
        const at = iso();
        if (latest.phase === 'ready') doc.turns[doc.turns.length - 1] = { ...latest, phase: 'superseded' };
        const turn = newTurn(checked.objective, at, service, compose);
        turnId = turn.turnId;
        doc.turns.push(turn);
        doc.updatedAt = at;
        return doc;
      });
      if (done === null) return 'not-found';
      if (done === 'conflict') return 'conflict';
      if (verdict === 'added') logger.info('workbench follow-up proposed', { conversationId, turnId });
      return verdict;
    },

    /**
     * Approve the conversation's latest turn and admit it to OV3, or an action turn to its declared action (A1), with the
     * viewer's bearer, at most once (W1–W3): the same conditional admitting write before the one call, never retried.
     * @param {string} principalId @param {string} conversationId @param {string} turnId @param {string | null} token
     * @param {'objective'|'action'} [kind] which post approves it: the approve post an objective turn, the action post an
     *   action turn (docs/gcp-integration-plan.md 6.8). A turn of the other kind is a conflict.
     * @param {readonly string[]} [roles] the viewer's roles: an action turn is admitted only for a viewer holding its
     *   declared role (RI3); forbidden otherwise, and nothing is written or admitted.
     * @returns {Promise<'admitted'|'refused'|'uncertain'|'ended'|'unavailable'|'busy'|'conflict'|'limit-admissions'|'disabled'|'needs-identity'|'not-declared'|'forbidden'|'not-found'>}
     */
    async approve(principalId, conversationId, turnId, token, kind = 'objective', roles = []) {
      if (!runs) return 'disabled';
      if (!token) return 'needs-identity';
      const row = await store.get(principalId, conversationId);
      if (!row) return 'not-found';
      const turn = latestOf(row.doc);
      if (turn.turnId !== turnId) return 'conflict';
      if ((turn.kind ?? 'objective') !== kind) return 'conflict';
      if (IN_FLIGHT.has(turn.phase)) return 'busy';
      if (turn.phase !== 'ready') return 'conflict';
      if (turn.invocation && (!invocations || !(await invocations.current(turn.invocation, token)))) return 'conflict';
      // A declared invocation prepared from a subject that has changed since (a composition's candidate, for one) is not
      // admitted: the approval guard says whether the subject still holds what the prepared request carries.
      if (turn.invocation && approvalGuard && !(await approvalGuard(principalId, conversationId, turnId))) return 'conflict';
      // A1 (docs/gcp-integration-plan.md 6.8): an action turn is admitted only as the action the policy declares now, exactly as
      // its card showed it, and only by the post its approval names (card: this one). One the policy no longer declares is
      // not offered (X8): nothing is sent.
      if (kind === 'action') {
        const admissible = actions ? actions.admissible(turn.action, roles) : 'not-declared';
        if (admissible !== 'ok') return admissible;
      }
      if ((await admissionsInLastHour(principalId)) >= policy.limits.admissionsPerHour) {
        logger.info('workbench admission refused: hourly limit', { conversationId, turnId });
        return 'limit-admissions';
      }

      // W2: admitting, conditionally, before anything is sent. A second approval of this turn loses here.
      const approvedAt = iso();
      const admitting = structuredClone(row.doc);
      admitting.turns[admitting.turns.length - 1] = { ...turn, phase: 'admitting', approvedAt };
      admitting.updatedAt = approvedAt;
      try {
        await store.replace(admitting, row.etag);
      } catch (err) {
        if (!(err instanceof ContentConflictError)) throw err;
        logger.info('workbench approval lost a race; nothing admitted', { conversationId, turnId });
        return 'conflict';
      }

      // The one admission (never retried; policy/sfx-api admitRun.retry is false).
      // RN3: a turn that continues a kept continuation resumes OV3's own conversation (policy/workbench
      // ov3.continuationContract); every other objective is admitted as one (ov3.inputContract).
      // An action turn: its declared action, with the payload its card showed (actions.admit, src/sfx-api/runs.js admitAction).
      const admission =
        turn.invocation
          ? await runs.admitDeclared({ body: turn.invocation.body, token, idempotencyKey: turn.idempotencyKey })
          : kind === 'action'
          ? await /** @type {import('./actions.js').Actions} */ (actions).admit({ action: turn.action, token, idempotencyKey: turn.idempotencyKey, roles })
          : await runs.admit({
              objective: turn.objective, token, idempotencyKey: turn.idempotencyKey,
              ...(turn.continues ? { continuation: { conversationId: turn.continues.conversationId, principalId: principalOf(principalId) } } : {}),
              // A turn that carries its exact request (an authoring check's) admits those stored bytes, exactly as its card showed them.
              ...(turn.attachment ? { attachment: { text: turn.attachment.text, principalId: principalOf(principalId) } } : {}),
            });
      const at = iso();
      /** @type {(t: any) => any} */
      const next =
        admission.kind === 'admitted' ? (t) => ({ ...t, phase: 'running', runId: admission.runId, admittedAt: at })
        : admission.kind === 'refused' ? (t) => ({ ...t, phase: 'refused', refusal: { status: admission.status, ...(CODE.test(admission.code) ? { code: admission.code } : {}) } })
        : admission.kind === 'uncertain' ? (t) => ({ ...t, phase: 'uncertain', uncertain: { reason: admission.reason } })
        // Nothing was admitted (the session ended, or nothing was sent): the turn waits for approval again.
        : ({ approvedAt: _approvedAt, ...t }) => ({ ...t, phase: 'ready' });
      const done = await settle(principalId, conversationId, (doc) => {
        const i = doc.turns.findIndex((/** @type {any} */ t) => t.turnId === turnId);
        if (i < 0) return null;
        const current = doc.turns[i];
        // A turn recorded uncertain while its answer was on the way (after admittingMaxSeconds) takes the answer.
        const overtaken = current.phase === 'uncertain' && current.uncertain?.reason === 'timeout' && i === doc.turns.length - 1;
        if (current.phase !== 'admitting' && !overtaken) return null;
        const { uncertain: _uncertain, ...base } = current;
        doc.turns[i] = next(base);
        doc.updatedAt = at;
        return doc;
      });
      const fields = {
        conversationId,
        turnId,
        ...(kind === 'action' ? { actionId: turn.action.actionId } : {}),
        disposition: admission.kind,
        ...(admission.kind === 'admitted' ? { runId: admission.runId } : {}),
        ...(admission.kind === 'refused' ? { status: admission.status, code: admission.code } : {}),
        ...(admission.kind === 'uncertain' ? { reason: admission.reason } : {}),
      };
      if (!done || done === 'conflict' || !done.changed) logger.warn('workbench admission outcome not recorded', fields);
      else logger.info('workbench admission', fields);
      return admission.kind === 'invalid-request' ? 'unavailable' : admission.kind;
    },

    /**
     * Propose one turn waiting for approval for an incident operations track, admitting nothing (W1): in the person's
     * conversation conversationId when it is theirs (a ready latest turn is superseded, as by a follow-up), else in a new
     * conversation. An objective turn may continue a kept continuation (continues, RN3); an action turn names a declared
     * action (policy/workbench actions; none is declared yet, so it answers not-declared) and may be about an incident
     * (RD6). A new conversation may record the incident it was started from, or the composition whose own conversation it
     * is (compositionId, recorded exactly as start() records it: a composition's import or derivation read, CD8). The
     * approve post (the action post for an action) stays the only post that admits.
     * @param {string} principalId
     * @param {{
     *   conversationId?: string, objective?: string, continues?: {runId: string, conversationId: string},
     *   attachment?: {mediaType: 'application/json', text: string, digest: string, bytes: number, label: string},
     *   invocation?: any,
     *   action?: {actionId: string, payload: Record<string, string | number | boolean>, about?: string}, about?: {incidentId: string},
     *   incidentId?: string, compositionId?: string, title?: string,
     * }} input
     * @returns {Promise<{disposition: 'proposed', conversationId: string, turnId: string}
     *   | {disposition: 'not-declared'|'not-found'|'busy'|'limit-turns'|'limit-conversations'|'empty'|'too-long'|'conflict'}>}
     */
    async proposeTurn(principalId, { conversationId, objective, continues, attachment, invocation, action, about, incidentId, compositionId, title }) {
      const at = iso();
      /** @type {Record<string, any>} */
      let turn;
      if (action) {
        const declared = /** @type {Record<string, import('../../policy/workbench.js').DeclaredAction>} */ (policy.actions)[action.actionId];
        // X8: an action about a delivered turn names that turn, and only such an action does (its declared about).
        if (!declared || (declared.about === 'required') !== Boolean(action.about)) return { disposition: 'not-declared' };
        turn = {
          turnId: randomId('t', 10), kind: 'action', phase: 'ready', createdAt: at, idempotencyKey: crypto.randomUUID(),
          action: { actionId: action.actionId, capabilityId: declared.capability, namespaceId: declared.namespace, inputContract: declared.inputContract, payload: action.payload, ...(action.about ? { about: action.about } : {}) },
          ...(about ? { about } : {}),
        };
      } else {
        const checked = objectiveFrom(objective ?? '');
        if ('error' in checked) return { disposition: checked.error };
        turn = { ...newTurn(checked.objective, at), ...(continues ? { continues } : {}), ...(attachment ? { attachment } : {}), ...(invocation ? { invocation } : {}) };
      }
      if (conversationId) {
        /** @type {'proposed'|'busy'|'limit-turns'} */
        let verdict = 'proposed';
        const done = await settle(principalId, conversationId, (doc) => {
          const latest = latestOf(doc);
          if (IN_FLIGHT.has(latest.phase)) return (verdict = 'busy'), null;
          if (doc.turns.length >= policy.limits.turnsPerConversation) return (verdict = 'limit-turns'), null;
          verdict = 'proposed';
          if (latest.phase === 'ready') doc.turns[doc.turns.length - 1] = { ...latest, phase: 'superseded' };
          doc.turns.push(turn);
          doc.updatedAt = at;
          return doc;
        });
        if (done === null) return { disposition: 'not-found' };
        if (done === 'conflict') return { disposition: 'conflict' };
        if (verdict !== 'proposed') return { disposition: verdict };
        logger.info('workbench turn proposed', { conversationId, turnId: turn.turnId, kind: turn.kind ?? 'objective' });
        return { disposition: 'proposed', conversationId, turnId: turn.turnId };
      }
      if ((await store.list(principalId)).length >= policy.limits.conversationsPerPrincipal) return { disposition: 'limit-conversations' };
      for (let attempt = 1; ; attempt++) {
        const id = randomId('c', 12);
        const doc = {
          id: documentId(principalId, id),
          principalId: principalOf(principalId),
          conversationId: id,
          title: titleFrom(title ?? turn.objective ?? turn.action.actionId),
          projectId: null,
          pinned: false,
          archived: false,
          createdAt: at,
          updatedAt: at,
          turns: [turn],
          ...(incidentId ? { incidentId } : {}),
          ...(compositionId ? { compositionId } : {}),
        };
        try {
          await store.create(doc);
          logger.info('workbench turn proposed', { conversationId: id, turnId: turn.turnId, kind: turn.kind ?? 'objective' });
          return { disposition: 'proposed', conversationId: id, turnId: turn.turnId };
        } catch (err) {
          if (!(err instanceof ContentConflictError) || attempt >= ATTEMPTS) throw err;
        }
      }
    },

    /**
     * Cancel the latest turn before it is approved; nothing runs.
     * @param {string} principalId @param {string} conversationId @param {string} turnId
     * @returns {Promise<'cancelled'|'busy'|'conflict'|'not-found'>}
     */
    async cancel(principalId, conversationId, turnId) {
      const verdict = await changeLatest(principalId, conversationId, turnId, (t) => (t.phase === 'ready' ? { ...t, phase: 'cancelled' } : t.phase === 'cancelled' ? true : null));
      return verdict === 'ok' ? 'cancelled' : verdict;
    },

    /**
     * Bring the cancelled latest turn back for approval.
     * @param {string} principalId @param {string} conversationId @param {string} turnId
     * @returns {Promise<'restored'|'busy'|'conflict'|'not-found'>}
     */
    async restore(principalId, conversationId, turnId) {
      const verdict = await changeLatest(principalId, conversationId, turnId, (t) => (t.phase === 'cancelled' ? { ...t, phase: 'ready' } : t.phase === 'ready' ? true : null));
      return verdict === 'ok' ? 'restored' : verdict;
    },

    /**
     * @param {string} principalId @param {string} conversationId @param {string} title as posted (its contract holds)
     * @returns {Promise<'renamed'|'conflict'|'not-found'>}
     */
    async rename(principalId, conversationId, title) {
      const next = clip(title.trim(), policy.limits.titleMaxChars);
      const done = await settle(principalId, conversationId, (doc) => (doc.title === next ? null : ((doc.title = next), doc)));
      return done === null ? 'not-found' : done === 'conflict' ? 'conflict' : 'renamed';
    },

    /**
     * Move the conversation into a project, or out of one (null).
     * @param {string} principalId @param {string} conversationId @param {string | null} projectId
     * @returns {Promise<{disposition: 'moved'|'removed'|'unchanged', from: string | null} | {disposition: 'conflict'} | {disposition: 'not-found'}>}
     */
    async move(principalId, conversationId, projectId) {
      /** @type {string | null} */
      let from = null;
      const done = await settle(principalId, conversationId, (doc) => {
        from = doc.projectId;
        return doc.projectId === projectId ? null : ((doc.projectId = projectId), doc);
      });
      if (done === null) return { disposition: 'not-found' };
      if (done === 'conflict') return { disposition: 'conflict' };
      if (!done.changed) return { disposition: 'unchanged', from };
      return { disposition: projectId ? 'moved' : 'removed', from };
    },

    /**
     * @param {string} principalId @param {string} conversationId @param {boolean} pinned
     * @returns {Promise<'pinned'|'unpinned'|'conflict'|'not-found'>}
     */
    async pin(principalId, conversationId, pinned) {
      const done = await settle(principalId, conversationId, (doc) => (doc.pinned === pinned ? null : ((doc.pinned = pinned), doc)));
      return done === null ? 'not-found' : done === 'conflict' ? 'conflict' : pinned ? 'pinned' : 'unpinned';
    },

    /**
     * @param {string} principalId @param {string} conversationId @param {boolean} archived
     * @returns {Promise<'archived'|'unarchived'|'conflict'|'not-found'>}
     */
    async archive(principalId, conversationId, archived) {
      const done = await settle(principalId, conversationId, (doc) => (doc.archived === archived ? null : ((doc.archived = archived), doc)));
      return done === null ? 'not-found' : done === 'conflict' ? 'conflict' : archived ? 'archived' : 'unarchived';
    },

    /**
     * Delete the conversation from the workbench (the estate keeps its runs' records).
     * @param {string} principalId @param {string} conversationId
     * @returns {Promise<'deleted'|'not-found'>}
     */
    async remove(principalId, conversationId) {
      const row = await store.get(principalId, conversationId);
      if (!row) return 'not-found';
      await store.remove(principalId, conversationId);
      // C09: its turns' kept structured outcomes go with it, after it, so nothing left references a missing one.
      const runIds = row.doc.turns.flatMap((/** @type {any} */ t) => (t.runId ? [t.runId] : []));
      if (retainedOutcomes && runIds.length) await retainedOutcomes.remove(principalId, runIds);
      logger.info('workbench conversation deleted', { conversationId });
      return 'deleted';
    },

    /**
     * The conversation as it stands now: each running turn's run read (at most once per stateCacheSeconds) and
     * followed (6.5: a follower is started, or told someone is still looking), an ended run's result recorded, and a
     * turn left admitting too long recorded uncertain. Reads, never admits (W1, X2).
     * @param {string} principalId @param {string} conversationId @param {string | null} token
     * @param {number | null} [sessionExpiresAt] when the viewer's session ends: a follower started for them stops by then (X11)
     * @param {{labels?: Readonly<Record<string, string>>, follow?: boolean, viewer?: import('../viewer.js').Viewer}} [opts] viewer: the person viewing
     *   their own conversation, whose name a kept result carries (H2). labels: declared names by capability
     *   id, for the steps (6.5 rule 2). follow: false reads the runs and how each is followed without starting or
     *   renewing a follower: for a caller that cannot say when the viewer's session ends (a composition's OV3 panel,
     *   whose page polls this conversation's state, which follows; X11).
     * @returns {Promise<{doc: any, live: Map<string, Live>, advisories: Map<string, Record<string, any>>} | null>} null when
     *   there is no such conversation. advisories: each running turn's advisory as read with its run (RD8), view data
     *   only, kept apart from live (whose members the state answer repeats, GD9).
     */
    async refresh(principalId, conversationId, token, sessionExpiresAt = null, opts = {}) {
      const row = await store.get(principalId, conversationId);
      if (!row) return null;
      let doc = row.doc;
      /** @type {Map<string, Live>} */
      const live = new Map();
      /** @type {Map<string, Record<string, any>>} */
      const advisoriesNow = new Map();
      for (const turn of row.doc.turns) {
        if (turn.phase === 'admitting' && now() - Date.parse(turn.approvedAt) > policy.admittingMaxSeconds * 1000) {
          doc = (await expireAdmitting(principalId, conversationId, turn.turnId)) ?? doc;
          continue;
        }
        if (turn.phase !== 'running') continue;
        const elapsedSeconds = Math.max(0, Math.floor((now() - Date.parse(turn.admittedAt)) / 1000));
        const step = runs && token ? await stepOfRun(turn.runId, token, { turn, principalId }) : /** @type {RunStep} */ ({ kind: 'unavailable' });
        if (step.kind === 'finished') {
          const finished = await finish(principalId, conversationId, turn.turnId, step, opts.viewer);
          if (finished) {
            doc = finished;
            continue;
          }
        }
        // Still running: followed (a follower started, or told someone still looks), and how, as the state repeats it.
        if (token && opts.follow !== false) observer.follow({ principalId, conversationId, turnId: turn.turnId, runId: turn.runId, token, sessionExpiresAt, ...(turn.progress ? { progress: turn.progress } : {}), ...(opts.labels ? { labels: opts.labels } : {}) });
        const observation = observer.observation(turn.runId);
        if (step.kind === 'live' && step.advisory?.view) advisoriesNow.set(turn.turnId, step.advisory.view);
        // RD8: the advisory's revision while one is shown on the card (workbench/state v3), so the page swaps the card when it changes.
        const advisoryRevision = step.kind === 'live' ? step.advisory?.view?.read?.revision : undefined;
        if (step.kind === 'live') live.set(turn.turnId, { ...(step.runState ? { runState: step.runState } : {}), elapsedSeconds, observation, ...(advisoryRevision ? { advisory: advisoryRevision } : {}) });
        else live.set(turn.turnId, { elapsedSeconds, unavailable: true, observation });
      }
      // The follower may have written a newer snapshot meanwhile: the page shows what the store holds now.
      if (live.size) doc = (await store.get(principalId, conversationId))?.doc ?? doc;
      return { doc, live, advisories: advisoriesNow };
    },

    /**
     * Each finished turn's answer as drawn (docs/outcome-views-plan.md 4.4): what a conversation's page and a
     * composition's OV3 panel both draw, and what the composer recognizes proposals in: its kept structured outcome when
     * it kept one (V1, C09), with OV3's reply drawn beside it. Reads the views store only: it calls no API and admits
     * nothing.
     * @param {string} principalId @param {any[]} turns
     * @returns {Promise<Map<string, import('./outcomes.js').DrawnAnswer>>}
     */
    async answers(principalId, turns) {
      return answersOf ? answersOf(turns, principalId) : new Map();
    },

    /**
     * How many capabilities the estate's catalog declares, per namespace, read with the viewer's own session and
     * reused for catalogCacheSeconds.
     * @param {string | null} principalId null for a viewer without a SideFX session @param {string | null} token
     * @returns {Promise<Record<string, any>>} contracts/workbench/view.schema.json network catalog
     */
    async catalog(principalId, token) {
      if (!estate) return { state: 'disabled' };
      if (!principalId || !token) return { state: 'needs-identity' };
      const key = principalOf(principalId);
      const t = now();
      const hit = catalogs.get(key);
      if (hit && t - hit.at < policy.catalogCacheSeconds * 1000) return hit.summary;
      const read = await estate.read('readCircuits', token);
      if (read.disposition !== 'answer') return { state: 'unavailable' };
      const rows = /** @type {{namespaceId: string}[]} */ (Array.isArray(read.body) ? read.body : []);
      /** @type {Map<string, number>} */
      const counts = new Map();
      for (const row of rows) counts.set(row.namespaceId, (counts.get(row.namespaceId) ?? 0) + 1);
      const namespaces = [...counts]
        .map(([id, count]) => ({ id, count }))
        .sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .slice(0, 100);
      const summary = { state: 'ok', capabilities: rows.length, namespaces, readAt: new Date(t).toISOString(), digest: read.digest };
      for (const [k, entry] of catalogs) if (t - entry.at >= policy.catalogCacheSeconds * 1000) catalogs.delete(k);
      catalogs.set(key, { at: t, summary });
      return summary;
    },
  };
}

/** @typedef {ReturnType<typeof createWorkbenchService>} WorkbenchService */

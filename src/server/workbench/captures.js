// @ts-check
/**
 * Kept query outcomes (docs/incident-operations-plan.md 3.5, 7.3, RD7; the boundary correction of 2026-11-14,
 * docs/sfx-api-foundation-boundary.md): Ring 0 where it keeps anything. The business reads of the incident operations
 * are declared estate capabilities, never Host operations: a person approves one through the existing approval path, it
 * is admitted once (the actions engine's admitAction over admitRun), its run is followed with the established run reads,
 * and its outcome is kept here, with whose approved run it was, the run, when its output was read and the output's
 * digest (workbench/query-capture, collection `captures`, create-only under <surface>.<sequence> or
 * <surface>.<subject>.<sequence>). Each surface renders the latest capture and says whose it is and how old. Track PA
 * (2026-11-14, docs/consumer-stability-audit.md F02): the surface program keeps an estate decision about one person's
 * progression through a program (subject: the program it names, workbench/program-decision), which the program board
 * displays with receipts for that person only (./programs.js ownDecision).
 *
 *   X2   nothing here reads the API or admits anything: viewing and polling read the store only. A capture is written
 *        only by keep, which the service's finish calls once, for an approved action turn whose declared action keeps
 *        the surface (policy/workbench declaredAction keeps; src/server/workbench/actions.js keepsOf).
 *   X8   a surface's query is offered only when a declared action keeps it. None is declared (the catalogue read of
 *        2026-11-14 declares none of 3.5's query capabilities), so every surface says not declared with its request
 *        (U19, U20) and nothing is offered, in production or in an observation run. The program surface's action (program-decision,
 *        the estate unit read-program-decision authored for the owner's approval) is permitted by policy/workbench but
 *        declared by no shipped policy: only the program observation tests' policy declares it, so its decisions arrive there
 *        through an approved run against the fake API and are kept here by the service's finish (track PA).
 *   RI7  create-only: the next sequence, a key taken meanwhile tried again; a capture is never updated.
 *   X4   an outcome past policy/workbench operations.captureMaxBytes is not kept (too-large); one whose members do not hold
 *        the surface's outcome in workbench/query-capture is not kept either (the store refuses it). The run's own turn
 *        still says what it answered.
 *   RI16 a log line names the surface, the subject, the sequence, the run and a disposition, never an outcome.
 *
 * Interface:
 *   createCaptures({store, policy, logger, now}) -> Captures
 *   captures.latest(surface, subject?) -> the latest capture, or undefined
 *   captures.list(surface, subject?) -> every capture of the surface (and subject), oldest first
 *   captures.asReadOf(r, doc) -> operations-defs asRead: whose approved run, when, its digest, and own for the viewer's
 *   captures.queryOf(surface) -> {state: 'not-declared'} | {state: 'ok', action}: whether a declared action keeps it
 *   captures.keep(r, surface, {runId, digest, output}) -> 'kept' | 'too-large' | 'not-an-outcome'
 */
import { ContentConflictError, ContentContractError } from '../../store/content/documents.js';

/** @typedef {import('../../policy/workbench.js').QuerySurface} QuerySurface */
/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/**
 * @typedef {{
 *   latest: (surface: QuerySurface, subject?: string) => Promise<Record<string, any> | undefined>,
 *   list: (surface: QuerySurface, subject?: string) => Promise<Record<string, any>[]>,
 *   asReadOf: (r: OpsRequest, doc: Record<string, any>) => Record<string, any>,
 *   queryOf: (surface: QuerySurface) => {state: 'not-declared'} | {state: 'ok', action: string},
 *   keep: (r: OpsRequest, surface: QuerySurface, answer: {runId: string, digest: string, output: Record<string, unknown>}) => Promise<'kept'|'too-large'|'not-an-outcome'>,
 * }} Captures
 */

const COLLECTION = /** @type {const} */ ('captures');
/** The member of an outcome that names its subject, for the surfaces about one thing (workbench/query-capture subject). */
const SUBJECT_OF = /** @type {Readonly<Partial<Record<QuerySurface, string>>>} */ (Object.freeze({ incident: 'incidentId', rehearsal: 'rehearsalId', program: 'programId' }));
/** A subject as a key segment (workbench/query-capture subject). */
const SUBJECT = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Captures}
 */
export function createCaptures({ store, policy, logger, now }) {
  /** The key prefix of a surface's (and subject's) captures. @param {QuerySurface} surface @param {string} [subject] */
  const prefixOf = (surface, subject) => (subject ? `${surface}.${subject}.` : `${surface}.`);

  /** @param {QuerySurface} surface @param {string} [subject] */
  async function list(surface, subject) {
    if (subject !== undefined && !SUBJECT.test(subject)) return [];
    const rows = await store.list(COLLECTION, { prefix: prefixOf(surface, subject) });
    return rows
      .map((row) => /** @type {Record<string, any>} */ (row.doc))
      .filter((doc) => doc.surface === surface && (subject === undefined || doc.subject === subject))
      .sort((a, b) => a.sequence - b.sequence || String(a.subject ?? '').localeCompare(String(b.subject ?? '')));
  }

  return {
    list,

    async latest(surface, subject) {
      const all = await list(surface, subject);
      if (subject !== undefined || !SUBJECT_OF[surface]) return all[all.length - 1];
      // Every subject's captures: the one read last.
      return all.slice().sort((a, b) => String(a.readAt).localeCompare(String(b.readAt)))[all.length - 1];
    },

    asReadOf: (r, doc) => ({
      capturedBy: doc.capturedBy,
      readAt: doc.readAt,
      digest: doc.digest,
      ...(r.principalId && doc.capturedBy.principalId === r.principalId.toLowerCase() ? { own: /** @type {const} */ (true) } : {}),
    }),

    queryOf(surface) {
      const declared = Object.entries(/** @type {Record<string, import('../../policy/workbench.js').DeclaredAction>} */ (policy.actions)).find(([, a]) => a.keeps === surface);
      return declared ? { state: 'ok', action: declared[0] } : { state: 'not-declared' };
    },

    async keep(r, surface, { runId, digest, output }) {
      const key = SUBJECT_OF[surface];
      const subject = key ? output[key] : undefined;
      if (key && (typeof subject !== 'string' || !SUBJECT.test(subject))) {
        logger.warn('workbench query outcome not kept', { surface, runId, disposition: 'not-an-outcome' });
        return 'not-an-outcome';
      }
      if (Buffer.byteLength(JSON.stringify(output)) > policy.operations.captureMaxBytes) {
        logger.warn('workbench query outcome not kept', { surface, runId, disposition: 'too-large' });
        return 'too-large';
      }
      for (let attempt = 1; ; attempt++) {
        const kept = await list(surface, /** @type {string | undefined} */ (subject));
        const sequence = kept.reduce((n, doc) => Math.max(n, doc.sequence + 1), 0);
        const doc = {
          id: `${prefixOf(surface, /** @type {string | undefined} */ (subject))}${sequence}`,
          surface,
          ...(subject ? { subject } : {}),
          sequence,
          runId,
          readAt: new Date(now()).toISOString(),
          digest,
          capturedBy: { principalId: /** @type {string} */ (r.principalId).toLowerCase(), name: r.viewer.name.slice(0, 100) },
          outcome: output,
        };
        try {
          await store.put(COLLECTION, doc.id, doc, { ifMatch: null });
          logger.info('workbench query outcome kept', { surface, ...(subject ? { subject } : {}), sequence, runId });
          return 'kept';
        } catch (err) {
          if (err instanceof ContentContractError) {
            logger.warn('workbench query outcome not kept', { surface, runId, disposition: 'not-an-outcome' });
            return 'not-an-outcome';
          }
          if (!(err instanceof ContentConflictError) || attempt >= 3) throw err;
        }
      }
    },
  };
}

// @ts-check
/**
 * The final capabilities' structured outcomes a person's finished turns keep whole (Consumer Stability C09; the audit's
 * F03; workbench/retained-outcome v1): one document per run in the content collection retained-outcomes, keyed
 * p<principal>.<runId> (W6), written once (create-only) before the turn that references it by digest
 * (workbench/retained-result output.structured) is written, so no turn ever references what the store does not hold. Its
 * json is the outcome's exact JSON text as the run answered it; the conversation keeps only the reference, so it stays
 * small to read on every page and poll however large the outcome is (up to the delivery bound, policy/sfx-api
 * readRunOutput.maxResponseBytes). Reads the store only: nothing here calls the API or admits a run.
 *
 * Interface (src/server/workbench/admin.js builds it; the service keeps through it, the answers and the views editor read
 * through it):
 *   keyOf(principalId, runId)            the document's key
 *   keep(record)                         'kept', or 'exists' when the run's document is already there with this digest
 *   read(principalId, runId, digest)     the run's document when the store holds it with that digest, else null
 *   byRun(principalId)                   every document of one person, by run id
 *   remove(principalId, runIds)          the documents of these runs (their conversation was deleted)
 */
import { ContentConflictError } from '../../store/content/documents.js';

const COLLECTION = /** @type {const} */ ('retained-outcomes');

/**
 * @typedef {{
 *   id: string, principalId: string, runId: string, readAt: string, outputDigest: string, pointer: string,
 *   digest: string, bytes: number, contractId?: string, json: string,
 * }} RetainedOutcome
 */

/** A person's key prefix: p and their principal without dashes. @param {string} principalId */
const personOf = (principalId) => `p${principalId.toLowerCase().replace(/-/g, '')}`;

/** @param {{store: import('../../store/content/documents.js').ContentStore}} deps */
export function createRetainedOutcomes({ store }) {
  /** @param {string} principalId @param {string} runId */
  const keyOf = (principalId, runId) => `${personOf(principalId)}.${runId}`;
  return {
    keyOf,

    /**
     * Keep one run's outcome, once. A run answers one output, so a document already under its key with the same digest is
     * this one (a second reader of the same end); another digest there is a broken invariant, and nothing is overwritten.
     * @param {RetainedOutcome} record
     * @returns {Promise<'kept' | 'exists'>}
     */
    async keep(record) {
      try {
        await store.put(COLLECTION, record.id, record, { ifMatch: null });
        return 'kept';
      } catch (err) {
        if (!(err instanceof ContentConflictError)) throw err;
        const existing = (await store.get(COLLECTION, record.id))?.doc;
        if (existing?.digest === record.digest) return 'exists';
        throw err;
      }
    },

    /**
     * The run's kept outcome when the store holds it with the digest the turn references; null otherwise.
     * @param {string} principalId @param {string} runId @param {string} digest
     * @returns {Promise<RetainedOutcome | null>}
     */
    async read(principalId, runId, digest) {
      const doc = /** @type {RetainedOutcome | undefined} */ ((await store.get(COLLECTION, keyOf(principalId, runId)))?.doc);
      return doc && doc.digest === digest ? doc : null;
    },

    /**
     * Every kept outcome of one person, by run id.
     * @param {string} principalId
     * @returns {Promise<Map<string, RetainedOutcome>>}
     */
    async byRun(principalId) {
      const rows = await store.list(COLLECTION, { prefix: `${personOf(principalId)}.` });
      return new Map(rows.map(({ doc }) => [/** @type {RetainedOutcome} */ (doc).runId, /** @type {RetainedOutcome} */ (doc)]));
    },

    /**
     * Remove the kept outcomes of these runs (their conversation was deleted; the estate keeps its runs' records).
     * @param {string} principalId @param {string[]} runIds
     */
    async remove(principalId, runIds) {
      for (const runId of runIds) await store.remove(COLLECTION, keyOf(principalId, runId));
    },
  };
}

/** @typedef {ReturnType<typeof createRetainedOutcomes>} RetainedOutcomes */

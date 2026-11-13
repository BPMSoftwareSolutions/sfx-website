// @ts-check
/**
 * The Capability Composer's documents in the content store (docs/capability-composer-plan.md 7.3; Ring 0): a person's
 * compositions (collection `compositions`, contract workbench/composition) and their kept candidate revisions
 * (collection `composition-revisions`, contract workbench/composition-revision, written once, create-only). Every key
 * starts with the person's principal, which always comes from the signed-in session the gate admitted, never from the
 * request; a document whose own principal differs from its key's is never returned (CC12, W6). The store validates
 * every document against its contract before a write and after a read (src/store/content/documents.js).
 */
import { principalKey, principalOf } from './store.js';

/** @typedef {import('../../store/content/documents.js').ContentStore} ContentStore */
/** @typedef {{doc: any, etag: string}} Row */

const COMPOSITIONS = /** @type {const} */ ('compositions');
const REVISIONS = /** @type {const} */ ('composition-revisions');

/** A composition's storage key (compose-defs documentId). @param {string} principalId @param {string} compositionId */
export const compositionKey = (principalId, compositionId) => `${principalKey(principalId)}.${compositionId}`;

/** A kept revision's storage key (compose-defs revisionDocumentId). @param {string} principalId @param {string} compositionId @param {number} revision */
export const revisionKey = (principalId, compositionId, revision) => `${compositionKey(principalId, compositionId)}.${revision}`;

/**
 * @param {{store: ContentStore}} deps
 */
export function createComposeStore({ store }) {
  /** @param {string} principalId @param {Row | null} row */
  const owned = (principalId, row) => (row && row.doc.principalId === principalOf(principalId) ? row : null);

  return {
    /**
     * Every composition of one person, in key order.
     * @param {string} principalId
     * @returns {Promise<Row[]>}
     */
    async list(principalId) {
      const rows = await store.list(COMPOSITIONS, { prefix: `${principalKey(principalId)}.` });
      return rows.filter((row) => owned(principalId, row));
    },

    /**
     * One person's composition, or null when they have none with that id.
     * @param {string} principalId @param {string} compositionId
     * @returns {Promise<Row | null>}
     */
    async get(principalId, compositionId) {
      return owned(principalId, await store.get(COMPOSITIONS, compositionKey(principalId, compositionId)));
    },

    /** Store a new composition; ContentConflictError when its key is taken. @param {any} doc @returns {Promise<string>} its etag */
    async create(doc) {
      return (await store.put(COMPOSITIONS, doc.id, doc, { ifMatch: null })).etag;
    },

    /** Replace a composition read with `etag`; ContentConflictError when it changed since. @param {any} doc @param {string} etag @returns {Promise<string>} */
    async replace(doc, etag) {
      return (await store.put(COMPOSITIONS, doc.id, doc, { ifMatch: etag })).etag;
    },

    /** @param {string} principalId @param {string} compositionId */
    async remove(principalId, compositionId) {
      await store.remove(COMPOSITIONS, compositionKey(principalId, compositionId));
    },

    /**
     * Keep a revision, once: ContentConflictError when that revision is already kept (a revision is never rewritten).
     * @param {any} doc
     */
    async keepRevision(doc) {
      await store.put(REVISIONS, doc.id, doc, { ifMatch: null });
    },

    /**
     * One kept revision of one person's composition, or null.
     * @param {string} principalId @param {string} compositionId @param {number} revision
     * @returns {Promise<any | null>}
     */
    async revision(principalId, compositionId, revision) {
      return owned(principalId, await store.get(REVISIONS, revisionKey(principalId, compositionId, revision)))?.doc ?? null;
    },

    /**
     * Every kept revision of one person's composition, oldest first.
     * @param {string} principalId @param {string} compositionId
     * @returns {Promise<any[]>}
     */
    async revisions(principalId, compositionId) {
      const rows = await store.list(REVISIONS, { prefix: `${compositionKey(principalId, compositionId)}.` });
      return rows
        .filter((row) => owned(principalId, row))
        .map((row) => row.doc)
        .sort((a, b) => a.candidate.revision - b.candidate.revision);
    },

    /** Remove one kept revision (pruning past compose.revisionsKept, or deleting the composition). @param {string} principalId @param {string} compositionId @param {number} revision */
    async removeRevision(principalId, compositionId, revision) {
      await store.remove(REVISIONS, revisionKey(principalId, compositionId, revision));
    },
  };
}

/** @typedef {ReturnType<typeof createComposeStore>} ComposeStore */

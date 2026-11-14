// @ts-check
/**
 * The capability drafts in the content store (docs/capability-authoring-port-assessment.md; Ring 0): a person's drafts
 * (collection `authoring-drafts`, contract workbench/authoring-draft) and their kept revisions (collection
 * `authoring-revisions`, contract workbench/authoring-revision, written once, create-only). Every key starts with the
 * person's principal, which always comes from the signed-in session the gate admitted, never from the request; a
 * document whose own principal differs from its key's is never returned (W6). The store validates every document
 * against its contract before a write and after a read (src/store/content/documents.js).
 */
import { principalKey, principalOf } from './store.js';

/** @typedef {import('../../store/content/documents.js').ContentStore} ContentStore */
/** @typedef {{doc: any, etag: string}} Row */

const DRAFTS = /** @type {const} */ ('authoring-drafts');
const REVISIONS = /** @type {const} */ ('authoring-revisions');

/** A draft's storage key (authoring-defs documentId). @param {string} principalId @param {string} draftId */
export const draftKey = (principalId, draftId) => `${principalKey(principalId)}.${draftId}`;

/** A kept revision's storage key (authoring-defs revisionDocumentId). @param {string} principalId @param {string} draftId @param {number} revision */
export const draftRevisionKey = (principalId, draftId, revision) => `${draftKey(principalId, draftId)}.${revision}`;

/** @param {{store: ContentStore}} deps */
export function createAuthoringStore({ store }) {
  /** @param {string} principalId @param {Row | null} row */
  const owned = (principalId, row) => (row && row.doc.principalId === principalOf(principalId) ? row : null);

  return {
    /** Every draft of one person, in key order. @param {string} principalId @returns {Promise<Row[]>} */
    async list(principalId) {
      const rows = await store.list(DRAFTS, { prefix: `${principalKey(principalId)}.` });
      return rows.filter((row) => owned(principalId, row));
    },

    /** One person's draft, or null. @param {string} principalId @param {string} draftId @returns {Promise<Row | null>} */
    async get(principalId, draftId) {
      return owned(principalId, await store.get(DRAFTS, draftKey(principalId, draftId)));
    },

    /** Store a new draft; ContentConflictError when its key is taken. @param {any} doc @returns {Promise<string>} */
    async create(doc) {
      return (await store.put(DRAFTS, doc.id, doc, { ifMatch: null })).etag;
    },

    /** Replace a draft read with `etag`; ContentConflictError when it changed since. @param {any} doc @param {string} etag */
    async replace(doc, etag) {
      return (await store.put(DRAFTS, doc.id, doc, { ifMatch: etag })).etag;
    },

    /** @param {string} principalId @param {string} draftId */
    async remove(principalId, draftId) {
      await store.remove(DRAFTS, draftKey(principalId, draftId));
    },

    /** Keep a revision, once: ContentConflictError when it is already kept (never rewritten). @param {any} doc */
    async keepRevision(doc) {
      await store.put(REVISIONS, doc.id, doc, { ifMatch: null });
    },

    /** One kept revision, or null. @param {string} principalId @param {string} draftId @param {number} revision */
    async revision(principalId, draftId, revision) {
      return owned(principalId, await store.get(REVISIONS, draftRevisionKey(principalId, draftId, revision)))?.doc ?? null;
    },

    /** Every kept revision of one draft, oldest first. @param {string} principalId @param {string} draftId @returns {Promise<any[]>} */
    async revisions(principalId, draftId) {
      const rows = await store.list(REVISIONS, { prefix: `${draftKey(principalId, draftId)}.` });
      return rows
        .filter((row) => owned(principalId, row))
        .map((row) => row.doc)
        .sort((a, b) => a.revision - b.revision);
    },

    /** Remove one kept revision (pruning, or deleting the draft). @param {string} principalId @param {string} draftId @param {number} revision */
    async removeRevision(principalId, draftId, revision) {
      await store.remove(REVISIONS, draftRevisionKey(principalId, draftId, revision));
    },
  };
}

/** @typedef {ReturnType<typeof createAuthoringStore>} AuthoringStore */

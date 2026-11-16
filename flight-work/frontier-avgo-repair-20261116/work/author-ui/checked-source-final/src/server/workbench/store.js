// @ts-check
/**
 * The workbench's conversations in the content store (collection `workbench`, contract workbench/conversation;
 * docs/workbench-plan.md section 7). Every key starts with the person's principal, so a listing or a read
 * reaches only that person's conversations (W6). The principal always comes from the signed-in session the
 * gate admitted, never from the request; a document whose own principal differs from its key's is never
 * returned. The store validates every document against its contract before a write and after a read.
 */

/** @typedef {import('../../store/content/documents.js').ContentStore} ContentStore */
/** @typedef {{doc: any, etag: string}} Row */

const COLLECTION = /** @type {const} */ ('workbench');

/** The principal as conversations store it: lower case (contracts/workbench/defs.schema.json principalId). @param {string} principalId */
export const principalOf = (principalId) => principalId.toLowerCase();

/** The key prefix of one person's conversations: p and the principal without dashes. @param {string} principalId */
export const principalKey = (principalId) => `p${principalOf(principalId).replace(/-/g, '')}`;

/** A conversation's storage key (defs documentId). @param {string} principalId @param {string} conversationId */
export const documentId = (principalId, conversationId) => `${principalKey(principalId)}.${conversationId}`;

/**
 * @param {{store: ContentStore}} deps
 */
export function createWorkbenchStore({ store }) {
  /** @param {string} principalId @param {Row | null} row */
  const owned = (principalId, row) => (row && row.doc.principalId === principalOf(principalId) ? row : null);

  return {
    /**
     * Every conversation of one person, in key order.
     * @param {string} principalId
     * @returns {Promise<Row[]>}
     */
    async list(principalId) {
      const rows = await store.list(COLLECTION, { prefix: `${principalKey(principalId)}.` });
      return rows.filter((row) => owned(principalId, row));
    },

    /**
     * One person's conversation, or null when they have none with that id.
     * @param {string} principalId @param {string} conversationId
     * @returns {Promise<Row | null>}
     */
    async get(principalId, conversationId) {
      return owned(principalId, await store.get(COLLECTION, documentId(principalId, conversationId)));
    },

    /**
     * Store a new conversation; ContentConflictError when its key is taken.
     * @param {any} doc @returns {Promise<string>} its etag
     */
    async create(doc) {
      return (await store.put(COLLECTION, doc.id, doc, { ifMatch: null })).etag;
    },

    /**
     * Replace a conversation read with `etag`; ContentConflictError when it changed since.
     * @param {any} doc @param {string} etag @returns {Promise<string>} its new etag
     */
    async replace(doc, etag) {
      return (await store.put(COLLECTION, doc.id, doc, { ifMatch: etag })).etag;
    },

    /** @param {string} principalId @param {string} conversationId */
    async remove(principalId, conversationId) {
      await store.remove(COLLECTION, documentId(principalId, conversationId));
    },
  };
}

/** @typedef {ReturnType<typeof createWorkbenchStore>} WorkbenchStore */

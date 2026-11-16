// @ts-check
/**
 * Shared outcome views. The conditional write of the head is the commit point. The outgoing head is
 * archived before it can be replaced, and the current head itself can always supply its own revision.
 * This keeps the history complete across concurrent writers and interrupted writes on every content store.
 */
import { isDeepStrictEqual } from 'node:util';
import { isViewContractId } from '../../lib/outcome.js';
import { validateViewBounds } from '../../lib/outcome-view.js';
import { ContentConflictError } from '../../store/content/documents.js';

/** @typedef {import('../../store/content/documents.js').ContentStore} ContentStore */
/** @typedef {import('../viewer.js').Actor} Actor */
/** @typedef {'save'|'publish'|'restore'|'archive'} Action */
/** @typedef {Record<string, any> & {contractId: string, name: string, state: 'draft'|'published'|'archived', revision: number}} Declaration */
/** @typedef {{id: string, view: Declaration, updatedBy: Actor, updatedAt: string, action: Action, publishedRevision?: number, restoredFrom?: number}} Head */
/** @typedef {{doc: Head, etag: string}} Row */
/** @typedef {{id: string, contractId: string, revision: number, view: Declaration, action: Action, by: Actor, at: string, restoredFrom?: number}} Revision */
/** @typedef {{disposition: 'saved'|'published'|'restored'|'archived'|'conflict'|'not-found'|'invalid'}} WriteResult */

export const NEW_VIEW_ETAG = 'new';
const MAX_REVISION = 999999;

/** @param {string} contractId @param {number} revision */
const revisionId = (contractId, revision) => `${contractId}.${String(revision).padStart(6, '0')}`;

/** @param {Head} head @returns {Revision} */
function snapshotOf(head) {
  const { id, view, action, updatedBy: by, updatedAt: at, restoredFrom } = head;
  return { id: revisionId(id, view.revision), contractId: id, revision: view.revision, view, action, by, at, ...(restoredFrom ? { restoredFrom } : {}) };
}

/** @param {{store: ContentStore, policy: import('../../policy/workbench.js').WorkbenchPolicy['outcomes'], now: () => number, logger: import('../../lib/logger.js').Logger}} deps */
export function createOutcomeViews({ store, policy, now, logger }) {
  /** @type {Map<string, {expires: number, answer: Promise<Declaration | undefined>}>} */
  const cache = new Map();

  /** @param {string} id @returns {Promise<Row | null>} */
  async function current(id) {
    const row = await store.get('views', id);
    return row?.doc.view.contractId === id ? row : null;
  }

  /** @param {string} id @param {number} number @returns {Promise<Revision | undefined>} */
  async function archivedRevision(id, number) {
    const row = await store.get('view-revisions', revisionId(id, number));
    const snap = row?.doc;
    return snap?.contractId === id && snap?.view.contractId === id && snap?.revision === number && snap?.view.revision === number ? snap : undefined;
  }

  /** @param {Head} head */
  async function ensureSnapshot(head) {
    const snapshot = snapshotOf(head);
    try {
      await store.put('view-revisions', snapshot.id, snapshot, { ifMatch: null });
    } catch (error) {
      if (!(error instanceof ContentConflictError)) throw error;
      const existing = await archivedRevision(head.id, head.view.revision);
      if (!isDeepStrictEqual(snapshot, existing)) throw new Error('Outcome view history disagrees with its committed revision');
    }
  }

  /** @param {string} id @param {number} number @returns {Promise<Revision | undefined>} */
  async function revision(id, number) {
    const row = await current(id);
    if (!row || number > row.doc.view.revision) return undefined;
    return number === row.doc.view.revision ? snapshotOf(row.doc) : archivedRevision(id, number);
  }

  /** @param {string} id @returns {Promise<Declaration | undefined>} */
  async function readPublished(id) {
    const row = await current(id);
    if (!row || row.doc.view.state === 'archived') return undefined;
    let view = row.doc.view;
    if (view.state === 'draft') {
      const number = row.doc.publishedRevision;
      if (!number || number >= view.revision) return undefined;
      view = (await archivedRevision(id, number))?.view;
    }
    return view?.state === 'published' && !validateViewBounds(view, policy).length ? view : undefined;
  }

  /** @param {string} id */
  function published(id) {
    if (!isViewContractId(id)) return Promise.resolve(undefined);
    if (policy.cacheSeconds === 0) return readPublished(id);
    const at = now();
    const hit = cache.get(id);
    if (hit && hit.expires > at) return hit.answer;
    for (const [key, entry] of cache) if (entry.expires <= at) cache.delete(key);
    const answer = readPublished(id);
    const entry = { expires: at + policy.cacheSeconds * 1000, answer };
    cache.set(id, entry);
    void answer.catch(() => { if (cache.get(id) === entry) cache.delete(id); });
    return answer;
  }

  /**
   * Save a draft, publish the saved draft, archive the published view, or restore an earlier declaration
   * as a new draft. A draft can coexist with a published revision; only publish and archive change delivery.
   * @param {string} id @param {string} etag @param {Actor} actor
   * @param {{action: 'save', view: Declaration} | {action: 'publish'|'archive'} | {action: 'restore', revision: number}} change
   * @returns {Promise<WriteResult>}
   */
  async function write(id, etag, actor, change) {
    const row = await current(id);
    if ((row?.etag ?? NEW_VIEW_ETAG) !== etag) return { disposition: 'conflict' };
    const prior = row?.doc;
    if (!prior && change.action !== 'save') return { disposition: 'not-found' };
    const nextRevision = (prior?.view.revision ?? 0) + 1;
    if (nextRevision > MAX_REVISION) return { disposition: 'invalid' };

    let declaration = prior?.view;
    let publishedRevision = prior?.publishedRevision ?? (prior?.view.state === 'published' ? prior.view.revision : undefined);
    /** @type {Declaration['state']} */
    let state = 'draft';
    let restoredFrom;
    switch (change.action) {
      case 'save':
        declaration = change.view;
        break;
      case 'publish':
        if (declaration?.state !== 'draft') return { disposition: 'invalid' };
        state = 'published';
        publishedRevision = nextRevision;
        break;
      case 'restore': {
        if (!prior || change.revision >= prior.view.revision) return { disposition: 'not-found' };
        const earlier = await archivedRevision(id, change.revision);
        if (!earlier) return { disposition: 'not-found' };
        declaration = earlier.view;
        restoredFrom = earlier.revision;
        break;
      }
      case 'archive':
        if (!publishedRevision) return { disposition: 'invalid' };
        state = 'archived';
        publishedRevision = undefined;
        break;
    }
    if (!declaration || declaration.contractId !== id) return { disposition: 'invalid' };

    const view = { ...declaration, state, revision: nextRevision };
    if (validateViewBounds(view, policy).length) return { disposition: 'invalid' };
    /** @type {Head} */
    const head = { id, view, updatedBy: actor, updatedAt: new Date(now()).toISOString(), action: change.action, ...(publishedRevision ? { publishedRevision } : {}), ...(restoredFrom ? { restoredFrom } : {}) };
    if (prior) await ensureSnapshot(prior);
    try {
      await store.put('views', id, head, { ifMatch: row?.etag ?? null });
    } catch (error) {
      if (error instanceof ContentConflictError) return { disposition: 'conflict' };
      throw error;
    }
    cache.delete(id);
    try {
      await ensureSnapshot(head);
    } catch {
      // The commit is durable; the head serves this revision until the next writer archives it.
      logger.warn('outcome view history mirror deferred', { revision: nextRevision });
    }
    return { disposition: /** @type {WriteResult['disposition']} */ ({ save: 'saved', publish: 'published', restore: 'restored', archive: 'archived' }[change.action]) };
  }

  return {
    current,
    published,
    revision,
    write,
    /** @returns {Promise<Row[]>} */
    async list() {
      return (await store.list('views')).filter(({ doc }) => doc.id === doc.view.contractId);
    },
    /** @param {string} id @returns {Promise<Revision[]>} */
    async history(id) {
      const row = await current(id);
      if (!row) return [];
      const head = snapshotOf(row.doc);
      const earlier = await store.list('view-revisions', { prefix: `${id}.` });
      return [head, ...earlier.map(({ doc }) => doc).filter((doc) => doc.contractId === id && doc.view.contractId === id && doc.revision === doc.view.revision && doc.revision < head.revision).reverse()];
    },
  };
}

/** @typedef {ReturnType<typeof createOutcomeViews>} OutcomeViews */

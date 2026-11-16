// @ts-check
/**
 * The URL space of the content-management interface, below its endpoint (`base`, the adminContent endpoint
 * of src/policy/endpoints.json, injected). Building and parsing live together, so a link the views render
 * and a route the server answers can never disagree. Pure: no policy, no I/O.
 */

/** @typedef {'authors'|'categories'|'videos'} EntitySection */
/**
 * @typedef {{kind: 'dashboard'}
 *   | {kind: 'articleNew'}
 *   | {kind: 'article', id: string}
 *   | {kind: 'preview', id: string}
 *   | {kind: 'revisions', id: string}
 *   | {kind: 'revision', id: string, revision: number}
 *   | {kind: 'list', section: EntitySection}
 *   | {kind: 'entityNew', section: EntitySection}
 *   | {kind: 'entity', section: EntitySection, id: string}
 *   | {kind: 'media'}
 *   | {kind: 'mediaItem', id: string}
 *   | {kind: 'readings'}
 *   | {kind: 'settings'}} EditorRoute
 */

/** Segment names of the editor's own URLs (not data: renaming one moves every editor URL). */
const ARTICLES = 'articles';
const NEW = 'new';
const PREVIEW = 'preview';
const REVISIONS = 'revisions';
const MEDIA = 'media';
const READINGS = 'readings';
const SETTINGS = 'settings';
/** @type {readonly EntitySection[]} */
export const ENTITY_SECTIONS = Object.freeze(['authors', 'categories', 'videos']);

/** A path segment that can carry a document id: the characters every id contract allows, nothing more. */
const SEGMENT = /^[A-Za-z0-9_-]{1,100}$/;

/** @param {string} base */
export function editorPaths(base) {
  return {
    base,
    dashboard: () => base,
    articleNew: () => `${base}/${ARTICLES}/${NEW}`,
    /** @param {string} id */
    article: (id) => `${base}/${ARTICLES}/${id}`,
    /** @param {string} id */
    preview: (id) => `${base}/${ARTICLES}/${id}/${PREVIEW}`,
    /** @param {string} id */
    revisions: (id) => `${base}/${ARTICLES}/${id}/${REVISIONS}`,
    /** @param {string} id @param {number} revision */
    revision: (id, revision) => `${base}/${ARTICLES}/${id}/${REVISIONS}/${revision}`,
    /** @param {EntitySection} section */
    list: (section) => `${base}/${section}`,
    /** @param {EntitySection} section */
    entityNew: (section) => `${base}/${section}/${NEW}`,
    /** @param {EntitySection} section @param {string} id */
    entity: (section, id) => `${base}/${section}/${id}`,
    media: () => `${base}/${MEDIA}`,
    /** @param {string} id */
    mediaItem: (id) => `${base}/${MEDIA}/${id}`,
    /** Estate readings: every declared kind with its history (GET), and the capture post (POST). */
    readings: () => `${base}/${READINGS}`,
    settings: () => `${base}/${SETTINGS}`,
    /**
     * A path with editor query parameters (contracts/query/editor.schema.json).
     * @param {string} path @param {{status?: string, notice?: string}} query
     */
    withQuery: (path, query) => {
      const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined)).toString();
      return qs ? `${path}?${qs}` : path;
    },

    /**
     * The editor route of a request path, or null when the path is not one.
     * @param {string} pathname
     * @returns {EditorRoute | null}
     */
    parse(pathname) {
      if (pathname === base) return { kind: 'dashboard' };
      if (!pathname.startsWith(`${base}/`)) return null;
      const parts = pathname.slice(base.length + 1).split('/');
      if (!parts.every((p) => SEGMENT.test(p))) return null;
      const [head, a, b, c, ...rest] = parts;
      if (rest.length) return null;
      if (head === ARTICLES) {
        if (a === NEW && b === undefined) return { kind: 'articleNew' };
        if (a === undefined || a === NEW) return null;
        if (b === undefined) return { kind: 'article', id: a };
        if (b === PREVIEW && c === undefined) return { kind: 'preview', id: a };
        if (b === REVISIONS && c === undefined) return { kind: 'revisions', id: a };
        if (b === REVISIONS && /^[1-9][0-9]{0,8}$/.test(c ?? '')) return { kind: 'revision', id: a, revision: Number(c) };
        return null;
      }
      if (head === MEDIA) {
        if (a === undefined) return { kind: 'media' };
        return b === undefined ? { kind: 'mediaItem', id: a } : null;
      }
      if (head === READINGS) return a === undefined ? { kind: 'readings' } : null;
      if (head === SETTINGS) return a === undefined ? { kind: 'settings' } : null;
      const section = ENTITY_SECTIONS.find((s) => s === head);
      if (!section || b !== undefined) return null;
      if (a === undefined) return { kind: 'list', section };
      if (a === NEW) return { kind: 'entityNew', section };
      return { kind: 'entity', section, id: a };
    },
  };
}

/** The reserved segment no author or category id may take (it names the creation form). */
export const RESERVED_ID = NEW;

/** @typedef {ReturnType<typeof editorPaths>} EditorPaths */

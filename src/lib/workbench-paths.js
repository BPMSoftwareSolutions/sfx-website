// @ts-check
/**
 * The agentic workbench's paths (docs/workbench-plan.md section 5), and the only place they are spelled out:
 * the server routes requests by them, the views link with them and the tests drive the workbench with them.
 * Everything sits under the adminWorkbench endpoint (src/policy/endpoints.json, kept under /admin, plan H11).
 */
import { isViewContractId } from './outcome.js';

/** A conversation id (contracts/workbench/defs.schema.json conversationId). */
export const CONVERSATION_ID = /^c[0-9a-z]{12}$/;
/** A project id (contracts/content/workbench-projects.schema.json). */
export const PROJECT_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * Where a request goes inside the workbench.
 * @typedef {{kind: 'home'}
 *   | {kind: 'conversation', id: string}
 *   | {kind: 'state', id: string}
 *   | {kind: 'project', id: string}
 *   | {kind: 'projects'}
 *   | {kind: 'capabilities'}
 *   | {kind: 'network'}
 *   | {kind: 'views'}
 *   | {kind: 'view-editor', id: string}
 *   | {kind: 'view-history', id: string, revision?: number}
 *   | {kind: 'archived'}} WorkbenchRoute
 */

/** @param {string} base the adminWorkbench endpoint, e.g. "/admin/workbench" */
export function workbenchPaths(base) {
  return {
    base,
    home: () => base,
    /** @param {string} id */
    conversation: (id) => `${base}/c/${id}`,
    /** @param {string} id */
    state: (id) => `${base}/c/${id}/state`,
    /** @param {string} id */
    project: (id) => `${base}/p/${id}`,
    projects: () => `${base}/projects`,
    capabilities: () => `${base}/capabilities`,
    network: () => `${base}/network`,
    views: () => `${base}/network/views`,
    /** @param {string} id */
    view: (id) => `${base}/network/views/${encodeURIComponent(id)}`,
    /** @param {string} id */
    viewHistory: (id) => `${base}/network/views/${encodeURIComponent(id)}/history`,
    /** @param {string} id @param {number} revision */
    viewRevision: (id, revision) => `${base}/network/views/${encodeURIComponent(id)}/history/${revision}`,
    archived: () => `${base}/archived`,

    /**
     * A path with query parameters (undefined values left out).
     * @param {string} path @param {Record<string, string | undefined>} query
     */
    withQuery(path, query) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) if (v !== undefined) params.set(k, v);
      const qs = params.toString();
      return qs ? `${path}?${qs}` : path;
    },

    /**
     * The workbench route of a path, or null when no route has it.
     * @param {string} pathname
     * @returns {WorkbenchRoute | null}
     */
    parse(pathname) {
      if (pathname === base) return { kind: 'home' };
      if (!pathname.startsWith(`${base}/`)) return null;
      const parts = pathname.slice(base.length + 1).split('/');
      if (parts.length === 1) {
        if (parts[0] === 'projects') return { kind: 'projects' };
        if (parts[0] === 'capabilities') return { kind: 'capabilities' };
        if (parts[0] === 'network') return { kind: 'network' };
        if (parts[0] === 'archived') return { kind: 'archived' };
        return null;
      }
      if (parts[0] === 'c' && CONVERSATION_ID.test(parts[1])) {
        if (parts.length === 2) return { kind: 'conversation', id: parts[1] };
        if (parts.length === 3 && parts[2] === 'state') return { kind: 'state', id: parts[1] };
        return null;
      }
      if (parts[0] === 'p' && parts.length === 2 && PROJECT_ID.test(parts[1])) return { kind: 'project', id: parts[1] };
      if (parts[0] === 'network' && parts[1] === 'views') {
        if (parts.length === 2) return { kind: 'views' };
        const id = parts[2];
        if (!isViewContractId(id)) return null;
        if (parts.length === 3) return { kind: 'view-editor', id };
        if (parts[3] !== 'history') return null;
        if (parts.length === 4) return { kind: 'view-history', id };
        if (parts.length === 5 && /^[1-9][0-9]{0,5}$/.test(parts[4])) return { kind: 'view-history', id, revision: Number(parts[4]) };
      }
      return null;
    },
  };
}

/** @typedef {ReturnType<typeof workbenchPaths>} WorkbenchPaths */

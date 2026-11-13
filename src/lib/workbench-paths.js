// @ts-check
/**
 * The agentic workbench's paths (docs/workbench-plan.md section 5; docs/gcp-integration-plan.md section 6.3;
 * docs/outcome-views-plan.md section 4.7; docs/capability-composer-plan.md 7.2), and
 * the only place they are spelled out: the server routes requests by them, the views link with them and the tests
 * drive the workbench with them. Everything sits under the adminWorkbench endpoint (src/policy/endpoints.json,
 * kept under /admin, plan H11).
 */
import { isViewContractId } from './outcome.js';

/** A conversation id (contracts/workbench/defs.schema.json conversationId). */
export const CONVERSATION_ID = /^c[0-9a-z]{12}$/;
/** A composition id (contracts/workbench/compose-defs.schema.json compositionId). */
export const COMPOSITION_ID = /^m[0-9a-z]{12}$/;
/** An assembly id as the estate would name one (compose-defs basis.assemblyId); no assembly read is published yet (U30). */
export const ASSEMBLY_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
/** A project id (contracts/content/workbench-projects.schema.json). */
export const PROJECT_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * Where a request goes inside the workbench.
 * @typedef {{kind: 'home'}
 *   | {kind: 'conversation', id: string}
 *   | {kind: 'state', id: string}
 *   | {kind: 'review', id: string}
 *   | {kind: 'review-page', id: string}
 *   | {kind: 'project', id: string}
 *   | {kind: 'project-after', id: string}
 *   | {kind: 'projects'}
 *   | {kind: 'capabilities'}
 *   | {kind: 'network'}
 *   | {kind: 'network-providers'}
 *   | {kind: 'network-service-levels'}
 *   | {kind: 'views'}
 *   | {kind: 'view-editor', id: string}
 *   | {kind: 'view-history', id: string, revision?: number}
 *   | {kind: 'archived'}
 *   | {kind: 'compose'}
 *   | {kind: 'compose-latest'}
 *   | {kind: 'composition', id: string}
 *   | {kind: 'compose-simulate', id: string}
 *   | {kind: 'compose-review', id: string}
 *   | {kind: 'compose-assembly', id: string}} WorkbenchRoute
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
    /** The conversation with the review panel open (plan 6.7). @param {string} id */
    review: (id) => `${base}/c/${id}/review`,
    /** The delivered page's verified bytes (GD3, GD12). @param {string} id */
    reviewPage: (id) => `${base}/c/${id}/review/page`,
    /** @param {string} id */
    project: (id) => `${base}/p/${id}`,
    /** A program's After the MVP tab (R2). @param {string} id */
    projectAfter: (id) => `${base}/p/${id}/after`,
    projects: () => `${base}/projects`,
    capabilities: () => `${base}/capabilities`,
    network: () => `${base}/network`,
    networkProviders: () => `${base}/network/providers`,
    networkServiceLevels: () => `${base}/network/service-levels`,
    views: () => `${base}/network/views`,
    /** @param {string} id */
    view: (id) => `${base}/network/views/${encodeURIComponent(id)}`,
    /** @param {string} id */
    viewHistory: (id) => `${base}/network/views/${encodeURIComponent(id)}/history`,
    /** @param {string} id @param {number} revision */
    viewRevision: (id, revision) => `${base}/network/views/${encodeURIComponent(id)}/history/${revision}`,
    archived: () => `${base}/archived`,
    /** The Capability Composer: the person's compositions (docs/capability-composer-plan.md 7.2). */
    compose: () => `${base}/compose`,
    /** The person's newest composition, or their compositions when they have none: a GET that changes nothing (6.8). */
    composeLatest: () => `${base}/compose/latest`,
    /** @param {string} id */
    composition: (id) => `${base}/compose/${id}`,
    /** The three simulations (CC7). @param {string} id */
    composeSimulate: (id) => `${base}/compose/${id}/simulate`,
    /** Review before admission. @param {string} id */
    composeReview: (id) => `${base}/compose/${id}/review`,
    /** An admitted assembly, read-only (CC11). @param {string} id */
    composeAssembly: (id) => `${base}/compose/assemblies/${encodeURIComponent(id)}`,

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
        if (parts[0] === 'compose') return { kind: 'compose' };
        return null;
      }
      if (parts[0] === 'network' && parts[1] === 'views') {
        if (parts.length === 2) return { kind: 'views' };
        const id = parts[2];
        if (!isViewContractId(id)) return null;
        if (parts.length === 3) return { kind: 'view-editor', id };
        if (parts[3] !== 'history') return null;
        if (parts.length === 4) return { kind: 'view-history', id };
        if (parts.length === 5 && /^[1-9][0-9]{0,5}$/.test(parts[4])) return { kind: 'view-history', id, revision: Number(parts[4]) };
        return null;
      }
      if (parts[0] === 'network' && parts.length === 2) {
        if (parts[1] === 'providers') return { kind: 'network-providers' };
        if (parts[1] === 'service-levels') return { kind: 'network-service-levels' };
        return null;
      }
      if (parts[0] === 'c' && CONVERSATION_ID.test(parts[1])) {
        if (parts.length === 2) return { kind: 'conversation', id: parts[1] };
        if (parts.length === 3 && parts[2] === 'state') return { kind: 'state', id: parts[1] };
        if (parts.length === 3 && parts[2] === 'review') return { kind: 'review', id: parts[1] };
        if (parts.length === 4 && parts[2] === 'review' && parts[3] === 'page') return { kind: 'review-page', id: parts[1] };
        return null;
      }
      if (parts[0] === 'compose') {
        if (parts.length === 2 && parts[1] === 'latest') return { kind: 'compose-latest' };
        if (parts.length === 3 && parts[1] === 'assemblies' && ASSEMBLY_ID.test(parts[2])) return { kind: 'compose-assembly', id: parts[2] };
        if (!COMPOSITION_ID.test(parts[1])) return null;
        if (parts.length === 2) return { kind: 'composition', id: parts[1] };
        if (parts.length === 3 && parts[2] === 'simulate') return { kind: 'compose-simulate', id: parts[1] };
        if (parts.length === 3 && parts[2] === 'review') return { kind: 'compose-review', id: parts[1] };
        return null;
      }
      if (parts[0] === 'p' && PROJECT_ID.test(parts[1])) {
        if (parts.length === 2) return { kind: 'project', id: parts[1] };
        if (parts.length === 3 && parts[2] === 'after') return { kind: 'project-after', id: parts[1] };
      }
      return null;
    },
  };
}

/** @typedef {ReturnType<typeof workbenchPaths>} WorkbenchPaths */

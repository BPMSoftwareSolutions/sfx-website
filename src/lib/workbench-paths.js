// @ts-check
/**
 * The agentic workbench's paths (docs/workbench-plan.md section 5; docs/gcp-integration-plan.md section 6.3;
 * docs/outcome-views-plan.md section 4.7; docs/capability-composer-plan.md 7.2; docs/incident-operations-plan.md 7.2, 7.8),
 * and
 * the only place they are spelled out: the server routes requests by them, the views link with them and the tests
 * drive the workbench with them. Everything sits under the adminWorkbench endpoint (src/policy/endpoints.json,
 * kept under /admin, plan H11).
 */
import { isViewContractId } from './outcome.js';

/** A conversation id (contracts/workbench/defs.schema.json conversationId). */
export const CONVERSATION_ID = /^c[0-9a-z]{12}$/;
/** A turn id (contracts/workbench/defs.schema.json turnId). */
const TURN_ID = /^t[0-9a-z]{10}$/;
/** A capability draft id (contracts/workbench/authoring-defs.schema.json draftId). */
export const DRAFT_ID = /^a[0-9a-z]{12}$/;
/** A composition id (contracts/workbench/compose-defs.schema.json compositionId). */
export const COMPOSITION_ID = /^m[0-9a-z]{12}$/;
/** An assembly id as the estate would name one (compose-defs basis.assemblyId); no assembly read is published yet (U30). */
export const ASSEMBLY_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
/** An incident's, a signal's or a rehearsal's identity (contracts/workbench/operations-defs.schema.json incidentId, signalId, rehearsalId). */
export const OPERATIONS_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
/** A run id (contracts/workbench/defs.schema.json runId; policy/sfx-api runId). */
export const RUN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** An incident's sections, in the circuit's order (contracts/workbench/operations-defs.schema.json incidentSection). */
export const INCIDENT_SECTIONS = Object.freeze(['overview', 'impact', 'response', 'communications', 'recovery', 'learning', 'data']);
/** The Service levels tab's sections (operations-defs serviceLevelsTab). */
export const SERVICE_LEVELS_TABS = Object.freeze(['objectives', 'signals', 'measures']);
/** A run page's tabs (workbench/operations/runs v2 tab: operations-defs runTab and the Orchestration tab, docs/compose-orchestration-plan.md 7.4). */
export const RUN_TABS = Object.freeze(['summary', 'turns', 'evidence', 'timing', 'data', 'orchestration']);
/** A project id (contracts/content/workbench-projects.schema.json). */
export const PROJECT_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** A learning path's, course's, lab's, review's or reference's id (contracts/content/workbench-learning-catalog.schema.json slug). */
export const LEARNING_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** A lesson as its address spells it: the course's number with the dot as a hyphen (04.2 is 04-2; lessonId), or a worked lab's own id (content/workbench-learning-lab). */
export const LESSON_SLUG = /^(?:[0-9]{2}-[0-9]{1,2}|[a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/;
/** The Learning Studio lesson's tabs after Explore, its own path (contracts/query/workbench-learning.schema.json tab). */
export const LESSON_TABS = Object.freeze(['predict', 'compare', 'explain', 'check']);
/** A design's name: its folder under the repository's designs folder (Workbench › Designs; policy/designs). */
export const DESIGN_NAME = /^[a-z0-9][a-z0-9-]{0,79}$/;
/** A course file as the source reader addresses it: its own name, unique in its course (content/workbench-learning-catalog). */
export const SOURCE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;

/**
 * Where a request goes inside the workbench.
 * @typedef {{kind: 'home'}
 *   | {kind: 'conversation', id: string}
 *   | {kind: 'state', id: string}
 *   | {kind: 'review', id: string}
 *   | {kind: 'review-page', id: string}
 *   | {kind: 'project', id: string}
 *   | {kind: 'project-after', id: string}
 *   | {kind: 'learning', id: string}
 *   | {kind: 'learning-scene-builder', id: string, conversation?: string, scene?: string}
 *   | {kind: 'learning-path', id: string, path: string}
 *   | {kind: 'learning-course', id: string, course: string}
 *   | {kind: 'learning-lesson', id: string, course: string, lesson: string}
 *   | {kind: 'learning-cases', id: string}
 *   | {kind: 'learning-lab', id: string, lab: string}
 *   | {kind: 'learning-review', id: string, review: string}
 *   | {kind: 'learning-source', id: string, course: string, name: string}
 *   | {kind: 'learning-analysis', id: string, course: string, name: string}
 *   | {kind: 'learning-reference', id: string, reference: string}
 *   | {kind: 'learning-case-study', id: string, study: string}
 *   | {kind: 'learning-flow', id: string, diagram: string}
 *   | {kind: 'learning-workspace', id: string, workspace: string, report?: 'html'|'md', figure?: string}
 *   | {kind: 'projects'}
 *   | {kind: 'capabilities'}
 *   | {kind: 'network'}
 *   | {kind: 'network-providers'}
 *   | {kind: 'network-service-levels'}
 *   | {kind: 'network-signal', id: string}
 *   | {kind: 'network-incidents'}
 *   | {kind: 'network-incident', id: string}
 *   | {kind: 'network-incident-state', id: string}
 *   | {kind: 'network-rehearsals'}
 *   | {kind: 'network-rehearsal', id: string}
 *   | {kind: 'network-runs'}
 *   | {kind: 'network-run', id: string}
 *   | {kind: 'views'}
 *   | {kind: 'view-editor', id: string}
 *   | {kind: 'view-history', id: string, revision?: number}
 *   | {kind: 'archived'}
 *   | {kind: 'library-logos'}
 *   | {kind: 'designs'}
 *   | {kind: 'design', id: string}
 *   | {kind: 'compose'}
 *   | {kind: 'compose-latest'}
 *   | {kind: 'composition', id: string}
 *   | {kind: 'compose-simulate', id: string}
 *   | {kind: 'compose-review', id: string}
 *   | {kind: 'compose-assembly', id: string}
 *   | {kind: 'declare'}
 *   | {kind: 'author-list'}
 *   | {kind: 'author', id: string}} WorkbenchRoute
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
    /** The Learning Studio's catalog, under the project that hosts it (designs/learning-studio). @param {string} id */
    learning: (id) => `${base}/p/${id}/learning`,
    /** @param {string} id @param {string} [conversation] @param {string} [scene] */
    learningSceneBuilder: (id, conversation, scene) => `${base}/p/${id}/learning/scene-builder${conversation ? `/${conversation}${scene ? `/${scene}` : ''}` : ''}`,
    /** @param {string} id @param {string} workspace */
    learningWorkspace: (id, workspace) => `${base}/p/${id}/learning/${workspace}`,
    /** A learning path. @param {string} id @param {string} path */
    learningPath: (id, path) => `${base}/p/${id}/learning/paths/${path}`,
    /** A course. @param {string} id @param {string} course */
    learningCourse: (id, course) => `${base}/p/${id}/learning/courses/${course}`,
    /** A lesson; ?tab= one of its tabs after Explore. @param {string} id @param {string} course @param {string} lesson its number (04.2) */
    learningLesson: (id, course, lesson) => `${base}/p/${id}/learning/courses/${course}/lessons/${lesson.replace('.', '-')}`,
    /** The incident clinic. @param {string} id */
    learningCases: (id) => `${base}/p/${id}/learning/cases`,
    /** A modernization lab. @param {string} id @param {string} lab */
    learningLab: (id, lab) => `${base}/p/${id}/learning/labs/${lab}`,
    /** A capstone review. @param {string} id @param {string} review */
    learningReview: (id, review) => `${base}/p/${id}/learning/reviews/${review}`,
    /** A course file in the source reader; ?from= the activity it was opened from, #L<n> a line. @param {string} id @param {string} course @param {string} name the file's own name */
    learningSource: (id, course, name) => `${base}/p/${id}/learning/courses/${course}/source/${name}`,
    /** Analyze code: a course file's published investigation (designs/learning-studio v0.8). @param {string} id @param {string} course @param {string} name */
    learningAnalysis: (id, course, name) => `${base}/p/${id}/learning/courses/${course}/source/${name}/analysis`,
    /** A published reference in the studio's own reader (designs/sidefx-learning-studio-enterprise-v04). @param {string} id @param {string} reference */
    learningReference: (id, reference) => `${base}/p/${id}/learning/references/${reference}`,
    /** The shared case study (designs/sidefx-learning-studio-enterprise-v04). @param {string} id @param {string} study */
    learningCaseStudy: (id, study) => `${base}/p/${id}/learning/case-studies/${study}`,
    /** A Reveal flow's diagram in one of its layouts (designs/infographic-layer): ?layout=, ?trace=, ?theme= and the figure's other state. @param {string} id @param {string} diagram */
    learningFlow: (id, diagram) => `${base}/p/${id}/learning/flows/${diagram}`,
    projects: () => `${base}/projects`,
    capabilities: () => `${base}/capabilities`,
    network: () => `${base}/network`,
    networkProviders: () => `${base}/network/providers`,
    networkServiceLevels: () => `${base}/network/service-levels`,
    /** One signal (docs/incident-operations-plan.md 7.2). @param {string} id */
    networkSignal: (id) => `${base}/network/signals/${id}`,
    networkIncidents: () => `${base}/network/incidents`,
    /** An incident's page; ?tab= its section. @param {string} id */
    networkIncident: (id) => `${base}/network/incidents/${id}`,
    /** An incident's content-free state answer (workbench/incident-state). @param {string} id */
    networkIncidentState: (id) => `${base}/network/incidents/${id}/state`,
    networkRehearsals: () => `${base}/network/rehearsals`,
    /** @param {string} id */
    networkRehearsal: (id) => `${base}/network/rehearsals/${id}`,
    /** The person's own runs (7.8); ?run= inspects one by its id. */
    networkRuns: () => `${base}/network/runs`,
    /** One of the person's runs; ?tab= its tab. @param {string} id */
    networkRun: (id) => `${base}/network/runs/${id}`,
    views: () => `${base}/network/views`,
    /** @param {string} id */
    view: (id) => `${base}/network/views/${encodeURIComponent(id)}`,
    /** @param {string} id */
    viewHistory: (id) => `${base}/network/views/${encodeURIComponent(id)}/history`,
    /** @param {string} id @param {number} revision */
    viewRevision: (id, revision) => `${base}/network/views/${encodeURIComponent(id)}/history/${revision}`,
    archived: () => `${base}/archived`,
    /** The logo library (designs/marks); ?set= ?q= ?cat= ?mark= ?page= what it shows. */
    libraryLogos: () => `${base}/library/logos`,
    /** Workbench › Designs: every design in the repository's designs folder (policy/designs); ?q= the search. */
    designs: () => `${base}/designs`,
    /** One design, served on this machine and shown framed; ?page= one of its pages. @param {string} name its folder */
    design: (name) => `${base}/designs/${name}`,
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
    /** The capability drafts (docs/capability-authoring-port-assessment.md). */
    author: () => `${base}/author`,
    /** Declare a capability's DSL source directly in the estate database. */
    declare: () => `${base}/declare`,
    /** One capability draft; ?revision= a kept revision, read-only. @param {string} id */
    authorDraft: (id) => `${base}/author/${id}`,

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
        if (parts[0] === 'author') return { kind: 'author-list' };
        if (parts[0] === 'declare') return { kind: 'declare' };
        if (parts[0] === 'designs') return { kind: 'designs' };
        return null;
      }
      if (parts[0] === 'designs') return parts.length === 2 && DESIGN_NAME.test(parts[1]) ? { kind: 'design', id: parts[1] } : null;
      if (parts[0] === 'library') return parts.length === 2 && parts[1] === 'logos' ? { kind: 'library-logos' } : null;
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
        if (parts[1] === 'incidents') return { kind: 'network-incidents' };
        if (parts[1] === 'rehearsals') return { kind: 'network-rehearsals' };
        if (parts[1] === 'runs') return { kind: 'network-runs' };
        return null;
      }
      if (parts[0] === 'network' && (parts.length === 3 || parts.length === 4)) {
        const [, what, id, rest] = parts;
        if (what === 'incidents' && OPERATIONS_ID.test(id)) {
          if (parts.length === 3) return { kind: 'network-incident', id };
          return rest === 'state' ? { kind: 'network-incident-state', id } : null;
        }
        if (parts.length !== 3) return null;
        if (what === 'signals' && OPERATIONS_ID.test(id)) return { kind: 'network-signal', id };
        if (what === 'rehearsals' && OPERATIONS_ID.test(id)) return { kind: 'network-rehearsal', id };
        if (what === 'runs' && RUN_ID.test(id)) return { kind: 'network-run', id };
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
      if (parts[0] === 'author') return parts.length === 2 && DRAFT_ID.test(parts[1]) ? { kind: 'author', id: parts[1] } : null;
      if (parts[0] === 'p' && PROJECT_ID.test(parts[1])) {
        if (parts.length === 2) return { kind: 'project', id: parts[1] };
        if (parts.length === 3 && parts[2] === 'after') return { kind: 'project-after', id: parts[1] };
        if (parts[2] === 'learning') return learningRoute(parts[1], parts.slice(3));
      }
      return null;
    },
  };
}

/**
 * A Learning Studio route under a project, from the parts after /p/{id}/learning; whether the project hosts the studio
 * and the ids are declared is the server's to decide (src/server/workbench/learning-admin.js).
 * @param {string} id @param {string[]} rest
 * @returns {WorkbenchRoute | null}
 */
function learningRoute(id, rest) {
  const [what, slug, sub, lesson, view] = rest;
  if (rest.length === 0) return { kind: 'learning', id };
  if (what === 'scene-builder') {
    if (rest.length === 1) return { kind: 'learning-scene-builder', id };
    if (!CONVERSATION_ID.test(slug)) return null;
    if (rest.length === 2) return { kind: 'learning-scene-builder', id, conversation: slug };
    if (rest.length === 3 && TURN_ID.test(sub)) return { kind: 'learning-scene-builder', id, conversation: slug, scene: sub };
    return null;
  }
  if (rest.length === 1 && what === 'cases') return { kind: 'learning-cases', id };
  if (LEARNING_ID.test(what)) {
    if (rest.length === 1) return { kind: 'learning-workspace', id, workspace: what };
    if (rest.length === 2 && (slug === 'report.html' || slug === 'report.md')) {
      return { kind: 'learning-workspace', id, workspace: what, report: slug === 'report.html' ? 'html' : 'md' };
    }
    if (rest.length === 3 && slug === 'figures' && LEARNING_ID.test(sub)) {
      return { kind: 'learning-workspace', id, workspace: what, figure: sub };
    }
  }
  if (!LEARNING_ID.test(slug)) return null;
  if (rest.length === 2) {
    if (what === 'paths') return { kind: 'learning-path', id, path: slug };
    if (what === 'courses') return { kind: 'learning-course', id, course: slug };
    if (what === 'labs') return { kind: 'learning-lab', id, lab: slug };
    if (what === 'reviews') return { kind: 'learning-review', id, review: slug };
    if (what === 'references') return { kind: 'learning-reference', id, reference: slug };
    if (what === 'case-studies') return { kind: 'learning-case-study', id, study: slug };
    if (what === 'flows') return { kind: 'learning-flow', id, diagram: slug };
    return null;
  }
  if (rest.length === 4 && what === 'courses' && sub === 'lessons' && LESSON_SLUG.test(lesson)) {
    // A numbered lesson (04-2 is 04.2) or a worked lab, whose id is its address as it is.
    return { kind: 'learning-lesson', id, course: slug, lesson: /^[0-9]/.test(lesson) ? lesson.replace('-', '.') : lesson };
  }
  if (rest.length === 4 && what === 'courses' && sub === 'source' && SOURCE_NAME.test(lesson)) {
    return { kind: 'learning-source', id, course: slug, name: lesson };
  }
  if (rest.length === 5 && what === 'courses' && sub === 'source' && SOURCE_NAME.test(lesson) && view === 'analysis') {
    return { kind: 'learning-analysis', id, course: slug, name: lesson };
  }
  return null;
}

/** @typedef {ReturnType<typeof workbenchPaths>} WorkbenchPaths */

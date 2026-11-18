// @ts-check
/**
 * The Learning Studio's routes under the project that hosts it (/p/{id}/learning and below; designs/learning-studio):
 * the catalog, a learning path, a course, its interactive lesson and the lesson's tabs, the incident clinic, a
 * modernization lab and a capstone review. src/server/workbench/admin.js has already run the admin gate (role
 * workbench) and the method guard (GET and HEAD only), and answered 404 for a project this viewer can't see.
 *
 * Every page draws declared content (content/workbench-learning-catalog). The only state is the request's own: a
 * lesson's open tab (?tab=), the answer a person chose in a GET form (?answer=, and ?case= in the clinic) and the review
 * dimensions marked (?covered=), read through query/workbench-learning and checked against the content; anything not
 * declared is ignored. Nothing is stored, logged, scored or sent: viewing reads no store and calls no API.
 */
import { readQueryValues } from '../../lib/validate.js';
import { LESSON_TABS } from '../../lib/workbench-paths.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {'learning'|'learning-path'|'learning-course'|'learning-lesson'|'learning-cases'|'learning-lab'|'learning-review'} LearningKind */
/**
 * @typedef {{kind: 'learning', id: string}
 *   | {kind: 'learning-path', id: string, path: string}
 *   | {kind: 'learning-course', id: string, course: string}
 *   | {kind: 'learning-lesson', id: string, course: string, lesson: string}
 *   | {kind: 'learning-cases', id: string}
 *   | {kind: 'learning-lab', id: string, lab: string}
 *   | {kind: 'learning-review', id: string, review: string}} LearningRoute
 */
/**
 * @typedef {{
 *   req: Req, res: Res, url: URL, viewer: Viewer, route: LearningRoute,
 *   project: {id: string, name: string, color: string},
 *   base: Record<string, any>,
 * }} LearningCtx
 */

/** @param {{kind: string}} route @returns {route is LearningRoute} */
export const isLearningRoute = (route) => route.kind === 'learning' || route.kind.startsWith('learning-');

/**
 * @param {{
 *   catalog: any,
 *   copy: {project: string, pages: Record<LearningKind, {title: string, description: string}>},
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: LearningKind, page: {title: string, description: string}, data: Record<string, any>) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 * }} deps
 *   catalog and copy: content/workbench-learning-catalog and content/workbench-learning, handed in by the composition
 *   root: server modules never import content.
 */
export function createLearningAdmin({ catalog, copy, renderPage, notFound }) {
  /** @param {URL} url */
  const queryOf = (url) => readQueryValues(/** @type {any} */ (querySchemas)['workbench-learning'], /** @type {any} */ (queryValidators)['workbench-learning'], url.searchParams);

  /** The index of an answer the exercise declares, or undefined. @param {{answers: unknown[]}} exercise @param {unknown} answer */
  const choiceOf = (exercise, answer) => {
    if (typeof answer !== 'string') return undefined;
    const n = Number(answer);
    return n < exercise.answers.length ? n : undefined;
  };

  /** Whether the project hosts the studio: only the one content/workbench-learning names. @param {string} id */
  const hosts = (id) => id === copy.project;

  /** One request: the route's page, or 404 for what isn't declared. @param {LearningCtx} ctx */
  return function learningAdmin(ctx) {
    const { req, res, url, viewer, route } = ctx;
    if (!hosts(route.id)) return notFound(req, res, url);
    const q = queryOf(url);
    /** @param {LearningKind} kind @param {string} title @param {Record<string, any>} [data] */
    const show = (kind, title, data = {}) =>
      renderPage(req, res, url, viewer, kind, { title, description: copy.pages[kind].description }, { ...ctx.base, project: ctx.project, ...data });
    switch (route.kind) {
      case 'learning':
        return show('learning', copy.pages.learning.title);
      case 'learning-path':
        return route.path === catalog.path.id ? show('learning-path', catalog.path.title, { path: route.path }) : notFound(req, res, url);
      case 'learning-course':
        return route.course === catalog.course.id ? show('learning-course', catalog.course.title, { course: route.course }) : notFound(req, res, url);
      case 'learning-lesson': {
        const { course } = catalog;
        if (route.course !== course.id || route.lesson !== course.lesson.id) return notFound(req, res, url);
        const tab = typeof q.tab === 'string' && LESSON_TABS.includes(q.tab) ? q.tab : 'explore';
        const exercise = tab === 'predict' ? course.lesson.predict : tab === 'check' ? course.lesson.check : null;
        const choice = exercise ? choiceOf(exercise, q.answer) : undefined;
        return show('learning-lesson', course.lesson.title, { course: course.id, lesson: course.lesson.id, tab, ...(choice === undefined ? {} : { answered: { choice } }) });
      }
      case 'learning-cases': {
        const answered = catalog.clinic.cases.find((/** @type {any} */ c) => c.id === q.case);
        const choice = answered ? choiceOf(answered.exercise, q.answer) : undefined;
        return show('learning-cases', catalog.clinic.title, choice === undefined ? {} : { answered: { case: answered.id, choice } });
      }
      case 'learning-lab':
        return route.lab === catalog.lab.id ? show('learning-lab', catalog.lab.title, { lab: route.lab }) : notFound(req, res, url);
      case 'learning-review': {
        const { review } = catalog;
        if (route.review !== review.id) return notFound(req, res, url);
        const marked = new Set(Array.isArray(q.covered) ? q.covered : []);
        return show('learning-review', review.title, { review: review.id, covered: review.dimensions.map((/** @type {any} */ d) => d.id).filter((/** @type {string} */ id) => marked.has(id)) });
      }
      default:
        return notFound(req, res, url);
    }
  };
}

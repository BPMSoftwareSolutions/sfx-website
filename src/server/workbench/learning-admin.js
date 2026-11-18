// @ts-check
/**
 * The Learning Studio's routes under the project that hosts it (/p/{id}/learning and below; designs/learning-studio):
 * the catalog, a learning path, a course, its source reader, its interactive lesson and the lesson's tabs, the
 * incident clinic, a modernization lab and a capstone review. src/server/workbench/admin.js has already run the admin
 * gate (role workbench) and the method guard (GET and HEAD only), and answered 404 for a project this viewer can't see.
 *
 * Every page draws declared content (content/workbench-learning-catalog). The only state is the request's own: a
 * lesson's open tab (?tab=), the answer a person chose in a GET form (?answer=, and ?case= in the clinic), the review
 * dimensions marked (?covered=) and the activity a source file was opened from (?from=), read through
 * query/workbench-learning and checked against the content; anything not declared is ignored. Nothing is stored,
 * logged, scored or sent: viewing reads no store and calls no API.
 *
 * Course source (INTEGRATION.md v0.6): a file is read only if the course declares it, from the one object the image
 * retains under its declared digest (content/workbench-learning-sources), and its bytes are checked against that digest
 * once, here, before any page draws them (src/lib/learning-sources.js). The reader answers for a declared file inside
 * the project that hosts the studio, to a viewer who can see that project, the same gate as the course; a held or
 * missing file is a page state, never other bytes. A name the course does not declare is 404.
 */
import { readQueryValues } from '../../lib/validate.js';
import { LESSON_TABS } from '../../lib/workbench-paths.js';
import { retainSources } from '../../lib/learning-sources.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {import('../../lib/learning-sources.js').RetainedSource} RetainedSource */
/** @typedef {'learning'|'learning-path'|'learning-course'|'learning-lesson'|'learning-cases'|'learning-lab'|'learning-review'|'learning-source'} LearningKind */
/**
 * @typedef {{kind: 'learning', id: string}
 *   | {kind: 'learning-path', id: string, path: string}
 *   | {kind: 'learning-course', id: string, course: string}
 *   | {kind: 'learning-lesson', id: string, course: string, lesson: string}
 *   | {kind: 'learning-cases', id: string}
 *   | {kind: 'learning-lab', id: string, lab: string}
 *   | {kind: 'learning-review', id: string, review: string}
 *   | {kind: 'learning-source', id: string, course: string, name: string}} LearningRoute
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

/** The longest pinned excerpt the lesson reveals, in lines (designs/learning-studio lesson-code). */
const EXCERPT_LINES = 24;

/** A file's lines as the reader numbers them: a final line break ends the last line, it opens no new one. @param {string} text */
const lineCount = (text) => (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n').length;

/**
 * Check the catalog's references once, against itself and the retained files: a course whose lesson names a file it
 * does not declare, a code reference it does not define, or lines a retained file does not have is wrong content, and
 * the server does not start with it.
 * @param {any} catalog @param {ReadonlyMap<string, RetainedSource>} files @param {string[]} languages
 */
function checkReferences(catalog, files, languages) {
  const { course } = catalog;
  const { lesson } = course;
  /** @param {string} what @param {boolean} holds */
  const must = (what, holds) => { if (!holds) throw new Error(`Learning Studio content: ${what}`); };
  /** @param {string} path @param {number} first @param {number} last @param {string} what */
  const lines = (path, first, last, what) => {
    must(`${what} reads ${path}, which the course does not declare`, files.has(path));
    must(`${what} starts after it ends`, first <= last);
    const file = /** @type {RetainedSource} */ (files.get(path));
    if (file.text !== undefined) must(`${what} reads past the end of ${path}`, last <= lineCount(file.text));
  };
  for (const m of course.modules) for (const l of m.lessons) for (const p of l.sources) must(`lesson ${l.id} reads ${p}, which the course does not declare`, files.has(p));
  for (const s of lesson.sections) for (const r of s.ranges) lines(lesson.file, r.first, r.last, `section “${s.title}”`);
  for (const t of lesson.check.limits.tests) lines(t.path, t.line, t.line, `the test citation “${t.label}”`);
  for (const [id, x] of Object.entries(lesson.code)) {
    const snippet = /** @type {any} */ (x);
    if (snippet.kind === 'pinned') {
      lines(snippet.path, snippet.first, snippet.last, `code ${id}`);
      must(`code ${id} is longer than ${EXCERPT_LINES} lines`, snippet.last - snippet.first < EXCERPT_LINES);
    } else must(`code ${id} is in ${snippet.language}, which the reader does not declare`, languages.includes(snippet.language));
  }
  const refs = [
    ...lesson.predict.answers.flatMap((/** @type {any} */ a) => a.code), ...lesson.predict.code,
    ...lesson.check.answers.flatMap((/** @type {any} */ a) => a.code), ...lesson.check.code,
    ...lesson.compare.steps.flatMap((/** @type {any} */ s) => [...s.code.written, ...s.code.hypothetical]),
    ...lesson.compare.profiles.code, ...lesson.compare.schedules.flatMap((/** @type {any} */ s) => s.code),
    ...lesson.explain.code, ...lesson.check.limits.code, ...lesson.check.plan.code,
  ];
  for (const id of refs) must(`code ${id} is referenced but not defined`, Object.hasOwn(lesson.code, id));
}

/**
 * @param {{
 *   catalog: any,
 *   copy: {project: string, pages: Record<LearningKind, {title: string, description: string}>},
 *   sources: Readonly<Record<string, string>>,
 *   sourcePolicy: {maxBytes: number, languages: Record<string, unknown>},
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: LearningKind, page: {title: string, description: string}, data: Record<string, any>) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 * }} deps
 *   catalog and copy: content/workbench-learning-catalog and content/workbench-learning; sources: the retained objects
 *   (content/workbench-learning-sources); sourcePolicy: policy/learning-source. All handed in by the composition root:
 *   server modules never import content.
 */
export function createLearningAdmin({ catalog, copy, sources, sourcePolicy, renderPage, notFound }) {
  const { course } = catalog;
  const files = retainSources({ files: course.source.files, objects: sources, maxBytes: sourcePolicy.maxBytes });
  checkReferences(catalog, files, Object.keys(sourcePolicy.languages));
  /** The reader's files by their own name. */
  const byName = new Map([...files.values()].map((f) => [f.name, f]));
  const tests = new Set(course.lesson.check.limits.tests.map((/** @type {any} */ t) => t.path));
  /** What a page is handed of a file: its state, and its verified text only when its bytes matched. @param {RetainedSource} f */
  const drawn = (f) => ({ name: f.name, path: f.path, digest: f.digest, state: f.state, ...(f.text === undefined ? {} : { text: f.text }) });
  /** The files the lesson draws lines of: its own, every pinned excerpt's and every test it cites, once each. */
  const lessonFiles = [...new Set([course.lesson.file, ...Object.values(course.lesson.code).flatMap((/** @type {any} */ s) => (s.kind === 'pinned' ? [s.path] : [])), ...tests])];
  const lessonSources = Object.fromEntries(lessonFiles.map((p) => [p, drawn(/** @type {RetainedSource} */ (files.get(p)))]));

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
        return route.course === course.id ? show('learning-course', course.title, { course: route.course }) : notFound(req, res, url);
      case 'learning-source': {
        const file = route.course === course.id ? byName.get(route.name) : undefined;
        if (!file) return notFound(req, res, url);
        // Back to the activity the file was opened from; without one, to where the course cites it.
        const from = typeof q.from === 'string' ? q.from : file.path === course.lesson.file ? 'explore' : tests.has(file.path) ? 'check' : 'course';
        return show('learning-source', file.name, { course: course.id, file: drawn(file), from });
      }
      case 'learning-lesson': {
        if (route.course !== course.id || route.lesson !== course.lesson.id) return notFound(req, res, url);
        const tab = typeof q.tab === 'string' && LESSON_TABS.includes(q.tab) ? q.tab : 'explore';
        const exercise = tab === 'predict' ? course.lesson.predict : tab === 'check' ? course.lesson.check : null;
        const choice = exercise ? choiceOf(exercise, q.answer) : undefined;
        return show('learning-lesson', course.lesson.title, { course: course.id, lesson: course.lesson.id, tab, sources: lessonSources, ...(choice === undefined ? {} : { answered: { choice } }) });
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

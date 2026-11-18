// @ts-check
/**
 * The Learning Studio in the crawls (designs/learning-studio; src/server/workbench/learning-admin.js,
 * src/views/workbench/learning.js), wired into both crawls by the foundation:
 *
 *   renderWorkbenchLearningPages  every page state, through the real app, for G2 and the rendered-classes and
 *                                 client-hooks contracts (real-app.js)
 *   observeWorkbenchLearning      for the contract crawl (observe.js): every page context (page-context, whose
 *                                 workbench-learning keys take workbench/learning-view), the learning query on every link
 *                                 and GET form the pages render and on a hostile query (query/workbench-learning), the
 *                                 studio's screen facts (observed/learning-studio) and every log line
 *
 * A signed-in viewer (role workbench) walks the studio the way a person does, through the rendered links and forms only:
 * the project's page and its Learning card, the catalog, the path, the course, the lesson's five tabs, every answer of
 * Predict, Check and each case's form (GET forms: the query is what the browser would send), the lab, and the capstone
 * checklist with none, some and all of its dimensions marked, then cleared. Undeclared ids and a project that does not
 * host the studio answer 404; a hostile query draws the page and no feedback. Every expectation comes from the content
 * (content/workbench-learning-catalog, content/workbench-learning) and the paths, never typed by hand. Nothing the studio
 * does admits a run or stores anything: the crawl asserts it against the fake API and the store.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQueryValues } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { learningCopy, learningCatalog, workbenchProjects } from '../../src/content/workbench.js';
import { bootIdentity, signIn } from './identity.js';
import { startApp } from './server-harness.js';
import { workbenchBrowser } from './workbench-admin.js';
import { formFields } from './cms-admin.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
/** @type {any} */
const C = learningCopy;
/** @type {any} */
const K = learningCatalog;
const P = C.project;
const L = K.course.lesson;
const LESSON = paths.learningLesson(P, K.course.id, L.id);
const TABS = ['explore', 'predict', 'compare', 'explain', 'check'];
const STUDIO_KEYS = ['workbench-learning', 'workbench-learning-path', 'workbench-learning-course', 'workbench-learning-lesson', 'workbench-learning-cases', 'workbench-learning-lab', 'workbench-learning-review'];

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
/** Every href a page renders. @param {string} html */
const hrefs = (html) => [...html.matchAll(/\shref="([^"]*)"/g)].map((m) => decode(m[1]));
/** The html of the element with this opening tag pattern up to its closing tag, or ''. @param {string} html @param {RegExp} open @param {string} tag */
const element = (html, open, tag) => {
  const m = open.exec(html);
  if (!m) return '';
  const end = html.indexOf(`</${tag}>`, m.index);
  return end < 0 ? '' : html.slice(m.index, end + tag.length + 3);
};
/** The rendered form posting (or getting) to this action, as a browser fills it. @param {string} html @param {string} action */
const form = (html, action) => formFields(html, action);
/** What a GET form sends: its action without the fragment, with its fields. @param {string} action @param {URLSearchParams} fields */
const submitted = (action, fields) => `${action.split('#')[0]}?${fields.toString()}`;

/**
 * Views that record what they draw. @param {(key: string, ctx: any) => void} [record]
 */
function learningViews(record) {
  const real = defaultViewLoader();
  return {
    /** @param {string} key */
    loadView: async (key) => {
      const mod = await real(key);
      if (!record || !key.startsWith('workbench-')) return mod;
      return { ...mod, default: (/** @type {any} */ ctx) => { record(key, ctx); return mod.default(ctx); } };
    },
  };
}

/**
 * Walk the studio, measuring the screen facts as it goes.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 *   bootOpts: Record<string, unknown>,
 *   fetchFor: (app: any) => (label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 * }} o
 */
async function drive({ t, boot, bootOpts, fetchFor }) {
  const { app, fake } = await bootIdentity(t, boot, { roles: ['workbench'], boot: bootOpts });
  const { cookie } = await signIn(app);
  const b = workbenchBrowser(app, fetchFor(app), { cookie });
  /** @param {string} label @param {string} at @param {number} [status] */
  const get = async (label, at, status = 200) => {
    const res = await b.get(label, at);
    assert.equal(res.status, status, `${label}: status`);
    return res;
  };
  const admissionsBefore = fake.admissions.length;
  /** @type {Record<string, boolean>} */
  const facts = {};
  /** A fact holds only if every measurement of it holds. @param {string} name @param {boolean} holds */
  const fact = (name, holds) => { facts[name] = (facts[name] ?? true) && holds; };

  // The project's page: its Learning card links the catalog.
  const project = await get('the project page', paths.project(P));
  fact('entryFromProject', hrefs(project.text).includes(paths.learning(P)));

  /** On every studio page: the sidebar lists the studio's entries under the project, exactly the page's own current (or
   * the course as the lesson's location), and the palette's Learning Studio group comes after Go to. @param {string} label @param {string} html @param {string} entry @param {boolean} [inside] */
  const frame = (label, html, entry, inside = false) => {
    const side = element(html, /<nav class="wb-ls-side"/, 'nav');
    const rows = [...side.matchAll(/<a class="wb-ls-side-row" href="([^"]*)"([^>]*)>/g)];
    fact('entryFromProject', rows.length === 6);
    const current = rows.filter((r) => /aria-current=/.test(r[2]));
    const own = { catalog: paths.learning(P), path: paths.learningPath(P, K.path.id), course: paths.learningCourse(P, K.course.id), cases: paths.learningCases(P), lab: paths.learningLab(P, K.lab.id), review: paths.learningReview(P, K.review.id) }[entry];
    fact('currentEntry', current.length === 1 && decode(current[0][1]) === own && current[0][2].includes(inside ? 'aria-current="location"' : 'aria-current="page"'));
    const groups = [...html.matchAll(/<div class="wb-pal-grp" role="group" aria-label="([^"]*)">/g)].map((m) => decode(m[1]));
    const items = [...html.matchAll(/<a class="wb-pal-item[^"]*" href="([^"]*)"[^>]*>[\s\S]*?<span class="wb-pal-t">([^<]*)<\/span>/g)];
    fact('paletteAfterWorkbench', groups.indexOf(C.nav.label) > groups.indexOf('Go to') && groups.indexOf('Go to') >= 0 && items.length > 0 && !items[0][1].includes('/learning') && items.some((m) => decode(m[1]) === LESSON));
    void label;
  };

  // The catalog: the featured path, the course and practice cards, every planned path with the Soon badge and no link.
  const catalog = await get('the catalog', paths.learning(P));
  frame('the catalog', catalog.text, 'catalog');
  const catalogLinks = hrefs(catalog.text);
  for (const href of [paths.learningPath(P, K.path.id), paths.learningCourse(P, K.course.id), LESSON, paths.learningCases(P), paths.learningLab(P, K.lab.id), paths.learningReview(P, K.review.id)]) fact('catalogReachesEverything', catalogLinks.includes(href));
  const planned = element(catalog.text, /<ul class="wb-ls-list">/, 'ul');
  fact('plannedSoon', K.planned.every((/** @type {any} */ x) => planned.includes(`<span>${x.title}</span><span class="wb-badge-soon">`)) && !/<a\s/.test(planned));

  // The path, the course.
  const pathPage = await get('the learning path', paths.learningPath(P, K.path.id));
  frame('the learning path', pathPage.text, 'path');
  fact('pathDrawn', (pathPage.text.match(/<details class="wb-ls-details" name="progression"/g) ?? []).length === K.path.stages.length && (pathPage.text.match(/name="competency"/g) ?? []).length === K.path.competencies.length && (pathPage.text.match(/name="demonstration"/g) ?? []).length === K.path.demonstrations.length);
  const course = await get('the course', paths.learningCourse(P, K.course.id));
  frame('the course', course.text, 'course');
  const lessons = K.course.modules.flatMap((/** @type {any} */ m) => m.lessons);
  fact('courseDrawn', (course.text.match(/<details class="wb-ls-details" name="modules"/g) ?? []).length === K.course.modules.length && (course.text.match(/<article class="wb-ls-lesson-row">/g) ?? []).length === lessons.length && hrefs(course.text).includes(LESSON));

  // The lesson: every tab, through the tab bar's own links.
  const explore = await get('the lesson', LESSON);
  /** @type {Record<string, any>} */
  const tabPages = { explore };
  const tabHrefs = [...element(explore.text, /<nav class="wbm-tabs wb-ls-tabs"/, 'nav').matchAll(/<a class="wbm-tab" href="([^"]*)"/g)].map((m) => decode(m[1]));
  fact('lessonTabs', tabHrefs.length === TABS.length);
  for (const [i, href] of tabHrefs.entries()) if (i > 0) tabPages[TABS[i]] = await get(`the lesson's ${TABS[i]} tab`, href);
  for (const [i, tab] of TABS.entries()) {
    const page = tabPages[tab];
    if (!page) { fact('lessonTabs', false); continue; }
    frame(`the lesson's ${tab} tab`, page.text, 'course', true);
    const bar = element(page.text, /<nav class="wbm-tabs wb-ls-tabs"/, 'nav');
    const tags = [...bar.matchAll(/<a class="wbm-tab"([^>]*)>[\s\S]*?<span>([^<]*)<\/span>/g)];
    fact('lessonTabs', tags.length === TABS.length
      && tags.every((m, n) => decode(m[2]) === C.lesson.tabs[TABS[n]] && !/\s(?:role|tabindex)=/.test(m[1]))
      && tags.filter((m) => m[1].includes('aria-current="page"')).length === 1 && tags[i][1].includes('aria-current="page"'));
  }

  // Explore: every declared excerpt line with its number, and every term opening a card that exists.
  const ex = explore.text;
  const lines = [...ex.matchAll(/<span class="wb-ls-num" aria-hidden="true">(\d+)<\/span><span class="wb-ls-text[^"]*">([\s\S]*?)<\/span><\/span>/g)].map((m) => [Number(m[1]), decode(m[2].replace(/<wbr>/g, '').replace(/<[^>]+>/g, ''))]);
  const declared = L.sections.flatMap((/** @type {any} */ s) => s.excerpts.flatMap((/** @type {any} */ x) => x.lines.map((/** @type {string} */ text, /** @type {number} */ k) => [x.firstLine + k, text])));
  fact('sourceExact', JSON.stringify(lines) === JSON.stringify(declared));
  const termTargets = [...ex.matchAll(/<a class="wb-ls-term" href="#([^"]+)" data-wb-ls-term="([^"]+)"/g)];
  fact('sourceExact', termTargets.length > 0 && termTargets.every((m) => m[1] === `wb-ls-term-${m[2]}` && ex.includes(`<article class="wb-ls-card" id="${m[1]}"`)) && L.terms.every((/** @type {any} */ x) => ex.includes(`id="wb-ls-term-${x.id}"`)));

  /**
   * Every answer of one exercise, through its rendered GET form: the declared feedback for that answer, the right one
   * as right, on the same page and tab.
   * @param {string} label @param {string} html @param {string} formId @param {any} exercise @param {Record<string, string>} carries
   */
  const answerAll = async (label, html, formId, exercise, carries) => {
    const action = (html.match(new RegExp(`<form class="wb-ls-panel wb-ls-exercise" method="get" action="([^"]*)" id="${formId}"`)) ?? [])[1];
    fact('formsWithoutScript', Boolean(action));
    if (!action) return;
    for (const [i, answer] of exercise.answers.entries()) {
      const fields = form(html, decode(action));
      if (!fields) { fact('formsWithoutScript', false); return; }
      fact('formsKeepTheirPlace', Object.entries(carries).every(([k, v]) => fields.get(k) === v));
      fields.set('answer', String(i));
      const res = await get(`${label}: answer ${i + 1}`, submitted(decode(action), fields));
      const at = element(res.text, new RegExp(`<form class="wb-ls-panel wb-ls-exercise" method="get" action="[^"]*" id="${formId}"`), 'form');
      const right = i === exercise.correct;
      fact('feedbackPerAnswer', at.includes(`<p class="wb-note ${right ? 'wb-ls-note-ok' : 'wb-note-warn'}">`) && decode(at).includes(answer.feedback) && (at.match(/class="wb-note /g) ?? []).length === 1 && new RegExp(`value="${i}" required checked`).test(at));
    }
  };
  await answerAll('the lesson\'s Predict', tabPages.predict.text, 'wb-ls-predict', L.predict, { tab: 'predict' });
  await answerAll('the lesson\'s Check', tabPages.check.text, 'wb-ls-check', L.check, { tab: 'check' });

  // Compare: every step with both paths; exactly the declared step marked.
  const cmp = tabPages.compare.text;
  const steps = [...cmp.matchAll(/<li class="(wb-ls-step[^"]*)" id="wb-ls-step-(\d+)">([\s\S]*?)<\/li>/g)];
  fact('divergenceDeclared', steps.length === L.compare.steps.length
    && steps.every((m) => (m[3].match(/<div class="wb-ls-track">/g) ?? []).length === 2)
    && steps.filter((m) => m[1].includes('wb-ls-step-diverges')).map((m) => Number(m[2])).join() === String(L.compare.divergesAt));

  // The incident clinic: every case, every answer.
  const cases = await get('the incident clinic', paths.learningCases(P));
  frame('the incident clinic', cases.text, 'cases');
  fact('casesDrawn', K.clinic.cases.every((/** @type {any} */ c) => c.sources.every((/** @type {any} */ s) => hrefs(cases.text).includes(s.url))));
  for (const c of K.clinic.cases) await answerAll(`case ${c.id}`, cases.text, `wb-ls-case-${c.id}`, c.exercise, { case: c.id });

  // The lab.
  const lab = await get('the modernization lab', paths.learningLab(P, K.lab.id));
  frame('the modernization lab', lab.text, 'lab');
  fact('labDrawn', (lab.text.match(/name="option"/g) ?? []).length === K.lab.options.length && (lab.text.match(/name="gate"/g) ?? []).length === K.lab.gates.length);

  // The capstone checklist: none, some and all marked, through its GET form, then cleared by its link.
  const review = await get('the capstone review', paths.learningReview(P, K.review.id));
  frame('the capstone review', review.text, 'review');
  const reviewAction = decode((review.text.match(/<form class="wb-ls-primary wb-ls-stack wb-ls-coverage" method="get" action="([^"]*)"/) ?? [])[1] ?? '');
  fact('formsWithoutScript', Boolean(reviewAction));
  const ids = K.review.dimensions.map((/** @type {any} */ x) => x.id);
  for (const marked of [ids.slice(0, 0), ids.slice(0, 3), ids]) {
    const fields = form(review.text, reviewAction);
    if (!fields) { fact('formsWithoutScript', false); break; }
    for (const id of marked) fields.append('covered', id);
    const res = await get(`the capstone checklist with ${marked.length} marked`, submitted(reviewAction, fields));
    const at = element(res.text, /<form class="wb-ls-primary wb-ls-stack wb-ls-coverage"/, 'form');
    const checked = [...at.matchAll(/<input type="checkbox" name="covered" value="([^"]+)"( checked)?>/g)].filter((m) => m[2]).map((m) => m[1]);
    const note = decode(element(at, /<p class="wb-note wb-note-quiet" role="status">/, 'p'));
    fact('coverageOnly', checked.join() === marked.join() && note.includes(C.review.coverageOnly) && !/ready/i.test(note) && (marked.length === 0 || note.includes(marked.length === ids.length ? C.review.allMarked.replace('{total}', String(ids.length)) : `${marked.length} of ${ids.length}`)));
  }
  const clear = hrefs(review.text).find((h) => h === `${paths.learningReview(P, K.review.id)}#wb-ls-coverage`);
  fact('coverageOnly', Boolean(clear));

  // Hostile and undeclared: the page and no feedback; 404 for what isn't declared or a project that doesn't host it.
  const hostile = await get('the lesson with a hostile query', paths.withQuery(LESSON, { tab: 'nope', answer: '9', case: 'Z-99' }));
  fact('hostileIgnored', hostile.text.includes('aria-current="page"><svg') && !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(hostile.text));
  const hostileCase = await get('the clinic with an undeclared case', `${paths.learningCases(P)}?case=Z-99&answer=0`);
  fact('hostileIgnored', !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(hostileCase.text));
  const tooFar = await get('the lesson\'s Predict with an answer it does not declare', paths.withQuery(LESSON, { tab: 'predict', answer: String(L.predict.answers.length) }));
  fact('hostileIgnored', !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(tooFar.text));
  const other = workbenchProjects.find((p) => p.id !== P && !p.roles);
  for (const [label, at] of [
    ['an undeclared path', paths.learningPath(P, 'not-declared')],
    ['an undeclared course', paths.learningCourse(P, 'not-declared')],
    ['an undeclared lesson', paths.learningLesson(P, K.course.id, '99.9')],
    ['an undeclared lab', paths.learningLab(P, 'not-declared')],
    ['an undeclared review', paths.learningReview(P, 'not-declared')],
    ...(other ? [['a project that does not host the studio', paths.learning(other.id)]] : []),
  ]) await get(label, at, 404);
  fact('undeclaredNotFound', true);

  // Nothing the studio does admits a run or stores a conversation.
  fact('nothingKept', fake.admissions.length === admissionsBefore && (await app.content.list('workbench')).length === 0);
  return { app, facts };
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchLearningPages({ t, grab, bootReal }) {
  const views = learningViews();
  await drive({ t, boot: bootReal, bootOpts: { loadView: views.loadView }, fetchFor: (app) => (label, req) => grab(app, `workbench learning: ${label}`, req) });
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchLearning({ t, add }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const views = learningViews((key, ctx) => seen.push({ key, ctx }));
  const query = (/** @type {string} */ label, /** @type {string} */ location) =>
    add('query/workbench-learning.schema.json', label, readQueryValues(/** @type {any} */ (querySchemas)['workbench-learning'], /** @type {any} */ (queryValidators)['workbench-learning'], new URL(location, 'http://redirect.invalid').searchParams));
  const { app, facts } = await drive({
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    fetchFor: (app) => async (label, req) => {
      // The query the page reads: every request's own, and every link the studio's pages render.
      if (String(req.path).includes('/learning') && String(req.path).includes('?')) query(`workbench learning: ${label}: request ${req.path}`, String(req.path));
      const res = await app.request(req);
      for (const href of hrefs(res.text ?? '')) {
        if (href.startsWith(paths.learning(C.project)) && href.includes('?')) query(`workbench learning: ${label}: link ${href}`, href);
      }
      return res;
    },
  });
  // A hostile query: every parameter the contract names, with a value it refuses.
  query('workbench learning: a hostile query', `${paths.learning(C.project)}?tab=%3Cscript%3E&answer=-1&case=..%2F..&covered=R0&covered=R0`);

  add('observed/learning-studio.schema.json', 'workbench learning: the screen facts, measured through the rendered pages and forms', facts);
  app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench learning log line ${n + 1} ("${record.msg}")`, record));

  // The crawl drew every studio page.
  const keys = new Set(seen.map((s) => s.key));
  for (const key of STUDIO_KEYS) assert.ok(keys.has(key), `the crawl rendered ${key}`);
  for (const { key, ctx } of seen) add('page-context.schema.json', `workbench learning: ctx for view "${key}" at ${ctx.path}`, ctx);
}

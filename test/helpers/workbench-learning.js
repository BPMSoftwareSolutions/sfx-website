// @ts-check
/**
 * The Learning Studio in the crawls (designs/learning-studio v0.7; src/server/workbench/learning-admin.js,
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
 * the project's page and its Learning card, the catalog, the path, the course and every file it links in the reader,
 * the lesson's five tabs, every answer of Predict, Check and each case's form (GET forms: the query is what the browser
 * would send), every Reveal code disclosure, the reader's way back from each tab, the lab, and the capstone checklist
 * with none, some and all of its dimensions marked, then cleared. A second app retains one file's bytes changed and
 * another's not at all, and the reader, Explore and Reveal code draw them as held and missing. Undeclared ids and a
 * project that does not host the studio answer 404; a hostile query draws the page and no feedback. Every expectation
 * comes from the content (content/workbench-learning-catalog, content/workbench-learning), the retained source
 * (content/workbench-learning-sources) and the paths, never typed by hand. Nothing the studio does admits a run or
 * stores anything: the crawl asserts it against the fake API and the store.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { learningSourcePolicy } from '../../src/policy/learning-source.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQueryValues } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { learningCopy, learningCatalog, learningSources, workbenchProjects } from '../../src/content/workbench.js';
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
const R = K.course;
const L = R.lesson;
const LESSON = paths.learningLesson(P, R.id, L.id);
const TABS = ['explore', 'predict', 'compare', 'explain', 'check'];
const STUDIO_KEYS = ['workbench-learning', 'workbench-learning-path', 'workbench-learning-course', 'workbench-learning-lesson', 'workbench-learning-cases', 'workbench-learning-lab', 'workbench-learning-review', 'workbench-learning-source'];
const ROLES = ['keyword', 'branch', 'type', 'function', 'annotation', 'string', 'comment'];

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
/** A page's text as a person reads it: tags dropped, entities decoded. @param {string} html */
const textOf = (html) => decode(html.replace(/<[^>]+>/g, ''));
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
/** A file's own name. @param {string} p */
const nameOf = (p) => p.slice(p.lastIndexOf('/') + 1);
/** A course file in the reader, as the studio links it. @param {string} p @param {string} [from] @param {number} [line] */
const readerHref = (p, from, line) => `${from ? paths.withQuery(paths.learningSource(P, R.id, nameOf(p)), { from }) : paths.learningSource(P, R.id, nameOf(p))}${line ? `#L${line}` : ''}`;
/** A retained file's lines as the reader numbers them. @param {string} text */
const linesOf = (text) => (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n');
/** The retained text of a declared file. @param {string} p */
const retained = (p) => learningSources[R.source.files.find((/** @type {any} */ f) => f.path === p).digest];
/** Whether a file is drawn as a document. @param {string} p */
const isDocument = (p) => Object.values(learningSourcePolicy.languages).some((l) => l.kind === 'document' && l.extensions.includes(p.slice(p.lastIndexOf('.'))));

/**
 * The source lines a block of html draws, in order: each its number, whether it is a target, and its text; a gap between
 * two lines is a null.
 * @param {string} html @returns {({n: number, anchor: boolean, text: string} | null)[]}
 */
function codeLines(html) {
  const marked = html.replace(/<span class="wb-ls-gap">[\s\S]*?<\/span><\/span>/g, '<span class="wb-ls-line" data-gap>');
  return marked.split('<span class="wb-ls-line"').slice(1).map((chunk) => {
    if (chunk.startsWith(' data-gap>')) return null;
    const m = /^( id="L(\d+)")?><span class="wb-ls-num" aria-hidden="true">(\d+)<\/span>([\s\S]*)$/.exec(chunk);
    if (!m) return { n: -1, anchor: false, text: '' };
    // A line's own markup ends where the next line, or the block, begins.
    const own = m[4].replace(/<\/code><\/pre>[\s\S]*$/, '');
    return { n: Number(m[3]), anchor: Boolean(m[1]) && m[2] === m[3], text: textOf(own) };
  });
}

/**
 * Every Reveal code disclosure in a block of html, in order: whether it is closed, and each figure's html.
 * @param {string} html @returns {{closed: boolean, figures: string[]}[]}
 */
function revealsOf(html) {
  return [...html.matchAll(/<details class="wb-ls-rationale wb-ls-reveal"( open)?>([\s\S]*?)<\/details>/g)]
    .map((m) => ({ closed: !m[1], figures: m[2].split('<figure class="wb-ls-evidence">').slice(1) }));
}

/**
 * Whether a Reveal code disclosure draws exactly this code, in order, opened from this tab: a pinned excerpt with its
 * own numbered lines as the retained file has them and a link to its first line in the reader; authored code with
 * its label, its lines and no link. With states, a file drawn as held or missing shows its note and no line.
 * @param {{closed: boolean, figures: string[]} | undefined} reveal @param {string[]} ids @param {string} tab
 * @param {Record<string, 'ok'|'held'|'missing'>} [states] by path
 */
function revealHolds(reveal, ids, tab, states = {}) {
  if (!reveal || !reveal.closed || reveal.figures.length !== ids.length) return false;
  return ids.every((id, i) => {
    const x = L.code[id];
    const figure = reveal.figures[i];
    const lines = codeLines(figure).filter((l) => l !== null);
    if (x.kind !== 'pinned') {
      return textOf(figure).trim().startsWith(C.reveal[x.kind] + x.title) && !/<a\s/.test(figure)
        && JSON.stringify(lines.map((l) => [l?.n, l?.text])) === JSON.stringify(x.lines.map((/** @type {string} */ t, /** @type {number} */ k) => [k + 1, t]));
    }
    const link = hrefs(figure)[0];
    const caption = C.reveal.lines.replace('{file}', nameOf(x.path)).replace('{first}', String(x.first)).replace('{last}', String(x.last));
    const linked = link === readerHref(x.path, tab, x.first) && textOf(figure).includes(caption);
    const state = states[x.path] ?? 'ok';
    if (state !== 'ok') return linked && lines.length === 0 && textOf(figure).includes(state === 'held' ? C.reader.held : C.reader.missing);
    const text = linesOf(retained(x.path));
    return linked && JSON.stringify(lines.map((l) => [l?.n, l?.text])) === JSON.stringify(text.slice(x.first - 1, x.last).map((t, k) => [x.first + k, t]));
  });
}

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
    const res = await b.get(label, at.split('#')[0]);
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
   * the course as the location of the lesson and the reader), and the palette's Learning Studio group comes after Go to.
   * @param {string} html @param {string} entry @param {boolean} [inside] */
  const frame = (html, entry, inside = false) => {
    const side = element(html, /<nav class="wb-ls-side"/, 'nav');
    const rows = [...side.matchAll(/<a class="wb-ls-side-row" href="([^"]*)"([^>]*)>/g)];
    fact('entryFromProject', rows.length === 6);
    const current = rows.filter((r) => /aria-current=/.test(r[2]));
    const own = { catalog: paths.learning(P), path: paths.learningPath(P, K.path.id), course: paths.learningCourse(P, R.id), cases: paths.learningCases(P), lab: paths.learningLab(P, K.lab.id), review: paths.learningReview(P, K.review.id) }[entry];
    fact('currentEntry', current.length === 1 && decode(current[0][1]) === own && current[0][2].includes(inside ? 'aria-current="location"' : 'aria-current="page"'));
    const groups = [...html.matchAll(/<div class="wb-pal-grp" role="group" aria-label="([^"]*)">/g)].map((m) => decode(m[1]));
    const items = [...html.matchAll(/<a class="wb-pal-item[^"]*" href="([^"]*)"[^>]*>[\s\S]*?<span class="wb-pal-t">([^<]*)<\/span>/g)];
    fact('paletteAfterWorkbench', groups.indexOf(C.nav.label) > groups.indexOf('Go to') && groups.indexOf('Go to') >= 0 && items.length > 0 && !items[0][1].includes('/learning') && items.some((m) => decode(m[1]) === LESSON));
  };

  // The catalog: the featured path, the course and practice cards, every planned path with the Soon badge and no link.
  const catalog = await get('the catalog', paths.learning(P));
  frame(catalog.text, 'catalog');
  const catalogLinks = hrefs(catalog.text);
  for (const href of [paths.learningPath(P, K.path.id), paths.learningCourse(P, R.id), LESSON, paths.learningCases(P), paths.learningLab(P, K.lab.id), paths.learningReview(P, K.review.id)]) fact('catalogReachesEverything', catalogLinks.includes(href));
  const planned = element(catalog.text, /<ul class="wb-ls-list">/, 'ul');
  fact('plannedSoon', K.planned.every((/** @type {any} */ x) => planned.includes(`<span>${x.title}</span><span class="wb-badge-soon">`)) && !/<a\s/.test(planned));

  // The path.
  const pathPage = await get('the learning path', paths.learningPath(P, K.path.id));
  frame(pathPage.text, 'path');
  fact('pathDrawn', (pathPage.text.match(/<details class="wb-ls-details" name="progression"/g) ?? []).length === K.path.stages.length && (pathPage.text.match(/name="competency"/g) ?? []).length === K.path.competencies.length && (pathPage.text.match(/name="demonstration"/g) ?? []).length === K.path.demonstrations.length);

  // The course: every module and lesson, each lesson's investigation and its files in the reader.
  const course = await get('the course', paths.learningCourse(P, R.id));
  frame(course.text, 'course');
  const lessons = R.modules.flatMap((/** @type {any} */ m) => m.lessons);
  const rows = [...course.text.matchAll(/<article class="wb-ls-lesson-row">([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  fact('courseDrawn', (course.text.match(/<details class="wb-ls-details" name="modules"/g) ?? []).length === R.modules.length && rows.length === lessons.length && hrefs(course.text).includes(LESSON));
  for (const [i, l] of lessons.entries()) {
    const row = rows[i] ?? '';
    const said = textOf(row);
    fact('investigations', [l.setup, l.task, l.evidence, l.pressure, l.competencies.join(', '), C.course.investigate, C.course.bring].every((x) => said.includes(x))
      && l.sources.every((/** @type {string} */ s) => hrefs(row).includes(readerHref(s, 'course'))));
  }

  // The reader: every declared file, through the course's own links, inside the course, with its provenance and a way
  // back; a code file whole, a Markdown file as a document; no link to the repository's host.
  const courseLinks = new Set(hrefs(course.text));
  const cited = new Set([L.file, ...L.check.limits.tests.map((/** @type {any} */ x) => x.path), ...Object.values(L.code).flatMap((/** @type {any} */ x) => (x.kind === 'pinned' ? [x.path] : []))]);
  /** The reader's way back. @param {string} html */
  const backOf = (html) => {
    const bar = element(html, /<nav class="wb-ls-reader-bar"/, 'nav');
    const m = /<a class="wb-btn wb-btn-ghost" href="([^"]*)">([^<]*)<\/a>/.exec(bar);
    return m ? [decode(m[1]), decode(m[2])] : ['', ''];
  };
  for (const file of R.source.files) {
    // Every file is linked from the course, or cited by the lesson (and reached from there below).
    fact('sourcesInStudio', courseLinks.has(readerHref(file.path, 'course')) || cited.has(file.path));
    const page = await get(`the reader: ${nameOf(file.path)}`, readerHref(file.path, 'course'));
    frame(page.text, 'course', true);
    const said = textOf(page.text);
    const [back] = backOf(page.text);
    fact('sourcesInStudio', said.includes(file.path) && said.includes(R.source.revision.slice(0, 12)) && said.includes(file.digest.replace('sha256:', '')) && back === paths.learningCourse(P, R.id)
      && !hrefs(page.text).some((h) => h.startsWith('https://github.com/')));
    if (isDocument(file.path)) {
      const doc = element(page.text, /<article class="prose wb-ls-document">/, 'article');
      fact('documentDrawn', /<h2[ >]/.test(doc) && !/class="wb-ls-line" id="L/.test(page.text));
    } else {
      const drawn = codeLines(element(page.text, /<section class="wb-ls-panel wb-ls-code wb-ls-file"/, 'section')).filter((l) => l !== null);
      const text = linesOf(retained(file.path));
      fact('wholeFile', drawn.length === text.length && drawn.every((l, k) => l?.n === k + 1 && l.anchor && l.text === text[k]));
    }
  }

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
    frame(page.text, 'course', true);
    const bar = element(page.text, /<nav class="wbm-tabs wb-ls-tabs"/, 'nav');
    const tags = [...bar.matchAll(/<a class="wbm-tab"([^>]*)>[\s\S]*?<span>([^<]*)<\/span>/g)];
    fact('lessonTabs', tags.length === TABS.length
      && tags.every((m, n) => decode(m[2]) === C.lesson.tabs[TABS[n]] && !/\s(?:role|tabindex)=/.test(m[1]))
      && tags.filter((m) => m[1].includes('aria-current="page"')).length === 1 && tags[i][1].includes('aria-current="page"'));
  }

  // Explore: every line of every declared section, numbered, as the retained file has it; terms open cards that exist
  // and never sit in a comment or a string; the pull request and the references; the lesson's Java in the palette.
  const ex = explore.text;
  const panel = element(ex, /<div class="wb-ls-code-body">/, 'div').length ? ex.slice(ex.indexOf('<div class="wb-ls-code-body">'), ex.indexOf('<p class="wb-ls-caption">')) : '';
  const lessonText = linesOf(retained(L.file));
  const declared = L.sections.flatMap((/** @type {any} */ s) => s.ranges.flatMap((/** @type {any} */ r, /** @type {number} */ i) => [
    ...(i > 0 && s.ranges[i - 1].last + 1 < r.first ? [null] : []),
    ...lessonText.slice(r.first - 1, r.last).map((text, k) => ({ n: r.first + k, anchor: false, text })),
  ]));
  fact('sourceExact', JSON.stringify(codeLines(panel)) === JSON.stringify(declared));
  const termTargets = [...ex.matchAll(/<a class="wb-ls-term" href="#([^"]+)" data-wb-ls-term="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  fact('sourceExact', termTargets.length > 0 && termTargets.every((m) => m[1] === `wb-ls-term-${m[2]}` && ex.includes(`<article class="wb-ls-card" id="${m[1]}"`) && !/wb-ls-syn-(?:comment|string)/.test(m[3]))
    && L.terms.every((/** @type {any} */ x) => ex.includes(`id="wb-ls-term-${x.id}"`)));
  fact('syntaxRoles', ROLES.every((role) => panel.includes(`class="wb-ls-syn-${role}"`)));
  const exSaid = textOf(ex);
  fact('workedLab', L.case.every((/** @type {string} */ x) => exSaid.includes(x))
    && L.references.every((/** @type {any} */ r) => new RegExp(`<a class="wb-ls-link" href="${r.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" rel="noopener noreferrer">`).test(ex.replace(/&amp;/g, '&'))));

  // The reader's way back: from Explore's link and from each tab, to that tab; from the course, to the course; and
  // opened without one, to where the course cites the file.
  const full = hrefs(ex).find((h) => h === readerHref(L.file, 'explore', L.sections[0].ranges[0].first));
  fact('sourceReturn', Boolean(full));
  for (const tab of TABS) {
    const page = await get(`the lesson's file from ${tab}`, readerHref(L.file, tab));
    const [href, text] = backOf(page.text);
    fact('sourceReturn', tab === 'explore' ? href === LESSON && text === C.reader.backLesson
      : href === paths.withQuery(LESSON, { tab }) && text === C.reader.backTab.replace('{tab}', C.lesson.tabs[tab]));
  }
  const tested = L.check.limits.tests[0].path;
  const other = R.source.files.map((/** @type {any} */ f) => f.path).find((/** @type {string} */ p) => p !== L.file && !L.check.limits.tests.some((/** @type {any} */ x) => x.path === p));
  for (const [p, to, text] of [[L.file, LESSON, C.reader.backLesson], [tested, paths.withQuery(LESSON, { tab: 'check' }), C.reader.backTab.replace('{tab}', C.lesson.tabs.check)], [other, paths.learningCourse(P, R.id), C.reader.backCourse]]) {
    const [href, said] = backOf((await get(`${nameOf(p)} opened without an activity`, readerHref(p))).text);
    fact('sourceReturn', href === to && said === text);
  }

  /**
   * Every answer of one exercise, through its rendered GET form: the declared feedback for that answer, the right one
   * as right, on the same page and tab; with code, the chosen answer's and the reasoning's Reveal code.
   * @param {string} label @param {string} html @param {string} formId @param {any} exercise @param {Record<string, string>} carries @param {string} [tab]
   */
  const answerAll = async (label, html, formId, exercise, carries, tab) => {
    const action = (html.match(new RegExp(`<form class="wb-ls-panel wb-ls-exercise" method="get" action="([^"]*)" id="${formId}"`)) ?? [])[1];
    fact('formsWithoutScript', Boolean(action));
    if (!action) return [];
    const answered = [];
    for (const [i, answer] of exercise.answers.entries()) {
      const fields = form(html, decode(action));
      if (!fields) { fact('formsWithoutScript', false); return answered; }
      fact('formsKeepTheirPlace', Object.entries(carries).every(([k, v]) => fields.get(k) === v));
      fields.set('answer', String(i));
      const res = await get(`${label}: answer ${i + 1}`, submitted(decode(action), fields));
      const at = element(res.text, new RegExp(`<form class="wb-ls-panel wb-ls-exercise" method="get" action="[^"]*" id="${formId}"`), 'form');
      const right = i === exercise.correct;
      fact('feedbackPerAnswer', at.includes(`<p class="wb-note ${right ? 'wb-ls-note-ok' : 'wb-note-warn'}" role="status">`) && textOf(at).includes(answer.feedback) && (at.match(/class="wb-note /g) ?? []).length === 1 && new RegExp(`value="${i}" required checked`).test(at));
      if (tab) {
        const reveals = revealsOf(at);
        fact('codeReveals', reveals.length === 2 && revealHolds(reveals[0], answer.code, tab) && revealHolds(reveals[1], exercise.code, tab));
      }
      answered.push(res.text);
    }
    return answered;
  };
  const predicted = await answerAll('the lesson\'s Predict', tabPages.predict.text, 'wb-ls-predict', L.predict, { tab: 'predict' }, 'predict');
  const checked = await answerAll('the lesson\'s Check', tabPages.check.text, 'wb-ls-check', L.check, { tab: 'check' }, 'check');
  fact('codeReveals', predicted.length === L.predict.answers.length && checked.length === L.check.answers.length);
  // Before an answer is checked, only the reasoning's code is there to reveal.
  fact('codeReveals', revealsOf(element(tabPages.predict.text, /<form class="wb-ls-panel wb-ls-exercise"/, 'form')).length === 1);
  fact('workedLab', L.case.every((/** @type {string} */ x) => textOf(tabPages.predict.text).includes(x)));

  // Compare: every step with both paths and the code behind each lane; exactly the declared step marked; what must
  // hold, every profile and every schedule, each with its code.
  const cmp = tabPages.compare.text;
  const steps = [...cmp.matchAll(/<li class="(wb-ls-step[^"]*)" id="wb-ls-step-(\d+)">([\s\S]*?)<\/li>/g)];
  fact('divergenceDeclared', steps.length === L.compare.steps.length
    && steps.every((m) => (m[3].match(/<div class="wb-ls-track">/g) ?? []).length === 2)
    && steps.filter((m) => m[1].includes('wb-ls-step-diverges')).map((m) => Number(m[2])).join() === String(L.compare.divergesAt));
  const cmpReveals = revealsOf(cmp);
  const lanes = L.compare.steps.flatMap((/** @type {any} */ s) => [s.code.written, s.code.hypothetical]);
  const cmpCode = [...lanes, L.compare.profiles.code, ...L.compare.schedules.map((/** @type {any} */ s) => s.code)];
  fact('codeReveals', cmpReveals.length === cmpCode.length && cmpCode.every((ids, i) => revealHolds(cmpReveals[i], ids, 'compare')));
  const cmpSaid = textOf(cmp);
  fact('workedLab', cmpSaid.includes(L.compare.invariant)
    && L.compare.profiles.items.every((/** @type {any} */ x) => cmpSaid.includes(x.title) && cmpSaid.includes(x.text))
    && (cmp.match(/<details class="wb-ls-details" name="failure-window"/g) ?? []).length === L.compare.schedules.length
    && L.compare.schedules.every((/** @type {any} */ x) => cmpSaid.includes(x.title) && cmpSaid.includes(x.outcome) && cmpSaid.includes(x.evidence)));

  // Explain: the review criteria's code. Check: every test cited at its line, back to Check; the limits, the choices,
  // the evidence plan, and their code.
  const expReveals = revealsOf(tabPages.explain.text);
  fact('codeReveals', expReveals.length === 1 && revealHolds(expReveals[0], L.explain.code, 'explain'));
  const chk = tabPages.check.text;
  const chkReveals = revealsOf(chk);
  fact('codeReveals', chkReveals.length === 3 && revealHolds(chkReveals[0], L.check.code, 'check') && revealHolds(chkReveals[1], L.check.limits.code, 'check') && revealHolds(chkReveals[2], L.check.plan.code, 'check'));
  const chkSaid = textOf(chk);
  fact('workedLab', L.check.limits.items.every((/** @type {string} */ x) => chkSaid.includes(x)) && L.check.choices.every((/** @type {any} */ x) => chkSaid.includes(x.title) && chkSaid.includes(x.text)) && chkSaid.includes(L.check.plan.text));
  for (const test of L.check.limits.tests) {
    const href = hrefs(chk).find((h) => h === readerHref(test.path, 'check', test.line));
    fact('testCitations', Boolean(href) && chkSaid.includes(test.label));
    if (!href) continue;
    const page = await get(`the citation of ${test.label}`, href);
    const [back] = backOf(page.text);
    fact('testCitations', page.text.includes(`<span class="wb-ls-line" id="L${test.line}">`) && back === paths.withQuery(LESSON, { tab: 'check' }));
  }

  // The incident clinic: every case, its sources and exercise input, every answer.
  const cases = await get('the incident clinic', paths.learningCases(P));
  frame(cases.text, 'cases');
  fact('casesDrawn', K.clinic.cases.every((/** @type {any} */ c) => c.sources.every((/** @type {any} */ s) => hrefs(cases.text).includes(s.url))));
  fact('practiceInputs', K.clinic.cases.every((/** @type {any} */ c) => c.practice.every((/** @type {string} */ x) => textOf(cases.text).includes(x))));
  for (const c of K.clinic.cases) await answerAll(`case ${c.id}`, cases.text, `wb-ls-case-${c.id}`, c.exercise, { case: c.id });

  // The lab.
  const lab = await get('the modernization lab', paths.learningLab(P, K.lab.id));
  frame(lab.text, 'lab');
  fact('labDrawn', (lab.text.match(/name="option"/g) ?? []).length === K.lab.options.length && (lab.text.match(/name="gate"/g) ?? []).length === K.lab.gates.length);
  fact('practiceInputs', K.lab.parity.every((/** @type {any} */ x) => textOf(lab.text).includes(x.title) && textOf(lab.text).includes(x.text)));

  // The capstone checklist: none, some and all marked, through its GET form, then cleared by its link.
  const review = await get('the capstone review', paths.learningReview(P, K.review.id));
  frame(review.text, 'review');
  fact('practiceInputs', textOf(review.text).includes(K.review.challenge));
  const reviewAction = decode((review.text.match(/<form class="wb-ls-primary wb-ls-stack wb-ls-coverage" method="get" action="([^"]*)"/) ?? [])[1] ?? '');
  fact('formsWithoutScript', Boolean(reviewAction));
  const ids = K.review.dimensions.map((/** @type {any} */ x) => x.id);
  for (const marked of [ids.slice(0, 0), ids.slice(0, 3), ids]) {
    const fields = form(review.text, reviewAction);
    if (!fields) { fact('formsWithoutScript', false); break; }
    for (const id of marked) fields.append('covered', id);
    const res = await get(`the capstone checklist with ${marked.length} marked`, submitted(reviewAction, fields));
    const at = element(res.text, /<form class="wb-ls-primary wb-ls-stack wb-ls-coverage"/, 'form');
    const checkedIds = [...at.matchAll(/<input type="checkbox" name="covered" value="([^"]+)"( checked)?>/g)].filter((m) => m[2]).map((m) => m[1]);
    const note = decode(element(at, /<p class="wb-note wb-note-quiet" role="status">/, 'p'));
    fact('coverageOnly', checkedIds.join() === marked.join() && note.includes(C.review.coverageOnly) && !/ready/i.test(note) && (marked.length === 0 || note.includes(marked.length === ids.length ? C.review.allMarked.replace('{total}', String(ids.length)) : `${marked.length} of ${ids.length}`)));
  }
  const clear = hrefs(review.text).find((h) => h === `${paths.learningReview(P, K.review.id)}#wb-ls-coverage`);
  fact('coverageOnly', Boolean(clear));

  // Hostile and undeclared: the page and no feedback; 404 for what isn't declared or a project that doesn't host it.
  const hostile = await get('the lesson with a hostile query', paths.withQuery(LESSON, { tab: 'nope', answer: '9', case: 'Z-99', from: 'elsewhere' }));
  fact('hostileIgnored', hostile.text.includes('aria-current="page"><svg') && !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(hostile.text));
  const hostileCase = await get('the clinic with an undeclared case', `${paths.learningCases(P)}?case=Z-99&answer=0`);
  fact('hostileIgnored', !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(hostileCase.text));
  const tooFar = await get('the lesson\'s Predict with an answer it does not declare', paths.withQuery(LESSON, { tab: 'predict', answer: String(L.predict.answers.length) }));
  fact('hostileIgnored', !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(tooFar.text));
  const hostileFrom = await get('a file with a hostile way back', `${paths.learningSource(P, R.id, nameOf(other))}?from=%3Cscript%3E`);
  fact('hostileIgnored', backOf(hostileFrom.text)[0] === paths.learningCourse(P, R.id));
  const elsewhere = workbenchProjects.find((p) => p.id !== P && !p.roles);
  for (const [label, at] of [
    ['an undeclared path', paths.learningPath(P, 'not-declared')],
    ['an undeclared course', paths.learningCourse(P, 'not-declared')],
    ['an undeclared lesson', paths.learningLesson(P, R.id, '99.9')],
    ['an undeclared lab', paths.learningLab(P, 'not-declared')],
    ['an undeclared review', paths.learningReview(P, 'not-declared')],
    ['an undeclared course file', paths.learningSource(P, R.id, 'Undeclared.java')],
    ['a course file under an undeclared course', paths.learningSource(P, 'not-declared', nameOf(L.file))],
    ...(elsewhere ? [['a project that does not host the studio', paths.learning(elsewhere.id)], ['a course file under a project that does not host the studio', paths.learningSource(elsewhere.id, R.id, nameOf(L.file))]] : []),
  ]) await get(label, at, 404);
  fact('undeclaredNotFound', true);

  // Nothing the studio does admits a run or stores a conversation.
  fact('nothingKept', fake.admissions.length === admissionsBefore && (await app.content.list('workbench')).length === 0);
  return { app, facts };
}

/**
 * A second app that retains the lesson's file with one byte changed and a cited test not at all: the reader, Explore
 * and Reveal code draw them held and missing, never their lines.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 *   bootOpts: Record<string, unknown>,
 *   fetchFor: (app: any) => (label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 * }} o
 * @param {(name: string, holds: boolean) => void} fact
 */
async function driveHeld({ t, boot, bootOpts, fetchFor }, fact) {
  const digestOf = (/** @type {string} */ p) => R.source.files.find((/** @type {any} */ f) => f.path === p).digest;
  const missing = L.check.limits.tests.find((/** @type {any} */ x) => x.path !== L.file).path;
  const objects = { ...learningSources };
  objects[digestOf(L.file)] = `${objects[digestOf(L.file)]} `;
  delete objects[digestOf(missing)];
  const { app } = await bootIdentity(t, boot, { roles: ['workbench'], boot: { ...bootOpts, learningSources: objects } });
  const { cookie } = await signIn(app);
  const b = workbenchBrowser(app, fetchFor(app), { cookie });
  /** @param {string} label @param {string} at */
  const get = async (label, at) => {
    const res = await b.get(`held: ${label}`, at.split('#')[0]);
    assert.equal(res.status, 200, `held: ${label}: status`);
    return res.text;
  };
  const held = await get('the lesson\'s file', readerHref(L.file, 'explore'));
  const gone = await get('a cited test', readerHref(missing, 'check'));
  fact('heldFailsClosed', textOf(held).includes(C.reader.held) && !held.includes('class="wb-ls-line"')
    && textOf(gone).includes(C.reader.missing) && !gone.includes('class="wb-ls-line"'));
  const explore = await get('Explore', LESSON);
  const panel = explore.slice(explore.indexOf('<div class="wb-ls-code-body">'), explore.indexOf('<p class="wb-ls-caption">'));
  fact('heldFailsClosed', textOf(panel).includes(C.reader.held) && !panel.includes('class="wb-ls-line"'));
  const states = { [L.file]: /** @type {const} */ ('held'), [missing]: /** @type {const} */ ('missing') };
  const check = await get('Check', paths.withQuery(LESSON, { tab: 'check' }));
  const reveals = revealsOf(check);
  fact('heldFailsClosed', reveals.length === 3 && revealHolds(reveals[0], L.check.code, 'check', states) && revealHolds(reveals[1], L.check.limits.code, 'check', states)
    && [L.check.code, L.check.limits.code].flat().some((/** @type {string} */ id) => L.code[id].path === missing) && [L.check.code, L.check.limits.code].flat().some((/** @type {string} */ id) => L.code[id].path === L.file));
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
  const run = { t, boot: bootReal, bootOpts: { loadView: views.loadView }, fetchFor: (/** @type {any} */ app) => (/** @type {string} */ label, /** @type {any} */ req) => grab(app, `workbench learning: ${label}`, req) };
  await drive(run);
  await driveHeld(run, () => {});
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
  const run = {
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    fetchFor: (/** @type {any} */ app) => async (/** @type {string} */ label, /** @type {any} */ req) => {
      // The query the page reads: every request's own, and every link the studio's pages render.
      if (String(req.path).includes('/learning') && String(req.path).includes('?')) query(`workbench learning: ${label}: request ${req.path}`, String(req.path));
      const res = await app.request(req);
      for (const href of hrefs(res.text ?? '')) {
        if (href.startsWith(paths.learning(C.project)) && href.includes('?')) query(`workbench learning: ${label}: link ${href}`, href);
      }
      return res;
    },
  };
  const { app, facts } = await drive(run);
  await driveHeld(run, (name, holds) => { facts[name] = (facts[name] ?? true) && holds; });
  // A hostile query: every parameter the contract names, with a value it refuses.
  query('workbench learning: a hostile query', `${paths.learning(C.project)}?tab=%3Cscript%3E&answer=-1&case=..%2F..&covered=R0&covered=R0&from=%2F%2Fevil`);

  add('observed/learning-studio.schema.json', 'workbench learning: the screen facts, measured through the rendered pages and forms', facts);
  app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench learning log line ${n + 1} ("${record.msg}")`, record));

  // The crawl drew every studio page.
  const keys = new Set(seen.map((s) => s.key));
  for (const key of STUDIO_KEYS) assert.ok(keys.has(key), `the crawl rendered ${key}`);
  for (const { key, ctx } of seen) add('page-context.schema.json', `workbench learning: ctx for view "${key}" at ${ctx.path}`, ctx);
}

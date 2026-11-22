// @ts-check
/**
 * The Learning Studio's routes under the project that hosts it (/p/{id}/learning and below; designs/learning-studio):
 * the catalog, a learning path, a course (the interactive one, or a course of lesson briefs), the interactive course's
 * source reader, its interactive lesson and the lesson's tabs, the incident clinic, a modernization lab, a capstone
 * review, a published reference in the studio's own reader and the shared case study. src/server/workbench/admin.js has already run the admin
 * gate (role workbench) and the method guard (GET and HEAD only), and answered 404 for a project this viewer can't see.
 *
 * Every page draws declared content (content/workbench-learning-catalog). The only state is the request's own: a
 * lesson's open tab (?tab=), the answer a person chose in a GET form (?answer=, and ?case= in the clinic), the review
 * dimensions marked (?covered=) and the activity a source file was opened from, or the course a reference was opened
 * from (?from=), read through
 * query/workbench-learning and checked against the content; anything not declared is ignored. Nothing is stored,
 * logged, scored or sent: viewing reads no store and calls no API.
 *
 * Courses of lesson briefs and references (designs/sidefx-learning-studio-enterprise-v04): the catalog declares each
 * course's modules, their briefs and the references they use by id (content/workbench-learning-references). Every
 * reference a module names exists, and a reference the reader opens is a declared one; the reader's way back is the
 * course it was opened from, when that is a declared course, else the catalog. Nothing here reads a publisher: the
 * address is provenance, and the excerpt is the declared one.
 *
 * Worked labs (designs/sidefx-learning-studio-enterprise-v04): each lab (content/workbench-learning-lab) is a lesson of its
 * owning course at the lesson route, in the five activities (?tab=, ?mode=assessment on Predict, ?answer=). Every lab's
 * course, briefs, references, code, repository excerpts (read where the Spring course retains them, at its revision),
 * terms and diagram must exist and stand, or the server does not start; any other course and lab pair is 404. A source or
 * reference reader opened from a lab's tab (?from=lab:<id>:<tab>) returns to that tab, kept only for a declared lab and a
 * tab it has.
 *
 * Modules taught to the authoring standard (content/workbench-learning-module; designs/learning-studio/AUTHORING.md): each module's
 * lesson and its laboratory are lessons of its course at the lesson route, by the addresses the module declares (its slug, its
 * laboratory's slug); the laboratory's condition is the address's fragment, so it opens without a script. Every module must name only
 * what exists and teach its units in the studio's stages (src/lib/learning-modules.js), and no two addresses of a course may be the
 * same, or the server does not start.
 *
 * The case study (designs/sidefx-learning-studio-enterprise-v04): declared once (content/workbench-learning-case-study), and
 * every brief, module and worked lab it names must exist and its scenarios must be the feature file's own, or the server
 * does not start.
 *
 * Course source (INTEGRATION.md v0.6): a file is read only if the course declares it, from the one object the image
 * retains under its declared digest (content/workbench-learning-sources), and its bytes are checked against that digest
 * once, here, before any page draws them (src/lib/learning-sources.js). The reader answers for a declared file inside
 * the project that hosts the studio, to a viewer who can see that project, the same gate as the course; a held or
 * missing file is a page state, never other bytes. A name the course does not declare is 404.
 *
 * Analyze code (INTEGRATION.md v0.8) opens from the reader: a file's published investigation (the catalog's
 * course.analyses), under the same route, project and gate as the file, drawing the same retained bytes. A declared file
 * without one is 404 here; the reader draws its unavailable state and stays readable.
 *
 * Teaching diagrams (designs/sidefx-learning-studio-enterprise-v04, DIAGRAMS.md): the catalog places a diagram by id under
 * a course module, on the lesson's Explore tab (with the flows it offers) and in the lab; this hands the page what it
 * places, and the view draws it. Every placed diagram and flow exists (src/policy/learning-diagram.js checks it at startup).
 *
 * Code tooltips (INTEGRATION.md v0.9): the glossary (content/workbench-learning-hints) is checked against the reader's
 * languages once, here, and the lesson's notes (lesson.context) against the lesson file: each note's term stands on its
 * line outside a comment or a string.
 */
import { readQueryValues } from '../../lib/validate.js';
import { LESSON_TABS } from '../../lib/workbench-paths.js';
import { retainSources } from '../../lib/learning-sources.js';
import { labCodeRefs, labReferenceRefs } from '../../lib/learning-labs.js';
import { moduleProblems, sectionOf } from '../../lib/learning-modules.js';
import { compileHints, labTermPattern, termPattern } from '../../lib/code-hints.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { infographicLayer, layoutsOf, FIGURE_STATE } from '../../policy/infographic.js';

/** The members that place it: the flows it offers in its order and the edges in focus, comma-separated ids (contracts/query/workbench-learning). */
const FIGURE_PLACEMENT = ['flows', 'focus'];

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {import('../../lib/learning-sources.js').RetainedSource} RetainedSource */
/** @typedef {import('../../lib/source-syntax.js').SyntaxToken} SyntaxToken */
/** @typedef {'learning'|'learning-path'|'learning-course'|'learning-lesson'|'learning-worked-lab'|'learning-module'|'learning-laboratory'|'learning-cases'|'learning-lab'|'learning-review'|'learning-source'|'learning-analysis'|'learning-reference'|'learning-case-study'|'learning-flow'} LearningKind */
/**
 * @typedef {{kind: 'learning', id: string}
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
 *   | {kind: 'learning-flow', id: string, diagram: string}} LearningRoute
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

/** Where the source reader's way back may return to: a lesson's tab, or the course outline (contracts/query/workbench-learning from). */
const SOURCE_FROM = new Set(['explore', ...LESSON_TABS, 'course']);

/** The longest pinned excerpt the lesson reveals, in lines (designs/learning-studio lesson-code). */
const EXCERPT_LINES = 24;

/** A file's lines as the reader numbers them: a final line break ends the last line, it opens no new one. @param {string} text */
const lineCount = (text) => (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n').length;

/** The code ids an investigation's claims reveal, in order. @param {any} a @returns {string[]} */
const analysisRefs = (a) => [...a.flow, ...a.findings, ...a.solid, ...a.proof, ...a.alternatives].flatMap((/** @type {{code: string[]}} */ x) => x.code);

/** The one interactive-lesson course: the lesson, the source reader and Analyze code are its alone. @param {any} catalog */
const interactiveOf = (catalog) => catalog.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson');

/**
 * Check the courses of lesson briefs against the published references once: a module that names a reference nobody
 * declares, a brief numbered outside its module, or an id used twice is wrong content, and the server does not start
 * with it.
 * @param {any} catalog @param {ReadonlyMap<string, any>} references
 */
function checkBriefCourses(catalog, references) {
  /** @type {string[]} */
  const problems = [];
  const seen = new Set();
  /** @param {string} id @param {string} what */
  const once = (id, what) => { if (seen.has(id)) problems.push(`${what} ${id} is declared twice`); seen.add(id); };
  for (const c of catalog.courses) {
    once(c.id, 'course');
    if (c.maturity !== 'briefs') continue;
    for (const m of c.modules) {
      once(m.id, `module (in ${c.id})`);
      for (const b of m.briefs) {
        once(b.id, 'brief');
        if (!b.id.startsWith(`${m.id}.`)) problems.push(`brief ${b.id} is not numbered under its module ${m.id}`);
      }
      for (const r of m.references) if (!references.has(r)) problems.push(`module ${m.id} uses reference ${r}, which is not declared`);
    }
  }
  if (problems.length) throw new Error(`Learning Studio content:\n${problems.map((p) => `  ${p}`).join('\n')}`);
}

/**
 * Check the case study once, against the courses and itself: a brief or module no briefs course declares, a worked lab no
 * course lists, a person or scenario declared twice, and a scenario the feature file does not say (its tag, title and
 * steps, in order) are wrong content, and the server does not start with it.
 * @param {any} catalog @param {any} study
 */
function checkCaseStudy(catalog, study) {
  /** @type {string[]} */
  const problems = [];
  const briefs = new Set(), modules = new Set(), labs = new Set();
  for (const c of catalog.courses) {
    for (const l of [...(c.labs ?? []), ...(c.sharedLabs ?? [])]) labs.add(l);
    if (c.maturity !== 'briefs') continue;
    for (const m of c.modules) { modules.add(m.id); for (const b of m.briefs) briefs.add(b.id); }
  }
  /** @param {string[]} ids @param {string} what */
  const unique = (ids, what) => { if (new Set(ids).size !== ids.length) problems.push(`the case study declares a ${what} twice`); };
  unique(study.people.map((/** @type {any} */ p) => p.id), 'person');
  unique(study.invariants.map((/** @type {any} */ v) => v.id), 'invariant');
  unique(study.scenarios.map((/** @type {any} */ s) => s.tag), 'scenario');
  for (const v of study.invariants) {
    for (const b of v.briefs) if (!briefs.has(b)) problems.push(`invariant ${v.id} names brief ${b}, which no course declares`);
    for (const l of v.labs) if (!labs.has(l)) problems.push(`invariant ${v.id} names worked lab ${l}, which no course lists`);
  }
  for (const p of study.providers) for (const m of p.modules) if (!modules.has(m)) problems.push(`provider ${p.name} names module ${m}, which no course declares`);
  // Every scenario is the feature file's own: its tag, then its title, then its steps in order.
  let at = 0;
  const lines = study.feature.text.split('\n').map((/** @type {string} */ l) => l.trim());
  /** @param {string} line */
  const next = (line) => { const i = lines.indexOf(line, at); if (i >= 0) at = i + 1; return i >= 0; };
  for (const s of study.scenarios) {
    const said = next(`@scenario:${s.tag}`) && next(`Scenario: ${s.title}`) && s.steps.every((/** @type {any} */ x) => next(`${x.keyword} ${x.text}`));
    if (!said) problems.push(`scenario ${s.tag} is not the feature file's own (its tag, title and steps, in order)`);
  }
  if (problems.length) throw new Error(`Learning Studio content:\n${problems.map((p) => `  ${p}`).join('\n')}`);
}

/**
 * Check the worked labs once, against the courses, the briefs, the published references, the retained Spring files and the
 * diagrams: a lab no course lists (or a course that lists one it does not own), a brief or reference nobody declares, a code
 * id it uses but does not define, a repository excerpt of a file the Spring course does not declare, at another revision or
 * past the end of the file, a term its code never spells, an answer that does not exist, or a diagram nobody
 * declares is wrong content, and the server does not start with it.
 * @param {{
 *   catalog: any, labs: readonly any[], references: ReadonlyMap<string, any>, diagrams: ReadonlyMap<string, unknown>,
 *   files: ReadonlyMap<string, RetainedSource>, spring: any,
 *   languageOf: (path: string) => {classify: (text: string) => SyntaxToken[][]},
 *   fenceLanguage: (fence: string) => {classify: (text: string) => SyntaxToken[][]},
 * }} d
 */
function checkLabs({ catalog, labs, references, diagrams, files, spring, languageOf, fenceLanguage }) {
  /** @type {string[]} */
  const problems = [];
  const briefs = new Set(catalog.courses.flatMap((/** @type {any} */ c) => (c.maturity === 'briefs' ? c.modules.flatMap((/** @type {any} */ m) => m.briefs.map((/** @type {any} */ b) => b.id)) : [])));
  const byCourse = new Map(catalog.courses.map((/** @type {any} */ c) => [c.id, c]));
  /** @param {string} id */
  const briefsCourse = (id) => byCourse.get(id)?.maturity === 'briefs';
  const ids = new Set(), numbers = new Set();
  for (const lab of labs) {
    const at = `lab ${lab.id}`;
    if (ids.has(lab.id)) problems.push(`${at} is declared twice`);
    if (numbers.has(lab.number)) problems.push(`${at} repeats number ${lab.number}`);
    ids.add(lab.id); numbers.add(lab.number);
    if (!briefsCourse(lab.course)) problems.push(`${at} belongs to course ${lab.course}, which is not a declared course of lesson briefs`);
    else if (!byCourse.get(lab.course).labs.includes(lab.id)) problems.push(`${at} is not listed by its course ${lab.course}`);
    for (const c of lab.alsoIn ?? []) {
      if (!briefsCourse(c)) problems.push(`${at} is also in course ${c}, which is not a declared course of lesson briefs`);
      else if (!byCourse.get(c).sharedLabs.includes(lab.id)) problems.push(`${at} is also in ${c}, which does not list it by reference`);
    }
    for (const b of lab.relatedBriefs) if (!briefs.has(b)) problems.push(`${at} works through brief ${b}, which no course declares`);
    for (const r of new Set(labReferenceRefs(lab))) if (!references.has(r)) problems.push(`${at} uses reference ${r}, which is not declared`);
    if (lab.diagram && !diagrams.has(lab.diagram)) problems.push(`${at} places diagram ${lab.diagram}, which is not declared`);
    if (lab.predict.correct >= lab.predict.answers.length) problems.push(`${at}'s Predict names answer ${lab.predict.correct} as supported, and it has ${lab.predict.answers.length}`);
    if (lab.compare.rows.filter((/** @type {any} */ r) => r.key).length > 1) problems.push(`${at}'s Compare marks more than one row as where the lanes part`);
    if (new Set(lab.explore.terms.map((/** @type {any} */ t) => t.id)).size !== lab.explore.terms.length) problems.push(`${at} declares a term twice`);
    for (const id of new Set(labCodeRefs(lab))) if (!Object.hasOwn(lab.code, id)) problems.push(`${at} uses code ${id}, which it does not define`);
    for (const [id, x] of Object.entries(/** @type {Record<string, any>} */ (lab.code))) {
      if (x.kind !== 'repository-source') continue;
      const where = `${at}'s code ${id}`;
      const file = files.get(x.path);
      if (x.repository !== spring.source.repository) problems.push(`${where} reads ${x.repository}, and the course retains ${spring.source.repository}`);
      if (x.revision !== spring.source.revision) problems.push(`${where} is at revision ${x.revision.slice(0, 7)}, and the course retains ${spring.source.revision.slice(0, 7)}`);
      if (!file) { problems.push(`${where} reads ${x.path}, which the course does not declare`); continue; }
      if (x.first > x.last) problems.push(`${where} starts after it ends`);
      if (file.text !== undefined && x.last > lineCount(file.text)) problems.push(`${where} reads past the end of ${x.path}`);
    }
    // Every term is a link somewhere in the lab's code, outside comments and strings.
    const shown = Object.keys(lab.code);
    const pattern = labTermPattern(lab.explore.terms.map((/** @type {any} */ t) => [t.label, t.id]));
    const found = new Set();
    // A file that is held or missing draws its state and no lines, so a term that only its lines spell cannot be checked.
    let unread = false;
    for (const id of shown) {
      const x = lab.code[id];
      if (!x) continue;
      /** @type {SyntaxToken[][] | undefined} */
      let lines;
      if (x.kind === 'repository-source') {
        const file = files.get(x.path);
        if (file?.text === undefined) { unread = true; continue; }
        lines = languageOf(x.path).classify(file.text).slice(x.first - 1, x.last);
      } else lines = fenceLanguage(x.language).classify(x.lines.join('\n'));
      for (const tokens of lines ?? []) {
        const text = tokens.map((t) => t.text).join('');
        for (const m of text.matchAll(pattern.pattern)) {
          const start = /** @type {number} */ (m.index), end = start + m[0].length;
          let offset = 0;
          const opaque = tokens.some(({ role, text: value }) => { const from = offset; offset += value.length; return offset > start && from < end && (role === 'comment' || role === 'string'); });
          if (!opaque) found.add(pattern.ids.get(m[0]));
        }
      }
    }
    for (const t of lab.explore.terms) if (!unread && !found.has(t.id)) problems.push(`${at}'s term ${t.label} is not spelled in the lab's code outside a comment or a string`);
  }
  // A course lists only labs that exist and that it owns, and by reference only labs that name it.
  for (const c of catalog.courses) {
    if (c.maturity !== 'briefs') continue;
    for (const id of c.labs) {
      const l = labs.find((x) => x.id === id);
      if (!l) problems.push(`course ${c.id} lists lab ${id}, which is not declared`);
      else if (l.course !== c.id) problems.push(`course ${c.id} lists lab ${id}, which ${l.course} owns`);
    }
    for (const id of c.sharedLabs) {
      const l = labs.find((x) => x.id === id);
      if (!l) problems.push(`course ${c.id} lists lab ${id} by reference, and it is not declared`);
      else if (!(l.alsoIn ?? []).includes(c.id)) problems.push(`course ${c.id} lists lab ${id} by reference, and the lab does not name the course`);
    }
  }
  if (problems.length) throw new Error(`Learning Studio content:\n${problems.map((p) => `  ${p}`).join('\n')}`);
}

/**
 * Check the catalog's references once, against itself and the retained files: a course whose lesson names a file it
 * does not declare, a code reference it does not define, or lines a retained file does not have is wrong content, and
 * the server does not start with it.
 * @param {any} catalog @param {ReadonlyMap<string, RetainedSource>} files @param {string[]} languages
 * @param {(path: string) => {classify: (text: string) => SyntaxToken[][]}} languageOf
 */
/**
 * Check every module against what it names (src/lib/learning-modules.js), and give each module's lesson and laboratory their address
 * among their course's lessons: a module or a laboratory address that is another lesson's, lab's, module's or laboratory's is wrong
 * content, and the server does not start with it.
 * @param {{catalog: any, copy: any, modules: readonly any[], labs: readonly any[], references: ReadonlyMap<string, any>, diagrams: ReadonlyMap<string, any>}} o
 * @returns {ReadonlyMap<string, {module: any, page: 'module' | 'laboratory'}>} by course and address (<course>/<slug>)
 */
function checkModules({ catalog, copy, modules, labs, references, diagrams }) {
  /** @type {string[]} */
  const problems = [];
  const stages = copy.standard.sequence.map((/** @type {any} */ s) => s.id);
  const labIds = new Set(labs.map((l) => l.id));
  /** @type {Map<string, {module: any, page: 'module' | 'laboratory'}>} */
  const addressed = new Map();
  for (const m of modules) {
    for (const p of moduleProblems(m, { catalog, stages, references, labIds, diagram: (id) => diagrams.get(id)?.spec })) problems.push(`module ${m.course} ${m.module}: ${p}`);
    const lab = sectionOf(m, 'laboratory');
    for (const [slug, page] of /** @type {[string, 'module' | 'laboratory'][]} */ ([[m.slug, 'module'], [lab?.slug, 'laboratory']])) {
      if (!slug) continue;
      const key = `${m.course}/${slug}`;
      if (addressed.has(key)) problems.push(`module ${m.course} ${m.module}: the address ${slug} is already ${addressed.get(key)?.module.module}'s`);
      else addressed.set(key, { module: m, page });
    }
  }
  if (problems.length) throw new Error(`Learning Studio modules:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  return addressed;
}

function checkReferences(catalog, files, languages, languageOf) {
  const course = interactiveOf(catalog);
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
  /** A pinned excerpt reads lines a declared file has; an example is in a declared language. @param {string} id @param {any} snippet */
  const code = (id, snippet) => {
    if (snippet.kind === 'pinned') {
      lines(snippet.path, snippet.first, snippet.last, `code ${id}`);
      must(`code ${id} is longer than ${EXCERPT_LINES} lines`, snippet.last - snippet.first < EXCERPT_LINES);
    } else must(`code ${id} is in ${snippet.language}, which the reader does not declare`, languages.includes(snippet.language));
  };
  for (const [id, x] of Object.entries(lesson.code)) code(id, x);
  const refs = [
    ...lesson.predict.answers.flatMap((/** @type {any} */ a) => a.code), ...lesson.predict.code,
    ...lesson.check.answers.flatMap((/** @type {any} */ a) => a.code), ...lesson.check.code,
    ...lesson.compare.steps.flatMap((/** @type {any} */ s) => [...s.code.written, ...s.code.hypothetical]),
    ...lesson.compare.profiles.code, ...lesson.compare.schedules.flatMap((/** @type {any} */ s) => s.code),
    ...lesson.explain.code, ...lesson.check.limits.code, ...lesson.check.plan.code,
  ];
  for (const id of refs) must(`code ${id} is referenced but not defined`, Object.hasOwn(lesson.code, id));

  // The lesson's notes stand on their lines of the lesson file, outside a comment or a string.
  const labels = new Map(lesson.terms.map((/** @type {any} */ t) => [t.id, t.label]));
  const own = /** @type {RetainedSource} */ (files.get(lesson.file));
  const classified = own.text === undefined ? null : languageOf(lesson.file).classify(own.text);
  for (const [at, ids] of Object.entries(/** @type {Record<string, string[]>} */ (lesson.context))) {
    const n = Number(at);
    lines(lesson.file, n, n, `the lesson note at line ${at}`);
    for (const id of ids) must(`the lesson note at line ${at} names ${id}, which the lesson does not define`, labels.has(id));
    const tokens = classified?.[n - 1];
    if (!tokens) continue;
    const { ids: byLabel, pattern } = termPattern(ids.map((id) => [/** @type {string} */ (labels.get(id)), id]));
    const text = tokens.map((t) => (t.role === 'comment' || t.role === 'string' ? ' '.repeat(t.text.length) : t.text)).join('');
    const found = new Set([...text.matchAll(pattern)].map((m) => byLabel.get(m[0])));
    for (const id of ids) must(`the lesson note ${id} does not stand on line ${at} of ${lesson.file}`, found.has(id));
  }

  // An investigation reads a declared file, one per file, and reveals the lesson's code or its own, never an id that is both.
  const seen = new Set();
  for (const a of course.analyses) {
    must(`an investigation reads ${a.file}, which the course does not declare`, files.has(a.file));
    must(`${a.file} has more than one investigation`, !seen.has(a.file));
    seen.add(a.file);
    lines(a.file, a.line, a.line, `the investigation of ${a.file}`);
    for (const [id, x] of Object.entries(a.code)) {
      must(`the investigation of ${a.file} redefines the lesson's code ${id}`, !Object.hasOwn(lesson.code, id));
      code(id, x);
    }
    for (const id of analysisRefs(a)) must(`the investigation of ${a.file} reveals code ${id}, which is not defined`, Object.hasOwn(a.code, id) || Object.hasOwn(lesson.code, id));
  }
}

/**
 * @param {{
 *   catalog: any,
 *   copy: {project: string, pages: Record<LearningKind, {title: string, description: string}>},
 *   sources: Readonly<Record<string, string>>,
 *   sourcePolicy: {maxBytes: number, languages: Record<string, {grammar?: {ignoreCase?: boolean}}>},
 *   languageOf: (path: string) => {classify: (text: string) => SyntaxToken[][]},
 *   hints: import('../../lib/code-hints.js').Glossary,
 *   references: {checked: string, references: ReadonlyMap<string, any>},
 *   caseStudy: any,
 *   labs: readonly any[],
 *   modules: readonly any[],
 *   diagrams: ReadonlyMap<string, unknown>,
 *   fenceLanguage: (fence: string) => {classify: (text: string) => SyntaxToken[][]},
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: LearningKind, page: {title: string, description: string}, data: Record<string, any>) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 * }} deps
 *   catalog and copy: content/workbench-learning-catalog and content/workbench-learning; sources: the retained objects
 *   (content/workbench-learning-sources); sourcePolicy: policy/learning-source, and languageOf the language it reads a
 *   path in; hints: the code tooltips' glossary (content/workbench-learning-hints); references: the published references (content/workbench-learning-references); caseStudy: the shared case study (content/workbench-learning-case-study); labs: the worked labs (content/workbench-learning-lab); modules: the modules taught to the authoring standard (content/workbench-learning-module); and diagrams the declared teaching diagrams, fenceLanguage an authored example's language. All handed in by the composition
 *   root: server modules never import content.
 */
export function createLearningAdmin({ catalog, copy, sources, sourcePolicy, languageOf, hints, references, caseStudy, labs, modules, diagrams, fenceLanguage, renderPage, notFound }) {
  const course = interactiveOf(catalog);
  /** Every course by id. */
  const courses = new Map(catalog.courses.map((/** @type {any} */ c) => [c.id, c]));
  checkBriefCourses(catalog, references.references);
  checkCaseStudy(catalog, caseStudy);
  const files = retainSources({ files: course.source.files, objects: sources, maxBytes: sourcePolicy.maxBytes });
  checkReferences(catalog, files, Object.keys(sourcePolicy.languages), languageOf);
  checkLabs({ catalog, labs, references: references.references, diagrams, files, spring: course, languageOf, fenceLanguage });
  const addressed = checkModules({ catalog, copy, modules, labs, references: references.references, diagrams });
  // The glossary names only the reader's languages, and every term that spans tokens has its entry.
  compileHints(hints, Object.fromEntries(Object.entries(sourcePolicy.languages).map(([id, p]) => [id, { ignoreCase: Boolean(p.grammar?.ignoreCase) }])));
  /** The reader's files by their own name. */
  const byName = new Map([...files.values()].map((f) => [f.name, f]));
  const tests = new Set(course.lesson.check.limits.tests.map((/** @type {any} */ t) => t.path));
  /** What a page is handed of a file: its state, and its verified text only when its bytes matched. @param {RetainedSource} f */
  const drawn = (f) => ({ name: f.name, path: f.path, digest: f.digest, state: f.state, ...(f.text === undefined ? {} : { text: f.text }) });
  /** The files the lesson draws lines of: its own, every pinned excerpt's and every test it cites, once each. */
  const lessonFiles = [...new Set([course.lesson.file, ...Object.values(course.lesson.code).flatMap((/** @type {any} */ s) => (s.kind === 'pinned' ? [s.path] : [])), ...tests])];
  const lessonSources = Object.fromEntries(lessonFiles.map((p) => [p, drawn(/** @type {RetainedSource} */ (files.get(p)))]));
  /** Each investigation by its file, with the files it draws lines of: its own and every pinned excerpt's it reveals. */
  const analyses = new Map(course.analyses.map((/** @type {any} */ a) => {
    const pinned = [...new Set(analysisRefs(a))].map((id) => a.code[id] ?? course.lesson.code[id]).flatMap((x) => (x.kind === 'pinned' ? [x.path] : []));
    return [a.file, Object.fromEntries([...new Set([a.file, ...pinned])].map((p) => [p, drawn(/** @type {RetainedSource} */ (files.get(p)))]))];
  }));

  /** Every worked lab by id. */
  const labById = new Map(labs.map((l) => [l.id, l]));
  /** The Spring files each worked lab draws lines of, by path: its repository excerpts', each once, drawn only when their bytes matched. */
  const labSources = new Map(labs.map((l) => [l.id, Object.fromEntries([...new Set(Object.values(l.code).flatMap((/** @type {any} */ x) => (x.kind === 'repository-source' ? [x.path] : [])))].map((p) => [p, drawn(/** @type {RetainedSource} */ (files.get(p)))]))]));
  /** The tabs of a worked lab, as the lesson route names them. */
  const labTabs = new Set(['explore', ...LESSON_TABS]);
  /**
   * The worked lab and tab a reader was opened from (?from=lab:<id>:<tab>), kept only for a declared lab and a tab it has.
   * @param {unknown} from @returns {{id: string, tab: string} | undefined}
   */
  const fromLab = (from) => {
    if (typeof from !== 'string' || !from.startsWith('lab:')) return undefined;
    const [, id, tab] = from.split(':');
    return labById.has(id) && labTabs.has(tab) ? { id, tab } : undefined;
  };

  /** The diagram each module of a course places, in module order. @param {any} c */
  const moduleFigures = (c) => c.modules.filter((/** @type {any} */ m) => m.diagram).map((/** @type {any} */ m) => ({ module: m.id, diagram: m.diagram }));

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
      case 'learning-course': {
        const shown = courses.get(route.course);
        return shown ? show('learning-course', shown.title, { course: shown.id, figures: moduleFigures(shown) }) : notFound(req, res, url);
      }
      case 'learning-reference': {
        const reference = references.references.get(route.reference);
        if (!reference) return notFound(req, res, url);
        // Back to the course it was opened from (?from=course:<id>), when that is a declared course; else to the catalog.
        const from = typeof q.from === 'string' && q.from.startsWith('course:') ? q.from.slice('course:'.length) : undefined;
        const lab = fromLab(q.from);
        return show('learning-reference', reference.title, { reference: reference.id, ...(from && courses.has(from) ? { from } : {}), ...(lab ? { lab } : {}) });
      }
      case 'learning-case-study':
        return route.study === caseStudy.id ? show('learning-case-study', caseStudy.title, { study: caseStudy.id }) : notFound(req, res, url);
      case 'learning-flow': {
        // A teaching diagram's figure on a page of its own (designs/infographic-layer): any diagram the studio declares, in every layout; its
        // figure's state is the address's, each member checked against the layout's own data where it is drawn. The flows it offers and the edges
        // in focus are kept only where they are the diagram's own (and a list with none of them is ignored, like an invalid value).
        const list = layoutsOf(route.diagram), diagram = /** @type {any} */ (diagrams.get(route.diagram));
        if (!diagram) return notFound(req, res, url);
        const own = {
          flows: diagram.steps.flows.map((/** @type {{id: string}} */ f) => f.id),
          focus: diagram.spec.edges.map((/** @type {{id: string}} */ e) => e.id),
        };
        /** @param {'flows' | 'focus'} k @returns {string} */
        const kept = (k) => (typeof q[k] === 'string' ? [...new Set(/** @type {string} */ (q[k]).split(','))].filter((id) => own[k].includes(id)).join(',') : '');
        const placed = Object.fromEntries(FIGURE_PLACEMENT.map((k) => [k, kept(/** @type {'flows' | 'focus'} */ (k))]).filter(([, ids]) => ids));
        const state = { ...Object.fromEntries(FIGURE_STATE.filter((k) => typeof q[k] === 'string').map((k) => [k, q[k]])), ...placed };
        const offered = placed.flows ? placed.flows.split(',') : own.flows;
        if (typeof state.trace === 'string' && !offered.includes(state.trace)) delete state.trace;
        const W = infographicLayer.words;
        const description = W.studioFlow.replace('{n}', String(list.length)).replace('{layouts}', list.map((x) => x.label).join(', '));
        return renderPage(req, res, url, viewer, 'learning-flow', { title: diagram.title, description }, { ...ctx.base, project: ctx.project, diagram: route.diagram, state });
      }
      case 'learning-source': {
        const file = route.course === course.id ? byName.get(route.name) : undefined;
        if (!file) return notFound(req, res, url);
        // Back to the activity the file was opened from; without one, to where the course cites it.
        const from = typeof q.from === 'string' && SOURCE_FROM.has(q.from) ? q.from : file.path === course.lesson.file ? 'explore' : tests.has(file.path) ? 'check' : 'course';
        const lab = fromLab(q.from);
        return show('learning-source', file.name, { course: course.id, file: drawn(file), from, ...(lab ? { lab } : {}) });
      }
      case 'learning-analysis': {
        const file = route.course === course.id ? byName.get(route.name) : undefined;
        const drawnFiles = file && analyses.get(file.path);
        if (!file || !drawnFiles) return notFound(req, res, url);
        return show('learning-analysis', copy.pages['learning-analysis'].title, { course: course.id, file: drawn(file), sources: drawnFiles });
      }
      case 'learning-lesson': {
        // A module's lesson and its laboratory are lessons of the module's course, at the addresses the module declares.
        const taught = addressed.get(`${route.course}/${route.lesson}`);
        if (taught) {
          const title = taught.page === 'module' ? taught.module.title : sectionOf(taught.module, 'laboratory').title;
          return show(taught.page === 'module' ? 'learning-module' : 'learning-laboratory', title, { course: taught.module.course, module: taught.module.module });
        }
        // A worked lab is a lesson of the course that owns it, and of no other course.
        const lab = labById.get(route.lesson);
        if (lab) {
          if (lab.course !== route.course) return notFound(req, res, url);
          const tab = typeof q.tab === 'string' && LESSON_TABS.includes(q.tab) ? q.tab : 'explore';
          const mode = tab === 'predict' && q.mode === 'assessment' ? 'assessment' : 'practice';
          const choice = tab === 'predict' ? choiceOf(lab.predict, q.answer) : undefined;
          return show('learning-worked-lab', lab.title, { course: lab.course, lab: lab.id, tab, mode, sources: labSources.get(lab.id), ...(tab === 'explore' && lab.diagram ? { figure: { diagram: lab.diagram } } : {}), ...(choice === undefined ? {} : { answered: { choice } }) });
        }
        if (route.course !== course.id || route.lesson !== course.lesson.id) return notFound(req, res, url);
        const tab = typeof q.tab === 'string' && LESSON_TABS.includes(q.tab) ? q.tab : 'explore';
        const exercise = tab === 'predict' ? course.lesson.predict : tab === 'check' ? course.lesson.check : null;
        const choice = exercise ? choiceOf(exercise, q.answer) : undefined;
        return show('learning-lesson', course.lesson.title, { course: course.id, lesson: course.lesson.id, tab, sources: lessonSources, ...(tab === 'explore' && course.lesson.diagram ? { figure: { diagram: course.lesson.diagram.id, flows: course.lesson.diagram.flows } } : {}), ...(choice === undefined ? {} : { answered: { choice } }) });
      }
      case 'learning-cases': {
        const answered = catalog.clinic.cases.find((/** @type {any} */ c) => c.id === q.case);
        const choice = answered ? choiceOf(answered.exercise, q.answer) : undefined;
        return show('learning-cases', catalog.clinic.title, choice === undefined ? {} : { answered: { case: answered.id, choice } });
      }
      case 'learning-lab':
        return route.lab === catalog.lab.id ? show('learning-lab', catalog.lab.title, { lab: route.lab, ...(catalog.lab.diagram ? { figure: { diagram: catalog.lab.diagram } } : {}) }) : notFound(req, res, url);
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

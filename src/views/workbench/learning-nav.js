// @ts-check
/**
 * The Learning Studio in the workbench's frame (designs/learning-studio): its entries in the sidebar, under the project
 * that hosts it and above that project's conversations; its group in the command palette, after the workbench's own;
 * and the card on that project's page. Every word is content/workbench-learning's or the catalog's
 * (content/workbench-learning-catalog). The studio's pages are ./learning.js; this module is the shell's (./shell.js)
 * and the project page's, so it imports neither.
 */
import { html, raw } from '../../lib/html.js';
import { learningCopy, learningCatalog, learningReferences, learningCaseStudy, learningLabs } from '../../content/workbench.js';
import { loadData } from '../../lib/data.js';
import { learningWorkspacePlacements } from '../../policy/workspace.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { fill } from './copy.js';

/** @type {any} */
const C = learningCopy;
/** @type {any} */
const K = learningCatalog;
/** The contracted Scene Builder copy used throughout the Studio. @type {any} */
export const sceneBuilderCopy = loadData('content/workbench-learning-scene-builder.json');

/**
 * A reference's name wherever it is listed (content/workbench-learning-references): its title, after its product when the
 * title does not name it ("Terraform: Tests"). The palette and the studio's pages share it.
 * @param {string} id
 */
export function referenceLabel(id) {
  const r = /** @type {any} */ (learningReferences.references.get(id));
  return r.title.toLowerCase().includes(r.product.toLowerCase()) ? r.title : `${r.product}: ${r.title}`;
}

/** The project that hosts the studio (content/workbench-learning project). @type {string} */
export const learningProject = C.project;

/**
 * An entry's key: the page's own (a course of lesson briefs is course:<id>); course is the interactive course, the
 * location of its lesson, its source reader and Analyze code.
 * @typedef {'catalog'|'path'|'course'|`course:${string}`|'cases'|'lab'|'review'|'scene-builder'|`workspace:${string}`} Entry
 */

/** The one interactive-lesson course (its lesson is in the palette; its entry is the course's location pages'). @type {any} */
export const interactiveCourse = K.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson');

/**
 * The studio's entries in the sidebar's order: each its title, glyph and page. The path and every course sit inside
 * the catalog (inCatalog); the practice entries follow. The glyphs are none a rail destination or a network tab uses,
 * so a glyph keeps meaning one place. A course's title is its sidebar name; its full title is the palette's.
 * @param {string} id the hosting project
 * @returns {{entry: Entry, title: string, full: string, icon: string, href: string, inCatalog: boolean}[]}
 */
export const studioEntries = (id) => [
  { entry: 'catalog', title: C.nav.catalog, full: C.nav.catalog, icon: 'catalog', href: paths.learning(id), inCatalog: false },
  { entry: 'path', title: K.path.title, full: K.path.title, icon: 'stages', href: paths.learningPath(id, K.path.id), inCatalog: true },
  ...K.courses.map((/** @type {any} */ c) => ({ entry: c === interactiveCourse ? 'course' : `course:${c.id}`, title: c.navTitle, full: c.title, icon: c.icon, href: paths.learningCourse(id, c.id), inCatalog: true })),
  { entry: 'cases', title: K.clinic.title, full: K.clinic.title, icon: 'advisory', href: paths.learningCases(id), inCatalog: false },
  { entry: 'lab', title: K.lab.title, full: K.lab.title, icon: 'release', href: paths.learningLab(id, K.lab.id), inCatalog: false },
  { entry: 'review', title: K.review.title, full: K.review.title, icon: 'checklist', href: paths.learningReview(id, K.review.id), inCatalog: false },
  { entry: 'scene-builder', title: sceneBuilderCopy.title, full: sceneBuilderCopy.title, icon: 'cube', href: paths.learningSceneBuilder(id), inCatalog: false },
  ...workspacesFor(id).map((p) => ({ entry: /** @type {`workspace:${string}`} */ (`workspace:${p.route}`), title: p.title, full: p.title, icon: p.icon, href: paths.learningWorkspace(id, p.route), inCatalog: false })),
];

/** Workspaces the published navigation places in this project. @param {string} id */
export const workspacesFor = (id) => [...learningWorkspacePlacements.values()].filter((p) => p.placement.project === id);

/** The hosting project's fold says what it holds. @param {string} name */
export const studioFoldLabel = (name) => fill(C.nav.fold, { project: name });

/**
 * The studio's entries in the hosting project's row, above its conversations: the catalog, then the path and every course
 * inside it, then the practice entries. The page's own entry is current, and the entry a page sits inside (the course,
 * on its lesson; the catalog, on a reference) is its location.
 * @param {string} id @param {{kind: string, id?: string, entry?: string, inside?: boolean}} where
 */
export function studioRows(id, where) {
  const here = where.kind === 'project' && where.id === id ? where : null;
  /** @param {ReturnType<typeof studioEntries>[number]} e */
  const row = (e) => {
    const current = here?.entry === e.entry ? raw(here.inside ? ' aria-current="location"' : ' aria-current="page"') : '';
    return html`<a class="wb-ls-side-row" href="${e.href}"${current}>${icon(e.icon, 'wb-i-xs')}<span>${e.title}</span></a>`;
  };
  const entries = studioEntries(id);
  return html`<nav class="wb-ls-side" aria-label="${C.nav.label}">${row(entries[0])}<div class="wb-ls-side-group" role="group" aria-label="${C.nav.catalog}">${entries.filter((e) => e.inCatalog).map(row)}</div>${entries.slice(1).filter((e) => !e.inCatalog).map(row)}</nav>`;
}

/**
 * The palette's Learning Studio group: every entry (each course by its full title), the interactive lesson, every worked lab, the case study and every reference, when this viewer sees the hosting
 * project (so its roles carry over). The palette draws it after the workbench's own groups.
 * @param {any} d @param {(href: string, ic: string, label: string, hint?: string, cls?: string) => unknown} item
 * @param {(label: string, items: unknown[]) => unknown} group
 */
export function learningPalette(d, item, group) {
  const p = d.nav.projects.find((/** @type {any} */ x) => x.id === learningProject);
  if (!p) return '';
  const { lesson } = interactiveCourse;
  return group(C.nav.label, [
    ...studioEntries(p.id).map((e) => item(e.href, e.icon, e.full, C.nav.label)),
    item(paths.learningLesson(p.id, interactiveCourse.id, lesson.id), 'inspect', fill(C.nav.lesson, { lesson: lesson.id, title: lesson.title }), interactiveCourse.title),
    // Every worked lab, in the order of their numbers, under the course that owns it.
    ...learningLabs.map((/** @type {any} */ lab) => item(paths.learningLesson(p.id, lab.course, lab.id), 'inspect', fill(C.nav.lab, { nn: lab.number, title: lab.title }), K.courses.find((/** @type {any} */ c) => c.id === lab.course).title)),
    // The shared case study: in the palette and on the catalog's and the courses' cards, never in the sidebar.
    item(paths.learningCaseStudy(p.id, learningCaseStudy.id), 'ledger', C.nav.caseStudy, C.nav.label),
    // Every reference opens in the studio's reader, as the design's palette lists them.
    ...[...learningReferences.references.keys()].map((r) => item(paths.learningReference(p.id, r), 'basis', referenceLabel(r), C.kickers.reference)),
  ]);
}

/**
 * The hosting project's page: its Learning section, a card to the catalog, before its conversations.
 * @param {{id: string, color: string}} p
 */
export function projectLearning(p) {
  if (p.id !== learningProject) return '';
  return html`<div class="wb-section-h"><h2>${C.nav.section}</h2><span class="wb-muted wb-hide-phone">${C.nav.sectionNote}</span></div>
    <div class="wb-proj-cards"><a class="wb-proj-card wb-pc-${p.color}" href="${paths.learning(p.id)}"><span class="wb-pc-ico">${icon('catalog')}</span><div><b>${C.nav.catalog}</b><span>${C.nav.card}</span></div>${icon('arrow-right', 'wb-i-sm')}</a></div>`;
}

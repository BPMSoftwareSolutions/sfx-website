// @ts-check
/**
 * The Learning Studio in the workbench's frame (designs/learning-studio): its entries in the sidebar, under the project
 * that hosts it and above that project's conversations; its group in the command palette, after the workbench's own;
 * and the card on that project's page. Every word is content/workbench-learning's or the catalog's
 * (content/workbench-learning-catalog). The studio's pages are ./learning.js; this module is the shell's (./shell.js)
 * and the project page's, so it imports neither.
 */
import { html, raw } from '../../lib/html.js';
import { learningCopy, learningCatalog } from '../../content/workbench.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { fill } from './copy.js';

/** @type {any} */
const C = learningCopy;
/** @type {any} */
const K = learningCatalog;

/** The project that hosts the studio (content/workbench-learning project). @type {string} */
export const learningProject = C.project;

/** @typedef {'catalog'|'path'|'course'|'cases'|'lab'|'review'} Entry */

/**
 * The studio's entries in the sidebar's order: each its title, glyph and page. The glyphs are none a rail destination
 * or a network tab uses, so a glyph keeps meaning one place.
 * @param {string} id the hosting project
 * @returns {{entry: Entry, title: string, icon: string, href: string}[]}
 */
export const studioEntries = (id) => [
  { entry: 'catalog', title: C.nav.catalog, icon: 'catalog', href: paths.learning(id) },
  { entry: 'path', title: K.path.title, icon: 'stages', href: paths.learningPath(id, K.path.id) },
  { entry: 'course', title: K.course.title, icon: 'learning', href: paths.learningCourse(id, K.course.id) },
  { entry: 'cases', title: K.clinic.title, icon: 'advisory', href: paths.learningCases(id) },
  { entry: 'lab', title: K.lab.title, icon: 'release', href: paths.learningLab(id, K.lab.id) },
  { entry: 'review', title: K.review.title, icon: 'checklist', href: paths.learningReview(id, K.review.id) },
];

/** The hosting project's fold says what it holds. @param {string} name */
export const studioFoldLabel = (name) => fill(C.nav.fold, { project: name });

/**
 * The studio's entries in the hosting project's row, above its conversations: the page's own entry is current, and
 * the entry a page sits inside (the course, on its lesson) is its location.
 * @param {string} id @param {{kind: string, id?: string, entry?: string, inside?: boolean}} where
 */
export function studioRows(id, where) {
  const here = where.kind === 'project' && where.id === id ? where : null;
  return html`<nav class="wb-ls-side" aria-label="${C.nav.label}">${studioEntries(id).map((e) => {
    const current = here?.entry === e.entry ? raw(here.inside ? ' aria-current="location"' : ' aria-current="page"') : '';
    return html`<a class="wb-ls-side-row" href="${e.href}"${current}>${icon(e.icon, 'wb-i-xs')}<span>${e.title}</span></a>`;
  })}</nav>`;
}

/**
 * The palette's Learning Studio group: every entry and the interactive lesson, when this viewer sees the hosting
 * project (so its roles carry over). The palette draws it after the workbench's own groups.
 * @param {any} d @param {(href: string, ic: string, label: string, hint?: string, cls?: string) => unknown} item
 * @param {(label: string, items: unknown[]) => unknown} group
 */
export function learningPalette(d, item, group) {
  const p = d.nav.projects.find((/** @type {any} */ x) => x.id === learningProject);
  if (!p) return '';
  const { lesson } = K.course;
  return group(C.nav.label, [
    ...studioEntries(p.id).map((e) => item(e.href, e.icon, e.title, C.nav.label)),
    item(paths.learningLesson(p.id, K.course.id, lesson.id), 'inspect', fill(C.nav.lesson, { lesson: lesson.id, title: lesson.title }), K.course.title),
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

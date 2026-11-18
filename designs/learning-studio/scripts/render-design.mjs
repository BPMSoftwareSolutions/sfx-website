import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';

import { html, raw } from '../../../src/lib/html.js';
import { crumb, pageTitle, paths, workbenchPage } from '../../../src/views/workbench/shell.js';
import { icon } from '../../../src/views/workbench/icons.js';
import renderProjects from '../../../src/views/pages/workbench-projects.js';
import renderProject from '../../../src/views/pages/workbench-project.js';
import { destination, isLessonTab, lesson, lessonTabs, paletteEntries, screens, screenViews, studioNavigation } from './screens.mjs';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const website = resolve(design, '../..');
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));

const ajv = new Ajv({ allErrors: true });
ajv.addFormat('date', {
  type: 'string',
  validate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  },
});
ajv.addFormat('uri', {
  type: 'string',
  validate: (value) => /^\w[\w+.-]*:[^\s]*$/.test(value) && URL.canParse(value),
});

async function checked(value, schemaFile) {
  const validate = ajv.compile(await json(schemaFile));
  if (!validate(value)) throw new Error(schemaFile + '\n' + ajv.errorsText(validate.errors));
  return value;
}

async function importDesign(name) {
  return checked(await json(join(design, name + '.json')),
    join(design, 'contracts', name + '.draft.schema.json'));
}

const [path, course, incidents, projectData, assignmentText, caseSourcesText, activities] = await Promise.all([
  importDesign('principal-path'),
  importDesign('course-outline'),
  importDesign('incident-cases'),
  json(join(website, 'src/content/workbench-projects.json')),
  readFile(join(design, 'PRINCIPAL-CAPSTONE.md'), 'utf8'),
  readFile(join(design, 'RELIABILITY-CASES.md'), 'utf8'),
  json(join(design, 'activities.json')).then((value) =>
    checked(value, join(design, 'contracts/studio-activities.draft.schema.json'))),
]);
const assignment = assignmentText.split(/\r?\n## Submit exactly these seven products\r?\n/)[1]
  ?.split(/\r?\n## /)[0]
  .split(/\r?\n/)
  .map((line) => line.match(/^\d+\. \*\*(.+?):\*\* (.+)$/))
  .filter(Boolean)
  .map(([, title, description]) => [title, description]);
if (assignment?.length !== 7) throw new Error('The capstone brief should declare seven required artifacts.');
const sourceLabels = new Map(Array.from(caseSourcesText.matchAll(/^- (.+?): (https:\/\/\S+)$/gm),
  ([, label, url]) => [url, label]));
if (activities.sourceRevision !== course.source.revision) {
  throw new Error('The retained lesson excerpt must use the pinned course revision.');
}
const websiteRevision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: website, encoding: 'utf8' }).trim();

const project = { id: 'learning-studio', name: 'Learning Studio', color: 'indigo', count: 0, conversations: [] };
const projectPath = paths.project(project.id);
const studioPath = projectPath + '/learning';
const lessonRoute = studioPath + '/courses/' + course.id + '/lessons/04.2';
// A lesson's activities are tabs of one page, selected as the run page selects its tabs: ?tab=, Explore by default.
const tabRoute = (screen) => {
  const tab = lessonTabs.find((item) => item.screen === screen);
  return tab.id === lessonTabs[0].id ? lessonRoute : lessonRoute + '?tab=' + tab.id;
};
const studioRoutes = {
  catalog: studioPath,
  path: studioPath + '/paths/' + path.id,
  course: studioPath + '/courses/' + course.id,
  ...Object.fromEntries(lessonTabs.map(({ screen }) => [screen, tabRoute(screen)])),
  incident: studioPath + '/cases',
  modernize: studioPath + '/labs/bounded-read',
  review: studioPath + '/reviews/principal-capstone',
};
const view = await checked({
  status: 'DRAFT_NOT_ADMITTED',
  project: { id: project.id, route: projectPath },
  navigation: studioNavigation,
  lessonTabs: lessonTabs.map(({ id }) => id),
  screens: screens.map(({ id, file, title }) => ({ id, file, title, route: studioRoutes[id] })),
  source: { websiteRevision, sourceRevision: course.source.revision },
}, join(design, 'contracts/studio-view.draft.schema.json'));

// Routes the preview can open as files. A tab's route differs from the lesson's only by its query, so a link to the
// lesson's route opens its first tab; tabs link to one another by file.
const local = new Map([
  [paths.projects(), 'projects.html'],
  [projectPath, 'project.html'],
  ...view.screens.filter(({ route }) => !route.includes('?')).map(({ route, file }) => [route, file]),
]);

const data = {
  project,
  nav: {
    projects: [
      ...projectData.projects.filter((item) => !item.roles).map((item) => ({ ...item, count: 0, conversations: [] })),
      project,
    ],
    pinned: [], groups: [], archivedCount: 0,
  },
  network: { state: 'unknown' },
  composer: { maxChars: 4000 },
  run: { canRun: false, reason: 'disabled' },
  conversations: [],
};

const ctx = (route) => ({
  path: route, origin: 'http://localhost',
  asset: (asset) => asset.endsWith('/learning-studio.css') || asset.endsWith('/learning-studio.js')
    ? asset.split('/').at(-1)
    : '../../public' + asset,
  data,
  viewer: { kind: 'identity', name: 'Preview account', roles: ['workbench'] },
});

const views = screenViews({ html, raw, icon, path, course, cases: incidents.cases, assignment, sourceLabels, activities });
// Not part of the design: the way back to the review page, after the OV3 pill on every page, hidden on phones.
const previewPill = html`<a class="wb-pill wb-pill-quiet ls-preview-link" href="index.html" data-design="preview">Design preview</a>`;

function replaceSlot(markup, slot, replacement) {
  const updated = markup.replace(slot, replacement);
  if (markup === updated) throw new Error('Workbench preview slot is missing: ' + slot);
  return updated;
}

function decorateShell(markup, current) {
  // These slots belong to the proposed Workbench extension. Keep the shell, project row and palette renderer in the website.
  const sidebar = html`<nav class="ls-side-tree" aria-label="Learning Studio">
    ${studioNavigation.map((id) => {
      const item = destination(id);
      const active = id === current || (id === 'course' && isLessonTab(current));
      return html`<a class="wb-side-row" href="${item.file}"${active && raw(id === current ? ' aria-current="page"' : ' aria-current="location"')}>${icon(item.icon, 'wb-i-xs')}<span>${item.title}</span></a>`;
    })}
  </nav>`;
  markup = replaceSlot(markup, /(data-wb-drop="learning-studio">[\s\S]*?<div class="wb-proj-list">)/,
    (_, slot) => slot + sidebar);
  // The project's fold holds its learning entries as well as its conversations, and says so.
  markup = replaceSlot(markup, 'aria-label="Show the conversations in Learning Studio"', 'aria-label="Show the learning and conversations in Learning Studio"');
  // After the Workbench's Actions and Go to, as shell.js places the operations entries: New objective stays first.
  const shortcuts = html`<div class="wb-pal-grp" role="group" aria-label="Learning Studio">
    <p class="wb-pal-group" aria-hidden="true">Learning Studio</p>
    ${paletteEntries.map(destination).map(({ id, title, file, icon: glyph, palette = [title, 'Learning Studio'] }) => html`<a class="wb-pal-item" href="${file}" role="option" id="ls-pal-${id}" tabindex="-1" aria-selected="false" data-wb-pal="${(palette.join(' ') + ' Learning Studio').toLowerCase()}">${icon(glyph, 'wb-i-sm')}<span class="wb-pal-t">${palette[0]}</span><span class="wb-pal-hint">${palette[1]}</span></a>`)}
  </div>`;
  markup = replaceSlot(markup, '<div class="wb-pal-grp" role="group" aria-label="Projects">', shortcuts + '<div class="wb-pal-grp" role="group" aria-label="Projects">');
  return markup;
}

function localize(markup) {
  return markup
    .replaceAll(/href="(\/[^"#?]*)([^"]*)"/g, (_, route, suffix) => {
      if (['/favicon.ico', '/apple-touch-icon.png', '/site.webmanifest'].includes(route)) return 'href="../../public' + route + '"';
      const target = local.get(route);
      return 'href="' + (target ? target + suffix : 'outside.html') + '"';
    });
}

function frame(id, title, glyph) {
  const isStudio = Boolean(destination(id));
  const tab = isLessonTab(id);
  const route = studioRoutes[id] ?? '/designs/learning-studio/' + id;
  // The breadcrumb follows the route and ends at the page: Projects, the project, its catalog, the course; a lesson's
  // tabs share the lesson's breadcrumb, as the network's section tabs share the network's.
  const catalog = destination('catalog');
  const top = isStudio
    ? html`${crumb(paths.projects(), 'folders', 'Projects')}${crumb(projectPath, 'folder', project.name)}
      ${id !== 'catalog' && crumb(studioRoutes.catalog, catalog.icon, catalog.title)}
      ${tab && crumb(studioRoutes.course, destination('course').icon, destination('course').title)}
      ${tab ? pageTitle(lesson.icon, lesson.title) : pageTitle(glyph, title)}`
    : pageTitle(glyph, title);

  return workbenchPage(ctx(route), {
    // The Workbench's title pattern: the page, its project, the Workbench.
    title: isStudio ? `${title} · ${project.name} · Workbench` : title,
    where: isStudio ? { kind: 'project', id: project.id } : { kind: 'projects' },
    top,
    topEnd: previewPill,
    body: html`<div class="wb-page ls-page" data-studio-screen="${id}">${views[id]()}</div>`,
    // The section tab bar's look (workbench-machinery.css), as the network pages load it.
    styles: ['/css/workbench-machinery.css', '/css/learning-studio.css'],
    scripts: ['/js/learning-studio.js'],
  }).toString();
}

const pages = new Map([
  ['outside.html', frame('outside', 'Outside this preview', 'home')],
  ...screens.map(({ id, title, icon: glyph, file }) => [file, frame(id, title, glyph)]),
]);

function styleExistingPage(markup) {
  markup = replaceSlot(markup, '</head>', '<link rel="stylesheet" href="learning-studio.css"></head>');
  // After the OV3 pill, where the studio's own pages place it (their topEnd).
  return replaceSlot(markup, /(<a class="wb-net-pill[^"]*"[\s\S]*?<\/a>)/, (_, pill) => pill + previewPill);
}

const projectsPage = styleExistingPage(renderProjects(ctx(paths.projects())).toString());
pages.set('projects.html', projectsPage);

// The project keeps its page; its learning entry is a card, as the Projects page links each project.
const projectEntry = html`<section class="ls-project-entry" aria-labelledby="ls-project-entry">
  <div class="wb-section-h"><h2 id="ls-project-entry">Learning</h2><span class="wb-muted">Paths, courses and practice</span></div>
  <div class="wb-proj-cards"><a class="wb-proj-card wb-pc-indigo" href="workbench.html"><span class="wb-pc-ico">${icon('folders')}</span><div><b>Learning catalog</b><span>The principal engineering path, Spring Bootcamp and practice labs.</span></div>${icon('arrow-right', 'wb-i-sm')}</a></div>
</section>`;
let projectPage = styleExistingPage(renderProject(ctx(projectPath)).toString());
projectPage = replaceSlot(projectPage, '<div class="wb-section-h"><h2>Conversations</h2>', projectEntry + '<div class="wb-section-h"><h2>Conversations</h2>');
// Keep the actual composer visible in the design. Remove its submit path in the offline sample.
projectPage = replaceSlot(projectPage, /<form class="wb-composer"[^>]*>([\s\S]*?)<\/form>/,
  (_, body) => '<div class="wb-composer">' + body.replace('<button class="wb-send" type="submit"', '<button class="wb-send" type="button" disabled') + '</div>');
pages.set('project.html', projectPage);

await Promise.all([
  writeFile(join(design, 'studio-view.json'), JSON.stringify(view, null, 2) + '\n'),
  ...[...pages].map(([name, markup]) => {
    const id = screens.find(({ file }) => file === name)?.id;
    const document = localize(decorateShell(markup, id));
    return writeFile(join(design, name), document.replace('<!DOCTYPE html>',
      '<!DOCTYPE html>\n<!-- Generated by scripts/render-design.mjs. -->'));
  }),
]);

console.log(join(design, 'index.html'));

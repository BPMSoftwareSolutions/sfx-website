import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';

import { html, raw } from '../../../src/lib/html.js';
import { crumb, pageTitle, paths, workbenchPage } from '../../../src/views/workbench/shell.js';
import { icon } from '../../../src/views/workbench/icons.js';
import { learningProject } from '../../../src/views/workbench/learning-nav.js';
import renderProjects from '../../../src/views/pages/workbench-projects.js';
import renderProject from '../../../src/views/pages/workbench-project.js';
import { destination, isLessonTab, lesson, lessonTabs, screens, screenViews, studioNavigation } from './screens.mjs';
import { editorExamples, sourcePage, sourceReader } from './source-reader.mjs';
import { lessonCodeReveals } from './lesson-code.mjs';
import { analysisLenses, codeAnalysisPage } from './code-analysis.mjs';
import { codeHints, hintPanel } from './code-hints.mjs';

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

// The resizable panels (panels.json) hold to their contract, which reads the designs' shared panels contract.
ajv.addSchema(await json(join(design, '../circuit-maintenance/contracts/panels.draft.schema.json')));
await checked(await json(join(design, 'panels.json')), join(design, 'contracts/studio-panels.draft.schema.json'));

async function importDesign(name) {
  return checked(await json(join(design, name + '.json')),
    join(design, 'contracts', name + '.draft.schema.json'));
}

const [path, course, incidents, projectData, assignmentText, caseSourcesText, activities, material, readerSettings, lessonCode, analysis, tooltipCopy] = await Promise.all([
  importDesign('principal-path'),
  importDesign('course-outline'),
  importDesign('incident-cases'),
  json(join(website, 'src/content/workbench-projects.json')),
  readFile(join(design, 'PRINCIPAL-CAPSTONE.md'), 'utf8'),
  readFile(join(design, 'RELIABILITY-CASES.md'), 'utf8'),
  json(join(design, 'activities.json')).then((value) =>
    checked(value, join(design, 'contracts/studio-activities.draft.schema.json'))),
  importDesign('studio-material'),
  checked(await json(join(design, 'source-reader.json')), join(design, 'contracts/source-reader.draft.schema.json')),
  importDesign('lesson-code'),
  importDesign('code-analysis'),
  importDesign('code-hints'),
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
const lessonIds = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id)).sort();
const realCaseIds = incidents.cases.filter((item) => item.type !== 'hypothetical-composite').map((item) => item.id).sort();
if (lessonIds.join(',') !== Object.keys(material.investigations).sort().join(',') ||
    realCaseIds.join(',') !== Object.keys(material.practice.cases).sort().join(',')) {
  throw new Error('The investigations and clinic exercises must cover the declared lessons and cases.');
}
const websiteRevision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: website, encoding: 'utf8' }).trim();
const hints = codeHints(tooltipCopy, activities, readerSettings.languages);
const hintScripts = ['/js/code-hints-data.js', '/js/code-hints.js'];
const reader = sourceReader({
  checkout: resolve(process.argv[2] ?? join(website, '../sfx-springboot')),
  course, settings: readerSettings, hints,
  sourcePaths: [
    ...course.modules.flatMap((module) => module.lessons.flatMap((lesson) => lesson.sourcePaths)),
    activities.sourcePath, ...readerSettings.testReferences.map(({ path }) => path),
  ],
});
const analysisDocument = reader.get(analysis.subject.path);
const analysisFile = 'source/' + analysisDocument.name + '.analysis.html';
if (analysisDocument.language.id !== analysis.subject.language ||
    analysis.subject.line > analysisDocument.lines.length ||
    Object.hasOwn(lessonCode.snippets, analysis.example.id)) {
  throw new Error('Analysis source or evidence does not match the declared specimen.');
}

const projects = projectData.projects.filter((item) => !item.roles).map((item) => ({ ...item, count: 0, conversations: [] }));
const project = projects.find((item) => item.id === learningProject);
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
  analysis: {
    file: analysisFile,
    route: studioRoutes.course + '/source/' + analysisDocument.name + '/analysis',
    lenses: analysisLenses.map(([id]) => id),
  },
  source: { websiteRevision, sourceRevision: course.source.revision },
}, join(design, 'contracts/studio-view.draft.schema.json'));

// Routes the preview can open as files. A tab's route differs from the lesson's only by its query, so a link to the
// lesson's route opens its first tab; tabs link to one another by file.
const local = new Map([
  ['/designs/learning-studio', 'index.html'],
  [paths.projects(), 'projects.html'],
  [projectPath, 'project.html'],
  ...view.screens.filter(({ route }) => !route.includes('?')).map(({ route, file }) => [route, file]),
]);

const data = {
  project,
  nav: {
    projects,
    pinned: [], groups: [], archivedCount: 0,
  },
  network: { state: 'unknown' },
  composer: { maxChars: 4000 },
  run: { canRun: false, reason: 'disabled' },
  conversations: [],
};

const ctx = (route, prefix = '') => ({
  path: route, origin: 'http://localhost',
  asset: (asset) => asset === '/css/diagram-reveal.css' ? prefix + '../sidefx-learning-studio-enterprise-v04/scripts/diagram-reveal.css'
    : asset.endsWith('/learning-studio.css') || asset.endsWith('/learning-studio.js') || hintScripts.includes(asset)
    ? prefix + asset.split('/').at(-1)
    : prefix + '../../public' + asset,
  data,
  viewer: { kind: 'identity', name: 'Preview account', roles: ['workbench'] },
});

const revealCode = lessonCodeReveals({ reader, lessonCode, activities, material });
const views = screenViews({
  html, raw, icon, path, course, cases: incidents.cases, assignment, sourceLabels, activities, material, reader, lessonCode, revealCode,
});
// Not part of the design: the way back to the review page, after the OV3 pill on every page, hidden on phones.
const previewPill = html`<a class="wb-pill wb-pill-quiet ls-preview-link" href="/designs/learning-studio" data-design="preview">Design preview</a>`;

function replaceSlot(markup, slot, replacement) {
  const updated = markup.replace(slot, replacement);
  if (markup === updated) throw new Error('Workbench preview slot is missing: ' + slot);
  return updated;
}

function localize(markup, prefix) {
  return markup
    .replaceAll(/href="(\/[^"#?]*)([^"]*)"/g, (_, route, suffix) => {
      if (['/favicon.ico', '/apple-touch-icon.png', '/site.webmanifest'].includes(route)) return 'href="' + prefix + '../../public' + route + '"';
      const target = local.get(route);
      return 'href="' + prefix + (target ? target + suffix : 'outside.html') + '"';
    });
}

function frame(id, title, glyph) {
  const isStudio = Boolean(destination(id));
  const tab = isLessonTab(id);
  const entry = tab ? 'course' : ({ incident: 'cases', modernize: 'lab' }[id] ?? id);
  const route = studioRoutes[id] ?? '/designs/learning-studio/' + id;
  const body = views[id]();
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
    where: isStudio ? { kind: 'project', id: project.id, entry, inside: tab } : { kind: 'projects' },
    top,
    topEnd: previewPill,
    body: html`<div class="wb-page ls-page" data-studio-screen="${id}">${body}${tab && hintPanel}</div>`,
    // The section tab bar's look (workbench-machinery.css), as the network pages load it.
    styles: ['/css/workbench-machinery.css', '/css/learning-studio.css', ...(body.toString().includes('class="dg-figure"') ? ['/css/diagram-reveal.css'] : [])],
    scripts: ['/js/learning-studio.js', ...(tab ? hintScripts : [])],
  }).toString();
}

const pages = new Map([
  ['outside.html', frame('outside', 'Outside this preview', 'home')],
  ...screens.map(({ id, title, icon: glyph, file }) => [file, frame(id, title, glyph)]),
]);

function sourceFrame(name, content, route = studioRoutes.course + '/source/' + name) {
  return workbenchPage(ctx(route, '../'), {
    title: name + ' · ' + project.name + ' · Workbench',
    where: { kind: 'project', id: project.id, entry: 'course', inside: true },
    top: html`${crumb(paths.projects(), 'folders', 'Projects')}${crumb(projectPath, 'folder', project.name)}
      ${crumb(studioRoutes.catalog, 'catalog', 'Learning catalog')}${crumb(studioRoutes.course, 'learning', 'Spring Bootcamp')}
      ${pageTitle('file', name)}`,
    topEnd: previewPill,
    body: html`<div class="wb-page ls-page ls-reader" data-source-reader>${content}${hintPanel}</div>`,
    styles: ['/css/workbench-machinery.css', '/css/learning-studio.css', ...(content.toString().includes('class="dg-figure"') ? ['/css/diagram-reveal.css'] : [])],
    scripts: hintScripts,
  }).toString();
}

for (const document of reader.documents.values()) {
  const link = document === analysisDocument ? analysisFile.split('/').at(-1) : undefined;
  pages.set(document.filename, sourceFrame(document.name, sourcePage(document, reader, activities.sourcePath, link)));
}
pages.set('source/examples.html', sourceFrame('Language examples', editorExamples(reader)));
const { id: exampleId, ...example } = analysis.example;
const revealAnalysisCode = lessonCodeReveals({
  reader, activities, material, lessonCode: { ...lessonCode, snippets: { ...lessonCode.snippets, [exampleId]: example } },
});
pages.set(analysisFile, sourceFrame('Analyze code', codeAnalysisPage({
  document: analysisDocument, analysis, revealCode: revealAnalysisCode,
}), view.analysis.route));

function styleExistingPage(markup) {
  markup = replaceSlot(markup, '</head>', '<link rel="stylesheet" href="learning-studio.css"></head>');
  // After the OV3 pill, where the studio's own pages place it (their topEnd).
  return replaceSlot(markup, /(<a class="wb-net-pill[^"]*"[\s\S]*?<\/a>)/, (_, pill) => pill + previewPill);
}

const projectsPage = styleExistingPage(renderProjects(ctx(paths.projects())).toString());
pages.set('projects.html', projectsPage);

let projectPage = styleExistingPage(renderProject(ctx(projectPath)).toString());
// Keep the actual composer visible in the design. Remove its submit path in the offline sample.
projectPage = replaceSlot(projectPage, /<form class="wb-composer"[^>]*>([\s\S]*?)<\/form>/,
  (_, body) => '<div class="wb-composer">' + body.replace('<button class="wb-send" type="submit"', '<button class="wb-send" type="button" disabled') + '</div>');
pages.set('project.html', projectPage);

await mkdir(join(design, 'source'), { recursive: true });
await Promise.all([
  writeFile(join(design, 'studio-view.json'), JSON.stringify(view, null, 2) + '\n'),
  writeFile(join(design, 'code-hints-data.js'),
    '// Generated by scripts/render-design.mjs.\nglobalThis.learningStudioCodeHints = ' + JSON.stringify(Object.fromEntries(hints.entries), null, 2) + ';\n'),
  ...[...pages].map(([name, markup]) => {
    const prefix = name.startsWith('source/') ? '../' : '';
    // Every page's panels resize by their edge: panels.js puts the shared splitter on them.
    const document = replaceSlot(localize(markup, prefix), '</body>', `<script type="module" src="${prefix}panels.js"></script></body>`);
    return writeFile(join(design, name), document.replace('<!DOCTYPE html>',
      '<!DOCTYPE html>\n<!-- Generated by scripts/render-design.mjs. -->'));
  }),
]);

console.log(join(design, 'index.html'));

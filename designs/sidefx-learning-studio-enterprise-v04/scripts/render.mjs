// Renders the enterprise curriculum expansion's clickable prototype in the Workbench's own shell
// (src/views/workbench/shell.js), stylesheets (public/css) and source classifier (src/lib/source-syntax.js), and the
// design review page (../index.html). Pages the expansion leaves as they are (Projects, the project page, Spring
// Bootcamp's course page, the incident clinic, the modernization lab, the capstone review) are the app's own page
// modules, drawn here only so the expanded navigation is visible on them.
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/render.mjs [--draft]
//
// The build holds (stops) when a handoff file's bytes differ from MANIFEST.json, when authored data breaks its draft
// contract, or when a pinned excerpt falls outside its file at the Spring revision. --draft renders with whatever
// authored data exists, for work in progress.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { html, raw, cx } from '../../../src/lib/html.js';
import { crumb, pageTitle, paths, workbenchPage } from '../../../src/views/workbench/shell.js';
import { icon } from '../../../src/views/workbench/icons.js';
import { ui, fill } from '../../../src/views/workbench/copy.js';
import { learningProject } from '../../../src/views/workbench/learning-nav.js';
import { learningCopy, learningCatalog } from '../../../src/content/workbench.js';
import { sourceLanguage, languageById } from '../../../src/policy/learning-source.js';
import { compileGrammar } from '../../../src/lib/source-syntax.js';
import { coursePage as appCoursePage, casesPage, labPage as appLabPage, reviewPage } from '../../../src/views/workbench/learning.js';
import renderProjects from '../../../src/views/pages/workbench-projects.js';
import renderProject from '../../../src/views/pages/workbench-project.js';
import { checkManifest, curriculum, design, makeAjv, officialSources, springFile, springRevision, website } from './validate-data.mjs';
import { diagramFont, diagramFor, diagramReveal, placements as diagramPlacements } from './diagram-reveal.mjs';

const draft = process.argv.includes('--draft');
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const out = join(design, 'screens');
/** @type {any} */ const C = learningCopy;
/** @type {any} */ const K = learningCatalog;
/** The interactive-lesson course (Spring Bootcamp), the first of the catalog's courses. */
const SPRING_COURSE = K.courses.find((c) => c.maturity === 'interactive-lesson');

/* ------------------------------------------------------------------ hold, load and check */

const { manifest, problems: held } = await checkManifest();
if (held.length) throw new Error('Held: the handoff package changed since MANIFEST.json.\n' + held.join('\n'));

const ajv = makeAjv();
const compiled = new Map();
async function checked(value, schema, where) {
  if (!compiled.has(schema)) compiled.set(schema, ajv.compile(await json(join(design, 'contracts', schema))));
  const validate = compiled.get(schema);
  if (!validate(value)) throw new Error(where + '\n' + ajv.errorsText(validate.errors, { separator: '\n' }));
  return value;
}
async function authored(file, schema, fallback) {
  const path = join(design, file);
  if (!existsSync(path)) {
    if (!draft) throw new Error(`${file} is missing (use --draft to render without it)`);
    console.warn(`draft: ${file} missing, using a placeholder`);
    return fallback;
  }
  return checked(await json(path), schema, file);
}

/** @type {any} */ const X = await json(join(design, 'data/copy.json'));
/** @type {any} */ const CUR = await curriculum();
const courses = CUR.paths;
const briefs = new Map(courses.flatMap((c) => c.modules.flatMap((m) => m.lessons.map((l) => [l.id, { ...l, module: m, course: c }]))));
const indexed = await officialSources();

/** @type {any} */ const overlay = await authored('data/courses.json', 'course-overlay.draft.schema.json', {
  courses: Object.fromEntries(courses.map((c, i) => [c.id, { navTitle: c.title.slice(0, 26), icon: ['cloud', 'shield', 'gauge', 'contract', 'braces'][i], card: c.audience, lede: c.audience, outcome: '—', labs: [], sharedLabs: [] }])),
  planned: [], superseded: [],
});
/** @type {any} */ const referenceData = await authored('data/references.json', 'references.draft.schema.json', {
  checked: '2026-11-18', references: Object.fromEntries([...indexed.keys()].map((id) => [id, { title: id, publisher: '—', form: 'provider-documentation', summary: '—' }])),
});
/** @type {any} */ const caseStudy = await authored('data/case-study.json', 'case-study.draft.schema.json', null);

const labDir = join(design, 'data/labs');
/** @type {Map<string, any>} */
const labs = new Map();
for (const f of existsSync(labDir) ? (await readdir(labDir)).filter((x) => x.endsWith('.json')).sort() : []) {
  labs.set(f.replace(/\.json$/, ''), await checked(await json(join(labDir, f)), 'lab-lesson.draft.schema.json', 'data/labs/' + f));
}
if (!draft && labs.size !== 5) throw new Error(`expected five worked labs, found ${labs.size}`);
const labList = [...labs.values()].sort((a, b) => a.number.localeCompare(b.number));
// A lab is drawn only under a course that lists it (its owner, or by reference).
for (const lab of labList) {
  const o = overlay.courses[lab.course];
  if (!draft && !o.labs.includes(lab.id)) throw new Error(`lab ${lab.id} is not listed by its course ${lab.course}`);
}

/** References: the index's address and limits by id, the reader's own words from data/references.json. */
const references = new Map([...indexed].map(([id, row]) => [id, { ...row, ...referenceData.references[id] }]));
/** A reference's name where it is listed: its title, after its product when the title doesn't name it ("Terraform: Tests"). */
const refLabel = (r) => (!r.product || r.title.toLowerCase().includes(r.product.toLowerCase()) ? r.title : `${r.product}: ${r.title}`);
/** A reference's short name for the breadcrumb: an RFC by its number, a long title cut at its first clause. */
const refCrumb = (r) => { const label = refLabel(r); const rfc = /^RFC \d+/.exec(label); return rfc ? rfc[0] : label.length <= 28 ? label : label.split(/ incorporating|: | — /)[0].slice(0, 40); };


/** Draft grammars for the languages the website's reader does not declare yet. */
const draftLanguages = new Map();
if (existsSync(join(design, 'data/source-languages.json'))) {
  const data = await json(join(design, 'data/source-languages.json'));
  for (const [id, profile] of Object.entries(data.languages ?? {})) {
    draftLanguages.set(id, { id, kind: 'code', tabWidth: profile.tabWidth, classify: compileGrammar(profile.grammar ?? {}), draft: true });
  }
}

/* ------------------------------------------------------------------ routes and files */

const projectData = await json(join(website, 'src/content/workbench-projects.json'));
const projects = projectData.projects.filter((p) => !p.roles).map((p) => ({ ...p, count: 0, conversations: [] }));
const project = projects.find((p) => p.id === learningProject);
const pid = project.id;
const SPRING = SPRING_COURSE.id;
const R = {
  projects: paths.projects(),
  project: paths.project(pid),
  catalog: paths.learning(pid),
  path: paths.learningPath(pid, K.path.id),
  course: (/** @type {string} */ c) => paths.learningCourse(pid, c),
  lesson: (/** @type {string} */ c, /** @type {string} */ l, tab = 'explore', mode = 'practice') => {
    const base = paths.learningLesson(pid, c, l);
    const query = { ...(tab === 'explore' ? {} : { tab }), ...(mode === 'assessment' ? { mode } : {}) };
    return Object.keys(query).length ? paths.withQuery(base, query) : base;
  },
  source: (/** @type {string} */ name, /** @type {number} */ line) => `${paths.learningSource(pid, SPRING, name)}${line ? `#L${line}` : ''}`,
  cases: paths.learningCases(pid),
  modernization: paths.learningLab(pid, K.lab.id),
  review: paths.learningReview(pid, K.review.id),
  reference: (/** @type {string} */ id) => `${paths.learning(pid)}/references/${id}`,
  /** A reference opened from a page: ?from= names that page, so the reader's Back returns there (as the source reader's does). */
  referenceFrom: (/** @type {string} */ id, /** @type {string} */ from) => paths.withQuery(`${paths.learning(pid)}/references/${id}`, { from }),
  caseStudy: `${paths.learning(pid)}/case-studies/retail-settlement`,
  design: '/designs/sidefx-learning-studio-enterprise-v04',
};
const TABS = /** @type {const} */ ([['explore', 'inspect'], ['predict', 'hypothesis'], ['compare', 'comparison'], ['explain', 'explanation'], ['check', 'question']]);

/** Route (with its tab and mode) → the preview file that draws it. */
const files = new Map([
  [R.projects, 'projects.html'], [R.project, 'project.html'], [R.catalog, 'catalog.html'], [R.path, 'path.html'],
  [R.course(SPRING), 'course-spring-bootcamp.html'], [R.cases, 'incident-clinic.html'], [R.modernization, 'modernization-lab.html'],
  [R.review, 'capstone-review.html'], [R.caseStudy, 'case-study.html'], [R.design, '../index.html'],
  ...courses.map((c) => [R.course(c.id), `course-${c.id}.html`]),
  ...[...references.keys()].map((id) => [R.reference(id), `reference-${id}.html`]),
  ...labList.flatMap((lab) => [
    ...TABS.map(([tab]) => [R.lesson(lab.course, lab.id, tab), `lab-${lab.id}${tab === 'explore' ? '' : '-' + tab}.html`]),
    [R.lesson(lab.course, lab.id, 'predict', 'assessment'), `lab-${lab.id}-predict-assessment.html`],
  ]),
  // Spring Bootcamp's interactive lesson and source reader: the existing design draws them, by reference.
  ...TABS.map(([tab]) => [R.lesson(SPRING, SPRING_COURSE.lesson.id, tab), '../../learning-studio/' + ({ explore: 'lesson', check: 'assessment' }[tab] ?? tab) + '.html']),
]);
const springSourcePrefix = `${paths.learningCourse(pid, SPRING)}/source/`;
const fileOf = (/** @type {string} */ route) => files.get(route);

/** Every route in a page becomes the preview file that draws it; anything else opens the outside page. */
function localize(markup) {
  return markup.replace(/\b(href|action)="(\/[^"#]*)(#[^"]*)?"/g, (whole, attr, target, hash = '') => {
    const decoded = target.replaceAll('&amp;', '&');
    if (/^\/(?:favicon\.(?:ico|svg)|apple-touch-icon\.png|site\.webmanifest|img\/.*)$/.test(decoded)) return `${attr}="../../../public${decoded}"`;
    const [route, query = ''] = decoded.split('?');
    const params = new URLSearchParams(query);
    const keep = Object.fromEntries(['tab', 'mode'].filter((k) => params.has(k)).map((k) => [k, params.get(k)]));
    const canonical = Object.keys(keep).length ? paths.withQuery(route, keep) : route;
    let file = fileOf(canonical) ?? fileOf(route);
    if (!file && route.startsWith(springSourcePrefix)) file = '../../learning-studio/source/' + decodeURIComponent(route.slice(springSourcePrefix.length).split('/')[0]) + '.html';
    // A reader opened from a page keeps where it came from, as that page's preview file.
    const from = params.get('from');
    const origin = from ? fileOf(from) ?? fileOf(from.split('?')[0]) : null;
    if (file && origin) file += `?from=${encodeURIComponent(origin)}`;
    return `${attr}="${(file ?? 'outside.html').replaceAll('&', '&amp;')}${hash}"`;
  });
}

/* ------------------------------------------------------------------ the shell, with the expanded studio entries */

const data = {
  project,
  course: SPRING,
  figures: [],
  nav: { projects, pinned: [], groups: [], archivedCount: 0 },
  network: { state: 'unknown' },
  composer: { maxChars: 4000 },
  run: { canRun: false, reason: 'disabled' },
  conversations: [],
};
const designAssets = new Set(['/css/expansion.css', '/css/diagram-reveal.css', '/js/expansion.js']);
const ctx = (route) => ({
  path: route, origin: 'http://localhost', data,
  asset: (/** @type {string} */ asset) => (designAssets.has(asset) ? asset.split('/').at(-1) : '../../../public' + asset),
  viewer: { kind: 'identity', name: 'Preview account', roles: ['workbench'] },
});
const STYLES = ['/css/workbench-machinery.css', '/css/workbench-learning.css', '/css/expansion.css'];

const candidate = (/** @type {string} */ id) => courses.find((c) => c.id === id);
const courseTitle = (/** @type {string} */ id) => (id === SPRING ? SPRING_COURSE.title : candidate(id)?.title ?? id);
const navRows = () => [
  { entry: 'catalog', title: C.nav.catalog, icon: 'catalog', href: R.catalog, child: false },
  { entry: 'path', title: K.path.title, icon: 'stages', href: R.path, child: true },
  { entry: 'course:' + SPRING, title: SPRING_COURSE.title, icon: 'learning', href: R.course(SPRING), child: true },
  ...courses.map((c) => ({ entry: 'course:' + c.id, title: overlay.courses[c.id].navTitle, icon: overlay.courses[c.id].icon, href: R.course(c.id), child: true })),
  { entry: 'cases', title: K.clinic.title, icon: 'advisory', href: R.cases, child: false },
  { entry: 'lab', title: K.lab.title, icon: 'release', href: R.modernization, child: false },
  { entry: 'review', title: K.review.title, icon: 'checklist', href: R.review, child: false },
];

/** The studio's rows under its project: the catalog, the path and every course inside it, then practice. */
function studioRows(/** @type {{entry?: string, inside?: boolean}} */ here) {
  const row = (/** @type {any} */ r) => {
    const current = here.entry === r.entry ? raw(here.inside ? ' aria-current="location"' : ' aria-current="page"') : '';
    return html`<a class="wb-ls-side-row" href="${r.href}"${current}>${icon(r.icon, 'wb-i-xs')}<span>${r.title}</span></a>`;
  };
  const rows = navRows();
  return html`<nav class="wb-ls-side" aria-label="${C.nav.label}">${row(rows[0])}<div class="lx-side-group" role="group" aria-label="${C.nav.catalog}">${rows.filter((r) => r.child).map(row)}</div>${rows.filter((r, i) => i > 0 && !r.child).map(row)}</nav>`;
}

/** The palette's Learning Studio group: every entry, every worked lab, the case study and Spring's lesson. */
function paletteGroup() {
  let n = 0;
  const item = (/** @type {string} */ href, /** @type {string} */ glyph, /** @type {string} */ label, /** @type {string} */ hint) =>
    html`<a class="wb-pal-item" href="${href}" role="option" id="wb-pal-ls-${String(n++)}" tabindex="-1" aria-selected="false" data-wb-pal="${`${label} ${hint ?? ''}`.toLowerCase()}">${icon(glyph, 'wb-i-sm')}<span class="wb-pal-t">${label}</span>${hint ? html`<span class="wb-pal-hint">${hint}</span>` : ''}</a>`;
  return html`<div class="wb-pal-grp" role="group" aria-label="${X.nav.palette}"><p class="wb-pal-group" aria-hidden="true">${X.nav.palette}</p>
    ${navRows().map((r) => item(r.href, r.icon, r.child && r.entry.startsWith('course:') ? courseTitle(r.entry.slice(7)) : r.title, C.nav.label))}
    ${item(R.lesson(SPRING, SPRING_COURSE.lesson.id), 'inspect', fill(C.nav.lesson, { lesson: SPRING_COURSE.lesson.id, title: SPRING_COURSE.lesson.title }), SPRING_COURSE.title)}
    ${labList.map((lab) => item(R.lesson(lab.course, lab.id), 'inspect', fill(X.nav.lab, { nn: lab.number, title: lab.title }), courseTitle(lab.course)))}
    ${item(R.caseStudy, 'ledger', X.nav.caseStudy, C.nav.label)}
    ${[...references.values()].map((r) => item(R.reference(r.id), 'basis', refLabel(r), X.nav.reference))}
  </div>`;
}

const previewPill = html`<a class="wb-pill wb-pill-quiet lx-preview-link" href="${R.design}" data-design="preview">Design preview</a>`;

function replaceOnce(markup, pattern, replacement, what) {
  const updated = markup.replace(pattern, replacement);
  if (updated === markup) throw new Error('Workbench slot missing: ' + what);
  return updated;
}

/** The expansion's entries in the sidebar and the palette, on any page of the shell. */
function expandShell(markup, here) {
  markup = replaceOnce(markup, /<nav class="wb-ls-side"[\s\S]*?<\/nav>/, () => studioRows(here).toString(), 'studio rows');
  markup = replaceOnce(markup, /<div class="wb-pal-grp" role="group" aria-label="Learning Studio">[\s\S]*?<\/div>/, () => paletteGroup().toString(), 'palette group');
  return markup;
}

/** A page of the expansion in the workbench: the breadcrumb follows the route and ends at the page. */
function frame({ route, entry, inside = false, trail = [], glyph, title, crumbTitle, body, screen }) {
  const top = html`${crumb(R.projects, 'folders', ui.side.projects)}${crumb(R.project, 'folder', project.name, `wb-pc-${project.color}`)}${trail.map(([href, glyph2, label]) => crumb(href, glyph2, label))}${pageTitle(glyph, crumbTitle ?? title)}`;
  let markup = workbenchPage(ctx(route), {
    title: `${title} · ${project.name} · ${ui.brand}`,
    where: { kind: 'project', id: pid, entry, ...(inside ? { inside: true } : {}) },
    styles: body.toString().includes('class="dg-figure"') ? [...STYLES, '/css/diagram-reveal.css'] : STYLES,
    scripts: ['/js/expansion.js'],
    top,
    topEnd: previewPill,
    body: html`<div class="wb-page wb-ls-page lx-page" data-lx-screen="${screen}">${body}</div>`,
  }).toString();
  // An infographic draws in the theme's font (Inter, which the Workbench's font stack already names).
  if (markup.includes('class="dg"')) markup = replaceOnce(markup, '</head>', `<link rel="stylesheet" href="${diagramFont.replaceAll('&', '&amp;')}"></head>`, 'head');
  return expandShell(markup, { entry, inside });
}

/** One of the app's own pages, unchanged but for the expanded entries, the preview pill and the expansion's styles. */
function appPage(markup, here, { composer = false } = {}) {
  const diagramStyle = markup.includes('class="dg-figure"') ? `<link rel="stylesheet" href="diagram-reveal.css"><link rel="stylesheet" href="${diagramFont.replaceAll('&', '&amp;')}">` : '';
  markup = replaceOnce(markup, '</head>', '<link rel="stylesheet" href="expansion.css">' + diagramStyle + '<script src="expansion.js" defer></script></head>', 'head');
  markup = replaceOnce(markup, /(<a class="wb-net-pill[^"]*"[\s\S]*?<\/a>)/, (_, pill) => pill + previewPill.toString(), 'OV3 pill');
  if (composer) {
    markup = replaceOnce(markup, /<form class="wb-composer"[^>]*>([\s\S]*?)<\/form>/,
      (_, body) => '<div class="wb-composer">' + body.replace('<button class="wb-send" type="submit"', '<button class="wb-send" type="button" disabled') + '</div>', 'composer');
  }
  return expandShell(markup, here);
}

/* ------------------------------------------------------------------ the page language (as src/views/workbench/learning.js) */

const codeText = (/** @type {string} */ text) => String(text).split('`').map((part, i) => (i % 2 ? html`<code>${part}</code>` : part));
const kicker = (glyph, label) => html`<p class="wb-kicker">${icon(glyph, 'wb-i-xs')}${label}</p>`;
const head = (glyph, label, title, lede) => html`<div class="wb-page-head"><div>${kicker(glyph, label)}<h1>${title}</h1><p class="wb-lede">${codeText(lede)}</p></div></div>`;
const section = (title, body, note, id) => html`<section${id ? html` id="${id}"` : ''}><div class="wb-section-h"><h2>${title}</h2>${note ? html`<span class="wb-muted">${note}</span>` : ''}</div>${body}</section>`;
const button = (href, text, primary = false) => html`<a class="${cx('wb-btn', primary ? 'wb-btn-primary' : 'wb-btn-ghost')}" href="${href}">${text}${primary ? icon('arrow-right', 'wb-i-sm') : ''}</a>`;
const onward = (back, forward) => html`<nav class="wb-row wb-ls-actions" aria-label="${C.lesson.continue}">${back ?? ''}${forward ?? ''}</nav>`;
const textLink = (href, text, keep = false) => (keep
  ? html`<a class="wb-ls-link" href="${href}" target="_blank" rel="noopener">${text}<span class="visually-hidden"> ${X.lab.newTab}</span>${icon('external', 'wb-i-xs')}</a>`
  : html`<a class="wb-ls-link" href="${href}">${text}${icon('arrow-right', 'wb-i-xs')}</a>`);
const outLink = (href, text) => html`<a class="wb-ls-link" href="${href}" rel="noopener noreferrer">${text}${icon('external', 'wb-i-xs')}</a>`;
const disclosure = (title, body, o = {}) => html`<details class="wb-ls-details"${o.id ? html` id="${o.id}"` : ''}${o.group ? html` name="${o.group}"` : ''}${o.open ? raw(' open') : ''}>
    <summary>${icon('chev-right', 'wb-i-xs')}${o.heading ? html`<h3 class="wb-ls-summary-h">${title}</h3>` : html`<span>${title}</span>`}${o.meta ? html`<small>${o.meta}</small>` : ''}</summary><div class="wb-ls-detail">${body}</div>
  </details>`;
const pairs = (items) => html`<dl class="wb-ls-pairs">${items.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
const card = (href, glyph, title, text, meta) => html`<a class="wb-proj-card wb-pc-${project.color}" href="${href}"><span class="wb-pc-ico">${icon(glyph)}</span><div><b>${title}</b><span>${text}</span>${meta ? html`<span class="lx-card-meta">${meta}</span>` : ''}</div>${icon('arrow-right', 'wb-i-sm')}</a>`;
const reasoning = (label, body) => html`<details class="wb-ls-rationale"><summary>${icon('chev-right', 'wb-i-xs')}<span>${label}</span></summary>${body}</details>`;
const scenario = (paragraphs) => html`<div class="wb-ls-panel wb-ls-stack">${paragraphs.map((x) => html`<p>${codeText(x)}</p>`)}</div>`;
const bullets = (items, ordered = false) => (ordered
  ? html`<ol class="wb-ls-bullets lx-ordered">${items.map((x) => html`<li>${codeText(x)}</li>`)}</ol>`
  : html`<ul class="wb-ls-bullets">${items.map((x) => html`<li>${codeText(x)}</li>`)}</ul>`);
const note = (glyph, text, tone = 'quiet') => html`<p class="wb-note wb-note-${tone}">${icon(glyph, 'wb-i-sm')}<span>${text}</span></p>`;
const nameOf = (/** @type {string} */ path) => path.slice(path.lastIndexOf('/') + 1);
const competencyTitle = new Map(K.path.competencies.map((/** @type {any} */ c) => [c.id, c.title]));

/** An evidence label: its glyph and its words, never its color alone. */
function evidenceTag(kind, words) {
  const e = X.evidence[kind];
  return html`<span class="${cx('wb-tag', e.tone !== 'green' && `wb-tag-${e.tone}`, 'lx-evidence')}" data-evidence="${kind}" title="${e.proves}">${icon(e.icon, 'wb-i-xs')}${words ?? e.label}</span>`;
}
const noRunTag = () => html`<span class="wb-tag wb-tag-muted lx-norun" data-evidence-state="not-run" title="${X.noRunHint}">${icon('clock', 'wb-i-xs')}${X.noRun}</span>`;
const maturityTag = (level) => (level === 'brief'
  ? html`<span class="wb-tag wb-tag-muted lx-maturity" data-maturity="brief" title="${X.maturity.briefTitle}">${X.maturity.brief}</span>`
  : html`<span class="wb-tag wb-tag-indigo lx-maturity" data-maturity="lab-design" title="${X.maturity.labTitle}">${X.maturity.lab}</span>`);

/* ------------------------------------------------------------------ the editor (one classifier, the app's) */

const classified = new Map();
/** Spring's file at the pinned revision, classified whole so a comment keeps its role across lines. */
function pinnedFile(path) {
  if (!classified.has(path)) {
    const file = springFile(path);
    const language = sourceLanguage(path);
    const lines = language.classify(file.text);
    if (file.text.endsWith('\n')) lines.pop();
    classified.set(path, { ...file, language, tokens: lines });
  }
  return classified.get(path);
}
const LANGUAGE_NAMES = { java: 'Java', yaml: 'YAML', xml: 'XML', sql: 'SQL', hcl: 'HCL', bash: 'Shell', text: 'Text', gherkin: 'Gherkin' };
function exampleLanguage(id) {
  if (id === 'java' || id === 'yaml') return { language: languageById(id), drawn: true };
  if (id === 'bash' || id === 'text') return { language: languageById('plain'), drawn: true };
  if (draftLanguages.has(id)) return { language: draftLanguages.get(id), drawn: true };
  return { language: languageById('plain'), drawn: false };
}

function spans(tokens, from, to) {
  let offset = 0;
  return tokens.map(({ role, text }) => {
    const start = offset;
    offset += text.length;
    if (offset <= from || start >= to) return '';
    const value = text.slice(Math.max(0, from - start), Math.min(text.length, to - start));
    if (!role) return value;
    return html`<span class="wb-ls-syn-${role}">${value}</span>${role === 'punctuation' && /^[.(,]$/.test(value) ? raw('<wbr>') : ''}`;
  });
}

/** A lab's terms: each label as its code spells it, matched whole. */
function termMatcher(terms) {
  if (!terms?.length) return null;
  const ids = new Map(terms.map((t) => [t.label, t.id]));
  const labels = [...ids.keys()].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return { ids, pattern: new RegExp(`(?<![\\w$@-])(?:${labels.join('|')})(?![\\w$-])`, 'g') };
}

function sourceLine(n, tokens, language, o = {}) {
  const text = tokens.map((t) => t.text).join('');
  const indent = /^[ \t]*/.exec(text)?.[0] ?? '';
  const width = Math.min(24, indent.length - (indent.length % 2));
  const parts = [];
  let cursor = indent.length;
  if (o.terms) {
    for (const m of text.matchAll(o.terms.pattern)) {
      const start = m.index;
      const end = start + m[0].length;
      let offset = 0;
      const opaque = tokens.some(({ role, text: value }) => {
        const at = offset;
        offset += value.length;
        return offset > start && at < end && (role === 'comment' || role === 'string');
      });
      if (opaque || start < cursor) continue;
      const id = o.terms.ids.get(m[0]);
      parts.push(spans(tokens, cursor, start));
      parts.push(html`<a class="wb-ls-term" href="#wb-ls-term-${id}" data-wb-ls-term="${id}" aria-label="${fill(C.lesson.explore.inspect, { term: m[0] })}">${spans(tokens, start, end)}</a>`);
      cursor = end;
    }
  }
  parts.push(spans(tokens, cursor, text.length));
  return html`<span class="wb-ls-line"><span class="wb-ls-num" aria-hidden="true">${String(n)}</span><span class="wb-ls-text wb-ls-in-${String(width)} wb-ls-tab-${String(language.tabWidth)}">${indent ? html`<span class="wb-ls-indent">${indent}</span>` : ''}${parts}</span></span>`;
}
const editor = (label, language, lines, o = {}) =>
  html`<pre tabindex="0" aria-label="${label}"><code>${lines.map((tokens, i) => sourceLine((o.first ?? 1) + i, tokens, language, o))}</code></pre>`;
const editorPanel = (body) => html`<div class="wb-ls-panel wb-ls-code wb-ls-file"><div class="wb-ls-code-body">${body}</div></div>`;

/* ------------------------------------------------------------------ evidence figures */

/** A code figure: pinned lines with their file, revision and a link to them in the reader; or code the lab authors, labeled and linked nowhere. */
function codeFigure(lab, id, terms, keep = false) {
  const x = lab.code[id];
  if (x.kind === 'repository-source') {
    const file = pinnedFile(x.path);
    const name = nameOf(x.path);
    const where = { file: name, first: String(x.first), last: String(x.last) };
    return html`<figure class="wb-ls-evidence lx-figure" data-evidence="repository-source" data-code="${id}">
      <figcaption class="wb-ls-evidence-meta">${evidenceTag('repository-source')}${textLink(R.source(name, x.first), fill(X.lab.linesFrom, where), true)}<code class="wb-ls-meta" title="${X.lab.fromSpring}">${springRevision.slice(0, 7)}</code></figcaption>
      <p class="lx-figure-title"><b>${codeText(x.title)}</b></p>
      <p>${codeText(x.note)}</p>
      ${editorPanel(editor(fill(X.lab.excerptFrom, where), file.language, file.tokens.slice(x.first - 1, x.last), { first: x.first, terms }))}
    </figure>`;
  }
  const { language, drawn } = exampleLanguage(x.language);
  return html`<figure class="wb-ls-evidence lx-figure" data-evidence="${x.kind}" data-code="${id}">
    <figcaption class="wb-ls-evidence-meta">${evidenceTag(x.kind)}<b>${codeText(x.title)}</b><span class="wb-ls-meta">${LANGUAGE_NAMES[x.language]}</span></figcaption>
    <p>${codeText(x.note)}</p>
    ${editorPanel(editor(x.title, language, language.classify(x.lines.join('\n')), { terms }))}
    ${drawn ? '' : html`<p class="wb-field-hint">${fill(X.lab.noGrammar, { language: LANGUAGE_NAMES[x.language] })}</p>`}
  </figure>`;
}

/** A published reference in place: its title linked to the reader, what it can and can't support, and its excerpt when one is kept. */
function referenceFigure(id, o = {}) {
  const r = references.get(id);
  return html`<figure class="wb-ls-evidence lx-figure" data-evidence="framework-standard" data-reference="${id}">
    <figcaption class="wb-ls-evidence-meta">${evidenceTag('framework-standard')}<span class="wb-ls-meta">${X.forms[r.form]}</span>${textLink(o.from ? R.referenceFrom(id, o.from) : R.reference(id), refLabel(r), o.keep)}${o.section ? html`<span class="wb-ls-meta">${o.section}</span>` : ''}</figcaption>
    ${o.note ? html`<p>${codeText(o.note)}</p>` : ''}
    ${r.excerpt ? quote(r) : ''}
    ${pairs([[X.reference.supports, codeText(r.can)], [X.reference.cannot, codeText(r.cannot)]])}
  </figure>`;
}
// A numbered section says its number; a named one (a docs page's heading) is said once.
const quote = (r) => html`<blockquote class="lx-quote" cite="${r.excerpt.url}">${r.excerpt.quote.map((q) => html`<p>${q}</p>`)}<footer class="wb-ls-meta">${/^\d/.test(r.excerpt.section)
  ? html`${fill(X.reference.excerptMeta, { section: r.excerpt.section, date: r.excerpt.retrieved })} · ${r.excerpt.heading}`
  : html`${r.excerpt.heading} · ${fill(X.reference.excerptMetaNamed, { date: r.excerpt.retrieved })}`}</footer></blockquote>`;

/** Reveal code: a native disclosure beside the claim, closed, so code opens in place without a submit or losing a draft. */
function reveal(lab, { code = [], references: refs = [] } = {}, context, terms, keep = false, from = null) {
  if (!code.length && !refs.length) return '';
  const label = code.length && refs.length ? X.lab.revealBoth : code.length ? X.lab.revealCode : X.lab.revealStandard;
  return html`<details class="wb-ls-rationale wb-ls-reveal"><summary>${icon('chev-right', 'wb-i-xs')}<span>${label}<span class="visually-hidden"> ${fill(C.reveal.for, { context })}</span></span></summary><div class="wb-ls-reveal-body">${code.map((c) => codeFigure(lab, c, terms, keep))}${refs.map((r) => referenceFigure(r, { keep, from }))}</div></details>`;
}

/** What an answer's feedback rests on, by evidence kind. */
function restsOn(lab, a) {
  const kinds = [...new Set([...(a.code ?? []).map((c) => lab.code[c].kind), ...((a.references ?? []).length ? ['framework-standard'] : [])])];
  return html`<p class="lx-rests"><span class="wb-ls-meta">${X.lab.rests}</span>${kinds.map((k) => evidenceTag(k))}</p>`;
}

/**
 * A lab's diagram, open in its Explore activity (DIAGRAMS.md 6): the figure its placement names, labeled a teaching
 * example, with the lab's path figure (when it has one) as the note above it and the last part of its text version.
 */
const labHasDiagram = (lab) => Boolean(diagramPlacements.get('lab:' + lab.id)?.diagram);
function labDiagram(lab, terms) {
  const sketch = lab.explore.path ? lab.code[lab.explore.path] : null;
  if (!sketch) return diagramFor('lab:' + lab.id, { tag: evidenceTag('teaching-example') });
  const { language } = exampleLanguage(sketch.language);
  return diagramFor('lab:' + lab.id, {
    tag: evidenceTag('teaching-example'),
    note: codeText(sketch.note),
    extra: html`<p class="wb-ls-meta">${X.diagram.sketch}</p>${editorPanel(editor(sketch.title, language, language.classify(sketch.lines.join('\n')), { terms }))}`,
  });
}

/* ------------------------------------------------------------------ a worked lab */

function inspector(lab, dock) {
  const terms = lab.explore.terms;
  return html`<aside class="${cx('wb-ls-panel wb-ls-inspector', dock && 'lx-dock')}" aria-label="${C.lesson.explore.inspector}" data-wb-ls-inspector>
    <div class="wb-ls-inspector-head"><h3>${icon('panel-right', 'wb-i-sm')}${C.lesson.explore.inspector}</h3><a class="wb-icon-btn wb-sm" href="#wb-ls-explore" aria-label="${C.lesson.explore.clear}" title="${C.lesson.explore.clear}" data-wb-ls-clear>${icon('x', 'wb-i-xs')}</a></div>
    <p class="wb-ls-empty wb-muted">${dock ? X.lab.inspectorDock : X.lab.inspectorEmpty}</p>
    ${terms.map((t) => html`<article class="wb-ls-card lx-term" id="wb-ls-term-${t.id}" tabindex="-1"><p class="wb-ls-meta">${codeText(t.kind)}</p><h4><code>${t.label}</code></h4>${pairs([[X.lab.termMeaning, codeText(t.meaning)], [X.lab.termWhy, codeText(t.whyHere)], [X.lab.termLimit, codeText(t.limit)], [X.lab.termProof, codeText(t.proof)]])}</article>`)}
    ${reasoning(C.lesson.explore.browse, html`<ul class="wb-ls-sources">${terms.map((t) => html`<li><a href="#wb-ls-term-${t.id}" data-wb-ls-term="${t.id}">${t.label}</a></li>`)}</ul>`)}
  </aside>`;
}

const labsCovering = (briefId) => labList.filter((lab) => lab.relatedBriefs.includes(briefId));
const briefHref = (id) => `${R.course(briefs.get(id).course.id)}#brief-${id.replace('.', '-')}`;

function labPage(lab, tab, mode = 'practice') {
  const terms = termMatcher(lab.explore.terms);
  const course = courseTitle(lab.course);
  const at = TABS.findIndex(([t]) => t === tab);
  const tabHref = (t) => R.lesson(lab.course, lab.id, t);
  const near = (step) => {
    const t = TABS[at + step];
    return t ? button(tabHref(t[0]), fill(step < 0 ? C.lesson.back : C.lesson.next, { tab: C.lesson.tabs[t[0]] }), step > 0) : null;
  };
  const tabs = html`<nav class="wbm-tabs wb-ls-tabs" aria-label="${C.lesson.tabsLabel}" data-wb-ls-tabs>${TABS.map(([t, glyph]) => html`<a class="wbm-tab" href="${tabHref(t)}"${t === tab ? raw(' aria-current="page"') : ''}>${icon(glyph, 'wb-i-sm')}<span>${C.lesson.tabs[t]}</span></a>`)}</nav>`;
  const header = html`${head('inspect', fill(X.kickers.lab, { course, nn: lab.number }), lab.title, lab.lede)}
    <div class="lx-lab-status">${maturityTag('lab')}<span class="wb-muted">${codeText(lab.status)}</span></div>
    ${tabs}`;
  // Explain and Compare hold drafts: there, a link out of a reveal opens a new browser tab, so the draft stays (acceptance B03).
  const keep = tab === 'explain' || tab === 'compare';
  const here = R.lesson(lab.course, lab.id, tab, mode);
  const reveals = (o, context) => reveal(lab, o, context, terms, keep, here);

  const bodies = {
    explore: () => html`
      ${section(X.lab.situation, scenario(lab.story))}
      <section id="wb-ls-explore" aria-labelledby="lx-evidence-h">
        <div class="wb-section-h"><h2 id="lx-evidence-h">${X.lab.evidence}</h2><span class="wb-muted wb-hide-phone">${X.lab.evidenceNote}</span></div>
        ${labHasDiagram(lab) ? html`<div class="lx-reveal-item lx-diagram-item"><h3 class="lx-reveal-h">${X.lab.path}</h3>${labDiagram(lab, terms)}</div>` : ''}
        <div class="wb-ls-source">
          <div class="wb-ls-stack">
            <div class="wb-ls-panel wb-ls-stack lx-lookfor"><h3>${X.lab.lookFor}</h3>${lab.explore.intro.map((p) => html`<p>${codeText(p)}</p>`)}</div>
            ${!labHasDiagram(lab) && lab.explore.path ? html`<div class="lx-reveal-item"><h3 class="lx-reveal-h">${X.lab.path}</h3>${codeFigure(lab, lab.explore.path, terms)}</div>` : ''}
            ${lab.explore.reveals.map((r, i) => html`<article class="lx-reveal-item" id="lx-reveal-${String(i + 1)}" aria-labelledby="lx-reveal-${String(i + 1)}-h">
              <h3 class="lx-reveal-h" id="lx-reveal-${String(i + 1)}-h"><span class="wb-ls-step-n" aria-hidden="true">${String(i + 1)}</span><span class="visually-hidden">${fill(X.lab.evidenceN, { n: String(i + 1) })} </span>${codeText(r.title)}</h3>
              ${r.kind === 'framework-standard'
                ? referenceFigure(r.reference, { section: r.section, note: r.note, from: here })
                : html`<p>${codeText(r.note)}</p>${(r.code ?? []).map((c) => codeFigure(lab, c, terms))}`}
            </article>`)}
          </div>
          ${inspector(lab, false)}
        </div>
      </section>
      ${section(X.lab.basis, html`<ul class="wb-ls-sources lx-basis">${lab.basis.map((id) => html`<li>${textLink(R.referenceFrom(id, here), refLabel(references.get(id)))} <span class="wb-muted">${X.forms[references.get(id).form]} · ${references.get(id).publisher}</span></li>`)}</ul>`)}
      ${section(X.lab.related, html`<ul class="lx-list">${lab.relatedBriefs.map((b) => html`<li><a href="${briefHref(b)}"><code>${b}</code> ${briefs.get(b).title}</a> <span class="wb-muted">${courseTitle(briefs.get(b).course.id)}</span></li>`)}</ul>`)}`,

    predict: () => {
      const x = lab.predict;
      const route = R.lesson(lab.course, lab.id, 'predict', mode);
      const modes = html`<nav class="lx-mode" aria-label="${X.lab.mode}">${['practice', 'assessment'].map((m) => html`<a class="lx-mode-opt" href="${R.lesson(lab.course, lab.id, 'predict', m)}"${m === mode ? raw(' aria-current="page"') : ''}>${X.lab[m]}</a>`)}</nav>`;
      const form = html`<form class="wb-ls-panel wb-ls-exercise" method="get" action="${route}#wb-ls-predict" id="wb-ls-predict" data-lx-exercise data-lx-mode="${mode}">
        <input type="hidden" name="tab" value="predict">${mode === 'assessment' ? html`<input type="hidden" name="mode" value="assessment">` : ''}
        <fieldset class="wb-ls-fieldset"><legend>${codeText(x.prompt)}</legend>
          ${x.answers.map((a, i) => html`<label class="wb-ls-option"><input type="radio" name="answer" value="${String(i)}" required><span>${codeText(a.text)}</span></label>`)}
        </fieldset>
        <div class="wb-row wb-ls-exercise-actions"><button class="wb-btn wb-btn-primary" type="submit">${C.lesson.checkAnswer}</button></div>
        ${x.answers.map((a, i) => html`<div class="wb-ls-feedback" data-lx-answer="${String(i)}" hidden>
          <p class="${cx('wb-note', i === x.correct ? 'wb-ls-note-ok' : 'wb-note-warn')}" role="status">${icon(i === x.correct ? 'check-circle' : 'info', 'wb-i-sm')}<span><b class="lx-verdict">${i === x.correct ? X.lab.verdictRight : X.lab.verdictWrong}</b> ${codeText(a.feedback)}</span></p>
          ${restsOn(lab, a)}
          ${reveals(a, C.lesson.answerCode)}
        </div>`)}
        ${mode === 'assessment'
          ? html`<p class="wb-field-hint" data-lx-before>${X.lab.afterAnswer}</p><div data-lx-after hidden>${reasoning(C.lesson.reasoning, html`<p>${codeText(x.rationale)}</p>${reveals(x, C.lesson.reasoningCode)}`)}</div>`
          : reasoning(C.lesson.reasoning, html`<p>${codeText(x.rationale)}</p>${reveals(x, C.lesson.reasoningCode)}`)}
      </form>`;
      return html`${section(X.lab.given, scenario(x.given))}
        <section id="lx-predict" aria-labelledby="lx-predict-h">
          <div class="wb-section-h"><h2 id="lx-predict-h">${X.lab.predict}</h2>${modes}</div>
          ${note(mode === 'assessment' ? 'lock' : 'info', mode === 'assessment' ? X.lab.assessmentNote : X.lab.practiceNote)}
          ${form}
          <p class="wb-field-hint">${C.lesson.feedbackOnly}</p>
        </section>
        ${mode === 'assessment' ? html`<div data-lx-after hidden>${inspector(lab, true)}</div>` : inspector(lab, true)}`;
    },

    compare: () => {
      const x = lab.compare;
      return html`${section(x.heading, scenario([x.question]))}
        ${section(X.lab.lanes, html`
          <div class="wb-ls-two wb-ls-key">${x.lanes.map((l) => html`<p><span class="wb-ls-meta">${l.title}</span>${l.note ? html` <span>${codeText(l.note)}</span>` : ''}</p>`)}</div>
          <ol class="wb-ls-steps">${x.rows.map((r, i) => {
            const n = String(i + 1);
            return html`<li class="${cx('wb-ls-step', r.key && 'wb-ls-step-diverges')}" id="wb-ls-step-${n}">
              <div class="wb-ls-step-h"><a class="wb-ls-step-n lx-step-link" href="#wb-ls-step-${n}" aria-label="${fill(C.lesson.compare.step, { n })}${r.title}">${n}</a><h3>${codeText(r.title)}</h3>${r.key ? html`<span class="wb-pill wb-pill-warn">${X.lab.key}</span>` : ''}</div>
              <div class="wb-ls-two">${[0, 1].map((k) => html`<div class="wb-ls-track"><p class="wb-ls-meta">${x.lanes[k].title}</p><p>${codeText(r.cells[k])}</p>${reveals({ code: r.code?.[k] ?? [] }, `${r.title}, ${x.lanes[k].title}`)}</div>`)}</div>
              ${r.why ? html`<p class="wb-ls-why">${codeText(r.why)}</p>` : ''}
            </li>`;
          })}</ol>
          ${note('alert', codeText(x.takeaway), 'warn')}`)}
        ${x.drills ? section(X.lab.drills, html`<p class="lx-instruction"><b>${codeText(x.drills.heading)}.</b> ${codeText(x.drills.instruction)}</p>
          <div class="wb-ls-stack">${x.drills.items.map((d, i) => disclosure(codeText(d.title), html`<p>${codeText(d.text)}</p>
            ${reveals({ code: d.code ?? [] }, d.title)}
            <div class="wb-ls-panel lx-drill-fields">${x.drills.prompts.map((p, k) => html`<label class="wb-ls-field-label" for="lx-drill-${String(i)}-${String(k)}">${codeText(p)}</label><textarea id="lx-drill-${String(i)}-${String(k)}" rows="2" placeholder="${X.lab.drillAnswer}"></textarea>`)}</div>`,
            { group: 'drill', open: i === 0, meta: String(i + 1) }))}</div>`, X.lab.drillsNote) : ''}
        ${inspector(lab, true)}`;
    },

    explain: () => html`${section(C.lesson.explain.heading, html`<div class="wb-ls-panel wb-ls-stack">
        <label class="wb-ls-question" for="wb-ls-recall">${codeText(lab.explain.question)}</label>
        <textarea id="wb-ls-recall" rows="6" placeholder="${C.lesson.explain.placeholder}"></textarea>
        <p class="wb-field-hint">${X.lab.explainNote}</p>
        ${disclosure(X.lab.criteria, bullets(lab.explain.criteria))}
        ${reveals(lab.explain, 'your explanation')}
      </div>`)}
      ${inspector(lab, true)}`,

    check: () => {
      const x = lab.check;
      const levels = X.maturity.levels;
      return html`${section(X.lab.deliverables, html`<div class="wb-ls-panel wb-ls-stack">${bullets(x.deliverables, true)}${note('info', X.lab.handIn)}</div>`)}
        ${section(X.lab.retain, html`<div class="wb-ls-panel"><ul class="lx-retain">${x.retain.map((r) => html`<li>${evidenceTag(r.kind)}${['local-fixture-result', 'cloud-integration-result'].includes(r.kind) ? noRunTag() : ''}<span>${codeText(r.text)}</span></li>`)}</ul></div>`)}
        ${section(X.lab.notProven, html`<div class="wb-ls-panel">${bullets(x.notProven)}</div>`)}
        ${section(X.lab.impact, html`<div class="wb-ls-panel wb-ls-stack"><p>${codeText(x.impact)}</p>${note('person-required', X.lab.reviewer)}${reveals({ code: x.code ?? [] }, X.lab.impact)}</div>`)}
        ${section(X.maturity.heading, html`<ol class="lx-ladder" aria-label="${X.maturity.heading}">${levels.map((l, i) => {
          const state = i < 2 ? 'reached' : i === 2 ? 'here' : 'not';
          return html`<li class="lx-ladder-${state}" data-maturity-level="${l.id}" data-state="${state}"><span class="lx-ladder-mark">${icon(state === 'reached' ? 'check-circle' : state === 'here' ? 'pencil' : 'clock', 'wb-i-xs')}</span><div><b>${l.label}</b><span>${l.text}</span><small>${state === 'reached' ? X.maturity.reached : state === 'here' ? X.maturity.here : X.maturity.notYet}</small></div></li>`;
        })}</ol><p class="wb-field-hint">${X.maturity.note}</p>`)}
        ${inspector(lab, true)}`;
    },
  };

  const inCourse = labList.filter((l) => l.course === lab.course);
  const nextLab = inCourse[inCourse.indexOf(lab) + 1];
  const forward = tab === 'check'
    ? (nextLab ? button(R.lesson(nextLab.course, nextLab.id), fill(X.lab.nextLab, { nn: nextLab.number }), true) : button(R.course(lab.course), fill(X.lab.backCourse, { course }), true))
    : near(1);
  const back = tab === 'explore' ? button(R.course(lab.course), fill(X.lab.backCourse, { course })) : near(-1);
  return frame({
    route: R.lesson(lab.course, lab.id, tab, mode),
    entry: 'course:' + lab.course, inside: true,
    // The breadcrumb names the course as the sidebar does and the lab by its number; the question stays the title.
    trail: [[R.catalog, 'catalog', C.nav.catalog], [R.course(lab.course), overlay.courses[lab.course].icon, overlay.courses[lab.course].navTitle]],
    glyph: 'inspect', title: lab.title, crumbTitle: fill(X.lab.crumb, { nn: lab.number }), screen: `lab-${tab}`,
    body: html`${header}${bodies[tab]()}${onward(back, forward)}`,
  });
}

/* ------------------------------------------------------------------ a candidate course */

const labCard = (lab, from) => card(R.lesson(lab.course, lab.id), 'inspect', fill(X.nav.lab, { nn: lab.number, title: lab.title }), codeText(lab.lede),
  html`${maturityTag('lab')}${from ? html`<span class="wb-muted">${fill(X.course.sharedFrom, { course: courseTitle(lab.course) })}</span>` : ''}`);
const caseCard = () => card(R.caseStudy, 'ledger', caseStudy?.title ?? 'Retail Settlement & Reconciliation', caseStudy ? codeText(caseStudy.lede) : '', null);

function courseScreen(course) {
  const o = overlay.courses[course.id];
  const count = course.modules.reduce((n, m) => n + m.lessons.length, 0);
  const own = o.labs.map((id) => labs.get(id)).filter(Boolean);
  const shared = o.sharedLabs.map((id) => labs.get(id)).filter(Boolean);
  const first = own[0] ?? shared[0];
  const body = html`
    ${head(o.icon, X.kickers.course, course.title, o.lede)}
    <div class="wb-ls-intro lx-course-intro">
      <section class="wb-ls-panel" aria-label="${C.course.overview}">${pairs([
        [C.course.audience, course.audience],
        [C.course.prerequisites, course.prerequisites.join(' · ')],
        [C.course.outcome, codeText(o.outcome)],
        [X.course.status, html`${maturityTag('brief')} ${fill(X.course.statusText, { briefs: String(count), modules: String(course.modules.length) })}`],
      ])}</section>
      <section class="wb-ls-panel wb-ls-context lx-labs" aria-labelledby="lx-labs-h"><h2 id="lx-labs-h">${X.course.labs}</h2>
        ${own.length + shared.length
          ? html`<p>${X.course.labsText}</p><div class="wb-proj-cards lx-lab-cards">${own.map((l) => labCard(l, false))}${shared.map((l) => labCard(l, true))}</div>`
          : html`<p class="wb-ls-empty lx-empty" data-empty="labs"><b>${X.course.noLabs}</b><span class="wb-muted">${X.course.noLabsText}</span></p>`}
      </section>
    </div>
    ${section(X.course.caseStudy, html`<div class="wb-proj-cards">${caseCard()}</div>`)}
    ${section(X.course.outline, html`<div class="wb-ls-stack">${course.modules.map((m, i) => disclosure(m.title, html`
        ${pairs([
          [X.course.mechanisms, codeText(m.mechanisms)],
          [X.course.competencies, m.competencies.map((c) => `${c} ${competencyTitle.get(c)}`).join(' · ')],
          [X.course.benefit, codeText(m.downstreamTeamBenefit)],
          ...(m.officialReferences.length ? [[X.course.references, html`<span class="lx-inline-links">${m.officialReferences.map((r) => html`<a href="${R.referenceFrom(r, R.course(course.id))}">${refLabel(references.get(r))}</a>`)}</span>`]] : []),
        ])}
        ${diagramReveal('module:' + m.id, m.title, { tag: evidenceTag('teaching-example') })}
        ${m.lessons.map((l) => {
          const worked = labsCovering(l.id);
          return html`<article class="wb-ls-lesson-row lx-brief" id="brief-${l.id.replace('.', '-')}" data-brief="${l.id}">
            <h3><code>${l.id}</code> ${codeText(l.title)} ${maturityTag('brief')}</h3>
            <p class="lx-question">${codeText(l.learnerQuestion)}</p>
            ${pairs([[X.course.investigate, codeText(l.investigation)], [X.course.counterexample, codeText(l.failureCounterexample)], [X.course.bring, codeText(l.evidenceObligation)]])}
            ${worked.length ? html`<p class="lx-worked"><span class="wb-ls-meta">${X.course.workedIn}</span>${worked.map((lab) => html`<a href="${R.lesson(lab.course, lab.id)}">${fill(X.nav.lab, { nn: lab.number, title: lab.title })}</a>`)}</p>` : ''}
          </article>`;
        })}`, { id: `module-${m.id}`, group: 'modules', open: i === 0, meta: fill(C.course.module, { id: m.id }) }))}</div>`, fill(X.course.counts, { modules: String(course.modules.length), briefs: String(count) }))}
    ${onward(button(R.catalog, X.course.back), first ? button(R.lesson(first.course, first.id), fill(X.course.startLab, { nn: first.number }), true) : button(R.caseStudy, X.course.openCase, true))}`;
  return frame({ route: R.course(course.id), entry: 'course:' + course.id, trail: [[R.catalog, 'catalog', C.nav.catalog]], glyph: o.icon, title: course.title, body, screen: 'course' });
}

/* ------------------------------------------------------------------ the catalog */

const briefTotal = courses.reduce((n, c) => n + c.modules.reduce((k, m) => k + m.lessons.length, 0), 0);
const springLessons = SPRING_COURSE.modules.reduce((n, m) => n + m.lessons.length, 0);

function catalogScreen() {
  const labsLine = (n) => (n === 0 ? X.catalog.labsNone : n === 1 ? X.catalog.labsOne : fill(X.catalog.labsMany, { n: String(n) }));
  const firstLab = labList[0];
  const body = html`
    ${head('folder', C.kickers.catalog, C.nav.catalog, X.catalog.lede)}
    <section class="wb-soon-hero" aria-labelledby="wb-ls-featured">
      <div class="wb-soon-copy">
        <h2 id="wb-ls-featured">${K.path.title}</h2>
        <p>${K.path.summary}</p>
        <div class="wb-row">${button(R.path, C.catalog.explore, true)}${button(R.lesson(SPRING, SPRING_COURSE.lesson.id), fill(C.lesson.open, { lesson: SPRING_COURSE.lesson.id }))}${firstLab ? button(R.lesson(firstLab.course, firstLab.id), X.catalog.openLab) : ''}</div>
      </div>
      <ol class="wb-ls-stages" aria-label="${C.path.progression}">${K.path.stages.map((/** @type {any} */ s) => html`<li>${s.label}</li>`)}</ol>
    </section>
    ${section(X.catalog.courses, html`<div class="wb-proj-cards lx-course-cards">
      ${card(R.course(SPRING), 'learning', SPRING_COURSE.title, SPRING_COURSE.card, html`<span class="wb-muted">${fill(X.catalog.springMeta, { lessons: String(springLessons), lesson: SPRING_COURSE.lesson.id })}</span>`)}
      ${courses.map((c) => {
        const o = overlay.courses[c.id];
        const n = c.modules.reduce((k, m) => k + m.lessons.length, 0);
        const shared = o.sharedLabs.map((id) => labs.get(id)).filter(Boolean);
        const labText = !o.labs.length && shared.length ? fill(X.catalog.labsShared, { n: String(shared.length), course: courseTitle(shared[0].course) }) : labsLine(o.labs.length);
        return card(R.course(c.id), o.icon, c.title, codeText(o.card), html`${maturityTag('brief')}<span class="wb-muted">${fill(X.catalog.courseMeta, { briefs: String(n), labs: labText })}</span>`);
      })}
    </div>`, fill(X.catalog.coursesNote, { courses: String(courses.length + 1), briefs: String(briefTotal), labs: String(labList.length) }))}
    ${section(X.catalog.caseStudy, html`<div class="wb-proj-cards">${caseCard()}</div>`, X.catalog.caseStudyNote)}
    ${section(C.catalog.practice, html`<div class="wb-proj-cards">
      ${card(R.cases, 'advisory', K.clinic.title, K.clinic.card)}
      ${card(R.modernization, 'release', K.lab.title, K.lab.card)}
      ${card(R.review, 'checklist', K.review.title, K.review.card)}
    </div>`)}
    ${overlay.planned.length ? section(X.catalog.planned, html`<ul class="wb-ls-list">${overlay.planned.map((x) => html`<li><span>${x.title}</span><span class="wb-badge-soon">${ui.soon}</span></li>`)}</ul>`, C.catalog.plannedNote) : ''}`;
  return frame({ route: R.catalog, entry: 'catalog', glyph: 'catalog', title: C.nav.catalog, body, screen: 'catalog' });
}

/* ------------------------------------------------------------------ the principal path, with where each competency is practiced */

function pathScreen() {
  const P = K.path;
  const springBy = (pe) => SPRING_COURSE.modules.flatMap((m) => m.lessons.filter((l) => l.competencies.includes(pe)).map((l) => l.id));
  const practice = (pe) => {
    const spring = springBy(pe);
    return html`<ul class="lx-crosswalk">
      ${spring.length ? html`<li><a href="${R.course(SPRING)}">${SPRING_COURSE.title}</a><span class="lx-chips">${spring.map((id) => html`<code class="wb-tag wb-tag-muted lx-chip">${id}</code>`)}</span></li>` : ''}
      ${courses.map((c) => {
        const mods = c.modules.filter((m) => m.competencies.includes(pe));
        return mods.length ? html`<li><a href="${R.course(c.id)}">${c.title}</a><span class="lx-chips">${mods.map((m) => html`<a class="wb-tag wb-tag-muted lx-chip" href="${R.course(c.id)}#module-${m.id}" title="${m.title}">${m.id}<span class="visually-hidden"> ${m.title}</span></a>`)}</span></li>` : '';
      })}
    </ul>`;
  };
  const body = html`
    ${head('stages', C.kickers.path, P.title, P.lede)}
    ${section(C.path.progression, html`<div class="wb-ls-stack">${P.stages.map((s, i) => disclosure(s.label, pairs([[C.path.outcome, s.outcome], [C.path.evidence, s.evidence], [C.path.guardrail, s.guardrail]]), { group: 'progression', open: i === 0, meta: fill(C.path.stage, { n: String(i + 1) }) }))}</div>`)}
    ${section(C.path.competencies, html`<div class="wb-ls-stack">${P.competencies.map((c, i) => disclosure(c.title, html`<p>${c.question}</p><p class="wb-muted">${c.antiPattern}</p><h4 class="lx-sub">${X.path.practice}</h4>${practice(c.id)}`, { group: 'competency', meta: c.id, open: i === 0, id: `competency-${c.id}`, heading: true }))}</div>`)}
    ${section(C.path.demonstrations, html`<div class="wb-ls-stack">${P.demonstrations.map((x) => disclosure(x.title, pairs([[C.path.outcome, x.expectedOutcome], [C.path.proof, x.proofRequired], [C.path.competencies, x.competencies.join(', ')]]), { group: 'demonstration', meta: x.id }))}</div>`, C.path.noneRecorded)}
    ${onward(button(R.catalog, C.path.back), button(R.course(SPRING), fill(C.path.next, { course: SPRING_COURSE.title }), true))}`;
  return frame({ route: R.path, entry: 'path', trail: [[R.catalog, 'catalog', C.nav.catalog]], glyph: 'stages', title: P.title, body, screen: 'path' });
}

/* ------------------------------------------------------------------ the shared case study */

async function caseScreen() {
  const S = caseStudy;
  const architecture = await readFile(join(design, 'LEARNING-ARCHITECTURE.md'), 'utf8');
  const topology = architecture.split('### A target-neutral topology for teaching')[1].split('```text')[1].split('```')[0]
    .split('\nPlatform realization choices')[0].replace(/^\n+|\s+$/g, '');
  const feature = await readFile(join(design, 'specs/retail-settlement.feature'), 'utf8');
  const scenarios = [...feature.matchAll(/^\s*@scenario:([a-z-]+)\s*\n\s*Scenario: (.+)\n((?:\s*(?:Given|When|Then|And|But) .+\n?)+)/gm)]
    .map(([, tag, title, steps]) => ({ tag, title, steps: steps.trim().split('\n').map((s) => s.trim()).map((s) => [s.split(' ')[0], s.slice(s.indexOf(' ') + 1)]) }));
  const gherkin = exampleLanguage('gherkin');
  const plain = languageById('plain');
  const lab = (id) => labs.get(id);
  const tag = evidenceTag('teaching-example');
  const body = html`
    ${head('ledger', X.kickers.caseStudy, S.title, S.lede)}
    <div class="wb-ls-primary">${note('info', codeText(S.note))}</div>
    ${section(X.case.people, html`<div class="wb-ls-panel">${pairs(S.people.map((p) => [p.role, codeText(p.need)]))}${diagramReveal('case:people', X.case.people, { tag })}</div>`)}
    ${section(X.case.invariants, html`<div class="wb-ls-stack">${S.invariants.map((v, i) => disclosure(v.title, html`
      ${pairs([[X.case.rule, codeText(v.rule)], [X.case.question, codeText(v.question)],
        [X.case.briefs, html`<span class="lx-inline-links">${v.briefs.map((b) => html`<a href="${briefHref(b)}"><code>${b}</code> ${briefs.get(b).title}</a>`)}</span>`],
        [X.case.labs, v.labs.length ? html`<span class="lx-inline-links">${v.labs.filter(lab).map((l) => html`<a href="${R.lesson(lab(l).course, l)}">${fill(X.nav.lab, { nn: lab(l).number, title: lab(l).title })}</a>`)}</span>` : html`<span class="wb-muted">—</span>`]])}`,
      { group: 'invariant', open: i === 0, id: `invariant-${v.id}` }))}</div>`)}
    ${section(X.case.follow, diagramFor('case:follow', { tag, extra: html`<p class="wb-ls-meta">${X.diagram.topology}</p>${editorPanel(editor(X.case.follow, plain, plain.classify(topology)))}` }), X.case.followNote, 'follow-one-batch')}
    ${section(X.case.providers, html`<div class="wb-ls-panel wb-ls-stack"><p class="lx-instruction">${codeText(S.question)}</p>${pairs(S.providers.map((p) => [p.name, html`${codeText(p.role)}<span class="lx-chips">${p.modules.map((m) => {
      const c = courses.find((x) => x.modules.some((y) => y.id === m));
      return html`<a class="wb-tag wb-tag-muted lx-chip" href="${R.course(c.id)}#module-${m}" title="${c.modules.find((y) => y.id === m).title}">${m}<span class="visually-hidden"> ${c.modules.find((y) => y.id === m).title}</span></a>`;
    })}</span>`]))}</div>`, X.case.providersNote)}
    ${section(X.case.scenarios, html`<div class="wb-ls-panel wb-ls-stack"><p>${X.case.scenariosText}</p>
      <div class="wb-ls-stack">${scenarios.map((s, i) => disclosure(s.title, html`<ul class="lx-steps-g">${s.steps.map(([k, t]) => html`<li><b>${k}</b> ${t}</li>`)}</ul><p class="wb-ls-meta"><code>@scenario:${s.tag}</code></p>`, { id: 'scenario-' + s.tag, group: 'scenario', open: i === 0 }))}</div>
      ${diagramReveal('case:scenarios', X.case.scenarios, { tag })}
      ${html`<details class="wb-ls-rationale wb-ls-reveal"><summary>${icon('chev-right', 'wb-i-xs')}<span>${X.lab.revealCode}<span class="visually-hidden"> specs/retail-settlement.feature</span></span></summary><div class="wb-ls-reveal-body">
        <figure class="wb-ls-evidence lx-figure" data-evidence="teaching-example"><figcaption class="wb-ls-evidence-meta">${evidenceTag('teaching-example')}<b>retail-settlement.feature</b><span class="wb-ls-meta">Gherkin</span></figcaption>
        ${editorPanel(editor('retail-settlement.feature', gherkin.language, gherkin.language.classify(feature.replace(/\n$/, ''))))}</figure>
      </div></details>`}</div>`, X.case.scenariosNote)}
    ${section(X.case.evidence, html`<div class="wb-ls-panel"><dl class="wb-ls-pairs lx-legend">${Object.entries(X.evidence).map(([kind, e]) => html`<div><dt>${evidenceTag(kind)}</dt><dd>${e.proves}</dd></div>`)}</dl></div>`, X.case.evidenceNote)}
    ${onward(button(R.catalog, X.case.back), labList[0] ? button(R.lesson(labList[0].course, labList[0].id), X.catalog.openLab, true) : '')}`;
  return frame({ route: R.caseStudy, entry: 'catalog', inside: true, trail: [[R.catalog, 'catalog', C.nav.catalog]], glyph: 'ledger', title: S.title, body, screen: 'case-study' });
}

/* ------------------------------------------------------------------ the reference reader */

function citations(id) {
  const modules = courses.flatMap((c) => c.modules.filter((m) => m.officialReferences.includes(id)).map((m) => ({ c, m })));
  const inLabs = labList.filter((lab) => lab.basis.includes(id) || lab.explore.reveals.some((r) => r.reference === id)
    || lab.predict.answers.some((a) => (a.references ?? []).includes(id)) || (lab.predict.references ?? []).includes(id) || (lab.explain.references ?? []).includes(id));
  return { modules, inLabs };
}

function referenceScreen(id) {
  const r = references.get(id);
  const { modules, inLabs } = citations(id);
  const body = html`
    ${head('basis', X.kickers.reference, refLabel(r), r.summary)}
    <div class="lx-lab-status">${evidenceTag('framework-standard')}<span class="wb-muted">${X.forms[r.form]} · ${r.publisher}</span></div>
    <div class="wb-ls-intro">
      <section class="wb-ls-panel" aria-labelledby="lx-prov-h"><h2 id="lx-prov-h" class="lx-panel-h">${X.reference.provenance}</h2>${pairs([
        [X.reference.publisher, r.publisher],
        [X.reference.form, X.forms[r.form]],
        [X.reference.address, outLink(r.url, new URL(r.url).host + new URL(r.url).pathname)],
        [X.reference.checked, fill(X.reference.checkedText, { date: referenceData.checked })],
      ])}</section>
      <section class="wb-ls-panel" aria-labelledby="lx-limits-h"><h2 id="lx-limits-h" class="lx-panel-h">${X.reference.limits}</h2>${pairs([[X.reference.supports, codeText(r.can)], [X.reference.cannot, codeText(r.cannot)]])}</section>
    </div>
    ${section(X.reference.excerpt, r.excerpt
      ? html`<figure class="wb-ls-evidence lx-figure" data-evidence="framework-standard"><figcaption class="wb-ls-evidence-meta">${evidenceTag('framework-standard')}<b>${r.excerpt.heading}</b>${outLink(r.excerpt.url, /^\d/.test(r.excerpt.section) ? fill(X.reference.openSection, { section: r.excerpt.section }) : X.reference.openPublisher)}</figcaption>${quote(r)}</figure>`
      : html`<p class="wb-ls-empty lx-empty" data-empty="excerpt">${icon('info', 'wb-i-sm')}<span>${X.reference.noExcerpt}</span></p>`)}
    ${section(X.reference.citedBy, html`<div class="wb-ls-panel"><ul class="wb-ls-sources">
      ${modules.map(({ c, m }) => html`<li><a href="${R.course(c.id)}#module-${m.id}"><code>${m.id}</code> ${m.title}</a> <span class="wb-muted">${c.title}</span></li>`)}
      ${inLabs.map((lab) => html`<li><a href="${R.lesson(lab.course, lab.id)}">${fill(X.nav.lab, { nn: lab.number, title: lab.title })}</a> <span class="wb-muted">${courseTitle(lab.course)}</span></li>`)}
    </ul></div>`)}
    ${onward(html`<a class="wb-btn wb-btn-ghost" href="${R.catalog}" data-lx-back data-lab="${X.reference.backLab}" data-course="${X.reference.backCourse}" data-case="${X.reference.backCase}" data-path="${X.reference.backPath}">${X.reference.back}</a>`, outLink(r.url, X.reference.openDocument))}`;
  return frame({ route: R.reference(id), entry: 'catalog', inside: true, trail: [[R.catalog, 'catalog', C.nav.catalog]], glyph: 'basis', title: refLabel(r), crumbTitle: refCrumb(r), body, screen: 'reference' });
}

/* ------------------------------------------------------------------ outside the preview */

const outside = () => frame({
  route: '/designs/sidefx-learning-studio-enterprise-v04/outside', entry: 'none', glyph: 'home', title: 'Outside this preview', screen: 'outside',
  body: html`${head('home', 'Design preview', 'Outside this preview', 'This link leads to a part of the Workbench the expansion doesn’t change. Use the sidebar, the breadcrumb or the browser’s back button to return.')}`,
});

/* ------------------------------------------------------------------ write */

const pages = new Map();
pages.set('catalog.html', catalogScreen());
pages.set('path.html', pathScreen());
for (const c of courses) pages.set(`course-${c.id}.html`, courseScreen(c));
for (const lab of labList) {
  for (const [tab] of TABS) pages.set(fileOf(R.lesson(lab.course, lab.id, tab)), labPage(lab, tab));
  pages.set(fileOf(R.lesson(lab.course, lab.id, 'predict', 'assessment')), labPage(lab, 'predict', 'assessment'));
}
for (const id of references.keys()) pages.set(`reference-${id}.html`, referenceScreen(id));
if (caseStudy) pages.set('case-study.html', await caseScreen());
pages.set('outside.html', outside());
// The app's own pages, unchanged but for the expanded studio entries.
pages.set('projects.html', appPage(renderProjects(ctx(R.projects)).toString(), {}));
pages.set('project.html', appPage(renderProject(ctx(R.project)).toString(), {}, { composer: true }));
// Spring Bootcamp: each module's diagram, in a closed Reveal flow under the module's outcome (DIAGRAMS.md 6).
let springModule = 0;
const springCourse = appCoursePage(ctx(R.course(SPRING))).toString().replace(/<p class="wb-ls-module-outcome">[\s\S]*?<\/p>/g, (outcome) => {
  const m = SPRING_COURSE.modules[springModule++];
  return outcome + diagramReveal('spring-module:' + m.id, m.title).toString();
});
if (springModule !== SPRING_COURSE.modules.length) throw new Error('The Spring course modules differ from the course outline.');
pages.set('course-spring-bootcamp.html', appPage(springCourse, { entry: 'course:' + SPRING }));
pages.set('incident-clinic.html', appPage(casesPage(ctx(R.cases)).toString(), { entry: 'cases' }));
const modernize = diagramReveal('practice:modernize', K.lab.title).toString();
const modernization = appLabPage(ctx(R.modernization)).toString();
pages.set('modernization-lab.html', appPage(modernize ? replaceOnce(modernization, /<nav class="wb-row wb-ls-actions"/, (nav) => modernize + nav, 'modernization diagram') : modernization, { entry: 'lab' }));
pages.set('capstone-review.html', appPage(reviewPage(ctx(R.review)).toString(), { entry: 'review' }));

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await Promise.all([...pages].map(([name, markup]) => writeFile(join(out, name),
  localize(markup).replace('</body>', '<script type="module" src="panels.js"></script></body>').replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Generated by designs/sidefx-learning-studio-enterprise-v04/scripts/render.mjs. A design never ships. -->'))));
await writeFile(join(out, 'expansion.css'), await readFile(join(design, 'scripts/expansion.css'), 'utf8'));
await writeFile(join(out, 'diagram-reveal.css'), await readFile(join(design, 'scripts/diagram-reveal.css'), 'utf8'));
await writeFile(join(out, 'expansion.js'), await readFile(join(design, 'scripts/expansion.js'), 'utf8'));
// No frozen panels: the screens' resizable panels, held to their contract, and the module that puts the designs' splitter on them.
ajv.addSchema(await json(join(design, '../circuit-maintenance/contracts/panels.draft.schema.json')));
await writeFile(join(out, 'panels.json'), JSON.stringify(await checked(await json(join(design, 'data/panels.json')), 'panels.draft.schema.json', 'data/panels.json')));
await writeFile(join(out, 'panels.js'), await readFile(join(design, 'scripts/panels.js'), 'utf8'));

/* ------------------------------------------------------------------ the view the screens draw, for the contracts */

const view = {
  status: 'DRAFT_NOT_ADMITTED',
  manifest: manifest.package,
  source: { springRepository: 'BPMSoftwareSolutions/sfx-springboot', springRevision },
  project: { id: pid, route: R.project },
  navigation: navRows().map(({ entry, title, href, child }) => ({ entry, title, route: href, inCatalog: child })),
  courses: [
    { id: SPRING, title: SPRING_COURSE.title, route: R.course(SPRING), file: 'course-spring-bootcamp.html', maturity: 'interactive-lesson', lessons: springLessons, labs: [] },
    ...courses.map((c) => ({
      id: c.id, title: c.title, route: R.course(c.id), file: `course-${c.id}.html`, maturity: 'briefs',
      modules: c.modules.length, briefs: c.modules.reduce((n, m) => n + m.lessons.length, 0),
      labs: overlay.courses[c.id].labs, sharedLabs: overlay.courses[c.id].sharedLabs,
    })),
  ],
  labs: labList.map((lab) => ({
    id: lab.id, number: lab.number, course: lab.course, alsoIn: lab.alsoIn ?? [], title: lab.title, maturity: 'lab-design',
    tabs: TABS.map(([tab]) => ({ tab, route: R.lesson(lab.course, lab.id, tab), file: fileOf(R.lesson(lab.course, lab.id, tab)) })),
    assessment: { route: R.lesson(lab.course, lab.id, 'predict', 'assessment'), file: fileOf(R.lesson(lab.course, lab.id, 'predict', 'assessment')) },
    figures: Object.fromEntries(Object.entries(lab.code).map(([id, x]) => [id, x.kind])),
    pinned: Object.entries(lab.code).filter(([, x]) => x.kind === 'repository-source').map(([id, x]) => ({ id, path: x.path, first: x.first, last: x.last, digest: pinnedFile(x.path).digest })),
    answers: lab.predict.answers.length, correct: lab.predict.correct, terms: lab.explore.terms.map((t) => t.label),
    basis: lab.basis,
  })),
  references: [...references.values()].map((r) => ({ id: r.id, title: r.title, form: r.form, route: R.reference(r.id), file: `reference-${r.id}.html`, excerpt: Boolean(r.excerpt) })),
  caseStudy: caseStudy ? { route: R.caseStudy, file: 'case-study.html', invariants: caseStudy.invariants.length, scenarios: 6 } : null,
  unchanged: ['projects.html', 'project.html', 'course-spring-bootcamp.html', 'incident-clinic.html', 'modernization-lab.html', 'capstone-review.html'],
  files: [...pages.keys()].sort(),
};
await checked(view, 'view.draft.schema.json', 'view.json');
await writeFile(join(design, 'view.json'), JSON.stringify(view, null, 2) + '\n');

/* ------------------------------------------------------------------ cost, measured on what the screens read */

const bytes = (value) => Buffer.byteLength(JSON.stringify(value), 'utf8');
const cost = {
  catalog: bytes(view.courses),
  course: Object.fromEntries(courses.map((c) => [c.id, bytes(c) + bytes(overlay.courses[c.id])])),
  lab: Object.fromEntries(labList.map((lab) => [lab.id, {
    declaration: statSync(join(labDir, lab.id + '.json')).size,
    pinnedFiles: [...new Set(Object.values(lab.code).filter((x) => x.kind === 'repository-source').map((x) => x.path))].map((p) => ({ path: p, bytes: Buffer.byteLength(springFile(p).text, 'utf8') })),
  }])),
  reference: Math.max(...[...references.values()].map((r) => bytes(r))),
  pages: Object.fromEntries([...pages].map(([name, markup]) => [name, Buffer.byteLength(markup, 'utf8')])),
};
await writeFile(join(design, 'preview/cost.json'), JSON.stringify(cost, null, 2) + '\n').catch(async () => {
  await mkdir(join(design, 'preview'), { recursive: true });
  await writeFile(join(design, 'preview/cost.json'), JSON.stringify(cost, null, 2) + '\n');
});

console.log(`${pages.size} pages → ${out}`);

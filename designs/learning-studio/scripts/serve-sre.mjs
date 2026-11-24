import http from 'node:http';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import Ajv from 'ajv/dist/2020.js';
import { defaultViewLoader } from '../../../src/app.js';
import {
  learningCatalog, learningCaseStudy, learningCopy, learningHints, learningLabs,
  learningModules, learningReferences, learningSources, workbenchProjects,
} from '../../../src/content/workbench.js';
import { html, raw } from '../../../src/lib/html.js';
import { learningDiagrams } from '../../../src/policy/learning-diagram.js';
import { fenceLanguage, learningSourcePolicy, sourceLanguage } from '../../../src/policy/learning-source.js';
import { workbenchPolicy } from '../../../src/policy/workbench.js';
import { createLearningAdmin, isLearningRoute } from '../../../src/server/workbench/learning-admin.js';
import { pageCopy, ui } from '../../../src/views/workbench/copy.js';
import { icon } from '../../../src/views/workbench/icons.js';
import { crumb, pageTitle, paths, workbenchPage } from '../../../src/views/workbench/shell.js';
import { assertContract, contractId } from '../../../test/helpers/contracts.js';
import { loadLayer, ROOT } from '../../workspace-layer/scripts/layer.mjs';
import { workspaceUrl } from '../../workspace-layer/scripts/pages.mjs';
import { start } from '../../workspace-layer/scripts/serve.mjs';
import { cut } from '../../workspace-layer/scripts/today.mjs';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const copy = JSON.parse(read('../sre-integration.json'));
const ajv = new Ajv({ allErrors: true, strict: true });
const validate = ajv.compile(JSON.parse(read('../contracts/sre-integration.draft.schema.json')));
if (!validate(copy)) throw new Error(ajv.errorsText(validate.errors));

const placement = copy.placement;
const designRoot = path.join(ROOT, 'designs', placement.design);
const layer = loadLayer(designRoot);
if (layer.found.length) throw new Error(layer.found.join('\n'));
if (!Object.hasOwn(layer.workspaces, placement.workspace) || learningCaseStudy.id !== placement.caseStudy) {
  throw new Error('The Studio placement must reference a declared workspace and case study');
}
const project = workbenchProjects.find(({ id }) => id === learningCopy.project);
const catalogPath = paths.learning(project.id);
const casePath = paths.learningCaseStudy(project.id, placement.caseStudy);
const dashboardPath = `${catalogPath}/${copy.route}`;
const sourcePath = workspaceUrl(layer, placement.workspace);
const reviewPath = '/designs/learning-studio/sre/';
const stylesPath = '/designs/learning-studio/sre-integration.css';
const themeStyles = layer.layer.styles.find((href) => href.endsWith('/infographic.css'));
const studioLabel = learningCopy.nav.label;
const loadView = defaultViewLoader();
const viewContract = contractId('workbench/view.schema.json');
const nav = {
  pinned: [], groups: [], archivedCount: 0,
  projects: [{ id: project.id, name: project.name, color: project.color, conversations: [], count: 0 }],
};
const { capability, namespace } = workbenchPolicy.ov3;
const network = { capability, namespace, state: 'disabled' };
assertContract(`${viewContract}#/$defs/nav`, nav);
assertContract(`${viewContract}#/$defs/networkState`, network);
const composer = { maxChars: workbenchPolicy.limits.objectiveMaxChars };
const base = { nav, network, composer, run: { canRun: false, reason: 'needs-identity' } };

const ctx = (url, data, page) => ({ origin: url.origin, path: url.pathname, asset: (href) => href, data, page });
const send = (res, status, body, headers = {}) =>
  res.writeHead(status, { 'cache-control': 'no-store', 'content-type': 'text/html; charset=utf-8', ...headers }).end(body);
const notFound = (_req, res) => send(res, 404, '');
const link = (href, glyph, label, cls = 'wb-btn-ghost') =>
  html`<a class="wb-btn ${cls}" href="${href}">${icon(glyph, 'wb-i-sm')}${label}</a>`;

function insert(markup, slot, content) {
  if (!slot || !markup.includes(slot)) throw new Error('Missing Learning Studio preview slot');
  return markup.replace(slot, () => String(content));
}

function themeOf(req) {
  const remembered = req.headers.cookie?.split(/;\s*/).find((part) => part.startsWith(`${layer.layer.themes.cookie}=`))?.split('=')[1];
  return layer.layer.themes.list.some(({ id }) => id === remembered) ? remembered : layer.layer.themes.default;
}

function themed(markup, theme) {
  const themedRoot = insert(markup, '<html lang="en">', html`<html lang="en" data-theme="${theme}">`);
  const themedMeta = insert(themedRoot,
    '<meta name="color-scheme" content="dark">',
    html`<meta name="color-scheme" content="${theme}">`);
  return insert(themedMeta, '</head>', html`<link rel="stylesheet" href="${themeStyles}"><link rel="stylesheet" href="${stylesPath}"></head>`);
}

function studioNav(markup, current) {
  const sidebar = cut(markup, /<nav class="wb-ls-side"/, 'nav');
  const row = html`<a class="wb-ls-side-row" href="${dashboardPath}"${current ? raw(' aria-current="page"') : ''}>${icon(copy.icon, 'wb-i-xs')}<span>${copy.title}</span></a>`;
  const palette = html`<a class="wb-pal-item" href="${dashboardPath}" role="option" id="wb-pal-sre" tabindex="-1" aria-selected="false" data-wb-pal="${`${copy.title} ${studioLabel}`.toLowerCase()}">${icon(copy.icon, 'wb-i-sm')}<span class="wb-pal-t">${copy.title}</span><span class="wb-pal-hint">${studioLabel}</span></a>`;
  const paletteGroup = new RegExp(`<div class="wb-pal-grp" role="group" aria-label="${studioLabel}">`);
  const group = cut(markup, paletteGroup, 'div');
  return insert(insert(markup, sidebar, sidebar?.replace('</nav>', () => `${row}</nav>`)),
    group, group?.slice(0, -6) + palette + '</div>');
}

async function renderStudio(req, res, url, _viewer, kind, page, data) {
  const view = await loadView(`workbench-${kind}`);
  let markup = String(view.default(ctx(url, data, page)));
  if (kind === 'learning') {
    const builder = String(html`<a class="wb-proj-card wb-pc-${project.color}" href="${paths.learningSceneBuilder(project.id)}">`);
    const card = html`<a class="wb-proj-card wb-pc-${project.color}" href="${dashboardPath}"><span class="wb-pc-ico">${icon(copy.icon)}</span><div><b>${copy.title}</b><span>${copy.summary}</span></div>${icon('arrow-right', 'wb-i-sm')}</a>`;
    markup = insert(markup, builder, `${card}${builder}`);
  }
  if (kind === 'learning-case-study') {
    const head = cut(markup, /<div class="wb-page-head">/, 'div');
    markup = insert(markup, head, html`${raw(head)}<div class="ls-sre-case-action">${link(dashboardPath, copy.icon, copy.open, 'wb-btn-primary')}</div>`);
  }
  send(res, 200, themed(studioNav(markup, false), themeOf(req)));
}

const learning = createLearningAdmin({
  catalog: learningCatalog, copy: learningCopy, sources: learningSources, sourcePolicy: learningSourcePolicy,
  languageOf: sourceLanguage, fenceLanguage, hints: learningHints, references: learningReferences,
  caseStudy: learningCaseStudy, labs: learningLabs, modules: learningModules, diagrams: learningDiagrams,
  renderPage: renderStudio, notFound,
});

const studioCrumb = () => crumb(catalogPath, 'catalog', studioLabel);

function review(req, res, url) {
  const body = html`<div class="wb-page wb-ls-page">
    <div class="wb-page-head"><div><h1>${copy.review.title}</h1><p class="wb-lede">${copy.summary}</p></div></div>
    <div class="wb-row ls-sre-case-action">
      ${link(dashboardPath, copy.icon, copy.open, 'wb-btn-primary')}
      ${link(catalogPath, 'catalog', copy.review.catalog)}
      ${link(casePath, 'ledger', copy.review.caseStudy)}
    </div>
  </div>`;
  const page = workbenchPage(ctx(url, { ...base, project }), {
    title: copy.review.title, where: { kind: 'project', id: project.id, entry: 'catalog', inside: true },
    top: html`${studioCrumb()}${pageTitle(copy.icon, copy.review.title)}`, body,
  });
  send(res, 200, themed(studioNav(String(page), false), themeOf(req)));
}

async function dashboard(req, res, url) {
  const source = await upstream(req, sourcePath, url.search, 'GET');
  const document = await source.text();
  if (!source.ok) return send(res, source.status, document);
  const theme = /<html lang="en" data-theme="([a-z]+)">/.exec(document)?.[1];
  const form = cut(document, /<form class="ws-split"/, 'form');
  const themes = cut(document, /<nav class="ws-themes"/, 'nav');
  if (!form || !themes || !theme) throw new Error('Missing SRE workspace form, theme controls or theme');
  // The Studio shell supplies the breadcrumb. Keep the rest of the workspace, including all form controls, intact.
  const workspaceCrumbs = cut(form, /<nav class="ws-crumbs"/, 'nav');
  const body = (workspaceCrumbs ? form.replace(workspaceCrumbs, '') : form)
    .replace(/<div class="ws-top">\s*<\/div>/, '')
    .replaceAll(`href="${placement.workspace}/report.`, `href="${dashboardPath}/report.`);
  const bar = html`<div class="ls-sre-toolbar"><h1 class="visually-hidden">${copy.title}</h1><span class="wb-tag wb-tag-muted">${icon('info', 'wb-i-xs')}${copy.provenance}</span>${raw(themes.replaceAll(sourcePath, dashboardPath))}</div>`;
  const page = workbenchPage(ctx(url, { ...base, project }), {
    title: copy.title,
    where: { kind: 'project', id: project.id, entry: copy.route },
    top: html`${crumb(paths.projects(), 'folders', ui.side.projects)}${studioCrumb()}${crumb(casePath, 'ledger', learningCaseStudy.title)}${pageTitle(copy.icon, copy.title)}`,
    bar, sideClosed: true, mainClass: 'ls-sre-main',
    styles: layer.layer.styles.filter((href) => href !== themeStyles)
      .map((href) => href.replace(/^\/public/, '')).filter((href) => href !== '/css/site.css' && href !== '/css/workbench.css'),
    scripts: layer.layer.scripts,
    body: html`<div class="ws-body">${raw(body)}</div>`,
  });
  const cookies = source.headers.getSetCookie();
  return send(res, 200, themed(studioNav(String(page), true), theme), cookies.length ? { 'set-cookie': cookies } : {});
}

const port = Number(process.argv[2] ?? 4184);
const workspace = await start(0, designRoot);
const origin = new URL(workspace.url).origin;

function upstream(req, pathname, search, method = req.method) {
  const url = new URL(origin);
  url.pathname = pathname;
  url.search = search;
  return fetch(url, {
    method, redirect: 'manual',
    headers: req.headers.cookie ? { cookie: req.headers.cookie } : {},
  });
}

async function answer(req, res) {
  const url = new URL(req.url, 'http://127.0.0.1');
  url.host = req.headers.host ?? url.host;
  const pathname = url.pathname;
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '', { allow: 'GET, HEAD' });
  if (pathname === '/' || pathname === reviewPath.slice(0, -1)) return res.writeHead(302, { location: reviewPath }).end();
  if (pathname === reviewPath) return review(req, res, url);
  if (pathname === stylesPath) return send(res, 200, read('../sre-integration.css'), { 'content-type': 'text/css; charset=utf-8' });
  if (pathname === dashboardPath) return dashboard(req, res, url);

  const route = paths.parse(pathname);
  if (route && isLearningRoute(route) && route.kind !== 'learning-scene-builder') {
    return learning({ req, res, url, route, project, base });
  }
  if (route?.kind === 'projects' || (route?.kind === 'project' && route.id === project.id)) {
    const view = await loadView(`workbench-${route.kind}`);
    const data = { ...base, project, conversations: [] };
    return send(res, 200, themed(studioNav(String(view.default(ctx(url, data, pageCopy[route.kind]))), false), themeOf(req)));
  }

  const report = pathname === `${dashboardPath}/report.html` || pathname === `${dashboardPath}/report.md`;
  const target = report ? pathname.replace(dashboardPath, sourcePath) :
    /^\/(css|js|img|fonts)\/|^\/(?:favicon\.(?:ico|svg)|apple-touch-icon\.png|site\.webmanifest)$/.test(pathname) ? `/public${pathname}` : pathname;
  const response = await upstream(req, target, url.search);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (response.body) return Readable.fromWeb(response.body).pipe(res);
  res.end();
}

const server = http.createServer((req, res) => {
  answer(req, res).catch((error) => {
    console.error(error);
    if (res.headersSent) return res.destroy();
    send(res, 500, '');
  });
});
server.on('error', async (error) => { await workspace.close(); throw error; });
server.listen(port, '127.0.0.1', () => {
  const ready = `http://127.0.0.1:${server.address().port}`;
  console.log(`${copy.review.title}\n  Review     ${ready}${reviewPath}\n  Dashboard  ${ready}${dashboardPath}`);
});

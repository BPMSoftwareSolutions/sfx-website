// @ts-check
import { html, raw } from '../../lib/html.js';
import { fill } from '../../lib/workspace/bindings.js';
import { renderWorkspace } from '../../lib/workspace/render.js';
import { learningCaseStudy } from '../../content/workbench.js';
import { INFOGRAPHIC_SCRIPT, MODEL_SCRIPT, SCENE_SCRIPT, TIMELINE_SCRIPT } from '../../policy/infographic.js';
import { languageById } from '../../policy/learning-source.js';
import { SPATIAL_ENGINE } from '../../policy/learning-spatial.js';
import { learningWorkspacePlacements, workspaceLayer } from '../../policy/workspace.js';
import { ui } from '../workbench/copy.js';
import { icon, iconNames } from '../workbench/icons.js';
import { studioEntries } from '../workbench/learning-nav.js';
import { crumb, pageTitle, paths, workbenchPage } from '../workbench/shell.js';
import { workspaceFigures } from '../workbench/workspace-figures.js';
import { coachView, word as coachWord } from '../workbench/workspace-coach.js';

const L = { ...workspaceLayer, icon, iconNames, languageById };
const settings = L.layer;

/** @param {string} side @param {{title: string, open: boolean, html: string}} p */
function panel(side, p) {
  const contents = html`<details class="ws-panel ws-panel-${side}" data-ws-panel="${side}"${p.open ? raw(' open') : ''}>
    <summary class="ws-panel-title">${p.title}</summary>
    <div class="ws-panel-body" data-ws-panel-body="${side}">${raw(p.html)}</div>
  </details>`;
  const handle = html`<div class="ws-splitter" data-ws-splitter="${side}" role="separator" aria-orientation="vertical" aria-label="${fill(L.words.resize, { panel: p.title })}" tabindex="0"></div>`;
  return side === 'left' ? html`${contents}${handle}` : html`${handle}${contents}`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { project, workspace, inputs, figure, coach: coachData, token } = ctx.data;
  const copy = learningWorkspacePlacements.get(workspace);
  const { workspace: id, caseStudy } = copy.placement;
  const href = paths.learningWorkspace(project.id, workspace);
  const theme = inputs.theme ?? L.workspaces[id].theme ?? settings.themes.default;
  const figures = workspaceFigures(href, inputs, figure);
  const drawn = renderWorkspace(L, id, { inputs, theme, figures, workspaceHref: href });
  if (drawn.findings.length) throw new Error(drawn.findings.join('\n'));
  const catalog = studioEntries(project.id)[0];
  const themes = html`<nav class="ws-themes" aria-label="${L.words.theme}" data-ws-themes>
    ${settings.themes.list.map((/** @type {any} */ t) => html`<a class="ws-theme" href="${paths.withQuery(href, { ...drawn.query, theme: t.id })}"${theme === t.id ? raw(' aria-current="page"') : ''}>${t.label}</a>`)}
  </nav>`;
  const bar = html`<div class="wb-ws-toolbar"><h1 class="visually-hidden">${copy.title}</h1>
    <span class="wb-tag wb-tag-muted">${icon('info', 'wb-i-xs')}${copy.provenance}</span>${themes}</div>`;
  // The coach stands at the top of the right panel's body; its posts go through the shells drawn after the panels' own form.
  const coach = coachData ? coachView(coachData, { token }) : null;
  const right = coach ? { title: coachWord('panel.label'), open: true, ...drawn.panels.right, html: `${coach.panel}${drawn.panels.right?.html ?? ''}` } : drawn.panels.right;
  const body = html`${drawn.panels.left ? panel('left', drawn.panels.left) : ''}
    <div class="ws-view" data-ws-view>${drawn.top ? html`<div class="ws-top">${raw(drawn.top)}</div>` : ''}<div class="wb-page wb-ls-page">${raw(drawn.html)}</div></div>
    ${right ? panel('right', right) : ''}`;
  const workspaceBody = drawn.form
    ? html`<form class="ws-split" method="get" action="${href}" aria-label="${drawn.title}" data-ws-split data-ws-inputs data-ws-lit="${settings.lit.ms}"><input type="hidden" name="theme" value="${theme}">${body}</form>`
    : html`<div class="ws-split" data-ws-split data-ws-lit="${settings.lit.ms}">${body}</div>`;
  return workbenchPage(ctx, {
    title: copy.title, theme, mainClass: 'wb-ws-main', sideClosed: true,
    where: { kind: 'project', id: project.id, entry: `workspace:${workspace}` },
    top: html`${crumb(paths.projects(), 'folders', ui.side.projects)}${crumb(catalog.href, catalog.icon, catalog.title)}${caseStudy ? crumb(paths.learningCaseStudy(project.id, caseStudy), 'ledger', learningCaseStudy.title) : ''}${pageTitle(copy.icon, copy.title)}`,
    styles: settings.styles,
    scripts: [SPATIAL_ENGINE, TIMELINE_SCRIPT, MODEL_SCRIPT, SCENE_SCRIPT, INFOGRAPHIC_SCRIPT, ...settings.scripts],
    bar, body: html`<div class="ws-body">${figure ? (figures.selected ?? '') : workspaceBody}${coach && !figure ? coach.shells : ''}</div>`,
  });
}

// @ts-check
/**
 * A project (/admin/workbench/p/{id}). A project that declares a program (docs/gcp-integration-plan.md GD7, R1,
 * screen 16) shows the program's board: done when and its questions, the demonstrations with their units and states,
 * the owner inputs, a composer that starts a unit, and the project's conversations. Any other project shows its name
 * and color, a composer that starts a conversation in it (the hidden project field), its conversations, and the
 * project workspace that is coming soon.
 * ctx.data: contracts/workbench/view.schema.json#/$defs/project.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, crumb, pageTitle, paths } from '../workbench/shell.js';
import { composer } from '../workbench/composer.js';
import { conversationItem, emptyState, feature } from '../workbench/lists.js';
import { programBoard, programHero, programTabs } from '../workbench/program.js';
import { projectLearning } from '../workbench/learning-nav.js';
import { icon } from '../workbench/icons.js';
import { ui, fill, conversationCount } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const top = html`${crumb(paths.projects(), 'folders', ui.side.projects)}${pageTitle('folder', p.name, `wb-pc-${p.color}`)}`;
  if (d.program) {
    return workbenchPage(ctx, {
      title: `${p.name} · ${ui.brand}`,
      where: { kind: 'project', id: p.id },
      styles: ['/css/workbench-machinery.css'],
      top,
      body: html`<div class="wb-page">${programHero(d, d.program.source)}${programTabs(d, 'demonstrations')}${programBoard(d)}</div>`,
    });
  }
  const f = ui.projectsPage.features;
  const blocked = d.run.canRun ? '' : (ui.composer.blocked[d.run.reason ?? 'needs-identity'] ?? '');
  return workbenchPage(ctx, {
    title: `${p.name} · ${ui.brand}`,
    where: { kind: 'project', id: p.id },
    top,
    body: html`<div class="wb-page">
      <div class="wb-page-head">
        <div class="wb-proj-hero wb-pc-${p.color}"><span class="wb-pc-ico">${icon('folder')}</span><div><h1>${p.name}</h1><p class="wb-sub">${conversationCount(d.conversations.length)} · ${ui.projectPage.soon}</p></div></div>
        <div class="wb-row"><a class="wb-btn wb-btn-ghost" href="${paths.projects()}">${icon('sliders', 'wb-i-sm')}${ui.projectPage.manage}<span class="wb-badge-soon">${ui.soon}</span></a></div>
      </div>
      ${p.description ? html`<p class="wb-lede">${p.description}</p>` : ''}
      <div class="wb-proj-composer">${composer(d, { action: paths.project(p.id), project: p.id, placeholder: fill(ui.composer.placeholderProject, { project: p.name }) })}</div>
      ${blocked ? html`<p class="wb-blocked-note wb-blocked-left">${icon('lock', 'wb-i-xs')}<span>${blocked}</span></p>` : ''}
      ${projectLearning(p)}
      <div class="wb-section-h"><h2>${ui.projectPage.conversations}</h2><span class="wb-muted wb-hide-phone">${ui.projectPage.dragHint}</span></div>
      ${d.conversations.length
        ? html`<div class="wb-conv-list">${d.conversations.map((/** @type {any} */ s) => conversationItem(d, s))}</div>`
        : emptyState('folder-move', ui.projectPage.empty, ui.projectPage.emptyText)}
      <div class="wb-section-h"><h2>${ui.projectPage.workspace}</h2><span class="wb-soon">${icon('sparkle', 'wb-i-xs')}${ui.comingSoon}</span></div>
      <div class="wb-feature-grid">${feature('file', f.instructions)}${feature('database', f.context)}${feature('user', f.members)}</div>
    </div>`,
  });
}

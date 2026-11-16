// @ts-check
/**
 * Projects (/admin/workbench/projects): every declared project with its conversation count, how moving
 * conversations into projects works today, and what managing projects will add (coming soon).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/projects (the projects are nav.projects).
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle, paths } from '../workbench/shell.js';
import { feature } from '../workbench/lists.js';
import { projectsArt } from '../workbench/art.js';
import { icon } from '../workbench/icons.js';
import { ui, pageCopy, conversationCount } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const c = ui.projectsPage;
  const f = c.features;
  /** @type {any[]} */
  const projects = d.nav.projects;
  const lead = projects[0];
  return workbenchPage(ctx, {
    title: `${pageCopy.projects.title} · ${ui.brand}`,
    where: { kind: 'projects' },
    top: pageTitle('folders', ui.side.projects),
    body: html`<div class="wb-page">
      <div class="wb-page-head">
        <div><p class="wb-kicker">${icon('folders', 'wb-i-xs')}${c.kicker}</p><h1>${c.title} <span class="wb-soon">${icon('sparkle', 'wb-i-xs')}${ui.comingSoon}</span></h1><p class="wb-lede">${c.lede}</p></div>
        <div class="wb-row"><button class="wb-btn wb-btn-ghost" type="button" aria-disabled="true">${icon('folder-plus', 'wb-i-sm')}${c.newProject}<span class="wb-badge-soon">${ui.soon}</span></button></div>
      </div>
      <div class="wb-soon-hero">
        <div class="wb-soon-copy"><h2>${c.heroTitle}</h2><p>${c.heroText}</p><div class="wb-row"><a class="wb-btn wb-btn-primary" href="${paths.home()}">${icon('compose', 'wb-i-sm')}${c.newObjective}</a></div></div>
        ${lead ? projectsArt({ name: lead.name, sub: conversationCount(lead.count), badge: String(projects.length) }) : ''}
      </div>
      <div class="wb-section-h"><h2>${c.yours}</h2><span class="wb-muted">${projects.length}</span></div>
      <div class="wb-proj-cards">${projects.map((p) => html`<a class="wb-proj-card wb-pc-${p.color}" href="${paths.project(p.id)}"><span class="wb-pc-ico">${icon('folder')}</span><div><b>${p.name}</b><span>${conversationCount(p.count)}</span></div>${icon('arrow-right', 'wb-i-sm')}</a>`)}</div>
      <div class="wb-section-h"><h2>${c.next}</h2><span class="wb-soon">${icon('sparkle', 'wb-i-xs')}${ui.comingSoon}</span></div>
      <div class="wb-feature-grid">${feature('folder-plus', f.organize)}${feature('file', f.instructions)}${feature('database', f.context)}${feature('user', f.members)}${feature('hexagons', f.groups)}${feature('receipt', f.receipts)}</div>
    </div>`,
  });
}

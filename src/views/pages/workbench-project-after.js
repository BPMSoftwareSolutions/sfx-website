// @ts-check
/**
 * A program's After the MVP tab (/admin/workbench/p/{project}/after; docs/gcp-integration-plan.md R2, screen 19): the
 * progression's stages, the tracks beside them, the provider verticals and what stays fixed, from the program's
 * declared data. Only a viewer the project shows itself to reaches it (GD15).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/projectAfter.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, crumb, pageTitle, paths } from '../workbench/shell.js';
import { programHero, programTabs } from '../workbench/program.js';
import { afterBody } from '../workbench/after.js';
import { pageCopy, ui } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  return workbenchPage(ctx, {
    title: `${pageCopy['project-after'].title} · ${p.name} · ${ui.brand}`,
    where: { kind: 'project', id: p.id },
    styles: ['/css/workbench-machinery.css'],
    top: html`${crumb(paths.projects(), 'folders', ui.side.projects)}${pageTitle('folder', p.name, `wb-pc-${p.color}`)}`,
    body: html`<div class="wb-page">${programHero(d, d.after.source)}${programTabs(d, 'after')}${afterBody(d)}</div>`,
  });
}

// @ts-check
/**
 * A program's After the MVP tab (/admin/workbench/p/{project}/after). ctx.data: contracts/workbench/view.schema.json#/$defs/projectAfter.
 * FOUNDATION STUB (docs/gcp-integration-plan.md section 10): replaced by the designed view.
 */
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { pageCopy, ui } from '../workbench/copy.js';
import { afterBody } from '../workbench/stub.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  void ui;
  return workbenchPage(ctx, {
    title: `${pageCopy['project-after'].title} · ${ui.brand}`,
    where: { kind: 'project', id: d.project.id },
    top: pageTitle('folders', d.project.name),
    body: afterBody(d),
  });
}

// @ts-check
/**
 * An admitted assembly, read-only (/admin/workbench/compose/assemblies/{id}; docs/capability-composer-plan.md CC11,
 * PM3; screens 30 and 31): not published today (U30), and the page says so.
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/assembly.
 */
import { html } from '../../lib/html.js';
import { cc, composeCrumb, composePage } from '../workbench/compose/frame.js';
import { assemblyBody } from '../workbench/compose/simulate.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return composePage(ctx, {
    title: cc.frame.surface,
    top: html`${composeCrumb()}`,
    mode: 'assembly',
    body: html`<div class="wb-page">${assemblyBody(d)}</div>`,
  });
}

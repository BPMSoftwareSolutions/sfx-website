// @ts-check
/**
 * An admitted assembly, read-only (/admin/workbench/compose/assemblies/{id}; docs/capability-composer-plan.md CC11,
 * PM3; screens 30 and 31): no assembly read is published today (U30), and the page says so plainly, as an ordinary
 * workbench page: nothing is drawn from memory or guessed, so there is no canvas, no revision and no way to change it.
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/assembly.
 */
import { html } from '../../lib/html.js';
import { cc, composeCrumb, composePage } from '../workbench/compose/frame.js';
import { pageTitle } from '../workbench/shell.js';
import { assemblyBody } from '../workbench/compose/simulate.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return composePage(ctx, {
    title: `${cc.simulate.assembly.page} · ${cc.frame.surface}`,
    top: html`${composeCrumb()}${pageTitle('assembly', cc.simulate.assembly.page)}`,
    body: html`<div class="wb-page">${assemblyBody(d)}</div>`,
  });
}

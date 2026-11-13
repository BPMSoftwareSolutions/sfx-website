// @ts-check
/**
 * A composition's simulate page (/admin/workbench/compose/{id}/simulate; docs/capability-composer-plan.md 6.3). Reads only: it
 * admits nothing (CC7).
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/simulate.
 */
import { html } from '../../lib/html.js';
import { cc, composeCrumb, composePage, compositionTitle, modeTabs } from '../workbench/compose/frame.js';
import { simulateBody } from '../workbench/compose/simulate.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return composePage(ctx, {
    title: `${d.composition.title} · ${cc.frame.surface}`,
    top: html`${composeCrumb()}${compositionTitle(d)}`,
    bar: html`<div class="wb-cc-bar">${modeTabs(d.composition.id, 'simulate')}</div>`,
    mode: 'simulate',
    body: html`<div class="wb-page">${simulateBody(d)}</div>`,
  });
}

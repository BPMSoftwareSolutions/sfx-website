// @ts-check
/**
 * A composition's review before admission (/admin/workbench/compose/{id}/review; docs/capability-composer-plan.md 6.3
 * screens 27 to 29, PM1; the design's screens/promote.js review): the top bar, the band with the modes and the status
 * strip, and the review in the canvas's place. A GET that reads only: it proposes and admits nothing (CC7, CC10).
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/review.
 */
import { html } from '../../lib/html.js';
import { cc, composeCrumb, composePage, compositionTitle, modeTabs } from '../workbench/compose/frame.js';
import { statusStrip } from '../workbench/compose/canvas.js';
import { reviewBody } from '../workbench/compose/simulate.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return composePage(ctx, {
    title: `${d.composition.title} · ${cc.frame.modes.review} · ${cc.frame.surface}`,
    top: html`${composeCrumb()}${compositionTitle(d)}`,
    bar: html`<div class="wb-cc-bar">${modeTabs(d.composition.id, 'review')}${statusStrip({ ...d, status: d.review.status })}</div>`,
    mode: 'review',
    raw: true,
    body: reviewBody(d),
  });
}

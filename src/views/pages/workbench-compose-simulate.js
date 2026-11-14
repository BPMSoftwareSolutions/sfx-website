// @ts-check
/**
 * A composition's simulate page (/admin/workbench/compose/{id}/simulate; docs/capability-composer-plan.md 3.6, 6.3
 * screens 16 to 20; the design's CC.page in mode simulate): the top bar (Compose, the title and its menu), the band with
 * the modes and the status strip, then the stage (the three simulations side by side, or one simulation's banner, over
 * the canvas, read only) and, for a simulation, its panel. A GET that reads only: it admits nothing (CC7, X2).
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/simulate.
 */
import { html } from '../../lib/html.js';
import { cc, composeCrumb, composePage, compositionTitle, modeTabs } from '../workbench/compose/frame.js';
import { statusStrip } from '../workbench/compose/canvas.js';
import { simulateBody } from '../workbench/compose/simulate.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return composePage(ctx, {
    title: `${d.composition.title} · ${cc.frame.modes.simulate} · ${cc.frame.surface}`,
    top: html`${composeCrumb()}${compositionTitle(d)}`,
    bar: html`<div class="wb-cc-bar">${modeTabs(d.composition.id, 'simulate')}${statusStrip({ ...d, status: d.simulate.status })}</div>`,
    mode: 'simulate',
    raw: true,
    // A simulation's panel is the phone's sheet beside its banner.
    mainClass: d.simulate.kind ? 'has-sheet' : undefined,
    body: simulateBody(d),
  });
}

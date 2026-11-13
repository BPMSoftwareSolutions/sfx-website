// @ts-check
/**
 * A composition in the Capability Composer (/admin/workbench/compose/{id}; docs/capability-composer-plan.md 6.7; the
 * design's CC.page): the top bar (Compose, the title and its menu), the band with the modes and the status strip, then
 * the regions: the catalog panel, the stage (the canvas's toolbar, the canvas, the outline form), the inspector and the
 * OV3 panel. Each region is drawn by its own module (src/views/workbench/compose/) from its own part of ctx.data
 * (contracts/workbench/compose-view.schema.json composer). Nothing on the page runs anything (CC1, CC7).
 */
import { html } from '../../lib/html.js';
import { absence, cc, composeCrumb, composePage, compositionTitle, deleteConfirm, modeTabs, sessionNote } from '../workbench/compose/frame.js';
import { catalogPanel } from '../workbench/compose/catalog.js';
import { canvasSvg, canvasToolbar, statusStrip } from '../workbench/compose/canvas.js';
import { inspectorPanel } from '../workbench/compose/inspector.js';
import { outlineForm } from '../workbench/compose/outline.js';
import { ov3Panel } from '../workbench/compose/ov3.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  void absence;
  return composePage(ctx, {
    title: `${d.composition.title} · ${cc.frame.surface}`,
    top: html`${composeCrumb()}${compositionTitle(d)}`,
    bar: html`<div class="wb-cc-bar">${modeTabs(d.composition.id, 'compose')}${statusStrip(d)}</div>`,
    mode: 'compose',
    raw: true,
    body: html`<div class="wb-cc" id="wb-view" tabindex="-1">
      ${catalogPanel(d)}
      <section class="wb-cc-stage" aria-label="${cc.frame.regions.canvas}">
        ${canvasToolbar(d)}
        ${deleteConfirm(d)}${sessionNote(d.run)}
        <div class="wb-cc-canvas">${canvasSvg(d.canvas)}</div>
        ${outlineForm(d)}
      </section>
      ${inspectorPanel(d)}
      ${ov3Panel(d)}
    </div>`,
  });
}

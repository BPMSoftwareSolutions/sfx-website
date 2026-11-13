// @ts-check
/**
 * A composition in the Capability Composer (/admin/workbench/compose/{id}; docs/capability-composer-plan.md 6.7; the
 * design's CC.page): the top bar (Compose, the title and its menu), the band with the modes and the status strip, then
 * the regions: the catalog panel, the stage (the canvas's toolbar, the canvas, the outline form), and one panel on the
 * right: the inspector while something is selected, else the OV3 panel (?panel= names either). Each region is drawn by
 * its own module (src/views/workbench/compose/) from its own part of ctx.data (contracts/workbench/compose-view.schema.json
 * composer). Nothing on the page runs anything (CC1, CC7).
 *
 * On a phone the canvas gives way to the outline form and each panel is a sheet (6.7, 6.8): the one ?panel= names, else
 * the inspector while something is selected; the panel bar switches between them with links, so it works without a
 * script.
 *
 * Navigation (6.8): a change of meaning's notice offers Undo in the toast, posted here at the candidate revision shown;
 * while the composition's own conversation has a turn in flight the OV3 pill says so. For screen readers, a polite status
 * line outside the swapped regions, with the frame's words in its data attributes, which public/js/workbench-compose.js
 * fills while a card is moved or a connector drawn (contracts/ui/workbench-compose-hooks.json).
 */
import { html, cx } from '../../lib/html.js';
import { cc, composeCrumb, composePage, compositionTitle, deleteConfirm, modeTabs, paths, sessionNote } from '../workbench/compose/frame.js';
import { catalogPanel } from '../workbench/compose/catalog.js';
import { canvasSvg, canvasToolbar, statusStrip } from '../workbench/compose/canvas.js';
import { inspectorPanel } from '../workbench/compose/inspector.js';
import { outlineForm } from '../workbench/compose/outline.js';
import { ov3Panel } from '../workbench/compose/ov3.js';
import { icon } from '../workbench/icons.js';

/** @typedef {'catalog'|'inspector'|'ov3'} Panel */

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const at = paths.composition(d.composition.id);
  const inspecting = Boolean(d.selection.card || d.selection.binding || d.selection.inspect);
  /** @type {Panel | undefined} */
  const asked = d.panel;
  /** The right column: the inspector while something is selected or it is asked for, else the OV3 panel. @type {'inspector'|'ov3'} */
  const right = asked === 'ov3' || (asked !== 'inspector' && !inspecting) ? 'ov3' : 'inspector';
  /** The phone's sheet: the panel named, else the inspector while something is selected. @type {Panel | undefined} */
  const sheet = asked ?? (inspecting ? 'inspector' : undefined);
  const R = cc.frame.regions;
  const A = cc.frame.announce;
  /** @type {[Panel, string, string][]} */
  const bar = [['catalog', 'catalog', R.catalog], ['inspector', 'inspector', R.inspector], ['ov3', 'chat', R.ov3]];
  const thread = d.ov3.thread;
  return composePage(ctx, {
    title: `${d.composition.title} · ${cc.frame.surface}`,
    top: html`${composeCrumb()}${compositionTitle(d)}`,
    bar: html`<div class="wb-cc-bar">${modeTabs(d.composition.id, 'compose')}${statusStrip(d)}</div>`,
    mode: 'compose',
    mainClass: cx(sheet && 'has-sheet'),
    raw: true,
    busy: thread.state === 'ok' && thread.polling === true,
    undoAt: at,
    body: html`<div class="wb-cc" id="wb-view" tabindex="-1">
      ${catalogPanel(d, { sheet: sheet === 'catalog', close: at })}
      <section class="${cx('wb-cc-stage', d.outline && 'is-outline')}" aria-label="${R.canvas}">
        ${canvasToolbar(d)}
        ${deleteConfirm(d)}${sessionNote(d.run)}
        <div class="wb-cc-canvas">${canvasSvg(d.canvas)}</div>
        ${outlineForm(d)}
      </section>
      ${right === 'inspector' ? inspectorPanel(d, asked ? { sheet: sheet === 'inspector' } : {}) : ov3Panel(d, ctx, { sheet: sheet === 'ov3', close: at })}
    </div>
    <nav class="wb-cc-sheetbar" aria-label="${cc.frame.panels}">${bar.map(([panel, ic, label]) => html`<a href="${paths.withQuery(at, { panel })}"${panel === sheet ? html` aria-current="true"` : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span></a>`)}</nav>
    <p class="visually-hidden" role="status" aria-live="polite" data-wb-say data-wb-say-move="${A.move}" data-wb-say-drag="${A.drag}" data-wb-say-at="${A.at}" data-wb-say-placed="${A.placed}" data-wb-say-stays="${A.stays}" data-wb-say-connect="${A.connect}" data-wb-say-connect-none="${A.connectNone}" data-wb-say-draw="${A.draw}" data-wb-say-over="${A.over}" data-wb-say-bind="${A.bind}" data-wb-say-cancelled="${A.cancelled}"></p>`,
  });
}

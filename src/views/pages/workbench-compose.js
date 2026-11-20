// @ts-check
/**
 * A composition in the Capability Composer (/admin/workbench/compose/{id}; docs/capability-composer-plan.md 6.7; the
 * design's CC.page): the top bar (Compose, the title and its menu), the band with the modes and the status strip, then
 * the regions: the catalog panel, the work area (the stage: the canvas's toolbar, the canvas, the outline form; and the
 * inspector while something is selected or ?panel=inspector asks for it), and the OV3 panel, always (6.7: the composition's
 * conversation stays in view whatever is selected, so the person can ask OV3 at any moment). Where the work area is wide
 * enough the inspector is a column between the stage and the OV3 panel; where it is not, it opens over the stage's right
 * edge (public/css/workbench-compose.css). Each region is drawn by its own module (src/views/workbench/compose/) from its
 * own part of ctx.data (contracts/workbench/compose-view.schema.json composer). Nothing on the page runs anything (CC1, CC7).
 *
 * Above the canvas, the operations a promotion would declare (./compose/operations.js): the cards in the order they were
 * placed, each bound as a provider, by reference (docs/composition-by-reference.md); the status strip names the run a
 * derived composition came from. A composition with a card inside another is drawn as its chain instead
 * (./compose/chain.js; docs/composition-lifecycle.md 2.4): its operations and the calls they made, in the drawing itself.
 *
 * On a phone the canvas gives way to the outline form and each panel is a sheet (6.7, 6.8): the one ?panel= names, else
 * the inspector while something is selected; the panel bar switches between them with links, so it works without a
 * script, and its OV3 link is always there.
 *
 * Navigation (6.8): a change of meaning's notice offers Undo in the toast, posted here at the candidate revision shown;
 * while the composition's own conversation has a turn in flight the OV3 pill says so. For screen readers, a polite status
 * line outside the swapped regions, with the frame's words in its data attributes, which public/js/workbench-compose.js
 * fills while a card is moved or a connector drawn (contracts/ui/workbench-compose-hooks.json).
 */
import { html, cx } from '../../lib/html.js';
import { cc, composeCrumb, composePage, compositionTitle, deleteConfirm, modeTabs, paths, sessionNote, viewKept } from '../workbench/compose/frame.js';
import { catalogPanel } from '../workbench/compose/catalog.js';
import { canvasSvg, canvasToolbar, statusStrip } from '../workbench/compose/canvas.js';
import { inspectorPanel } from '../workbench/compose/inspector.js';
import { outlineForm } from '../workbench/compose/outline.js';
import { ov3Panel } from '../workbench/compose/ov3.js';
import { proposalInspector } from '../workbench/compose/proposal.js';
import { operationsPanel } from '../workbench/compose/operations.js';
import { chainStage, chainToolbar } from '../workbench/compose/chain.js';
import { spatialStage } from '../workbench/compose/spatial.js';
import { icon } from '../workbench/icons.js';
import { fill } from '../workbench/copy.js';

/** @typedef {'catalog'|'inspector'|'ov3'} Panel */

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const at = paths.composition(d.composition.id);
  const inspecting = Boolean(d.selection.card || d.selection.binding || d.selection.inspect);
  /** @type {Panel | undefined} */
  const asked = d.panel;
  /** The inspector: while something is selected, or when it is asked for (the candidate's findings). */
  const inspector = inspecting || asked === 'inspector';
  /** The phone's sheet: the panel named, else the inspector while something is selected. @type {Panel | undefined} */
  const sheet = asked ?? (inspecting ? 'inspector' : undefined);
  const R = cc.frame.regions;
  const A = cc.frame.announce;
  /** @type {[Panel, string, string][]} */
  const bar = [['catalog', 'catalog', R.catalog], ['inspector', 'inspector', R.inspector], ['ov3', 'chat', R.ov3]];
  const thread = d.ov3.thread;
  /** Spatial: the scene under the same bar as the chain's, in the stage's canvas place (a phone shows the outline only, as for the grid). */
  const spatial = d.view === 'spatial';
  return composePage(ctx, {
    title: `${d.composition.title} · ${cc.frame.surface}`,
    top: html`${composeCrumb()}${compositionTitle(d)}`,
    bar: html`<div class="wb-cc-bar">${modeTabs(d.composition.id, 'compose')}${statusStrip(d)}</div>`,
    mode: 'compose',
    mainClass: cx(sheet && 'has-sheet'),
    spatial,
    raw: true,
    busy: thread.state === 'ok' && thread.polling === true,
    undoAt: at,
    body: html`<div class="wb-cc" id="wb-view" tabindex="-1">
      ${catalogPanel(d, { sheet: sheet === 'catalog', close: at })}
      <div class="wb-cc-work">
        <section class="${cx('wb-cc-stage', d.outline && 'is-outline', d.chain && 'has-chain')}" aria-label="${R.canvas}">
          ${d.chain || spatial ? chainToolbar(d) : canvasToolbar(d)}
          ${deleteConfirm(d)}${sessionNote(d.run)}${d.chain || spatial ? '' : operationsPanel(d)}
          <div class="wb-cc-canvas">${spatial ? spatialStage(d) : d.chain ? chainStage(d) : canvasSvg(d.canvas, { proposal: d.proposal })}</div>
          ${outlineForm(d)}
        </section>
        ${inspector ? (d.selection.inspect === 'proposal' ? proposalInspector : inspectorPanel)(d, { sheet: sheet === 'inspector' }) : ''}
      </div>
      ${ov3Panel(d, ctx, { sheet: sheet === 'ov3', close: at })}
    </div>
    <nav class="wb-cc-sheetbar" aria-label="${cc.frame.panels}">${bar.map(([panel, ic, label]) => html`<a href="${paths.withQuery(at, { panel, ...viewKept(d) })}"${panel === sheet ? html` aria-current="true"` : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span></a>`)}</nav>
    <p class="visually-hidden" role="status" aria-live="polite" data-wb-say data-wb-say-move="${A.move}" data-wb-say-drag="${A.drag}" data-wb-say-at="${A.at}" data-wb-say-placed="${A.placed}" data-wb-say-stays="${A.stays}" data-wb-say-connect="${A.connect}" data-wb-say-connect-none="${A.connectNone}" data-wb-say-draw="${A.draw}" data-wb-say-over="${A.over}" data-wb-say-bind="${A.bind}" data-wb-say-cancelled="${A.cancelled}"></p>`,
  });
}

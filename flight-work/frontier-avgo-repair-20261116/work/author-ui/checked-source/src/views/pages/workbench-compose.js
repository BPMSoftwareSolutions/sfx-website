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
 * A derived composition (docs/compose-orchestration-plan.md 7.4) draws its scenario above the canvas (its operations in
 * order, each call claimed; ./compose/scenario.js), lists it at the top of the outline, and inspects an operation in the
 * inspector (?inspect=operation&op=), the OV3 panel beside it as always.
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
import { cc, composeCrumb, composePage, compositionTitle, deleteConfirm, modeTabs, paths, sessionNote } from '../workbench/compose/frame.js';
import { catalogPanel } from '../workbench/compose/catalog.js';
import { canvasSvg, canvasToolbar, statusStrip } from '../workbench/compose/canvas.js';
import { inspectorPanel } from '../workbench/compose/inspector.js';
import { outlineForm } from '../workbench/compose/outline.js';
import { ov3Panel } from '../workbench/compose/ov3.js';
import { proposalInspector } from '../workbench/compose/proposal.js';
import { derivationBand, operationInspector, scenarioPanel } from '../workbench/compose/scenario.js';
import { icon } from '../workbench/icons.js';
import { post } from '../workbench/forms.js';
import { fill } from '../workbench/copy.js';

/** @typedef {'catalog'|'inspector'|'ov3'} Panel */

/**
 * The composition's import (./compose-promotion.js), above the canvas: a proposed declaration read with its phase, the
 * link to approve it and, once its run completed, the post that applies its answer; or the imported declaration the
 * candidate carries, with the way to review and promote it.
 * @param {any} d
 */
function importBand(d) {
  const P = cc.promotion;
  const c = d.composition;
  // A derivation's import read is applied with its scenario (docs/compose-orchestration-plan.md OD11).
  if (c.derivation) return derivationBand(d);
  if (c.import) {
    const apply = c.import.phase === 'completed'
      ? post({ cls: 'wb-inline-form', action: paths.composition(c.id), intent: 'compose-import-apply', token: d.token, fields: { at: String(c.candidate.revision) }, body: html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('plus', 'wb-i-sm')}${P.importApply}</button>` })
      : html`<span class="wb-muted">${P.importWaiting}</span>`;
    return html`<div class="wb-pm-card" role="region" aria-label="${fill(P.importPending, { capability: c.import.capabilityId })}"><b>${fill(P.importPending, { capability: c.import.capabilityId })}</b> <span class="wb-muted">${fill(P.importPhase, { phase: c.import.phase })}</span>
      <a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.conversation(c.import.conversationId)}">${icon('chat', 'wb-i-sm')}${P.importApprove}</a> ${apply}</div>`;
  }
  if (c.source) {
    return html`<div class="wb-pm-card" role="region" aria-label="${P.sourceTitle}"><b>${P.sourceTitle}</b> <code>${c.source.capabilityId}</code> <span class="wb-muted">${P.sourceRevision} ${c.source.capabilityRevision} · ${fill(P.sourceCounts, { scenarios: c.source.scenarios, operations: c.source.operations, ports: c.source.ports })}</span>
      <a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.composeReview(c.id)}">${icon('admission', 'wb-i-sm')}${P.sourceReview}</a></div>`;
  }
  return '';
}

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
      <div class="wb-cc-work">
        <section class="${cx('wb-cc-stage', d.outline && 'is-outline')}" aria-label="${R.canvas}">
          ${canvasToolbar(d)}
          ${deleteConfirm(d)}${sessionNote(d.run)}${importBand(d)}
          <div class="wb-cc-canvas">${scenarioPanel(d)}${canvasSvg(d.canvas, { proposal: d.proposal })}</div>
          ${outlineForm(d)}
        </section>
        ${inspector ? (d.selection.inspect === 'proposal' ? proposalInspector : d.selection.inspect === 'operation' ? operationInspector : inspectorPanel)(d, { sheet: sheet === 'inspector' }) : ''}
      </div>
      ${ov3Panel(d, ctx, { sheet: sheet === 'ov3', close: at })}
    </div>
    <nav class="wb-cc-sheetbar" aria-label="${cc.frame.panels}">${bar.map(([panel, ic, label]) => html`<a href="${paths.withQuery(at, { panel })}"${panel === sheet ? html` aria-current="true"` : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span></a>`)}</nav>
    <p class="visually-hidden" role="status" aria-live="polite" data-wb-say data-wb-say-move="${A.move}" data-wb-say-drag="${A.drag}" data-wb-say-at="${A.at}" data-wb-say-placed="${A.placed}" data-wb-say-stays="${A.stays}" data-wb-say-connect="${A.connect}" data-wb-say-connect-none="${A.connectNone}" data-wb-say-draw="${A.draw}" data-wb-say-over="${A.over}" data-wb-say-bind="${A.bind}" data-wb-say-cancelled="${A.cancelled}"></p>`,
  });
}

// @ts-check
/**
 * A composition's pending declaration read (docs/compose-orchestration-plan.md OD11; docs/capability-composer-plan.md
 * CD8): an import's or a derivation's read, proposed as a turn of the composition's own conversation
 * (src/server/workbench/compose-ask.js proposeOwn), approved in its OV3 panel, then applied here. The band above the
 * canvas and the empty canvas show the same step:
 *
 *   readStep(d)  what is pending (the import of a capability, or the derivation from a run), the read's phase in the
 *                workbench's own words (the turn's pill: content/workbench ui.turn.pill, never the stored phase), what
 *                to do next and the link or post that does it: approve the read (ready: its turn in the composer's OV3
 *                panel, the composer's selection kept, or the conversation's page for a read proposed before it was
 *                a turn of the composition's own conversation), follow it (admitting, running), apply it (completed),
 *                or start again (failed, refused, unconfirmed, cancelled, replaced, or its turn gone): the derive sheet
 *                at the run's call, or the compositions page's import form, with the turn still linked while it is there
 *   readBand(d)  the band: what is pending (a derivation's capability read beside it), the read's phase, the step and
 *                its actions
 *
 * A whole-run composition (its candidate keeps a captured run) that carries no declaration yet has a step of its own:
 * proposing the read of what produced the run's outcome, for this composition (compose-derive posted here, the whole
 * run; src/server/workbench/compose-derive.js). It is also how its read starts again, so the run is never captured twice.
 *
 * The empty canvas draws the step in place of its two ways to begin (./canvas.js canvasSvg begin).
 *
 * Every action is a link or a form post (CC16); nothing here runs anything (W1). Words: src/content/workbench-compose.json
 * promotion and scenario.derivation.
 */
import { html } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { post } from '../forms.js';
import { fill, fillHtml } from '../copy.js';
import { phasePill } from '../turns.js';
import { cc, paths } from './frame.js';
import { selectionOf } from './ov3.js';

/** A turn's phases while its admission or run is in flight (src/server/workbench/service.js IN_FLIGHT). */
const IN_FLIGHT = new Set(['admitting', 'running']);
/** The compositions page's import form (src/views/pages/workbench-compose-list.js), where an import starts again. */
const IMPORT_FORM = 'wb-cc-import-h';

/** A run id as the frame names it: its first eight. @param {string} id */
const short = (id) => id.slice(0, 8);

/**
 * Where the read's turn is approved and followed: in the composer's OV3 panel, at the turn, with the composer's selection
 * kept, when the read is a turn of the composition's own conversation (the panel draws it: ./ov3.js); otherwise its
 * conversation's page.
 * @param {any} d @param {{conversationId: string, turnId: string}} read
 */
function turnHref(d, read) {
  const t = d.ov3?.thread;
  // A page that draws no panel (the review) still leads to the composer's, when the read is its own conversation's.
  const own = t ? t.state === 'ok' && t.conversation?.id === read.conversationId : d.composition.conversationId === read.conversationId;
  if (!own) return paths.conversation(read.conversationId);
  return `${paths.withQuery(paths.composition(d.composition.id), { panel: 'ov3', ...(t ? selectionOf(d) : {}) })}#turn-${read.turnId}`;
}

/**
 * A whole-run composition's own way to propose its declaration read: the run it captured, whole, posted to itself.
 * @param {any} d @param {string} words
 */
function proposeWhole(d, words) {
  const c = d.composition;
  return post({ cls: 'wb-inline-form', action: paths.composition(c.id), intent: 'compose-derive', token: d.token, fields: { title: c.title, runId: c.runCapture.runId, call: 'root' }, body: html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('derive', 'wb-i-sm')}${words}</button>` });
}

/**
 * The pending read's step, or null when the composition has none.
 * @param {any} d ctx.data (contracts/workbench/compose-view.schema.json composer)
 * @returns {{title: unknown, label: string, phase: unknown, text: string, actions: unknown} | null}
 *   title: what is pending, as the band heads it (label: the same as text, for its region's name); phase: the read's
 *   phase as a pill (null while no read is proposed); text: what to do next; actions: the links and posts that do it
 */
export function readStep(d) {
  const c = d.composition;
  const read = c.import;
  const P = cc.promotion;
  const D = cc.scenario.derivation;
  if (!read) {
    // A captured run with no declaration and no read pending: the read is proposed from here.
    if (!c.runCapture || c.source) return null;
    const R = cc.runCapture;
    return { title: R.title, label: R.title, phase: null, text: R.noDeclaration, actions: proposeWhole(d, R.propose) };
  }
  const ref = c.derivation;
  const label = ref ? fill(D.pending, { run: short(ref.runId) }) : fill(P.importPending, { capability: read.capabilityId });
  const title = ref ? fillHtml(D.pending, { run: html`<a href="${paths.withQuery(paths.networkRun(ref.runId), { tab: 'orchestration', open: String(ref.call) })}"><code>${short(ref.runId)}</code></a>` }) : label;
  const phase = read.phase === 'gone' ? html`<span class="wb-pill wb-pill-quiet">${icon('gap', 'wb-i-xs')}${P.importGone}</span>` : phasePill(read.phase);
  const toTurn = turnHref(d, read);
  /** @param {string} cls @param {string} ic @param {string} words */
  const link = (cls, ic, words) => html`<a class="wb-btn ${cls} wb-btn-sm" href="${toTurn}">${icon(ic, 'wb-i-sm')}${words}</a>`;
  if (read.phase === 'ready') return { title, label, phase, text: ref ? D.ready : P.importReady, actions: link('wb-btn-primary', 'chat', P.importApprove) };
  if (IN_FLIGHT.has(read.phase)) return { title, label, phase, text: ref ? D.waiting : P.importWaiting, actions: link('wb-btn-ghost', 'eye', P.importFollow) };
  if (read.phase === 'completed') {
    const apply = ref
      ? post({ cls: 'wb-inline-form', action: paths.composition(c.id), intent: 'compose-derive-apply', token: d.token, fields: { at: String(c.candidate.revision) }, body: html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('derive', 'wb-i-sm')}${D.apply}</button>` })
      : post({ cls: 'wb-inline-form', action: paths.composition(c.id), intent: 'compose-import-apply', token: d.token, fields: { at: String(c.candidate.revision) }, body: html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('plus', 'wb-i-sm')}${P.importApply}</button>` });
    return { title, label, phase, text: ref ? D.done : P.importDone, actions: apply };
  }
  // Nothing to apply (failed, refused, unconfirmed, cancelled, replaced, or the turn gone): start again where it began —
  // this composition for a whole run's read, the derive sheet at the run's call, or the import form; the turn stays
  // linked while it is there.
  const again = c.runCapture
    ? proposeWhole(d, D.again)
    : ref
    ? html`<a class="wb-btn wb-btn-primary wb-btn-sm" href="${paths.withQuery(paths.networkRun(ref.runId), { tab: 'orchestration', derive: String(ref.call) })}">${icon('derive', 'wb-i-sm')}${D.again}</a>`
    : html`<a class="wb-btn wb-btn-primary wb-btn-sm" href="${paths.compose()}#${IMPORT_FORM}">${icon('plus', 'wb-i-sm')}${P.importAgain}</a>`;
  return { title, label, phase, text: ref ? D.ended : P.importEnded, actions: html`${again}${read.phase === 'gone' ? '' : link('wb-btn-ghost', 'eye', P.importFollow)}` };
}

/**
 * The band above the canvas while a read is pending (an import's, or a derivation's: applied with its scenario, OD11):
 * what is pending, the read's phase, what to do next and its actions.
 * @param {any} d
 */
export function readBand(d) {
  const s = readStep(d);
  if (!s) return '';
  const c = d.composition;
  // A derivation's title names its run, so the capability read is named beside the phase; an import's names it already.
  return html`<div class="wb-pm-card wb-sc-band" role="region" aria-label="${s.label}">
    <p>${icon(c.derivation || !c.import ? 'derive' : 'card', 'wb-i-sm')}<b>${s.title}</b></p>
    ${c.import ? html`<p class="wb-muted">${c.derivation ? html`<code>${c.import.capabilityId}</code> · ` : ''}${fillHtml(cc.promotion.importPhase, { phase: s.phase })}</p>` : ''}
    <p>${s.text}</p>
    <div class="wb-row">${s.actions}</div>
  </div>`;
}

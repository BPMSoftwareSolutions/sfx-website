// @ts-check
/**
 * One turn of a conversation: the person's objective, then OV3's side, by phase (docs/workbench-plan.md
 * section 6; docs/gcp-integration-plan.md section 2). Everything shown is what the API answered, the turn retained or
 * a declaration said (W4, W5, X1); nothing is estimated or invented (WD6).
 *   ready                 the approval card, "Proposed workplan": the objective, the OV3 entry, that it runs
 *                         with the viewer's own SideFX session, and Approve and run / Edit / Cancel; started from a
 *                         declared service, the service and its scope as declared (./scope.js). An action turn's
 *                         card shows the exact payload that runs (./actions.js)
 *   admitting, running    the run card: its state as last read, the elapsed time and, when the run's events are
 *                         followed, its steps, what it kept so far and how it is followed (./progress.js). The card
 *                         carries its turn and its progress revision (data-wb-live), so public/js/workbench.js can
 *                         swap in the server's newer rendering of it (GD9)
 *   completed, failed     the outcome as answered: the run's declared outcome and the review it opens
 *                         (./outcome.js), OV3's fulfillment and dispositions, the steps, OV3's turns, the failure,
 *                         the answer as drawn (its published view, the generic view or Markdown, with the exact data a
 *                         tab away: ./outcome/index.js, docs/outcome-views-plan.md 4.4), and the receipts (run id,
 *                         digest, read)
 *   uncertain, refused,   honest notes; an uncertain run may exist (W2)
 *   cancelled, superseded
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { post, hidden } from './forms.js';
import { miniEmblem } from './art.js';
import { paths } from './menus.js';
import { time, duration, secondsBetween, shortDigest } from './format.js';
import { fromChip } from './services.js';
import { scopeBlocks } from './scope.js';
import { observationLine, progressBody, routeList, keptList, truncatedNote, announcement } from './progress.js';
import { outcomeBlock, resultTile, copyButton } from './outcome.js';
import { actionApproval } from './actions.js';
import { outcomeCard } from './outcome/index.js';
import { isViewContractId } from '../../lib/outcome.js';

/** @typedef {import('../layout.js').PageContext} PageContext */

/** @param {string} phase */
const pillClass = (phase) =>
  ({ ready: 'wb-pill-ready', admitting: 'wb-pill-running', running: 'wb-pill-running', completed: 'wb-pill-done', failed: 'wb-pill-failed', refused: 'wb-pill-failed', uncertain: 'wb-pill-warn' })[phase] ?? 'wb-pill-quiet';

/** A phase as a pill. @param {string} phase */
export function phasePill(phase) {
  const busy = phase === 'admitting' || phase === 'running';
  const ic = { ready: 'clock', completed: 'check', failed: 'x', refused: 'x', uncertain: 'alert', cancelled: 'stop', superseded: 'refresh' }[phase];
  return html`<span class="${cx('wb-pill', pillClass(phase))}">${busy ? html`<span class="wb-pulse wb-busy" aria-hidden="true"></span>` : ic ? icon(ic, 'wb-i-xs') : ''}${ui.turn.pill[phase] ?? phase}</span>`;
}

/** @param {any} turn */
function userMessage(turn) {
  return html`<div class="wb-msg-user">
    <div class="wb-bubble" data-wb-objective-text>${turn.objective}</div>
    <div class="wb-meta-chips">${turn.service ? fromChip(turn.service) : ''}<span class="wb-mchip">${icon('clock', 'wb-i-xs')}${time(turn.createdAt)}</span></div>
  </div>`;
}

/**
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {string} action
 */
function approval(ctx, d, turn, action) {
  const id = `ap-${turn.turnId}`;
  const viewer = ctx.viewer;
  const actions = turn.latest
    ? html`<div class="wb-approve-actions">
        ${d.run.canRun
          ? post({ cls: 'wb-inline-form', action, intent: 'approve', token: d.token, turn: turn.turnId, body: html`<button class="wb-btn wb-btn-accent" type="submit">${icon('play', 'wb-i-sm')}${ui.turn.approve}</button>` })
          : html`<p class="wb-approve-blocked">${icon('lock', 'wb-i-xs')}<span>${ui.composer.blocked[d.run.reason ?? 'needs-identity'] ?? d.run.reason}</span></p>`}
        <a class="wb-btn wb-btn-ghost" href="#wb-objective" data-wb-edit>${icon('pencil', 'wb-i-sm')}${ui.turn.edit}</a>
        ${post({ cls: 'wb-inline-form', action, intent: 'cancel', token: d.token, turn: turn.turnId, body: html`<button class="wb-btn wb-btn-quiet" type="submit">${ui.turn.cancel}</button>` })}
        <span class="wb-approve-note">${icon('shield', 'wb-i-xs')}${ui.turn.approveNote}</span>
      </div>`
    : html`<p class="wb-approve-waiting">${icon('clock', 'wb-i-xs')}${ui.turn.waiting}</p>`;
  return html`<section class="wb-approve" aria-labelledby="${id}">
    <div class="wb-approve-head"><span class="wb-ah-ico">${icon('route', 'wb-i-sm')}</span><div class="wb-ah-txt"><b id="${id}">${ui.turn.proposed}</b><span>${ui.turn.proposedSub}</span></div>${phasePill('ready')}</div>
    <div class="wb-plan-grid">
      <div class="wb-plan-block wb-span2"><p class="wb-plan-h">${ui.turn.objective}</p><p class="wb-plan-objective">${turn.objective}</p></div>
      ${turn.service ? scopeBlocks(turn) : ''}
      <div class="wb-plan-block"><p class="wb-plan-h">${ui.turn.entry}</p><p class="wb-plan-row">${icon('network', 'wb-i-sm')}<code>${d.network.capability}</code></p><p class="wb-plan-row wb-muted">${turn.service ? ui.scope.entry : d.network.namespace}</p></div>
      <div class="wb-plan-block"><p class="wb-plan-h">${ui.turn.session}</p><p class="wb-plan-row">${icon('lock', 'wb-i-sm')}<span>${viewer?.kind === 'identity' ? viewer.name : ui.turn.sessionText}</span></p><p class="wb-plan-row wb-muted">${ui.account.identity}</p></div>
    </div>
    ${actions}
  </section>`;
}

/**
 * What a run card is called: the declared service's name when the objective came from one (X1), else an objective's
 * run or a declared action's, by how far it got.
 * @param {any} turn @param {'running'|'completed'|'failed'} what
 */
function runTitle(turn, what) {
  if (turn.service?.name) return turn.service.name;
  if (turn.kind === 'action') return ui.action[what];
  if (what === 'running') return turn.phase === 'admitting' ? ui.turn.admitting : ui.turn.running;
  return ui.turn[what];
}

/** A run card's icon: a declared service's route, or the OV3 network. @param {any} turn */
const runIcon = (turn) => icon(turn.service ? 'route' : 'network', 'wb-i-sm');

/**
 * "Check now" (J2): a read of this page, which reads the run's state again; it runs nothing. A GET form, so it loads
 * the page afresh without a script (the review page keeps its tab and turn); public/js/workbench.js checks the state
 * answer at once instead.
 * @param {any} d @param {string} action the conversation's path
 */
function checkNow(d, action) {
  const r = d.review;
  return html`<form class="wb-form wb-run-check" method="get" action="${r ? paths.review(d.conversation.id) : action}" data-wb-check>${r ? html`${hidden('tab', r.tab)}${hidden('turn', r.turnId)}` : ''}<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('refresh', 'wb-i-sm')}${ui.progress.check}</button><span class="wb-muted">${ui.progress.checkNote}</span></form>`;
}

/**
 * The run card of a turn in flight: one renderer for the page and for the card the script swaps in (GD9).
 * @param {any} d @param {any} turn @param {string} action the conversation's path
 */
function runLive(d, turn, action) {
  const live = turn.live ?? {};
  const seconds = live.elapsedSeconds;
  const p = turn.progress;
  return html`<section class="${cx('wb-run', 'wb-run-live', p && p.observation !== 'following' && 'wb-stale')}" aria-label="${ui.turn.details}" data-wb-live="${turn.turnId}" data-wb-revision="${p ? String(p.revision) : ''}" data-wb-observation="${p ? p.observation : ''}">
    <div class="wb-run-head">
      <span class="wb-run-ico">${runIcon(turn)}</span>
      <div class="wb-run-ttl"><b>${runTitle(turn, 'running')}</b><span class="wb-run-id">${turn.runId ?? ui.turn.admittingSub}</span></div>
      ${phasePill(turn.phase)}
      ${seconds !== undefined ? html`<span class="wb-run-elapsed" title="${ui.turn.elapsed}" data-wb-elapsed="${turn.turnId}" data-wb-seconds="${seconds}">${duration(seconds)}</span>` : ''}
    </div>
    <div class="wb-run-track" aria-hidden="true"><i></i></div>
    ${p ? observationLine(p) : ''}
    <div class="wb-run-facts">
      <span class="wb-fact">${ui.turn.runState} <code data-wb-runstate="${turn.turnId}">${live.runState ?? turn.phase}</code></span>
      ${turn.approvedAt ? html`<span class="wb-fact">${icon('check-circle', 'wb-i-xs')}${fillHtml(ui.turn.approvedAt, { time: time(turn.approvedAt) })}</span>` : ''}
      ${turn.admittedAt ? html`<span class="wb-fact">${icon('bolt', 'wb-i-xs')}${fillHtml(ui.turn.admittedAt, { time: time(turn.admittedAt) })}</span>` : ''}
    </div>
    <p class="wb-run-unavailable" data-wb-unavailable="${turn.turnId}"${live.unavailable ? '' : html` hidden`}>${icon('info', 'wb-i-xs')}<span>${ui.turn.unavailable}</span></p>
    ${p ? progressBody(p) : ''}
    ${turn.phase === 'running' ? html`<p class="wb-leave">${icon('check-circle', 'wb-i-xs')}<span>${ui.progress.leave}</span></p>` : ''}
    <div class="wb-run-foot">
      ${turn.runId ? html`<span class="wb-rc">${icon('receipt', 'wb-i-xs')}${ui.turn.runId} <code>${turn.runId}</code>${copyButton(turn.runId, ui.turn.runId)}</span>` : ''}
      ${checkNow(d, action)}
    </div>
    ${p ? html`<p class="visually-hidden" data-wb-announce>${announcement(p)}</p>` : ''}
  </section>`;
}

/** A labeled code as OV3 answered it. @param {string} label @param {string | undefined} value */
const badge = (label, value) => (value ? html`<span class="wb-badge"><small>${label}</small><code>${value}</code></span>` : '');

/** @param {any} step */
function stepView(step) {
  return html`<li class="wb-step">
    <span class="wb-node" aria-hidden="true">${step.turn}</span>
    <div class="wb-step-main">
      <span class="wb-lbl">${step.action ? html`<code>${step.action}</code>` : fill(ui.turn.stepTurn, { n: step.turn })}</span>
      ${step.capability ? html`<span class="wb-det"><code>${step.capability}</code></span>` : ''}
      ${step.reason ? html`<span class="wb-step-reason">${step.reason}</span>` : ''}
    </div>
    <span class="wb-step-codes">${step.disposition ? html`<code>${step.disposition}</code>` : ''}${step.status ? html`<code>${step.status}</code>` : ''}</span>
  </li>`;
}

/** Why a run failed, as answered. @param {{code?: string, message?: string} | undefined} f */
function failure(f) {
  const text = f?.message ?? (f?.code ? '' : ui.turn.failureNone);
  return html`<div class="wb-callout wb-callout-danger">${icon('alert', 'wb-i-sm')}<div><b>${ui.turn.failure}</b>${f?.code ? html` <code>${f.code}</code>` : ''}${text ? html`<p>${text}</p>` : ''}</div></div>`;
}

/**
 * The steps a finished run's events gave, and what it kept, as followed (view turn.progress, kept after the end).
 * @param {any} p
 */
function followed(p) {
  if (!p.steps.length && !p.kept.length) return '';
  return html`${p.steps.length
      ? html`<details class="wb-run-more">
          <summary class="wb-run-sum"><span>${ui.progress.route}</span><span class="wb-count">${p.steps.length}</span>${icon('chev-down', 'wb-i-xs wb-run-chev')}</summary>
          ${routeList(p.steps)}
        </details>`
      : ''}
    ${p.kept.length ? keptList(p.kept, ui.progress.keptDone) : ''}
    ${p.truncated ? truncatedNote() : ''}`;
}

/**
 * The finished run: its card (the run's declared outcome and the review it opens, then OV3's own answer), the
 * failure, the answer as drawn (view turn.outcome: its view, the generic view or Markdown, with "Edit view" or
 * "Design a view" for a viewer holding the views role) and the receipts (W5). Renders from the store: viewing it
 * calls nothing (X6).
 * @param {PageContext} ctx @param {any} d @param {any} turn
 */
function runResult(ctx, d, turn) {
  const r = turn.result;
  const out = r.output;
  const failed = r.runState === 'failed';
  const id = `run-${turn.turnId}`;
  const took = secondsBetween(r.startedAt, r.endedAt);
  const model = turn.outcome;
  const editorHref = ctx.viewer?.roles.includes('views') && isViewContractId(model?.contractId)
    ? paths.withQuery(paths.view(model.contractId), { sample: turn.turnId })
    : undefined;
  const steps = out?.steps ?? [];
  const counts = [
    out?.turnCount !== undefined ? [ui.turn.steps, out.turnCount] : null,
    out?.callsFailed !== undefined ? [ui.turn.callsFailed, out.callsFailed] : null,
    out?.callsDeviated !== undefined ? [ui.turn.callsDeviated, out.callsDeviated] : null,
    r.exitCode !== undefined ? [ui.turn.exitCode, r.exitCode] : null,
  ].filter((x) => x !== null);
  return html`<section class="${cx('wb-run', failed ? 'wb-run-failed' : 'wb-run-done')}" aria-labelledby="${id}">
      <div class="wb-run-head">
        <span class="wb-run-ico">${runIcon(turn)}</span>
        <div class="wb-run-ttl"><b id="${id}">${runTitle(turn, failed ? 'failed' : 'completed')}</b><span class="wb-run-id">${turn.runId ?? ''}</span></div>
        ${phasePill(r.runState)}
        ${took !== null ? html`<span class="wb-run-elapsed" title="${ui.turn.duration}">${duration(took)}</span>` : ''}
      </div>
      ${turn.declaredOutcome ? outcomeBlock(turn.declaredOutcome) : ''}
      ${turn.evidence ? resultTile(d.conversation.id, turn) : ''}
      ${out && (out.objectiveFulfillment || out.disposition || out.pursuitDisposition)
        ? html`<div class="wb-badges">${badge(ui.turn.fulfillment, out.objectiveFulfillment)}${badge(ui.turn.disposition, out.disposition)}${badge(ui.turn.pursuit, out.pursuitDisposition)}</div>`
        : ''}
      ${turn.progress ? followed(turn.progress) : ''}
      ${out
        ? html`<details class="wb-run-more"${failed || !model ? html` open` : ''}>
            <summary class="wb-run-sum"><span>${ui.turn.steps}</span><span class="wb-count">${steps.length + (out.stepsOmitted ?? 0)}</span>${icon('chev-down', 'wb-i-xs wb-run-chev')}</summary>
            ${steps.length ? html`<ol class="wb-steps">${steps.map(stepView)}</ol>` : html`<p class="wb-steps-none">${ui.turn.noSteps}</p>`}
            ${out.stepsOmitted ? html`<p class="wb-steps-more">${fill(ui.turn.stepsOmitted, { count: out.stepsOmitted })}</p>` : ''}
          </details>`
        : html`<p class="wb-steps-none">${ui.turn.noOutput}</p>`}
      ${counts.length ? html`<div class="wb-run-foot">${counts.map(([label, n]) => html`<span>${label} <b>${n}</b></span>`)}</div>` : ''}
    </section>
    ${failed ? failure(r.failure) : ''}
    ${model ? outcomeCard(model, { id: `outcome-${turn.turnId}`, editorHref }) : ''}
    <div class="wb-receipts" aria-label="${ui.turn.receipts}">
      ${turn.runId ? html`<span class="wb-rc">${icon('receipt', 'wb-i-xs')}${ui.turn.runId} <code>${turn.runId}</code>${copyButton(turn.runId, ui.turn.runId)}</span>` : ''}
      ${r.digest ? html`<span class="wb-rc" title="${r.digest}">${icon('shield', 'wb-i-xs')}${ui.turn.digest} <code>${shortDigest(r.digest)}</code>${copyButton(r.digest, ui.turn.digest)}</span>` : ''}
      <span class="wb-rc">${icon('clock', 'wb-i-xs')}${fillHtml(ui.turn.readAt, { time: time(r.readAt) })}</span>
      ${out?.conversationId ? html`<span class="wb-rc">${icon('chat', 'wb-i-xs')}${ui.turn.conversation} <code>${out.conversationId}</code></span>` : ''}
      ${out?.contractId ? html`<span class="wb-rc">${icon('file', 'wb-i-xs')}${ui.turn.contract} <code>${out.contractId}</code></span>` : ''}
    </div>
    ${turn.service && turn.latest ? html`<div class="wb-row wb-again"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.withQuery(paths.conversation(d.conversation.id), { service: turn.service.id })}">${icon('compose', 'wb-i-sm')}${ui.services.again}</a></div>` : ''}`;
}

/** @param {'warn'|'danger'|'quiet'} tone @param {string} ic @param {unknown} body @param {unknown} [action] */
const note = (tone, ic, body, action) => html`<div class="${cx('wb-note', `wb-note-${tone}`)}">${icon(ic, 'wb-i-sm')}<div class="wb-note-body">${body}</div>${action ?? ''}</div>`;

/**
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {string} action the conversation's path
 */
function ov3Side(ctx, d, turn, action) {
  switch (turn.phase) {
    case 'ready':
      return turn.kind === 'action' && turn.action ? actionApproval(ctx, d, turn, action, phasePill) : approval(ctx, d, turn, action);
    case 'admitting':
    case 'running':
      return runLive(d, turn, action);
    case 'completed':
    case 'failed':
      return turn.result ? runResult(ctx, d, turn) : html`${phasePill(turn.phase)}<p class="wb-steps-none">${ui.turn.noOutput}</p>`;
    case 'uncertain':
      return note('warn', 'alert', html`<p>${ui.turn.uncertain}</p>${turn.uncertain ? html`<p class="wb-note-sub">${fill(ui.turn.uncertainWhy, { reason: ui.turn.uncertainReasons[turn.uncertain.reason] ?? turn.uncertain.reason })}</p>` : ''}<p class="wb-note-sub">${ui.turn.uncertainNext}</p>`);
    case 'refused':
      return note('danger', 'x', html`<p>${ui.turn.refused}</p>${turn.refusal ? html`<p class="wb-note-sub"><code>${fill(ui.turn.refusedStatus, { status: turn.refusal.status })}</code>${turn.refusal.code ? html` <code>${fill(ui.turn.refusedCode, { code: turn.refusal.code })}</code>` : ''}</p>` : ''}`);
    case 'cancelled':
      return note('quiet', 'info', html`<p>${ui.turn.cancelled}</p>`, turn.latest ? post({ cls: 'wb-inline-form', action, intent: 'restore', token: d.token, turn: turn.turnId, body: html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('refresh', 'wb-i-sm')}${ui.turn.restore}</button>` }) : '');
    case 'superseded':
      return note('quiet', 'refresh', html`<p>${ui.turn.superseded}</p>`);
    default:
      return phasePill(turn.phase);
  }
}

/**
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {string} action the conversation's path
 */
export function turnView(ctx, d, turn, action) {
  const busy = turn.phase === 'admitting' || turn.phase === 'running';
  const at = turn.phase === 'ready' ? turn.createdAt : (turn.admittedAt ?? turn.approvedAt ?? turn.createdAt);
  const isAction = turn.kind === 'action';
  return html`<article class="wb-turn" id="turn-${turn.turnId}" data-wb-turn="${turn.turnId}" data-wb-phase="${turn.phase}">
    ${turn.objective !== undefined ? userMessage(turn) : ''}
    <div class="wb-msg-net">
      <div class="wb-net-ava" aria-hidden="true">${miniEmblem(busy)}</div>
      <div class="wb-net-body">
        <div class="wb-msg-head"><b>${isAction ? ui.action.head : ui.turn.ov3}</b><span>${time(at)}</span></div>
        ${ov3Side(ctx, d, turn, action)}
      </div>
    </div>
  </article>`;
}

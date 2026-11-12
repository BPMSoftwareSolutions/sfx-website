// @ts-check
/**
 * One turn of a conversation: the person's objective, then OV3's side, by phase (docs/workbench-plan.md
 * section 6). Everything shown is what the API answered or the turn retained (W4, W5); nothing is estimated
 * or invented (WD6).
 *   ready                 the approval card, "Proposed workplan": the objective, the OV3 entry, that it runs
 *                         with the viewer's own SideFX session, and Approve and run / Edit / Cancel
 *   admitting, running    the run card: its state as last read, the elapsed time and, while the page polls,
 *                         live updates (public/js/workbench.js)
 *   completed, failed     the outcome as answered: fulfillment and dispositions, the reply or summary, OV3's
 *                         turns, failed and deviated calls, the failure, and the receipts (run id, digest, read)
 *   uncertain, refused,   honest notes; an uncertain run may exist (W2)
 *   cancelled, superseded
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { post } from './forms.js';
import { miniEmblem } from './art.js';
import { time, duration, secondsBetween, shortDigest } from './format.js';
import { paths } from './menus.js';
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

/** A value with a copy button (site.js shows it where the clipboard is available). @param {string} value @param {string} what */
const copyButton = (value, what) =>
  html`<button class="wb-copy" type="button" data-copy="${value}" hidden aria-label="${fill(ui.turn.copy, { what })}" title="${fill(ui.turn.copy, { what })}">${icon('copy', 'wb-i-xs wb-copy-i')}${icon('check', 'wb-i-xs wb-copied-i')}</button>`;

/** @param {any} turn */
function userMessage(turn) {
  return html`<div class="wb-msg-user">
    <div class="wb-bubble" data-wb-objective-text>${turn.objective}</div>
    <div class="wb-meta-chips"><span class="wb-mchip">${icon('clock', 'wb-i-xs')}${time(turn.createdAt)}</span></div>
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
      <div class="wb-plan-block"><p class="wb-plan-h">${ui.turn.entry}</p><p class="wb-plan-row">${icon('network', 'wb-i-sm')}<code>${d.network.capability}</code></p><p class="wb-plan-row wb-muted">${d.network.namespace}</p></div>
      <div class="wb-plan-block"><p class="wb-plan-h">${ui.turn.session}</p><p class="wb-plan-row">${icon('lock', 'wb-i-sm')}<span>${viewer?.kind === 'identity' ? viewer.name : ui.turn.sessionText}</span></p><p class="wb-plan-row wb-muted">${ui.account.identity}</p></div>
    </div>
    ${actions}
  </section>`;
}

/** The run card of a turn in flight. @param {any} d @param {any} turn */
function runLive(d, turn) {
  const live = turn.live ?? {};
  const seconds = live.elapsedSeconds;
  return html`<section class="${cx('wb-run', 'wb-run-live')}" aria-label="${ui.turn.details}">
    <div class="wb-run-head">
      <span class="wb-run-ico">${icon('network', 'wb-i-sm')}</span>
      <div class="wb-run-ttl"><b>${turn.phase === 'admitting' ? ui.turn.admitting : ui.turn.running}</b><span class="wb-run-id">${turn.runId ?? ui.turn.admittingSub}</span></div>
      ${phasePill(turn.phase)}
      ${seconds !== undefined ? html`<span class="wb-run-elapsed" title="${ui.turn.elapsed}" data-wb-elapsed="${turn.turnId}" data-wb-seconds="${seconds}">${duration(seconds)}</span>` : ''}
    </div>
    <div class="wb-run-track" aria-hidden="true"><i></i></div>
    <div class="wb-run-facts">
      <span class="wb-fact">${ui.turn.runState} <code data-wb-runstate="${turn.turnId}">${live.runState ?? turn.phase}</code></span>
      ${turn.approvedAt ? html`<span class="wb-fact">${icon('check-circle', 'wb-i-xs')}${fillHtml(ui.turn.approvedAt, { time: time(turn.approvedAt) })}</span>` : ''}
      ${turn.admittedAt ? html`<span class="wb-fact">${icon('bolt', 'wb-i-xs')}${fillHtml(ui.turn.admittedAt, { time: time(turn.admittedAt) })}</span>` : ''}
    </div>
    <p class="wb-run-unavailable" data-wb-unavailable="${turn.turnId}"${live.unavailable ? '' : html` hidden`}>${icon('info', 'wb-i-xs')}<span>${ui.turn.unavailable}</span></p>
    ${turn.runId ? html`<div class="wb-run-foot"><span class="wb-rc">${icon('receipt', 'wb-i-xs')}${ui.turn.runId} <code>${turn.runId}</code>${copyButton(turn.runId, ui.turn.runId)}</span></div>` : ''}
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

/** The finished run: its card, the reply, the failure and the receipts (W5). @param {PageContext} ctx @param {any} turn */
function runResult(ctx, turn) {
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
        <span class="wb-run-ico">${icon('network', 'wb-i-sm')}</span>
        <div class="wb-run-ttl"><b id="${id}">${failed ? ui.turn.failed : ui.turn.completed}</b><span class="wb-run-id">${turn.runId ?? ''}</span></div>
        ${phasePill(r.runState)}
        ${took !== null ? html`<span class="wb-run-elapsed" title="${ui.turn.duration}">${duration(took)}</span>` : ''}
      </div>
      ${out && (out.objectiveFulfillment || out.disposition || out.pursuitDisposition)
        ? html`<div class="wb-badges">${badge(ui.turn.fulfillment, out.objectiveFulfillment)}${badge(ui.turn.disposition, out.disposition)}${badge(ui.turn.pursuit, out.pursuitDisposition)}</div>`
        : ''}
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
    </div>`;
}

/** @param {'warn'|'danger'|'quiet'} tone @param {string} ic @param {unknown} body @param {unknown} [action] */
const note = (tone, ic, body, action) => html`<div class="${cx('wb-note', `wb-note-${tone}`)}">${icon(ic, 'wb-i-sm')}<div class="wb-note-body">${body}</div>${action ?? ''}</div>`;

/**
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {string} action the conversation's path
 */
function ov3Side(ctx, d, turn, action) {
  switch (turn.phase) {
    case 'ready':
      return approval(ctx, d, turn, action);
    case 'admitting':
    case 'running':
      return runLive(d, turn);
    case 'completed':
    case 'failed':
      return turn.result ? runResult(ctx, turn) : html`${phasePill(turn.phase)}<p class="wb-steps-none">${ui.turn.noOutput}</p>`;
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
  return html`<article class="wb-turn" id="turn-${turn.turnId}" data-wb-turn="${turn.turnId}" data-wb-phase="${turn.phase}">
    ${userMessage(turn)}
    <div class="wb-msg-net">
      <div class="wb-net-ava" aria-hidden="true">${miniEmblem(busy)}</div>
      <div class="wb-net-body">
        <div class="wb-msg-head"><b>${ui.turn.ov3}</b><span>${time(at)}</span></div>
        ${ov3Side(ctx, d, turn, action)}
      </div>
    </div>
  </article>`;
}

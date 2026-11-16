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
 *                         tab away: ./outcome/index.js, docs/outcome-views-plan.md 4.4): the final capability's
 *                         structured outcome the turn kept, whole (past the drawing bounds its view defers to its
 *                         complete Data tab), with OV3's reply drawn beside it, or the note that the store did not give
 *                         it back just now (C09); and the receipts (run id, digest, read)
 *   uncertain, refused,   honest notes; an uncertain run may exist (W2)
 *   cancelled, superseded
 *
 * A turn an ask composed from a composition (turn.compose; docs/capability-composer-plan.md CD8, CD9) says so: the
 * person's side is their instruction, with the candidate revision it carried and what it was about; the approval card
 * shows the composed objective exactly (W1), and once approved the objective stays one step away. In the composition's
 * OV3 panel (TurnOptions inComposition) it is drawn as the design draws it there: how the objective was composed and its
 * size against the bound, "Check now" reloading the composer, and the answer in OV3's own frame (CC9): its proposal tray
 * when it answered with the proposal contract (./compose/proposal.js, through TurnOptions), an answer, not a proposal,
 * or for "why" an explanation, never the estate's finding's frame. On a composition's own conversation, a
 * finished turn that kept evidence links to its evidence replay over the composition (6.8), on both.
 *
 * The incident operations' seams (docs/incident-operations-plan.md 7.3, 7.8): the person's advisory on their own turn
 * (./advisory.js advisoryBlock: inside the running card, so it is swapped with it, and below a finished one), the run a
 * turn continues (./runs.js continuesChip, among the person's chips) and the incident an act's turn is about
 * (./incidents.js aboutChip, in OV3's head). Each is drawn by its track's module from the view turn's member.
 */
import { html, cx } from '../../lib/html.js';
import { authorCopy } from '../../content/workbench.js';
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
import { cc } from './compose/frame.js';
import { advisoryBlock, endedInCard } from './advisory.js';
import { continuesChip } from './runs.js';
import { orchestrationLink } from './orchestration.js';
import { aboutChip } from './incidents.js';

/** @typedef {import('../layout.js').PageContext} PageContext */
/**
 * Where a turn is drawn.
 * @typedef {{inComposition?: {max: number, checkAt: {action: string, fields: Record<string, string>}, answerOf?: (turn: any, answer: unknown, model: any) => unknown}}} TurnOptions
 *   inComposition: in its composition's OV3 panel (src/views/workbench/compose/ov3.js): max, the objective's bound;
 *   checkAt, the GET "Check now" makes there (the composer, with its selection), so it never leaves the composer;
 *   answerOf, the answer area of one answer a turn drew (with its model) that names OV3's proposal contract (the proposal
 *   tray, or what the answer violates: src/views/workbench/compose/proposal.js), undefined for any other answer.
 */

/** The instruction box an Edit of a composed turn goes to (src/views/workbench/compose/ov3.js). */
const ASK_BOX = 'wb-cc-ask-in';

/** A count as the frame writes it. @param {number} n */
const num = (n) => n.toLocaleString('en-US');

/** @param {string} phase */
const pillClass = (phase) =>
  ({ ready: 'wb-pill-ready', admitting: 'wb-pill-running', running: 'wb-pill-running', completed: 'wb-pill-done', failed: 'wb-pill-failed', refused: 'wb-pill-failed', uncertain: 'wb-pill-warn' })[phase] ?? 'wb-pill-quiet';

/** A phase as a pill. @param {string} phase */
export function phasePill(phase) {
  const busy = phase === 'admitting' || phase === 'running';
  const ic = { ready: 'clock', completed: 'check', failed: 'x', refused: 'x', uncertain: 'alert', cancelled: 'stop', superseded: 'refresh' }[phase];
  return html`<span class="${cx('wb-pill', pillClass(phase))}">${busy ? html`<span class="wb-pulse wb-busy" aria-hidden="true"></span>` : ic ? icon(ic, 'wb-i-xs') : ''}${ui.turn.pill[phase] ?? phase}</span>`;
}

/**
 * The person's side: their objective, or for a turn composed from a composition their instruction, with the candidate
 * revision it carried and the card or binding it was about (and, outside the composition, a way back to it).
 * @param {any} d @param {any} turn @param {TurnOptions} o
 */
function userMessage(d, turn, o) {
  const c = turn.compose;
  const T = cc.ask.turn;
  const back = !c || o.inComposition ? '' : d.conversation.composition?.id === c.compositionId
    ? html`<a class="wb-mchip" href="${paths.composition(c.compositionId)}">${icon('canvas', 'wb-i-xs')}${T.from}</a>`
    : html`<span class="wb-mchip">${icon('canvas', 'wb-i-xs')}${T.from}</span>`;
  const about = c && (c.card ?? c.binding) ? html`<span class="wb-mchip">${icon(c.card ? 'card' : 'binding', 'wb-i-xs')}${fill(T.about, { subject: c.card ?? c.binding })}</span>` : '';
  return html`<div class="wb-msg-user">
    <div class="wb-bubble" data-wb-objective-text>${c ? c.instruction : turn.objective}</div>
    <div class="wb-meta-chips">${turn.service ? fromChip(turn.service) : ''}${back}${c ? html`<span class="wb-mchip" title="${c.candidateDigest}">${icon('meaning', 'wb-i-xs')}${fill(T.candidate, { revision: c.candidateRevision })}</span>` : ''}${about}${continuesChip(turn.continues)}<span class="wb-mchip">${icon('clock', 'wb-i-xs')}${time(turn.createdAt)}</span></div>
  </div>`;
}

/**
 * How a composed objective was made (CD9; the design's composedParts): the frame's template, the person's instruction
 * and the candidate whole, and its size against the objective's bound. In the composition's OV3 panel only.
 * @param {any} turn @param {number} max
 */
function composedParts(turn, max) {
  const c = turn.compose;
  const T = cc.ask.turn;
  return html`<div class="wb-ask-made">
    <p class="wb-ask-made-h">${icon('route', 'wb-i-xs')}<b>${T.composed}</b><span>${fill(T.chars, { chars: num(Array.from(turn.objective).length), max: num(max) })}</span></p>
    <p class="wb-ask-eq"><span class="wb-ask-term">${icon('file', 'wb-i-xs')}${T.template}</span><span class="wb-ask-plus" aria-hidden="true">+</span><span class="wb-ask-term">${icon('pencil', 'wb-i-xs')}${T.instruction}</span><span class="wb-ask-plus" aria-hidden="true">+</span><span class="wb-ask-term is-cand" title="${c.candidateDigest}">${icon('meaning', 'wb-i-xs')}${fill(T.whole, { revision: c.candidateRevision })}<code>${shortDigest(c.candidateDigest)}</code></span></p>
    <p class="wb-ask-whole">${icon('shield', 'wb-i-xs')}<span>${T.wholeText}</span></p>
  </div>`;
}

/**
 * A composed objective one step away once its card is gone (W1): exactly the text approved, or composed and never
 * approved (cancelled, superseded).
 * @param {any} turn @param {TurnOptions} o
 */
function objectiveWas(turn, o) {
  const T = cc.ask.turn;
  const head = turn.approvedAt ? fillHtml(T.approvedAt, { time: time(turn.approvedAt) }) : T.composed;
  if (o.inComposition) {
    const size = fill(T.chars, { chars: num(Array.from(turn.objective).length), max: num(o.inComposition.max) });
    return html`<details class="wb-ask-was"><summary>${icon('check-circle', 'wb-i-xs')}<span>${head}</span><small>${turn.approvedAt ? html`${T.approved} · ` : ''}${size}</small>${icon('chev-down', 'wb-i-xs wb-ask-chev')}</summary><p class="wb-ask-text">${turn.objective}</p></details>`;
  }
  return html`<details class="wb-run-more"><summary class="wb-run-sum">${icon('check-circle', 'wb-i-xs')}<span>${head}${turn.approvedAt ? html` · ${T.approved}` : ''}</span>${icon('chev-down', 'wb-i-xs wb-run-chev')}</summary><div class="wb-plan-block"><p class="wb-plan-objective">${turn.objective}</p></div></details>`;
}

/**
 * The exact request a turn carries (plan 6.6), shown completely on its approval card: its label, bytes and digest, and
 * the whole text, so the approval covers exactly those bytes. Never cut.
 * @param {{text: string, digest: string, bytes: number, label: string}} a
 */
function attached(a) {
  return html`<div class="wb-plan-block wb-span2" data-wb-attachment><p class="wb-plan-h">${ui.turn.attachment}</p><p class="wb-plan-row">${icon('file', 'wb-i-sm')}<span>${fill(ui.turn.attachmentFacts, { label: a.label, bytes: num(a.bytes), digest: a.digest })}</span></p><details class="wb-attachment"><summary>${ui.turn.attachmentShow}</summary><pre class="wb-attachment-text" data-wb-attachment-text>${a.text}</pre></details></div>`;
}

/** Exact reviewed invocation and declaration, retained after execution too. @param {any} invocation */
function invocationCard(invocation) {
  const I = authorCopy.draft.invocation;
  const d = invocation.declaration;
  return html`<div class="wb-plan-block wb-span2"><p class="wb-plan-h">${I.approval}</p>
    <pre class="wb-attachment-text">${JSON.stringify(invocation.body, null, 2)}</pre><code>${invocation.bodyDigest}</code>
    <p>${I.capabilityRevision}: <code>${d.capabilityRevision}</code> · ${I.contractRevision}: <code>${d.contractId}</code> · <code>${d.contractRevision}</code></p>
    <details class="wb-attachment"><summary>${I.schema}</summary><code>${d.contractDigest}</code><pre class="wb-attachment-text">${d.schemaText}</pre></details>
    <p class="wb-muted">${I.executionNote}</p></div>`;
}

/**
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {string} action @param {TurnOptions} o
 */
function approval(ctx, d, turn, action, o) {
  const id = `ap-${turn.turnId}`;
  const viewer = ctx.viewer;
  const c = turn.compose;
  // A composed objective is edited where it was composed: its composition's instruction box.
  const edit = c && (o.inComposition || d.conversation.composition?.id === c.compositionId)
    ? html`<a class="wb-btn wb-btn-ghost" href="${o.inComposition ? '' : paths.composition(c.compositionId)}#${ASK_BOX}">${icon('pencil', 'wb-i-sm')}${ui.turn.edit}</a>`
    : html`<a class="wb-btn wb-btn-ghost" href="#wb-objective" data-wb-edit>${icon('pencil', 'wb-i-sm')}${ui.turn.edit}</a>`;
  const actions = turn.latest
    ? html`<div class="wb-approve-actions">
        ${d.run.canRun
          ? post({ cls: 'wb-inline-form', action, intent: 'approve', token: d.token, turn: turn.turnId, body: html`<button class="wb-btn wb-btn-accent" type="submit">${icon('play', 'wb-i-sm')}${ui.turn.approve}</button>` })
          : html`<p class="wb-approve-blocked">${icon('lock', 'wb-i-xs')}<span>${ui.composer.blocked[d.run.reason ?? 'needs-identity'] ?? d.run.reason}</span></p>`}
        ${edit}
        ${post({ cls: 'wb-inline-form', action, intent: 'cancel', token: d.token, turn: turn.turnId, body: html`<button class="wb-btn wb-btn-quiet" type="submit">${ui.turn.cancel}</button>` })}
        <span class="wb-approve-note">${icon('shield', 'wb-i-xs')}${ui.turn.approveNote}</span>
      </div>`
    : html`<p class="wb-approve-waiting">${icon('clock', 'wb-i-xs')}${ui.turn.waiting}</p>`;
  return html`${c && o.inComposition ? composedParts(turn, o.inComposition.max) : ''}<section class="wb-approve" aria-labelledby="${id}">
    <div class="wb-approve-head"><span class="wb-ah-ico">${icon('route', 'wb-i-sm')}</span><div class="wb-ah-txt"><b id="${id}">${ui.turn.proposed}</b><span>${ui.turn.proposedSub}</span></div>${phasePill('ready')}</div>
    <div class="wb-plan-grid">
      <div class="wb-plan-block wb-span2"><p class="wb-plan-h">${ui.turn.objective}</p><p class="wb-plan-objective">${turn.objective}</p></div>
      ${turn.attachment ? attached(turn.attachment) : ''}
      ${turn.invocation ? invocationCard(turn.invocation) : ''}
      ${turn.service ? scopeBlocks(turn) : ''}
      <div class="wb-plan-block"><p class="wb-plan-h">${ui.turn.entry}</p><p class="wb-plan-row">${icon('network', 'wb-i-sm')}<code>${turn.invocation?.body.subject ?? d.network.capability}</code></p><p class="wb-plan-row wb-muted">${turn.invocation?.body.namespace ?? (turn.service ? ui.scope.entry : d.network.namespace)}</p></div>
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
 * the page afresh without a script (the review page keeps its tab and turn; the composer its selection);
 * public/js/workbench.js checks the state answer at once instead.
 * @param {any} d @param {string} action the conversation's path @param {TurnOptions} o
 */
function checkNow(d, action, o) {
  const r = d.review;
  const at = o.inComposition?.checkAt ?? (r ? { action: paths.review(d.conversation.id), fields: { tab: r.tab, turn: r.turnId } } : { action, fields: {} });
  return html`<form class="wb-form wb-run-check" method="get" action="${at.action}" data-wb-check>${Object.entries(at.fields).map(([k, v]) => hidden(k, v))}<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('refresh', 'wb-i-sm')}${ui.progress.check}</button><span class="wb-muted">${ui.progress.checkNote}</span></form>`;
}

/**
 * The run card of a turn in flight: one renderer for the page and for the card the script swaps in (GD9).
 * @param {any} d @param {any} turn @param {string} action the conversation's path @param {TurnOptions} o
 */
function runLive(d, turn, action, o) {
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
    ${advisoryBlock(turn.advisory)}
    ${turn.phase === 'running' ? html`<p class="wb-leave">${icon('check-circle', 'wb-i-xs')}<span>${ui.progress.leave}</span></p>` : ''}
    <div class="wb-run-foot">
      ${turn.runId ? html`<span class="wb-rc">${icon('receipt', 'wb-i-xs')}${ui.turn.runId} <code>${turn.runId}</code>${copyButton(turn.runId, ui.turn.runId)}</span>${orchestrationLink(turn.runId)}` : ''}
      ${checkNow(d, action, o)}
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
 * A composed turn's answers in its composition's OV3 panel, in OV3's own frame (CC9; the design's screens 22, 25 and
 * 26): an answer that named the proposal contract as its proposal (TurnOptions answerOf), in place of that answer only;
 * the rest (the turn's kept structured outcome, or OV3's reply beside it, C09) for "why" (a card or a binding) as an
 * explanation, marked as inference and as not the estate's finding; otherwise as an answer, not a proposal: nothing in
 * it can change the canvas.
 * @param {any} turn @param {{model: any, html: unknown}[]} parts the answers as drawn, each with its model @param {TurnOptions} o
 */
function inferenceFrame(turn, parts, o) {
  const drawn = parts.map((p) => ({ html: p.html, proposal: o.inComposition?.answerOf?.(turn, p.html, p.model) }));
  const proposals = drawn.flatMap((p) => (p.proposal ? [p.proposal] : []));
  const rest = drawn.flatMap((p) => (p.proposal ? [] : [p.html]));
  if (!rest.length) return proposals;
  const answer = html`${rest}`;
  const T = cc.ask.turn;
  const c = turn.compose;
  if (c.card || c.binding) {
    return html`${proposals}<section class="wb-inf" aria-label="${T.explanation}">
      <header class="wb-inf-h"><span class="wb-inf-ava" aria-hidden="true">${miniEmblem(false)}</span><div><b>${icon('explanation', 'wb-i-xs')}${T.explanation}</b><span>${T.by} · ${time(turn.result.readAt)}</span></div></header>
      <p class="wb-inf-note">${T.notFinding}</p>
      <div class="wb-inf-b">${answer}</div>
    </section>`;
  }
  return html`${proposals}<div class="wb-nap">${icon('info', 'wb-i-sm')}<div><b>${T.answer}</b><p>${T.answerText}</p></div></div>${answer}`;
}

/**
 * A finished turn's kept structured outcome the store did not give back just now (view v8 structuredUnread; Consumer
 * Stability C09): said, never silent. The reply is drawn as the answer meanwhile; the outcome is still kept.
 */
function structuredUnread() {
  return html`<p class="wb-out-cut">${icon('info', 'wb-i-xs')}<span>${ui.outcome.structuredUnread}</span></p>`;
}

/**
 * The finished run: its card (the run's declared outcome and the review it opens, then OV3's own answer), the
 * failure, the answer as drawn (view turn.outcome: its view, the generic view or Markdown, with "Edit view" or
 * "Design a view" for a viewer holding the views role) and the receipts (W5). Renders from the store: viewing it
 * calls nothing (X6).
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {TurnOptions} o
 */
function runResult(ctx, d, turn, o) {
  const r = turn.result;
  const out = r.output;
  const failed = r.runState === 'failed';
  const id = `run-${turn.turnId}`;
  const took = secondsBetween(r.startedAt, r.endedAt);
  const model = turn.outcome;
  /** "Edit view" or "Design a view" for a viewer holding the views role, with this turn as its sample. @param {any} m */
  const editorHrefOf = (m) => ctx.viewer?.roles.includes('views') && isViewContractId(m?.contractId)
    ? paths.withQuery(paths.view(m.contractId), { sample: turn.turnId })
    : undefined;
  // The answers as drawn (C09): OV3's reply drawn beside the structured outcome the turn kept, then the answer.
  const parts = [
    ...(turn.reply ? [{ model: turn.reply, html: outcomeCard(turn.reply, { id: `reply-${turn.turnId}`, editorHref: editorHrefOf(turn.reply) }) }] : []),
    ...(model ? [{ model, html: outcomeCard(model, { id: `outcome-${turn.turnId}`, editorHref: editorHrefOf(model) }) }] : []),
  ];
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
        ${turn.runId ? orchestrationLink(turn.runId, 'wb-run-oc') : ''}
        ${phasePill(r.runState)}
        ${took !== null ? html`<span class="wb-run-elapsed" title="${ui.turn.duration}">${duration(took)}</span>` : ''}
      </div>
      ${out && (out.objectiveFulfillment || out.disposition || out.pursuitDisposition)
        ? html`<div class="wb-badges" aria-label="${ui.turn.outcome}">${badge(ui.turn.fulfillment, out.objectiveFulfillment)}${badge(ui.turn.disposition, out.disposition)}${badge(ui.turn.pursuit, out.pursuitDisposition)}</div>`
        : ''}
      ${out?.reason ? html`<p class="wb-steps-none"><b>${ui.turn.reason}</b> ${out.reason}</p>` : ''}
      ${out?.continuation ? html`<div class="wb-note wb-note-warn">${icon('info', 'wb-i-sm')}<div class="wb-note-body"><b>${ui.turn.continuation}</b><p><code>${out.continuation.reason}</code></p>${turn.runId ? html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.networkRun(turn.runId)}">${ui.turn.continuationDetails}</a>` : ''}</div></div>` : ''}
      ${turn.declaredOutcome ? outcomeBlock(turn.declaredOutcome) : ''}
      ${/* The person track (screen 16): what exists and what is missing of a run that ended undelivered, in the card. */ endedInCard(turn.advisory)}
      ${turn.evidence ? resultTile(d.conversation.id, turn) : ''}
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
    ${turn.structuredUnread ? structuredUnread() : ''}
    ${parts.length ? (turn.compose && o.inComposition ? inferenceFrame(turn, parts, o) : parts.map((p) => p.html)) : ''}
    <div class="wb-receipts" aria-label="${ui.turn.receipts}">
      ${turn.runId ? html`<span class="wb-rc">${icon('receipt', 'wb-i-xs')}${ui.turn.runId} <code>${turn.runId}</code>${copyButton(turn.runId, ui.turn.runId)}</span>` : ''}
      ${r.digest ? html`<span class="wb-rc" title="${r.digest}">${icon('shield', 'wb-i-xs')}${ui.turn.digest} <code>${shortDigest(r.digest)}</code>${copyButton(r.digest, ui.turn.digest)}</span>` : ''}
      <span class="wb-rc">${icon('clock', 'wb-i-xs')}${fillHtml(ui.turn.readAt, { time: time(r.readAt) })}</span>
      ${out?.conversationId ? html`<span class="wb-rc">${icon('chat', 'wb-i-xs')}${ui.turn.conversation} <code>${out.conversationId}</code></span>` : ''}
      ${out?.contractId ? html`<span class="wb-rc">${icon('file', 'wb-i-xs')}${ui.turn.contract} <code>${out.contractId}</code></span>` : ''}
    </div>
    ${turn.service && turn.latest ? html`<div class="wb-row wb-again"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.withQuery(paths.conversation(d.conversation.id), { service: turn.service.id })}">${icon('compose', 'wb-i-sm')}${ui.services.again}</a></div>` : ''}
    ${replayLink(d, turn)}`;
}

/**
 * From a finished turn of a composition's own conversation that kept evidence (docs/capability-composer-plan.md 6.8):
 * Replay over this composition, the evidence replay of this turn on its simulate page (CD13). A link: replaying reads
 * what the turn kept and runs nothing (CC7). On the conversation's page and in the composition's OV3 panel alike.
 * @param {any} d @param {any} turn
 */
function replayLink(d, turn) {
  const composition = d.conversation.composition;
  if (!composition || !turn.evidence || !turn.runId) return '';
  const href = paths.withQuery(paths.composeSimulate(composition.id), { kind: 'replay', conversation: d.conversation.id, turn: turn.turnId });
  return html`<div class="wb-row wb-again"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${href}">${icon('replay', 'wb-i-sm')}${cc.frame.replay}</a></div>`;
}

/** @param {'warn'|'danger'|'quiet'} tone @param {string} ic @param {unknown} body @param {unknown} [action] */
const note = (tone, ic, body, action) => html`<div class="${cx('wb-note', `wb-note-${tone}`)}">${icon(ic, 'wb-i-sm')}<div class="wb-note-body">${body}</div>${action ?? ''}</div>`;

/**
 * OV3's side of a turn: a composed objective one step away once its card is gone, then the turn by phase.
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {string} action the conversation's path @param {TurnOptions} o
 */
function ov3Side(ctx, d, turn, action, o) {
  return html`${turn.compose && turn.phase !== 'ready' ? objectiveWas(turn, o) : ''}${byPhase(ctx, d, turn, action, o)}`;
}

/**
 * @param {PageContext} ctx @param {any} d @param {any} turn @param {string} action the conversation's path @param {TurnOptions} o
 */
function byPhase(ctx, d, turn, action, o) {
  switch (turn.phase) {
    case 'ready':
      return turn.kind === 'action' && turn.action ? actionApproval(ctx, d, turn, action, phasePill) : approval(ctx, d, turn, action, o);
    case 'admitting':
    case 'running':
      return runLive(d, turn, action, o);
    case 'completed':
    case 'failed':
      return turn.result ? runResult(ctx, d, turn, o) : html`${phasePill(turn.phase)}<p class="wb-steps-none">${ui.turn.noOutput}</p>`;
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
 * @param {TurnOptions} [o] where it is drawn: the conversation's page by default
 */
export function turnView(ctx, d, turn, action, o = {}) {
  const busy = turn.phase === 'admitting' || turn.phase === 'running';
  const at = turn.phase === 'ready' ? turn.createdAt : (turn.admittedAt ?? turn.approvedAt ?? turn.createdAt);
  const isAction = turn.kind === 'action';
  return html`<article class="wb-turn" id="turn-${turn.turnId}" data-wb-turn="${turn.turnId}" data-wb-phase="${turn.phase}">
    ${turn.objective !== undefined ? userMessage(d, turn, o) : ''}
    <div class="wb-msg-net">
      <div class="wb-net-ava" aria-hidden="true">${miniEmblem(busy)}</div>
      <div class="wb-net-body">
        <div class="wb-msg-head"><b>${turn.invocation?.body.subject ?? (isAction ? ui.action.head : ui.turn.ov3)}</b>${aboutChip(turn.about)}<span>${time(at)}</span></div>
        ${turn.invocation && turn.phase !== 'ready' ? html`<details class="wb-run-more"><summary class="wb-run-sum">${authorCopy.draft.invocation.approval}</summary>${invocationCard(turn.invocation)}</details>` : ''}
        ${ov3Side(ctx, d, turn, action, o)}
        ${busy ? '' : advisoryBlock(turn.advisory)}
      </div>
    </div>
  </article>`;
}

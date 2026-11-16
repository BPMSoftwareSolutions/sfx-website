// @ts-check
/**
 * The OV3 panel (docs/capability-composer-plan.md CB1, CB2, CB3, CD8, CD9; screens 21, 22, 25, 26; designs/capability-
 * composer core.js CC.ov3Panel, CC.inference): the composition's own conversation, each turn as the conversation's page
 * draws it (src/views/workbench/turns.js: the approval card showing exactly the composed objective, the running card with
 * Check now, the finished answer through its view in OV3's own frame, or as OV3's proposal with its tray (./proposal.js),
 * refused, uncertain, cancelled), a link to the full conversation, what an ask carries against the objective's bound
 * and, when it does not fit, by how much (CD9), and the instruction box labeled Ask OV3, which posts compose-ask. Nothing
 * here runs anything: an ask proposes a turn, and only its approval, posted to the conversation, admits (W1).
 *
 * While a turn is admitting or running the thread carries the conversation page's poll hook (data-wb-poll,
 * data-wb-poll-seconds) and its polite status line, so public/js/workbench.js keeps the run current here as it does
 * there: it polls the conversation's state, swaps in the running card this page renders anew, and reloads the page when
 * a phase changes. Without a script, Check now reloads the composer with its selection.
 *
 * The panel's width is a viewer's convenience kept in their browser (6.7): its separator (data-wb-size, named by the
 * panel's heading) is rendered hidden, for public/js/workbench-compose.js to show and move; without a script the
 * panel keeps its width.
 * ctx.data.ov3: contracts/workbench/compose/ask.schema.json panel.
 */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { post } from '../forms.js';
import { miniEmblem } from '../art.js';
import { fill } from '../copy.js';
import { turnView } from '../turns.js';
import { absence, cc, paths } from './frame.js';
import { proposalAnswer } from './proposal.js';

/** The instruction box's id: a composed turn's Edit goes to it (turns.js). */
const ASK_BOX = 'wb-cc-ask-in';

/** A count as the frame writes it. @param {number} n */
const num = (n) => n.toLocaleString('en-US');

/** "1 card" or "3 cards". @param {number} n @param {string} one @param {string} many */
const counted = (n, one, many) => (n === 1 ? one : fill(many, { count: num(n) }));

/**
 * The composer's URL state, so Check now reloads the composer as it was (query/workbench v4), and a link to a turn in
 * this panel keeps it (./pending.js).
 * @param {any} d ctx.data
 * @returns {Record<string, string>}
 */
export function selectionOf(d) {
  const s = d.selection ?? {};
  return {
    ...(s.card ? { card: s.card } : {}),
    ...(s.binding ? { binding: s.binding } : {}),
    ...(s.inspect ? { inspect: s.inspect } : {}),
    ...(s.turn ? { turn: s.turn } : {}),
    viewpoint: d.viewpoint,
    altitude: d.altitude,
    ...(d.outline ? { outline: '1' } : {}),
  };
}

/**
 * What an ask carries (CD9): the candidate whole, the objective it composes without the person's words against the
 * bound, and the room left for them, or how far over the bound it already is; when nothing fits, that it is not sent.
 * @param {any} d ctx.data
 */
function sizeBlock(d) {
  const s = d.ov3.size;
  const S = cc.ask.size;
  const cand = d.composition.candidate;
  const capture = d.composition.runCapture;
  const authored = `${counted(cand.cards, S.cardsOne, S.cards)} · ${counted(cand.bindings, S.bindingsOne, S.bindings)}`;
  const contains = capture ? `${fill(cc.runCapture.counts, capture)}${cand.cards || cand.bindings ? ` · ${authored}` : ''}` : authored;
  const room = s.max - s.chars;
  const rows = html`<dl class="wb-ask-size" aria-label="${S.label}">
    <div><dt>${fill(S.candidate, { revision: cand.revision })}</dt><dd>${contains}</dd></div>
    <div><dt>${S.composed}</dt><dd>${fill(S.chars, { chars: num(s.chars), max: num(s.max) })}</dd></div>
    ${s.over > 0
      ? html`<div class="is-over"><dt>${icon('alert', 'wb-i-xs')}${S.over}</dt><dd>${fill(S.overChars, { over: num(s.over) })}</dd></div>`
      : html`<div><dt>${S.room}</dt><dd>${fill(S.roomChars, { room: num(Math.max(0, room)) })}</dd></div>`}
  </dl>`;
  if (room > 0) return rows;
  return html`<div class="wb-ask-none">${absence({ icon: 'gap', title: cc.ask.notSent, text: capture ? cc.runCapture.objectiveBound : cc.ask.notSentText, tone: 'warn' })}${rows}<p class="wb-ask-whole">${icon('info', 'wb-i-xs')}<span>${cc.ask.byReference}</span></p></div>`;
}

/**
 * The instruction box (6.7): what a refused ask typed, kept, with why; the card or binding a "why" was about, kept; the
 * note that nothing runs until approved. It takes no more words than fit beside the candidate, and Send is off only when
 * the candidate leaves no room for any (CD9).
 * @param {any} d ctx.data
 */
function askBox(d) {
  const A = cc.ask;
  const a = d.ov3.ask;
  const s = d.ov3.size;
  const room = s.max - s.chars;
  const full = room < 1;
  const tooLarge = fill(A.tooLarge, { over: num(s.over), chars: num(s.chars), max: num(s.max) });
  const error = a.error
    ? a.error === 'too-large' && full ? tooLarge : fill(A.errors[a.error] ?? a.error, { max: num(a.error === 'too-long' ? a.maxChars : s.max), chars: num(s.chars) })
    : full ? tooLarge : '';
  const subject = a.card ?? a.binding;
  return post({
    cls: cx('wb-cc-ask', (full || a.error === 'too-large') && 'is-over'),
    action: paths.composition(d.composition.id),
    intent: 'compose-ask',
    token: d.token,
    fields: { at: String(d.composition.candidate.revision), ...(a.card ? { card: a.card } : {}), ...(a.binding ? { binding: a.binding } : {}) },
    body: html`<label class="wb-cc-ask-l" for="${ASK_BOX}">${miniEmblem(false)}<span>${A.label}</span></label>
      <textarea class="wb-cc-ask-in" id="${ASK_BOX}" name="instruction" rows="2" maxlength="${full ? a.maxChars : Math.min(a.maxChars, room)}" required placeholder="${A.placeholder}" aria-describedby="${error ? 'wb-cc-ask-err ' : ''}wb-cc-ask-note"${a.error ? html` aria-invalid="true"` : ''}>${a.instruction ?? ''}</textarea>
      ${error ? html`<p class="wb-cc-ask-over" id="wb-cc-ask-err" role="alert">${icon('alert', 'wb-i-xs')}<span>${error}</span></p>` : ''}
      <div class="wb-cc-ask-bar">${subject ? html`<span class="wb-mchip">${icon(a.card ? 'card' : 'binding', 'wb-i-xs')}${fill(A.turn.about, { subject })}</span>` : ''}<span class="wb-cc-ask-note" id="wb-cc-ask-note">${icon('shield', 'wb-i-xs')}${A.note}</span><button class="wb-send" type="submit" aria-label="${A.send}" title="${A.send}"${full ? html` disabled` : ''}>${icon('arrow-up', 'wb-i-sm')}</button></div>`,
  });
}

/**
 * The panel, right of the canvas.
 * @param {any} d ctx.data (contracts/workbench/compose-view.schema.json composer)
 * @param {import('../../layout.js').PageContext} [ctx] the page's context: the approval card names its viewer (turns.js)
 * @param {{sheet?: boolean, close?: string}} [o] sheet: the page made this panel the phone's sheet; close: where its close link goes
 */
export function ov3Panel(d, ctx, o = {}) {
  const A = cc.ask;
  const p = d.ov3;
  const t = p.thread;
  const conversation = t.state === 'ok' ? t.conversation : null;
  const busy = Boolean(conversation && t.polling);
  // Each turn as the conversation's page draws it: the same data (workbench/view conversation) and the same renderer;
  // a turn that answered with OV3's proposal contract draws its proposal there in place of that answer (CC9:
  // ./proposal.js), and any other answer it kept (its structured outcome, or OV3's reply beside it) as drawn.
  const page = { token: d.token, run: d.run, network: d.network, conversation };
  const proposals = new Map((d.proposal?.items ?? []).map((/** @type {any} */ i) => [i.turn, i]));
  /** @param {any} turn @param {unknown} answer @param {any} model the answer's model, as drawn */
  const answerOf = (turn, answer, model) => {
    const item = proposals.get(turn.turnId);
    return item && model?.kind !== 'prose' && model?.contractId === item.contractId ? proposalAnswer(d, item, turn, answer) : undefined;
  };
  const where = { inComposition: { max: p.size.max, checkAt: { action: paths.composition(d.composition.id), fields: selectionOf(d) }, answerOf } };
  const turns = conversation
    ? conversation.turns.map((/** @type {any} */ turn) => turnView(ctx ?? /** @type {any} */ ({}), page, turn, paths.conversation(conversation.id), where))
    : absence({ icon: 'chat', title: A.none, text: A.noneText });
  const foot = p.state === 'ok'
    ? askBox(d)
    : p.state === 'disabled'
      ? absence({ icon: 'signal-off', title: A.disabled, text: A.disabledText, tone: 'warn' })
      : absence({ icon: 'key', title: A.needsIdentity, text: A.needsIdentityText, tone: 'warn' });
  return html`<aside class="${cx('wb-cc-panel', 'wb-cc-ov3', o.sheet && 'is-sheet')}" id="wb-cc-ov3" aria-labelledby="wb-ov3-h" data-cc-panel="ov3">
    <div class="wb-cc-sizer" role="separator" aria-orientation="vertical" aria-labelledby="wb-ov3-h" aria-controls="wb-cc-ov3" tabindex="0" data-wb-size="ov3" hidden></div>
    <div class="wb-cc-ph"><span class="wb-cc-ph-ico wb-cc-ov3-ico">${miniEmblem(busy)}</span><div class="wb-cc-ph-t"><h2 id="wb-ov3-h">${A.title}</h2><span>${A.sub}</span></div>${conversation ? html`<a class="wb-icon-btn wb-sm" href="${paths.conversation(conversation.id)}" aria-label="${A.full}" title="${A.full}">${icon('external', 'wb-i-sm')}</a>` : ''}${o.sheet && o.close ? html`<a class="wb-icon-btn wb-sm wb-only-phone" href="${o.close}" aria-label="${A.close}" title="${A.close}">${icon('x', 'wb-i-sm')}</a>` : ''}</div>
    <div class="wb-cc-pb wb-cc-thread"${busy && conversation ? html` data-wb-poll="${paths.state(conversation.id)}" data-wb-poll-seconds="${t.pollSeconds}"` : ''}>
      ${turns}
      ${sizeBlock(d)}
      ${busy ? html`<p class="visually-hidden" role="status" aria-live="polite" data-wb-status></p>` : ''}
    </div>
    <div class="wb-cc-pf">${foot}</div>
  </aside>`;
}

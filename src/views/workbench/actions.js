// @ts-check
/**
 * A declared action's approval card (docs/gcp-integration-plan.md 6.8, A1): the capability the policy pins for the
 * action, its declared name when read, the exact payload that runs, and the turn it follows (view turn.action). The
 * card approves one run with the action post (contracts/workbench/input/action.schema.json: intent action, by turn)
 * and Cancel works as for any turn waiting for approval. The payload and the capability come from the stored turn
 * and the policy, never from this page (section 5.1); nothing runs until the person approves (W1).
 */
import { html } from '../../lib/html.js';
import { ui } from './copy.js';
import { icon } from './icons.js';
import { post } from './forms.js';
import { aboutBlocks } from './incidents.js';

/** A payload value exactly as it will be sent. @param {string | number | boolean} value */
const exactly = (value) => html`<code>${String(value)}</code>`;

/**
 * @param {import('../layout.js').PageContext} ctx @param {any} d ctx.data @param {any} turn a ready view turn whose
 * kind is action @param {string} action the conversation's path
 * @param {(phase: string) => unknown} pill the phase pill (./turns.js)
 */
export function actionApproval(ctx, d, turn, action, pill) {
  const a = turn.action;
  const id = `ap-${turn.turnId}`;
  const viewer = ctx.viewer;
  const actions = turn.latest
    ? html`<div class="wb-approve-actions">
        ${d.run.canRun
          ? post({ cls: 'wb-inline-form', action, intent: 'action', token: d.token, turn: turn.turnId, body: html`<button class="wb-btn wb-btn-accent" type="submit">${icon('play', 'wb-i-sm')}${ui.action.approve}</button>` })
          : html`<p class="wb-approve-blocked">${icon('lock', 'wb-i-xs')}<span>${ui.composer.blocked[d.run.reason ?? 'needs-identity'] ?? d.run.reason}</span></p>`}
        ${post({ cls: 'wb-inline-form', action, intent: 'cancel', token: d.token, turn: turn.turnId, body: html`<button class="wb-btn wb-btn-quiet" type="submit">${ui.turn.cancel}</button>` })}
        <span class="wb-approve-note">${icon('shield', 'wb-i-xs')}${ui.action.note}</span>
      </div>`
    : html`<p class="wb-approve-waiting">${icon('clock', 'wb-i-xs')}${ui.turn.waiting}</p>`;
  return html`<section class="wb-approve wb-approve-cont" aria-labelledby="${id}">
    <div class="wb-approve-head"><span class="wb-ah-ico">${icon('bolt', 'wb-i-sm')}</span><div class="wb-ah-txt"><b id="${id}">${ui.action.proposed}</b><span>${ui.action.proposedSub}</span></div>${pill('ready')}</div>
    <div class="wb-plan-grid">
      <div class="wb-plan-block wb-span2"><p class="wb-plan-h">${ui.action.runs}</p>${a.name ? html`<div class="wb-svc-mark"><b>${a.name}</b></div>` : ''}<p class="wb-plan-row">${icon('hexagons', 'wb-i-sm')}<code>${a.capabilityId}</code></p></div>
      <div class="wb-plan-block wb-span2"><p class="wb-plan-h">${ui.action.payload}</p>${a.payload.length
        ? html`<dl class="wb-payload">${a.payload.map((/** @type {any} */ p) => html`<div><dt><code>${p.name}</code></dt><dd>${exactly(p.value)}</dd></div>`)}</dl>`
        : html`<p class="wb-plan-row wb-muted">${ui.action.noPayload}</p>`}</div>
      ${/* Shared edit (incident track, fix pass; RS2, 7.5): an incident act's on what, authority, expected effect and what may repeat. */ aboutBlocks(turn.about, a.capabilityId)}
      ${a.about ? html`<div class="wb-plan-block"><p class="wb-plan-h">${ui.action.about}</p><p class="wb-plan-row">${icon('link', 'wb-i-sm')}<a href="#turn-${a.about}">${ui.action.aboutLink}</a></p></div>` : ''}
      <div class="wb-plan-block"><p class="wb-plan-h">${ui.turn.session}</p><p class="wb-plan-row">${icon('lock', 'wb-i-sm')}<span>${viewer?.kind === 'identity' ? viewer.name : ui.turn.sessionText}</span></p><p class="wb-plan-row wb-muted">${ui.account.identity}</p></div>
    </div>
    ${actions}
  </section>`;
}

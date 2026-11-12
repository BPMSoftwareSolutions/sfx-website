// @ts-check
/**
 * A finished run's outcome beside OV3's output (docs/gcp-integration-plan.md 6.4, J3; screens 5, 9, 11 and 13):
 * the variant the run answered, its declared meaning when the declaration was readable, and every code, digest,
 * size and revision the outcome named, rendered as answered (view turn.outcome). No code here names a variant or a
 * field (GD4): a failure is never shown as fulfilled because nothing here decides what a variant means. Below it,
 * the review the run's evidence opens (view turn.evidence): Open the review, and its Basis and Timing only when the
 * evidence holds something to show (X8). "As delivered" renders from what was stored when the run ended (X6).
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { time, shortDigest } from './format.js';
import { counted } from './services.js';

/**
 * A value's copy button: site.js shows it where the clipboard is available, and public/js/workbench.js arms the
 * ones in a running card it swapped in. @param {string} value @param {string} what
 */
export const copyButton = (value, what) =>
  html`<button class="wb-copy" type="button" data-copy="${value}" hidden aria-label="${fill(ui.turn.copy, { what })}" title="${fill(ui.turn.copy, { what })}">${icon('copy', 'wb-i-xs wb-copy-i')}${icon('check', 'wb-i-xs wb-copied-i')}</button>`;

/**
 * One value the outcome named, by its shape alone: a number as it is, a long code shortened with the whole of it
 * in its title and a copy button.
 * @param {string} name @param {string | number} value
 */
function fieldValue(name, value) {
  if (typeof value === 'number') return html`<code>${String(value)}</code>`;
  const short = shortDigest(value);
  return short === value ? html`<code>${value}</code>` : html`<code title="${value}">${short}</code>${copyButton(value, name)}`;
}

/** The run's declared outcome (journey outcome). @param {any} o */
export function outcomeBlock(o) {
  return html`<div class="wb-outcome">
    <span class="wb-oc-code">${o.status ?? ui.outcome.label}</span>
    <div class="wb-oc-text"><p>${o.meaning ?? ui.outcome.noMeaning}</p>${o.contractId ? html`<small><code>${o.contractId}</code></small>` : ''}</div>
    ${o.fields.length
      ? html`<dl class="wb-oc-fields" aria-label="${ui.outcome.fields}">${o.fields.map((/** @type {any} */ f) => html`<div><dt>${f.name}</dt><dd>${fieldValue(f.name, f.value)}</dd></div>`)}</dl>`
      : ''}
  </div>`;
}

/** The review panel of one turn, on one tab. @param {string} conversationId @param {string} turnId @param {string} tab */
export const reviewHref = (conversationId, turnId, tab) => paths.withQuery(paths.review(conversationId), { tab, turn: turnId });

/**
 * What the run's evidence holds, and the review it opens (view turn.evidence): Open the review always (the Page tab
 * says what it can show), Basis only with basis rows, Timing only with timing.
 * @param {string} conversationId @param {any} turn a finished view turn with evidence
 */
export function resultTile(conversationId, turn) {
  const e = turn.evidence;
  const id = `rv-${turn.turnId}`;
  const facts = [
    e.basisRows ? html`<span>${icon('basis', 'wb-i-xs')}${counted(e.basisRows, ui.outcome.basisOne, ui.outcome.basisMany)}</span>` : '',
    e.timing ? html`<span>${icon('stopwatch', 'wb-i-xs')}${ui.outcome.timing}</span>` : '',
    e.attempts ? html`<span>${icon('cube', 'wb-i-xs')}${counted(e.attempts, ui.outcome.attemptsOne, ui.outcome.attemptsMany)}</span>` : '',
  ];
  return html`<div class="${cx('wb-result', e.state === 'partial' && 'is-partial', e.state === 'unavailable' && 'is-off')}" role="group" aria-labelledby="${id}">
    <span class="wb-result-ico" aria-hidden="true">${icon('page')}</span>
    <div>
      <p class="wb-result-t" id="${id}">${ui.outcome.review}</p>
      <div class="wb-result-m"><span>${ui.outcome.evidence[e.state] ?? e.state}</span>${facts}</div>
      <div class="wb-result-a">
        <a class="wb-btn wb-btn-primary wb-btn-sm" href="${reviewHref(conversationId, turn.turnId, 'page')}">${icon('panel-right', 'wb-i-sm')}${ui.outcome.open}</a>
        ${e.basisRows ? html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${reviewHref(conversationId, turn.turnId, 'basis')}">${icon('basis', 'wb-i-sm')}${ui.outcome.basis}</a>` : ''}
        ${e.timing ? html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${reviewHref(conversationId, turn.turnId, 'timing')}">${icon('stopwatch', 'wb-i-sm')}${ui.outcome.timingLink}</a>` : ''}
      </div>
    </div>
  </div>`;
}

/**
 * On return (screen 13): the latest run that completed with an outcome or evidence renders as it was delivered, from
 * the store. Nothing is read to show it, so nothing in it can have changed since. Shown while no turn is in flight.
 * @param {any} d ctx.data (conversation, polling)
 */
export function asDelivered(d) {
  if (d.polling) return '';
  const delivered = d.conversation.turns.filter((/** @type {any} */ t) => t.result?.runState === 'completed' && (t.outcome || t.evidence));
  const last = delivered[delivered.length - 1];
  if (!last) return '';
  const at = last.result.endedAt ?? last.result.readAt;
  return html`<div class="wb-asdel">${icon('verified', 'wb-i-sm')}<b>${fillHtml(ui.outcome.asDelivered, { time: time(at) })}</b><span>${ui.outcome.asDeliveredText}</span></div>`;
}

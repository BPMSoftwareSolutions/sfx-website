// @ts-check
/**
 * A composition's operations, by reference (docs/composition-lifecycle.md 2.7; ctx.data operations, compose/promotion-
 * defs operations): one per card, each bound as the provider of one operation, in the order the bindings give, and what
 * feeds its request (the composition's own request, the operation before it, or nothing); or the bindings the estate's
 * grammar cannot declare. What a promotion would declare, drawn where the person composes and where they review;
 * derived from the candidate, never read. And where a composition was derived from: the run it names, a link back to
 * that run's Orchestration tab.
 *
 *   operationsPanel  above the composer's canvas: the operations as a promotion would declare them (or the bindings
 *                    the estate's grammar cannot declare), and the way to review and promote
 *   operationsList   the list itself (the review's promotion form draws it too)
 *   derivedChip      the status strip's chip for a derived composition, in the draft's place
 *
 * Every word is src/content/workbench-compose.json promotion and derived; every identity is data.
 */
import { html } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { fill } from '../copy.js';
import { cc, paths } from './frame.js';

/**
 * The operations in order: each card's capability bound as provider, and what feeds it.
 * @param {{card: string, capabilityId: string, fed: 'request'|'previous'|'nothing'}[]} operations
 */
export function operationsList(operations) {
  const P = cc.promotion;
  return html`<ol class="wb-pm-steps wb-cc-ops">${operations.map((o) => html`<li><span>${fill(P.operation, { card: o.card, capability: '' })}</span><code>${o.capabilityId}</code> <span class="wb-muted">${P.fed[o.fed]}</span></li>`)}</ol>`;
}

/**
 * The cards inside another, under the operations (docs/composition-lifecycle.md 2.3; compose/promotion-defs inside): how
 * many each card holds, which calls them itself. Nothing when no card is inside another.
 * @param {{card: string, count: number}[] | undefined} inside
 */
export function insideList(inside) {
  const P = cc.promotion;
  if (!inside?.length) return '';
  return html`${inside.map(({ card, count }) => html`<p class="wb-muted wb-cc-inside">${icon('nest', 'wb-i-xs')}${count === 1 ? fill(P.insideOne, { card }) : fill(P.inside, { count, card })}</p>`)}`;
}

/**
 * Above the canvas: the operations a promotion would declare, in order, and the review's link. Nothing when the
 * composition has no card (the empty canvas says how to begin).
 * @param {any} d ctx.data (composition, operations)
 */
export function operationsPanel(d) {
  const P = cc.promotion;
  if (d.undeclarable?.length) {
    return html`<section class="wb-pm-card wb-cc-opsband" aria-labelledby="wb-cc-ops-h"><h2 id="wb-cc-ops-h">${icon('gap', 'wb-i-xs')}${P.operationsTitle}</h2>
    <p>${fill(P.undeclarable, { bindings: d.undeclarable.join(', ') })}</p></section>`;
  }
  const ops = d.operations ?? [];
  if (!ops.length) return '';
  return html`<section class="wb-pm-card wb-cc-opsband" aria-labelledby="wb-cc-ops-h"><h2 id="wb-cc-ops-h">${icon('route', 'wb-i-xs')}${P.operationsTitle}</h2>
    ${operationsList(ops)}${insideList(d.inside)}
    <a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.composeReview(d.composition.id)}">${icon('admission', 'wb-i-sm')}${P.review}</a></section>`;
}

/**
 * The status strip's chip for a composition derived from a run: the run it names, a link to its Orchestration tab.
 * Undefined when the composition names none.
 * @param {any} d ctx.data (composition)
 */
export function derivedChip(d) {
  const from = d.composition?.derivedFrom;
  if (!from) return undefined;
  const D = cc.derived;
  return html`<a class="wb-cc-sx" href="${paths.withQuery(paths.networkRun(from.runId), { tab: 'orchestration' })}" title="${fill(D.binds, { capability: from.capabilityId })}">${icon('route', 'wb-i-xs')}<span>${fill(D.from, { run: from.runId.slice(0, 8) })}</span></a>`;
}

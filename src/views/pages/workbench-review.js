// @ts-check
/**
 * The review panel beside a conversation (/admin/workbench/c/{id}/review). ctx.data: contracts/workbench/view.schema.json#/$defs/reviewView.
 * FOUNDATION STUB (docs/gcp-integration-plan.md section 10): replaced by the designed view.
 */
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { pageCopy, ui } from '../workbench/copy.js';
import { reviewBody } from '../workbench/stub.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  void ui;
  return workbenchPage(ctx, {
    title: `${pageCopy['review'].title} · ${ui.brand}`,
    where: { kind: 'conversation', id: d.conversation.id },
    top: pageTitle('home', d.conversation.title),
    body: reviewBody(d),
  });
}

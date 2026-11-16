// @ts-check
/**
 * The review panel beside a conversation (/admin/workbench/c/{id}/review?tab=&turn=; docs/gcp-integration-plan.md
 * 6.7): the conversation as its own page shows it, with the delivered turn's Page, Basis and Timing in a panel
 * beside it (src/views/workbench/review.js). The sidebar starts folded on a desktop; on a phone the panel is a
 * full-screen sheet. The close button and Esc return to the conversation. Opening it runs nothing. The one page whose
 * response class may frame this origin, and only the review's own page route (GD12).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/reviewView.
 */
import { workbenchPage, paths } from '../workbench/shell.js';
import { conversationTop, thread, conversationDock, confirmDelete } from '../workbench/conversation.js';
import { reviewPanel } from '../workbench/review.js';
import { ui, pageCopy } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const c = d.conversation;
  return workbenchPage(ctx, {
    title: `${pageCopy.review.title}: ${c.title} · ${ui.brand}`,
    where: { kind: 'conversation', id: c.id },
    top: conversationTop(d),
    body: thread(ctx, d),
    dock: conversationDock(d),
    panel: reviewPanel(d),
    sideClosed: true,
    overlay: d.confirmDelete ? confirmDelete(d) : '',
    busy: d.polling,
    conversationPath: paths.conversation(c.id),
  });
}

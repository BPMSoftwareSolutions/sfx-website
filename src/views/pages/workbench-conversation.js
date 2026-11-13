// @ts-check
/**
 * One conversation (/admin/workbench/c/{id}): its title and project in the top bar with the conversation's
 * menu, and for a composition's own conversation the way back to the composition (docs/capability-composer-plan.md
 * 6.8), every turn by phase (src/views/workbench/turns.js: a turn composed from the composition says so, with its
 * instruction and the candidate revision it carried), the follow-up composer (from a declared service with
 * ?service=), and, with ?confirm=delete, the delete confirmation. While a turn is admitting or running the thread
 * carries the poll hook (data-wb-poll, data-wb-poll-seconds) that public/js/workbench.js follows, swapping in a
 * running card the server rendered anew when its progress changes (docs/gcp-integration-plan.md GD9).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/conversation.
 */
import { workbenchPage, paths } from '../workbench/shell.js';
import { conversationTop, thread, conversationDock, confirmDelete } from '../workbench/conversation.js';
import { ui } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const c = d.conversation;
  return workbenchPage(ctx, {
    title: `${c.title} · ${ui.brand}`,
    where: { kind: 'conversation', id: c.id },
    top: conversationTop(d),
    body: thread(ctx, d),
    dock: conversationDock(d),
    overlay: d.confirmDelete ? confirmDelete(d) : '',
    busy: d.polling,
    conversationPath: paths.conversation(c.id),
  });
}

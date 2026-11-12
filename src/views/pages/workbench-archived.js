// @ts-check
/**
 * Archived conversations (/admin/workbench/archived): each with Restore (an archive post with archived=false).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/archived.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { conversationItem, emptyState } from '../workbench/lists.js';
import { icon } from '../workbench/icons.js';
import { ui, pageCopy } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const c = ui.archivedPage;
  return workbenchPage(ctx, {
    title: `${pageCopy.archived.title} · ${ui.brand}`,
    where: { kind: 'archived' },
    top: pageTitle('archive', ui.side.archived),
    body: html`<div class="wb-page">
      <div class="wb-page-head"><div><p class="wb-kicker">${icon('archive', 'wb-i-xs')}${c.kicker}</p><h1>${c.title}</h1><p class="wb-lede">${c.lede}</p></div></div>
      <div class="wb-section-h"><h2>${ui.side.conversations}</h2><span class="wb-muted">${d.conversations.length}</span></div>
      ${d.conversations.length
        ? html`<div class="wb-conv-list">${d.conversations.map((/** @type {any} */ s) => conversationItem(d, s, { restore: true }))}</div>`
        : emptyState('archive', c.empty, c.emptyText)}
    </div>`,
  });
}

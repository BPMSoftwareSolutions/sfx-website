// @ts-check
/**
 * One conversation (/admin/workbench/c/{id}): its title and project in the top bar with the conversation's
 * menu, every turn by phase (src/views/workbench/turns.js), the follow-up composer, and, with ?confirm=delete,
 * the delete confirmation. While a turn is admitting or running the thread carries the poll hook
 * (data-wb-poll, data-wb-poll-seconds) that public/js/workbench.js follows.
 * ctx.data: contracts/workbench/view.schema.json#/$defs/conversation.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, crumb, conversationMenu, paths } from '../workbench/shell.js';
import { composer } from '../workbench/composer.js';
import { turnView } from '../workbench/turns.js';
import { post } from '../workbench/forms.js';
import { icon } from '../workbench/icons.js';
import { ui, fill } from '../workbench/copy.js';

/** @param {any} d @param {any} c @param {string} action */
function confirmDelete(d, c, action) {
  return html`<div class="wb-overlay" data-wb-confirm>
    <a class="wb-overlay-scrim" href="${action}" tabindex="-1" aria-hidden="true"></a>
    <section class="wb-dlg wb-dlg-static" role="alertdialog" aria-modal="true" aria-labelledby="wb-del-h" aria-describedby="wb-del-p">
      <div class="wb-dlg-inner">
        <div class="wb-dlg-art wb-dlg-danger">${icon('trash', 'wb-i-lg')}</div>
        <h2 id="wb-del-h">${ui.confirm.title}</h2>
        <p id="wb-del-p">${fill(ui.confirm.text, { title: c.title })}</p>
      </div>
      <div class="wb-dlg-actions">
        <a class="wb-btn wb-btn-ghost" href="${action}" data-wb-cancel>${ui.confirm.cancel}</a>
        ${post({ cls: 'wb-inline-form', action, intent: 'delete', token: d.token, fields: { confirm: 'delete' }, body: html`<button class="wb-btn wb-btn-danger" type="submit">${icon('trash', 'wb-i-sm')}${ui.confirm.delete}</button>` })}
      </div>
    </section>
  </div>`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const c = d.conversation;
  const action = paths.conversation(c.id);
  const project = c.projectId ? d.nav.projects.find((/** @type {any} */ p) => p.id === c.projectId) : null;
  const latest = c.turns.find((/** @type {any} */ t) => t.latest) ?? c.turns[c.turns.length - 1];
  const placeholder = d.polling ? ui.composer.placeholderRunning : latest?.phase === 'ready' ? ui.composer.placeholderAdjust : ui.composer.placeholderFollow;

  const top = html`${project ? crumb(paths.project(project.id), 'folder', project.name, `wb-pc-${project.color}`) : ''}<h1 class="wb-tb-title"><span class="wb-t">${c.title}</span></h1>${conversationMenu(d, c, 'top', {
    cls: 'wb-title-menu',
    place: 'below-start',
    summaryCls: 'wb-icon-btn wb-sm wb-title-more',
    summary: icon('chev-down', 'wb-i-xs'),
    label: ui.top.options,
  })}`;

  const archived = c.archived
    ? html`<div class="wb-note wb-note-quiet wb-archived-note">${icon('archive', 'wb-i-sm')}<div class="wb-note-body"><p>${ui.turn.archived}</p></div>${post({
        cls: 'wb-inline-form',
        action,
        intent: 'archive',
        token: d.token,
        fields: { archived: 'false' },
        body: html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('undo', 'wb-i-sm')}${ui.turn.archivedRestore}</button>`,
      })}</div>`
    : '';

  return workbenchPage(ctx, {
    title: `${c.title} · ${ui.brand}`,
    where: { kind: 'conversation', id: c.id },
    top,
    body: html`<div class="wb-thread"${d.polling ? html` data-wb-poll="${paths.state(c.id)}" data-wb-poll-seconds="${d.pollSeconds}"` : ''}>
      ${archived}
      ${c.turns.map((/** @type {any} */ t) => turnView(ctx, d, t, action))}
    </div>`,
    dock: html`${composer(d, { action, placeholder })}<p class="wb-dock-note">${icon('shield', 'wb-i-xs')}<span>${ui.composer.note}</span></p>`,
    overlay: d.confirmDelete ? confirmDelete(d, c, action) : '',
    busy: d.polling,
    conversationPath: action,
  });
}

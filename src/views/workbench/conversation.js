// @ts-check
/**
 * A conversation's pieces, shared by its page and by the review's page, which shows the same conversation with the
 * review panel beside it (pages never import pages): the top bar (project, the composition it belongs to, title, the
 * conversation's menu), the thread (as delivered, archived, every turn by phase, and while a turn is in flight the
 * poll hook and the status line a swapped-in running card announces itself through), the follow-up composer, and the
 * delete confirmation.
 * ctx.data: contracts/workbench/view.schema.json#/$defs/conversation, or #/$defs/reviewView.
 */
import { html } from '../../lib/html.js';
import { crumb, conversationMenu, paths } from './shell.js';
import { composer } from './composer.js';
import { turnView } from './turns.js';
import { startedFromCrumb } from './incidents.js';
import { asDelivered } from './outcome.js';
import { post } from './forms.js';
import { icon } from './icons.js';
import { ui, fill } from './copy.js';

/** @typedef {import('../layout.js').PageContext} PageContext */

/**
 * The top bar: the project as a breadcrumb, then the composition whose own conversation this is (back to it:
 * docs/capability-composer-plan.md 6.8), the title, the conversation's menu.
 * @param {any} d
 */
export function conversationTop(d) {
  const c = d.conversation;
  const project = c.projectId ? d.nav.projects.find((/** @type {any} */ p) => p.id === c.projectId) : null;
  return html`${project ? crumb(paths.project(project.id), 'folder', project.name, `wb-pc-${project.color}`) : ''}${c.composition ? crumb(paths.composition(c.composition.id), 'canvas', c.composition.title) : ''}${/* Shared edit (incident track, fix pass; 6.7): where a conversation started from an incident started. */ startedFromCrumb(c.incident)}<h1 class="wb-tb-title"><span class="wb-t">${c.title}</span></h1>${conversationMenu(d, c, 'top', {
    cls: 'wb-title-menu',
    place: 'below-start',
    summaryCls: 'wb-icon-btn wb-sm wb-title-more',
    summary: icon('chev-down', 'wb-i-xs'),
    label: ui.top.options,
  })}`;
}

/**
 * Every turn, by phase. While a turn is admitting or running the thread carries the poll hook (data-wb-poll,
 * data-wb-poll-seconds) public/js/workbench.js follows, and a polite status line it reads a swapped-in card into.
 * @param {PageContext} ctx @param {any} d
 */
export function thread(ctx, d) {
  const c = d.conversation;
  const action = paths.conversation(c.id);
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
  return html`<div class="wb-thread"${d.polling ? html` data-wb-poll="${paths.state(c.id)}" data-wb-poll-seconds="${d.pollSeconds}"` : ''}>
    ${asDelivered(d)}
    ${archived}
    ${c.turns.map((/** @type {any} */ t) => turnView(ctx, d, t, action))}
    ${d.polling ? html`<p class="visually-hidden" role="status" aria-live="polite" data-wb-status></p>` : ''}
  </div>`;
}

/** The follow-up composer and its note. @param {any} d */
export function conversationDock(d) {
  const c = d.conversation;
  const latest = c.turns.find((/** @type {any} */ t) => t.latest) ?? c.turns[c.turns.length - 1];
  const placeholder = d.polling ? ui.composer.placeholderRunning : latest?.phase === 'ready' ? ui.composer.placeholderAdjust : ui.composer.placeholderFollow;
  return html`${composer(d, { action: paths.conversation(c.id), placeholder })}<p class="wb-dock-note">${icon('shield', 'wb-i-xs')}<span>${ui.composer.note}</span></p>`;
}

/** The delete confirmation (?confirm=delete), over the page. @param {any} d */
export function confirmDelete(d) {
  const c = d.conversation;
  const action = paths.conversation(c.id);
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

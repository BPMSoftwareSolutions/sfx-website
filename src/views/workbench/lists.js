// @ts-check
/**
 * Conversation lists on the project, network and archived pages: each row links to its conversation, says
 * where it lives and when it last changed, shows its latest turn's phase as answered, and carries its menu
 * (or, on the archived page, Restore).
 */
import { html, cx } from '../../lib/html.js';
import { ui, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { post } from './forms.js';
import { conversationMenu, paths } from './menus.js';
import { phasePill } from './turns.js';
import { time } from './format.js';

/**
 * @param {any} d ctx.data
 * @param {any} s a conversation summary (contracts/workbench/view.schema.json summary)
 * @param {{restore?: boolean}} [o]
 */
export function conversationItem(d, s, o = {}) {
  const project = s.projectId ? d.nav.projects.find((/** @type {any} */ p) => p.id === s.projectId) : null;
  const phase = s.attention ?? s.latest;
  return html`<div class="${cx('wb-conv-item', o.restore && 'wb-conv-item-archived')}">
    <a class="wb-conv-item-link" href="${paths.conversation(s.id)}"><b>${s.title}</b><small>${project ? html`<span class="${cx('wb-conv-pdot', `wb-pc-${project.color}`)}" aria-hidden="true"></span>${project.name}` : ui.list.noProject} · ${fillHtml(ui.list.updated, { time: time(s.updatedAt) })}</small></a>
    ${phase ? phasePill(phase) : html`<span></span>`}
    ${o.restore
      ? post({ cls: 'wb-inline-form', action: paths.conversation(s.id), intent: 'archive', token: d.token, fields: { archived: 'false' }, body: html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('undo', 'wb-i-sm')}${ui.archivedPage.restore}</button>` })
      : conversationMenu(d, s, 'list', { summaryCls: 'wb-icon-btn wb-sm wb-item-more' })}
  </div>`;
}

/** @param {string} ic @param {string} title @param {string} text */
export const emptyState = (ic, title, text) => html`<div class="wb-empty">${icon(ic, 'wb-i-lg')}<b>${title}</b><span>${text}</span></div>`;

/** A feature that is coming soon, locked. @param {string} ic @param {{title: string, text: string}} f */
export const feature = (ic, f) => html`<div class="wb-feature"><span class="wb-feature-lock">${icon('lock', 'wb-i-xs')}</span><span class="wb-f-ico">${icon(ic, 'wb-i-sm')}</span><b>${f.title}</b><p>${f.text}</p></div>`;

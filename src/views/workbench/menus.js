// @ts-check
/**
 * Menus are disclosures (details/summary): the browser opens and closes them with no script, and every item
 * is a real link, a real form or a labeled "coming soon" button. public/js/workbench.js adds floating
 * placement, keyboard navigation, outside click and Esc.
 *
 *   menu(m)                      the disclosure: a summary and its popover
 *   conversationMenu(d, c, at)   rename, move to a project (or out of one), pin, archive, delete
 *   projectMenu(p)               open the project; managing it is coming soon
 */
import { html, cx } from '../../lib/html.js';
import { workbenchPaths } from '../../lib/workbench-paths.js';
import { endpoints } from '../../policy/endpoints.js';
import { workbenchPolicy } from '../../policy/workbench.js';
import { ui, fill } from './copy.js';
import { icon } from './icons.js';
import { post } from './forms.js';

export const paths = workbenchPaths(endpoints.adminWorkbench);

/**
 * @typedef {{
 *   summary: unknown,
 *   summaryCls: string,
 *   body: unknown,
 *   label?: string,
 *   cls?: string,
 *   popCls?: string,
 *   place?: 'below-start'|'below-end'|'above-start'|'above-end'|'right-end',
 * }} Menu
 */

/** @param {Menu} m */
export function menu(m) {
  return html`<details class="${cx('wb-menu', m.cls)}" data-wb-place="${m.place ?? 'below-start'}"><summary class="${m.summaryCls}"${m.label ? html` aria-label="${m.label}"` : ''}>${m.summary}</summary><div class="${cx('wb-pop', m.popCls)}">${m.body}</div></details>`;
}

/** A "coming soon" item: focusable, labeled, and does nothing. @param {string} ic @param {unknown} label @param {string} [sub] */
export const soonItem = (ic, label, sub) =>
  html`<button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${icon(ic, 'wb-i-sm')}<span class="wb-mi-text">${label}${sub ? html`<small>${sub}</small>` : ''}</span><span class="wb-mi-end"><span class="wb-badge-soon">${ui.soon}</span></span></button>`;

/** @typedef {{id: string, title: string, projectId: string | null, pinned: boolean, archived: boolean}} ConversationRef */

/**
 * The options of one conversation, as a menu body. `at` keeps ids unique when the same conversation has a
 * menu in the sidebar, the top bar and a list on one page.
 * @param {any} d ctx.data (token, nav.projects)
 * @param {ConversationRef} c
 * @param {string} at
 */
export function conversationMenuBody(d, c, at) {
  const action = paths.conversation(c.id);
  const token = d.token;
  /** @type {{id: string, name: string, color: string}[]} */
  const projects = d.nav.projects;
  const inputId = `wb-title-${at}-${c.id}`;
  const currentName = c.projectId ? (projects.find((p) => p.id === c.projectId)?.name ?? c.projectId) : null;
  /** @param {string} target @param {unknown} body */
  const move = (target, body) => post({ cls: 'wb-mform', action, intent: 'move', token, project: target, body });

  return html`${post({
    cls: 'wb-mform wb-rename',
    action,
    intent: 'rename',
    token,
    body: html`<label class="wb-mlabel" for="${inputId}">${ui.menu.rename}</label><span class="wb-rename-row"><input class="wb-minput" id="${inputId}" name="title" value="${c.title}" maxlength="${workbenchPolicy.limits.titleMaxChars}" required autocomplete="off"><button class="wb-icon-btn wb-sm" type="submit" aria-label="${ui.menu.save}" title="${ui.menu.save}">${icon('check', 'wb-i-sm')}</button></span>`,
  })}
  <div class="wb-msep" role="separator"></div>
  <details class="wb-msub">
    <summary class="wb-mi">${icon('folder-move', 'wb-i-sm')}<span class="wb-mi-text">${ui.menu.move}</span><span class="wb-mi-end">${icon('chev-right', 'wb-i-xs wb-msub-chev')}</span></summary>
    <div class="wb-msub-list">
      ${projects.map((p) =>
        p.id === c.projectId
          ? html`<span class="wb-mi wb-mi-current wb-pc-${p.color}">${icon('folder', 'wb-i-sm wb-proj-sw')}<span class="wb-mi-text">${p.name}<small>${ui.menu.current}</small></span><span class="wb-mi-end">${icon('check', 'wb-i-sm wb-mi-check')}</span></span>`
          : move(p.id, html`<button class="wb-mi wb-pc-${p.color}" type="submit">${icon('folder', 'wb-i-sm wb-proj-sw')}<span class="wb-mi-text">${p.name}</span></button>`)
      )}
      ${currentName ? move('none', html`<button class="wb-mi" type="submit">${icon('folder-x', 'wb-i-sm')}<span class="wb-mi-text">${fill(ui.menu.remove, { project: currentName })}</span></button>`) : ''}
      ${soonItem('folder-plus', ui.menu.newProject)}
    </div>
  </details>
  ${post({ cls: 'wb-mform', action, intent: 'pin', token, fields: { pinned: c.pinned ? 'false' : 'true' }, body: html`<button class="wb-mi" type="submit">${icon('pin', 'wb-i-sm')}<span class="wb-mi-text">${c.pinned ? ui.menu.unpin : ui.menu.pin}</span></button>` })}
  ${post({ cls: 'wb-mform', action, intent: 'archive', token, fields: { archived: c.archived ? 'false' : 'true' }, body: html`<button class="wb-mi" type="submit">${icon('archive', 'wb-i-sm')}<span class="wb-mi-text">${c.archived ? ui.menu.unarchive : ui.menu.archive}</span></button>` })}
  <div class="wb-msep" role="separator"></div>
  <a class="wb-mi wb-mi-danger" href="${paths.withQuery(action, { confirm: 'delete' })}">${icon('trash', 'wb-i-sm')}<span class="wb-mi-text">${ui.menu.delete}</span></a>`;
}

/**
 * A conversation's menu behind a "more" button.
 * @param {any} d @param {ConversationRef} c @param {string} at @param {{cls?: string, place?: Menu['place'], summaryCls?: string, summary?: unknown, label?: string}} [o]
 */
export function conversationMenu(d, c, at, o = {}) {
  return menu({
    cls: cx('wb-conv-menu', o.cls),
    place: o.place ?? 'below-end',
    summaryCls: o.summaryCls ?? 'wb-more',
    summary: o.summary ?? icon('dots', 'wb-i-sm'),
    label: o.label ?? fill(ui.menu.options, { title: c.title }),
    body: conversationMenuBody(d, c, at),
  });
}

/** A project's menu: open it; managing it is coming soon. @param {{id: string, name: string}} p */
export function projectMenu(p) {
  return menu({
    cls: 'wb-proj-menu',
    place: 'below-end',
    summaryCls: 'wb-more',
    summary: icon('dots', 'wb-i-sm'),
    label: fill(ui.menu.options, { title: p.name }),
    body: html`<a class="wb-mi" href="${paths.project(p.id)}">${icon('folder', 'wb-i-sm')}<span class="wb-mi-text">${p.name}</span><span class="wb-mi-end">${icon('arrow-right', 'wb-i-xs')}</span></a>
      <div class="wb-msep" role="separator"></div>
      <p class="wb-mlabel">${ui.projectPage.soon}</p>
      ${soonItem('pencil', ui.menu.rename)}
      ${soonItem('sliders', ui.account.settings)}
      ${soonItem('archive', ui.menu.archive)}`,
  });
}

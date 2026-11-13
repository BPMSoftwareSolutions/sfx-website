// @ts-check
/**
 * The Capability Composer's compositions (/admin/workbench/compose; docs/capability-composer-plan.md CP2; screen 1;
 * designs/capability-composer js/screens/start.js): the person's compositions, newest change first, each with its
 * title, when it was last edited, its size, its candidate's revision and digest, and its last check as read (today no
 * check is published to this consumer, U31, and the row says so; a kept check is drawn as read, for the candidate as it
 * stands or stale, 3.4). New composition is a form post with an optional title (the field holds the default title), and
 * it lands on the new, empty composition with its catalog open (screen 2). Each row's menu renames, duplicates and
 * deletes (with the composition's confirmation). Both empty states are drawn (none yet; no SideFX session), and the
 * limit one person keeps. Below, the admitted assemblies as the estate declares them (the simulate track's list; not
 * published today, U30).
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/list.
 */
import { html } from '../../lib/html.js';
import { workbenchPolicy } from '../../policy/workbench.js';
import { absence, cc, composePage, paths, sessionNote } from '../workbench/compose/frame.js';
import { assembliesList } from '../workbench/compose/simulate.js';
import { pageTitle } from '../workbench/shell.js';
import { post } from '../workbench/forms.js';
import { icon } from '../workbench/icons.js';
import { menu } from '../workbench/menus.js';
import { fill, fillHtml } from '../workbench/copy.js';
import { shortDigest, time } from '../workbench/format.js';

/** The longest title a form offers (policy compose.titleMaxChars). */
const TITLE_MAX = workbenchPolicy.compose.titleMaxChars;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const L = cc.list;
  const list = d.compositions;
  const full = list.state === 'ok' && list.items.length >= list.limit;
  const can = d.run.canRun && !full;
  const off = can ? '' : html` disabled`;
  const create = post({
    cls: 'wb-row',
    action: paths.compose(),
    intent: 'compose-new',
    token: d.token,
    body: html`<label class="wb-field"><span>${L.titleLabel}</span><input name="title" value="${cc.frame.defaultTitle}" maxlength="${TITLE_MAX}" required autocomplete="off"${off}></label><button class="wb-btn wb-btn-primary" type="submit"${off}>${icon('plus', 'wb-i-sm')}${cc.frame.newComposition}</button>`,
  });
  const yours = list.state === 'needs-identity' ? '' : html`<span class="wb-muted">${fill(L.count, { count: list.items.length, limit: list.limit })}</span>`;
  return composePage(ctx, {
    title: `${L.title} · ${cc.frame.surface}`,
    top: pageTitle('canvas', cc.frame.surface),
    mode: 'list',
    body: html`<div class="wb-page">
      <div class="wb-page-head"><div><p class="wb-kicker">${icon('canvas', 'wb-i-xs')}${cc.frame.surface}</p><h1>${L.title}</h1><p class="wb-lede">${L.lede}</p></div><div class="wb-row">${create}</div></div>
      ${sessionNote(d.run)}
      <div class="wb-section-h"><h2>${L.yours}</h2>${yours}</div>
      ${full ? absence({ icon: 'alert', title: fill(L.limit, { limit: list.limit }), text: L.limitText, tone: 'warn' }) : ''}
      ${list.state === 'ok'
        ? html`<ul class="wb-comp-list">${list.items.map((/** @type {any} */ c) => compositionRow(d, c))}</ul>`
        : list.state === 'none'
          ? html`<div class="wb-empty">${icon('canvas', 'wb-i-lg')}<b>${L.empty}</b><span>${L.emptyText}</span>${post({ cls: 'wb-inline-form', action: paths.compose(), intent: 'compose-new', token: d.token, body: html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit"${off}>${icon('plus', 'wb-i-sm')}${cc.frame.newComposition}</button>` })}</div>`
          : absence({ icon: 'key', title: L.needsIdentity, text: L.needsIdentityText })}
      <div class="wb-section-h"><h2>${L.assemblies}</h2><span class="wb-muted">${L.assembliesSub}</span></div>
      ${assembliesList(d.assemblies)}
    </div>`,
  });
}

/**
 * One composition: its title (the row's link), whether it is a draft or derived, its size, its candidate's revision and
 * digest, when it was last edited, its last check, and its menu.
 * @param {any} d ctx.data (token) @param {any} c a compositions item
 */
function compositionRow(d, c) {
  const L = cc.list;
  const M = cc.frame.menu;
  const action = paths.composition(c.id);
  const size = `${c.cards === 1 ? L.cardOne : fill(L.cards, { count: c.cards })} · ${c.bindings === 1 ? L.bindingOne : fill(L.bindings, { count: c.bindings })}`;
  const basis = c.basis
    ? html`<span>${icon('derive', 'wb-i-xs')}${fill(L.derived, { name: c.basis.name ?? c.basis.assemblyId, revision: c.basis.revision })}</span>`
    : html`<span>${icon('pencil', 'wb-i-xs')}${L.draft}</span>`;
  const inputId = `wb-cc-title-${c.id}`;
  const options = menu({
    place: 'below-end',
    summaryCls: 'wb-icon-btn wb-sm',
    summary: icon('dots', 'wb-i-sm'),
    label: fill(L.options, { title: c.title }),
    body: html`${post({
      cls: 'wb-mform wb-rename',
      action,
      intent: 'compose-rename',
      token: d.token,
      body: html`<label class="wb-mlabel" for="${inputId}">${M.rename}</label><span class="wb-rename-row"><input class="wb-minput" id="${inputId}" name="title" value="${c.title}" maxlength="${TITLE_MAX}" required aria-label="${M.title}"><button class="wb-icon-btn wb-sm" type="submit" aria-label="${M.save}">${icon('check', 'wb-i-xs')}</button></span>`,
    })}
      <div class="wb-msep" role="separator"></div>
      ${post({ cls: 'wb-mform', action, intent: 'compose-duplicate', token: d.token, body: html`<button class="wb-mi" type="submit">${icon('copy', 'wb-i-sm')}<span class="wb-mi-text">${M.duplicate}</span></button>` })}
      <div class="wb-msep" role="separator"></div>
      <a class="wb-mi wb-mi-danger" href="${paths.withQuery(action, { confirm: 'delete' })}">${icon('trash', 'wb-i-sm')}<span class="wb-mi-text">${M.delete}</span></a>`,
  });
  return html`<li class="wb-comp">
        <span class="wb-comp-thumb" aria-hidden="true">${icon('canvas', 'wb-i-lg')}</span>
        <div class="wb-comp-main">
          <a class="wb-comp-link" href="${action}">${c.title}</a>
          <span class="wb-comp-meta">${basis}<span>${icon('card', 'wb-i-xs')}${size}</span><span title="${c.digest}">${icon('meaning', 'wb-i-xs')}${fill(L.revision, { revision: c.revision })} <code>${shortDigest(c.digest)}</code></span><span>${icon('clock', 'wb-i-xs')}${fillHtml(L.edited, { time: time(c.updatedAt) })}</span></span>
        </div>
        ${lastCheck(c.check)}
        ${options}
      </li>`;
}

/**
 * A composition's last check as read (3.4): none published to this consumer yet; or, as kept, whether every judged
 * binding holds (the estate's own answers) for the candidate as it stands, or stale and shown as what it was; with how
 * many hold, whether the estate answered admissible, when, and whose read.
 * @param {any} k the item's check
 */
function lastCheck(k) {
  const L = cc.list;
  if (k.state === 'not-published') return html`<span class="wb-comp-check"><span class="wb-cc-sx">${icon('gap', 'wb-i-xs')}<span>${L.checkNotPublished}</span></span></span>`;
  const fact = k.state === 'stale'
    ? html`<span class="wb-fact wb-fact-b st-stale">${icon('stale', 'wb-i-xs')}${L.stale} <small>${fill(k.holds ? L.wasHolds : L.wasFails, { revision: k.revision })}</small></span>`
    : k.holds
      ? html`<span class="wb-fact wb-fact-b st-holds">${icon('check-circle', 'wb-i-xs')}${L.holds}</span>`
      : html`<span class="wb-fact wb-fact-b st-fails">${icon('bind-fails', 'wb-i-xs')}${L.fails}</span>`;
  const held = k.judged === 1 ? fill(L.heldOne, { held: k.held }) : fill(L.held, { held: k.held, count: k.judged });
  const who = k.mine ? L.yourRead : fill(L.readBy, { name: k.readByName ?? k.readBy.slice(0, 8) });
  return html`<span class="wb-comp-check">${fact}<small>${held} · ${k.admissible ? L.admissible : L.notAdmissible}</small><small>${fillHtml(L.checked, { time: time(k.readAt) })} · ${who}</small></span>`;
}

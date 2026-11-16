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
 * published today, U30). Each row's thumbnail is its cards at their stored positions, drawn from the row's own data
 * (geometry attributes only, CC16), and its last check's fact is the frame's own chip, in the frame's words (3.4).
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/list.
 */
import { html } from '../../lib/html.js';
import { workbenchPolicy } from '../../policy/workbench.js';
import { absence, cc, composePage, paths, sessionNote } from '../workbench/compose/frame.js';
import { bindingChip } from '../workbench/compose/canvas.js';
import { assembliesList } from '../workbench/compose/simulate.js';
import { pageTitle } from '../workbench/shell.js';
import { post } from '../workbench/forms.js';
import { icon } from '../workbench/icons.js';
import { menu } from '../workbench/menus.js';
import { fill, fillHtml } from '../workbench/copy.js';
import { shortDigest, time } from '../workbench/format.js';

/** The longest title a form offers (policy compose.titleMaxChars). */
const TITLE_MAX = workbenchPolicy.compose.titleMaxChars;
/** The New composition form's title field: a stable id a link lands on (the command palette's New composition). */
const NEW_ID = 'wb-cc-new';
/** A thumbnail's grid unit, in the SVG's own pixels: the stylesheet scales the drawing into the row (wb-comp-thumb). */
const THUMB_UNIT = 8;
/** Grid units kept around a thumbnail's cards, so a card's edge is never cut. */
const THUMB_PAD = 1;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const L = cc.list;
  const list = d.compositions;
  const full = list.state === 'ok' && list.items.length >= list.limit;
  const can = d.run.canRun && !full;
  const off = can ? '' : html` disabled`;
  // The title field has a stable id (NEW_ID), so a link (the command palette's New composition) can land on the form.
  const create = post({
    cls: 'wb-row',
    action: paths.compose(),
    intent: 'compose-new',
    token: d.token,
    body: html`<label class="wb-field"><span>${L.titleLabel}</span><input id="${NEW_ID}" name="title" value="${cc.frame.defaultTitle}" maxlength="${TITLE_MAX}" required autocomplete="off"${off}></label><button class="wb-btn wb-btn-primary" type="submit"${off}>${icon('plus', 'wb-i-sm')}${cc.frame.newComposition}</button>`,
  });
  // Import a declared capability (./compose-promotion.js): a new composition whose candidate carries the capability's
  // complete authority once the person approves the declaration read in its conversation and applies the answer.
  const P = cc.promotion;
  const importForm = html`<section class="wb-pm-card" aria-labelledby="wb-cc-import-h"><h2 id="wb-cc-import-h">${icon('card', 'wb-i-xs')}${P.importTitle}</h2><p class="wb-muted">${P.importLede}</p>${post({
    cls: 'wb-row',
    action: paths.compose(),
    intent: 'compose-import',
    token: d.token,
    body: html`<label class="wb-field"><span>${P.importTitleLabel}</span><input name="title" maxlength="${TITLE_MAX}" required autocomplete="off"${off}></label><label class="wb-field"><span>${P.importCapabilityLabel}</span><input name="capabilityId" maxlength="200" required autocomplete="off" spellcheck="false"${off}></label><button class="wb-btn wb-btn-ghost" type="submit"${off}>${icon('plus', 'wb-i-sm')}${P.importAction}</button>`,
  })}</section>`;
  const yours = list.state === 'needs-identity' ? '' : html`<span class="wb-muted">${fill(L.count, { count: list.items.length, limit: list.limit })}</span>`;
  return composePage(ctx, {
    title: `${L.title} · ${cc.frame.surface}`,
    top: pageTitle('canvas', cc.frame.surface),
    mode: 'list',
    body: html`<div class="wb-page">
      <div class="wb-page-head"><div><p class="wb-kicker">${icon('canvas', 'wb-i-xs')}${cc.frame.surface}</p><h1>${L.title}</h1><p class="wb-lede">${L.lede}</p></div><div class="wb-row">${create}</div></div>
      ${sessionNote(d.run)}
      ${list.state === 'needs-identity' ? '' : importForm}
      <div class="wb-section-h"><h2>${L.yours}</h2>${yours}</div>
      ${full ? absence({ icon: 'alert', title: fill(L.limit, { limit: list.limit }), text: L.limitText, tone: 'warn' }) : ''}
      ${list.state === 'ok'
        ? html`<ul class="wb-comp-list">${list.items.map((/** @type {any} */ c) => compositionRow(d, c))}</ul>`
        : list.state === 'none'
          ? html`<div class="wb-empty">${icon('canvas', 'wb-i-lg')}<b>${L.empty}</b><span>${L.emptyText}</span>${post({ cls: 'wb-inline-form', action: paths.compose(), intent: 'compose-new', token: d.token, body: html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit"${off}>${icon('plus', 'wb-i-sm')}${cc.frame.newComposition}</button>` })}</div>`
          : absence({ icon: 'key', title: L.needsIdentity, text: L.needsIdentityText })}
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
  const captured = c.runCapture;
  const contains = captured ? html`<span>${icon('route', 'wb-i-xs')}${fill(cc.runCapture.counts, captured)}</span>${c.cards || c.bindings ? html`<span>${icon('card', 'wb-i-xs')}${size}</span>` : ''}` : html`<span>${icon('card', 'wb-i-xs')}${size}</span>`;
  const basis = captured
    ? html`<span>${icon('derive', 'wb-i-xs')}${cc.runCapture.title}</span>`
    : c.basis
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
        <span class="wb-comp-thumb" aria-hidden="true">${captured && !c.cards ? icon('route', 'wb-i-lg') : thumbSvg(c.thumb)}</span>
        <div class="wb-comp-main">
          <a class="wb-comp-link" href="${action}">${c.title}</a>
          <span class="wb-comp-meta">${basis}${contains}<span title="${c.digest}">${icon('meaning', 'wb-i-xs')}${fill(L.revision, { revision: c.revision })} <code>${shortDigest(c.digest)}</code></span><span>${icon('clock', 'wb-i-xs')}${fillHtml(L.edited, { time: time(c.updatedAt) })}</span></span>
        </div>
        ${lastCheck(c.check)}
        ${options}
      </li>`;
}

/**
 * A composition's thumbnail (screen 1; the design's wb-comp-thumb): each card at its stored position, as tall as it is
 * drawn, and a line for each binding from one card's right edge to the other's left, in grid units scaled by the
 * stylesheet into the row. Geometry attributes only (CC16), and no word: the row says them. An empty composition shows
 * the canvas's icon.
 * @param {{columns: number, cards: {id: string, x: number, y: number, rows: number}[], bindings: {from: string, to: string}[]}} t
 */
function thumbSvg(t) {
  if (!t.cards.length) return icon('canvas', 'wb-i-lg');
  const at = new Map(t.cards.map((c) => [c.id, c]));
  const x0 = Math.min(...t.cards.map((c) => c.x)) - THUMB_PAD;
  const y0 = Math.min(...t.cards.map((c) => c.y)) - THUMB_PAD;
  const w = Math.max(...t.cards.map((c) => c.x + t.columns)) + THUMB_PAD - x0;
  const h = Math.max(...t.cards.map((c) => c.y + c.rows)) + THUMB_PAD - y0;
  const wires = t.bindings.map((b) => {
    const a = at.get(b.from);
    const z = at.get(b.to);
    if (!a || !z) return '';
    const [x1, y1, x2, y2] = [a.x + t.columns, a.y + a.rows / 2, z.x, z.y + z.rows / 2];
    const dx = Math.max(2, Math.abs(x2 - x1) / 2);
    return html`<path class="wb-cv-line" d="M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}"></path>`;
  });
  const boxes = t.cards.map((c) => html`<rect class="wb-cv-box" x="${c.x}" y="${c.y}" width="${t.columns}" height="${c.rows}" rx="0.6"></rect>`);
  return html`<svg class="wb-cv" viewBox="${x0} ${y0} ${w} ${h}" width="${w * THUMB_UNIT}" height="${h * THUMB_UNIT}" focusable="false"><g class="wb-cv-bind is-quiet">${wires}</g>${boxes}</svg>`;
}

/**
 * A composition's last check as read (3.4): none published to this consumer yet; or, as kept, whether every judged
 * binding holds (the estate's own answers) for the candidate as it stands, or stale and shown as what it was, by the
 * frame's own chip (./canvas.js bindingChip: the same on every screen); with how many hold, whether the estate answered
 * admissible, when, and whose read.
 * @param {any} k the item's check
 */
function lastCheck(k) {
  const L = cc.list;
  if (k.state === 'not-published') return html`<span class="wb-comp-check"><span class="wb-cc-sx">${icon('gap', 'wb-i-xs')}<span>${L.checkNotPublished}</span></span></span>`;
  const fact = k.state === 'stale' ? bindingChip({ state: 'stale', was: { holds: k.holds, revision: k.revision } }) : bindingChip({ state: 'checked', holds: k.holds });
  const held = k.judged === 1 ? fill(L.heldOne, { held: k.held }) : fill(L.held, { held: k.held, count: k.judged });
  const who = k.mine ? L.yourRead : fill(L.readBy, { name: k.readByName ?? k.readBy.slice(0, 8) });
  return html`<span class="wb-comp-check">${fact}<small>${held} · ${k.admissible ? L.admissible : L.notAdmissible}</small><small>${fillHtml(L.checked, { time: time(k.readAt) })} · ${who}</small></span>`;
}

// @ts-check
/**
 * The review panel beside a conversation (docs/gcp-integration-plan.md 6.7, GD3, GD12, J4; screens 6 to 8): the
 * delivered turn's Page, Basis and Timing, from the stored evidence and the page's verified state (view review).
 * Opening it runs nothing.
 *
 *   The tabs are an ARIA tablist whose tabs are plain links (?tab=&turn=), so they work without a script, each one
 *   reachable with Tab; public/js/workbench.js makes the open tab the tablist's one Tab stop, moves between the tabs
 *   with the arrow keys, Home and End, and opens a tab in place by swapping in this panel as the server renders it
 *   for that tab (the conversation keeps its scroll; the address and history follow). The close button is a link back to
 *   the conversation at that turn, and Esc follows it. On a desktop the sidebar folds while the panel is open; on a
 *   phone the panel is a full-screen sheet with its tabs at the top (public/css/workbench.css).
 *
 *   Page, by review.page.state (U8 as corrected 2026-11-14: the bytes come from the person's own approved retrieval
 *   through the estate capability the policy's artifact-keeping action admits, never from a Host read of the website's
 *   own): verified, the delivered bytes in a frame sandboxed with no allowances whose source is the review's page route
 *   (the one response class that page may frame, GD12; X3: the route serves bytes only when their SHA-256 equals the
 *   digest the outcome named), with Download (the same bytes as a file); offered, the digest the outcome named and
 *   "Retrieve the page", a form post that proposes one retrieval turn and admits nothing (the person approves it on its
 *   card in the conversation, W1); retrieving, a link to that card; not-found, the estate's explicit NOT_FOUND; unverified,
 *   what was expected and what was read; unavailable; not-declared (X8), with the digest; none. Retrieve is offered again
 *   after a retrieval that did not show the page, when page.offer says so. The frame renders in state verified only.
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { menu, paths } from './menus.js';
import { time, shortDigest, bytes } from './format.js';
import { copyButton, reviewHref } from './outcome.js';
import { post } from './forms.js';
import { basisTab } from './basis.js';
import { timingTab } from './timing.js';

/** Each tab's icon (view review.tab); the tabs and their order are the copy's, one per value of the enum. */
const TAB_ICON = /** @type {Record<string, string>} */ ({ page: 'page', basis: 'basis', timing: 'stopwatch' });

/** The digest and size the Page tab knows, as receipts. @param {any} page */
function pageFacts(page) {
  const facts = [
    page.digest ? html`<span class="wb-rc" title="${page.digest}">${icon('digest', 'wb-i-xs')}${ui.review.digest} <code>${shortDigest(page.digest)}</code>${copyButton(page.digest, ui.review.digest)}</span>` : '',
    page.size !== undefined ? html`<span class="wb-rc">${icon('file', 'wb-i-xs')}${ui.review.size} <code>${bytes(page.size)}</code></span>` : '',
  ];
  return page.digest || page.size !== undefined ? html`<div class="wb-rd-facts">${facts}</div>` : '';
}

/**
 * "Retrieve the page" (U8): proposes one retrieval turn of this delivered turn; nothing runs until it is approved (W1).
 * @param {any} d @param {any} r view review
 */
function retrieveForm(d, r) {
  if (!r.page.offer) return '';
  const form = post({ cls: 'wb-inline-form', action: paths.conversation(d.conversation.id), intent: 'retrieve', token: d.token, turn: r.turnId, body: html`<button class="wb-btn wb-btn-accent wb-btn-sm" type="submit">${icon('download', 'wb-i-sm')}${ui.review.retrieve}</button>` });
  return html`<div class="wb-rd-facts">${form}<span class="wb-rc">${icon('shield', 'wb-i-xs')}${ui.review.retrieveNote}</span></div>`;
}

/** The Page tab's body. @param {any} d @param {any} r view review */
function pageTab(d, r) {
  const page = r.page;
  const title = ui.review.page[page.state] ?? page.state;
  const text = ui.review.pageText[page.state] ?? '';
  switch (page.state) {
    case 'verified':
      return html`<iframe class="wb-frame" sandbox src="${paths.withQuery(paths.reviewPage(d.conversation.id), { turn: r.turnId })}" title="${ui.review.frame}"></iframe>`;
    case 'offered':
      return html`<div class="wb-note wb-note-quiet">${icon('page', 'wb-i-sm')}<div class="wb-note-body"><p><b>${title}</b></p><p class="wb-note-sub">${text}</p>${pageFacts(page)}${retrieveForm(d, r)}</div></div>`;
    case 'retrieving':
      return html`<div class="wb-note wb-note-quiet">${icon('clock', 'wb-i-sm')}<div class="wb-note-body"><p><b>${title}</b></p><p class="wb-note-sub">${text}</p>${pageFacts(page)}${page.retrievalTurn ? html`<p><a class="wb-btn wb-btn-quiet wb-btn-sm" href="${paths.conversation(d.conversation.id)}#turn-${page.retrievalTurn}">${ui.review.retrievalCard}</a></p>` : ''}</div></div>`;
    case 'not-found':
    case 'not-declared':
      return html`<div class="wb-note wb-note-warn">${icon('gap', 'wb-i-sm')}<div class="wb-note-body"><p><b>${title}</b></p><p class="wb-note-sub">${text}</p>${pageFacts(page)}${retrieveForm(d, r)}</div></div>`;
    case 'unverified':
      return html`<div class="wb-note wb-note-danger">${icon('alert', 'wb-i-sm')}<div class="wb-note-body"><p><b>${title}</b></p><p class="wb-note-sub">${text}</p><div class="wb-rd-facts">
        ${page.expected ? html`<span class="wb-rc" title="${page.expected}">${ui.review.expected} <code>${shortDigest(page.expected)}</code>${copyButton(page.expected, ui.review.expected)}</span>` : ''}
        ${page.read ? html`<span class="wb-rc" title="${page.read}">${ui.review.read} <code>${shortDigest(page.read)}</code>${copyButton(page.read, ui.review.read)}</span>` : ''}
      </div>${retrieveForm(d, r)}</div></div>`;
    default:
      return html`<div class="wb-note wb-note-quiet">${icon('info', 'wb-i-sm')}<div class="wb-note-body"><p><b>${title}</b></p><p class="wb-note-sub">${text}</p>${pageFacts(page)}${retrieveForm(d, r)}</div></div>`;
  }
}

/** The run chooser, when the conversation has several finished turns. @param {any} d @param {any} r */
function turnChooser(d, r) {
  const at = r.turns.findIndex((/** @type {any} */ t) => t.turnId === r.turnId);
  return menu({
    cls: 'wb-rd-pick',
    place: 'below-end',
    summaryCls: 'wb-rd-turns',
    summary: html`<span>${fill(ui.review.turn, { n: at + 1, count: r.turns.length })}</span>${icon('chev-down', 'wb-i-xs')}`,
    label: ui.review.turns,
    body: html`<p class="wb-mlabel">${ui.review.turns}</p>${r.turns.map(
      (/** @type {any} */ t, /** @type {number} */ i) => html`<a class="wb-mi" href="${reviewHref(d.conversation.id, t.turnId, r.tab)}"${t.turnId === r.turnId ? html` aria-current="true"` : ''}>${icon(t.turnId === r.turnId ? 'check' : 'page', 'wb-i-sm')}<span class="wb-mi-text">${fill(ui.review.turnItem, { n: i + 1 })}<small>${time(t.endedAt ?? t.createdAt)}</small></span></a>`
    )}`,
  });
}

/**
 * The panel itself (view reviewView: the conversation's data and review).
 * @param {any} d ctx.data
 */
export function reviewPanel(d) {
  const r = d.review;
  const id = d.conversation.id;
  const shown = r.turns.find((/** @type {any} */ t) => t.turnId === r.turnId);
  const verified = r.page.state === 'verified';
  /** @type {string[]} */
  const tabs = Object.keys(ui.review.tabs);
  const close = `${paths.conversation(id)}#turn-${r.turnId}`;
  const body = r.tab === 'basis' ? basisTab(r) : r.tab === 'timing' ? timingTab(r) : pageTab(d, r);
  return html`<aside class="wb-reader" id="wb-review" aria-labelledby="wb-rd-h" data-wb-review>
    <div class="wb-rd-head">
      <span class="wb-rd-ico" aria-hidden="true">${icon('page', 'wb-i-sm')}</span>
      <div class="wb-rd-title"><h2 id="wb-rd-h">${ui.review.label}</h2>${shown?.endedAt ? html`<span>${fillHtml(ui.review.delivered, { time: time(shown.endedAt) })}</span>` : ''}</div>
      <div class="wb-rd-actions">
        ${r.turns.length > 1 ? turnChooser(d, r) : ''}
        ${verified ? html`<a class="wb-icon-btn" href="${paths.withQuery(paths.reviewPage(id), { turn: r.turnId, download: '1' })}" download aria-label="${ui.review.download}" title="${ui.review.download}">${icon('download', 'wb-i-sm')}</a>` : ''}
        <a class="wb-icon-btn" href="${close}" aria-label="${ui.review.close}" title="${ui.review.closeHint}" data-wb-review-close>${icon('x', 'wb-i-sm')}</a>
      </div>
    </div>
    <div class="wb-tabs" role="tablist" aria-label="${ui.review.label}">
      ${tabs.map((tab) => {
        const on = tab === r.tab;
        return html`<a class="wb-tab" role="tab" id="wb-tab-${tab}" href="${reviewHref(id, r.turnId, tab)}" aria-selected="${on ? 'true' : 'false'}"${on ? html` aria-controls="wb-rd-panel"` : ''} data-wb-tab>${icon(TAB_ICON[tab] ?? 'page', 'wb-i-sm')}${ui.review.tabs[tab]}</a>`;
      })}
      ${verified ? html`<span class="wb-tab-end">${icon('verified', 'wb-i-xs')}${ui.review.page.verified}</span>` : ''}
    </div>
    <div class="${cx('wb-rd-body', r.tab === 'page' && verified && 'wb-rd-page')}" id="wb-rd-panel" role="tabpanel" aria-labelledby="wb-tab-${r.tab}" tabindex="0">${body}</div>
    <div class="wb-rd-foot">
      <span>${icon('check-circle', 'wb-i-xs')}${ui.review.ranNothing}</span>
      ${verified && r.page.deliveredAt ? html`<span>${fillHtml(ui.review.delivered, { time: time(r.page.deliveredAt) })}</span>` : ''}
      ${verified && r.page.digest ? html`<span title="${r.page.digest}"><code>${shortDigest(r.page.digest)}</code>${copyButton(r.page.digest, ui.review.digest)}</span>` : ''}
      ${verified && r.page.size !== undefined ? html`<span>${bytes(r.page.size)}</span>` : ''}
    </div>
  </aside>`;
}

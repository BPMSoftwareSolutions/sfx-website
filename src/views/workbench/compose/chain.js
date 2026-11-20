// @ts-check
/**
 * A composition with cards inside another, drawn as its chain (docs/composition-lifecycle.md 2.4; option C;
 * designs/derived-lifecycle screens compose and compose-open; ctx.data chain, contracts/workbench/compose/chain): the
 * composition's own card (its operations, then the calls the card holding the others made in the run, each a row
 * reaching its card), the cards to its right, and an opened card's calls a column further, drawn as the run page's
 * Orchestration tab draws a run (src/views/workbench/orchestration.js: the same SVG, parts and connectors). Every box,
 * row and link is placed by src/lib/composition-chain.js (Ring 0); this module only draws them.
 *
 *   chainToolbar(d)   the stage's bar: Flat and Spatial, Undo, Redo and the outline, as the grid's (the chain has no grid to arrange);
 *                     the Spatial view's bar too (./spatial.js), which has no grid to arrange either
 *   chainStage(d)     the chain itself, the cards counted under the operations, the run unread said, and the legend
 *
 * Opening a card is selecting it (?card=): a link, so it works without a script; the inspector shows it beside. Words:
 * src/content/workbench-compose.json chain.
 */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { fill } from '../copy.js';
import { post } from '../forms.js';
import { partSvg, treeLink, treeSvg } from '../orchestration.js';
import { cc, paths, atField, viewKept } from './frame.js';
import { insideList } from './operations.js';
import { viewSwitch } from './spatial.js';

/** The chain's words (content/workbench-compose chain). */
const C = cc.chain;
/** A link's tone, as the Orchestration tab's lines are drawn: an operation solid, a call inside by reference quiet. */
const TONE = Object.freeze({ operation: 'positive', inside: 'step' });

/** A run id as the composer names it. @param {string} runId */
const short = (runId) => runId.slice(0, 8);

/**
 * The stage's bar: Undo and Redo of the last change (layout or meaning, as anywhere in the composer) and the outline.
 * @param {any} d ctx.data
 */
export function chainToolbar(d) {
  const T = cc.canvas.tools;
  const comp = d.composition;
  const action = paths.composition(comp.id);
  /** @param {string} intent @param {string} ic @param {string} label */
  const form = (intent, ic, label) => post({ cls: 'wb-inline-form', action, intent, token: d.token, body: html`${atField(comp)}<button class="wb-cc-tool" type="submit" aria-label="${label}" title="${label}">${icon(ic, 'wb-i-sm')}</button>` });
  /** @param {string} ic @param {string} label */
  const off = (ic, label) => html`<button class="wb-cc-tool" type="button" aria-label="${label}" title="${label}" aria-disabled="true">${icon(ic, 'wb-i-sm')}</button>`;
  const outlineHref = paths.withQuery(action, { outline: d.outline ? undefined : '1', card: d.selection.card, ...viewKept(d) });
  return html`<div class="wb-cc-stagebar"><div class="wb-cc-tools" role="toolbar" aria-label="${T.label}">
      ${viewSwitch(d)}
      <span class="wb-cc-tgroup">${comp.canUndo ? form('compose-undo', 'undo', T.undo) : off('undo', T.undo)}${comp.canRedo ? form('compose-redo', 'redo', T.redo) : off('redo', T.redo)}</span>
      <span class="wb-cc-tgroup"><a class="${cx('wb-cc-tool', 'wb-cc-tool-wide', d.outline && 'is-on')}" href="${outlineHref}"${d.outline ? html` aria-current="true"` : ''}>${icon('outline', 'wb-i-sm')}<span>${T.outline}</span></a></span>
      <span class="wb-cc-tgroup"><a class="wb-btn wb-btn-primary wb-btn-sm" href="${paths.composeReview(comp.id)}">${icon('admission', 'wb-i-sm')}${cc.promotion.review}</a></span>
    </div></div>`;
}

/** The composition card's meta line: its operations, and the cards inside each card that holds others. @param {any} d @param {any} ch */
function countsOf(d, ch) {
  const ops = ch.composition.rows.filter((/** @type {any} */ r) => r.section === 'operations').length;
  const held = (d.inside ?? []).map((/** @type {{card: string, count: number}} */ { card, count }) => (count === 1 ? fill(C.holdsOne, { card }) : fill(C.holds, { count, card })));
  return [ops === 1 ? C.operationsOne : fill(C.operations, { count: ops }), ...held].join(' · ');
}

/** Where a card opens: selecting it. @param {any} d @param {string} card */
const openHref = (d, card) => paths.withQuery(paths.composition(d.composition.id), { card });

/**
 * One row of the composition's card or of an open card: a heading, an operation (its position, its card, what feeds it,
 * pinned) or a call inside (the operation that made it, the card it reached, a link that opens that card).
 * @param {any} d @param {any} ch @param {any} r
 */
function rowHtml(d, ch, r) {
  if (r.section === 'heading') {
    const label = r.of === 'operations' ? C.operationsHeading : ch.state === 'ok' && ch.runId ? fill(C.insideHeading, { card: r.within, run: short(ch.runId) }) : fill(C.insideHeadingUnread, { card: r.within });
    return html`<div class="wb-oc-row wb-ch-heading">${icon(r.of === 'operations' ? 'route' : 'nest', 'wb-i-xs')}<span>${label}</span></div>`;
  }
  const selected = d.selection.card && r.card === d.selection.card;
  if (r.section === 'operations') {
    const body = html`<span class="wb-oc-n">${r.position}</span>${icon('arrow-right', 'wb-i-xs')}<span class="wb-oc-op">${r.card}</span><span class="wb-oc-grow"></span><small class="wb-ch-sub">${C.fed[r.fed]}</small><span class="wb-oc-kind wb-oc-t-positive" title="${C.pinnedTitle}">${icon('pin', 'wb-i-xs')}<span>${C.pinned}</span></span>`;
    return html`<a class="${cx('wb-oc-row', 'is-call', 'wb-ch-op', selected && 'is-selected')}" href="${openHref(d, r.card)}" aria-label="${`${r.card}: ${r.capabilityId}`}">${body}</a>`;
  }
  const name = r.local ?? r.card ?? r.capabilityId;
  const reached = r.card ? html`<small class="wb-ch-sub">${fill(C.reaches, { card: r.card })}</small>` : html`<small class="wb-ch-sub" title="${r.capabilityId}">${C.notPlaced}</small>`;
  const body = html`<span class="wb-oc-n"></span>${icon('nest', 'wb-i-xs')}<span class="wb-oc-op" title="${`${name} → ${r.capabilityId}`}">${name}</span><span class="wb-oc-grow"></span>${reached}<span class="wb-oc-kind wb-oc-t-step" title="${fill(C.insideTitle, { card: r.within })}">${icon('nest', 'wb-i-xs')}<span>${fill(C.inside, { card: r.within })}</span></span>`;
  return r.card
    ? html`<a class="${cx('wb-oc-row', 'is-call', 'wb-ch-inside', selected && 'is-selected')}" href="${openHref(d, r.card)}" aria-label="${`${name} → ${r.card} ${r.capabilityId}`}">${body}</a>`
    : html`<div class="wb-oc-row is-call wb-ch-inside">${body}</div>`;
}

/** A card's meta line: its id and revision, where it is, how often it was called. @param {any} c */
function metaOf(c) {
  const where = c.card ? (c.operation ? fill(C.cardOperation, { card: c.card }) : c.within ? fill(C.cardInside, { card: c.card, within: c.within }) : c.card) : C.notPlaced;
  return [where, ...(c.revision ? [`r${c.revision}`] : []), ...(c.calls ? [fill(C.calledTimes, { count: c.calls })] : [])].join(' · ');
}

/** A card's foot: the calls made inside it, by reference (a link that opens it, when it can be). @param {any} d @param {any} c */
function footOf(d, c) {
  if (c.inside === undefined) return '';
  const words = c.inside === 0 ? C.footNone : c.inside === 1 ? C.footOne : fill(C.foot, { count: c.inside });
  return c.opens && !c.open
    ? html`<a class="wb-oc-ft" href="${openHref(d, c.card)}" aria-label="${fill(C.open, { card: c.card })}">${icon('nest', 'wb-i-xs')}<span>${words}</span></a>`
    : html`<div class="wb-oc-ft">${icon('nest', 'wb-i-xs')}<span>${words}</span></div>`;
}

/** One box at its place: its frame, its head, its rows when open, its foot. @param {any} d @param {any} ch @param {any} c */
function cardSvg(d, ch, c) {
  const { x, y, w, h } = c.box;
  const m = ch.metrics;
  const leaf = c.inside === 0;
  const selected = d.selection.card && c.card === d.selection.card;
  const name = html`<span class="wb-oc-name" title="${c.capabilityId}">${c.capabilityId}</span>`;
  const head = html`<div class="wb-oc-hd">${icon(leaf ? 'cube' : 'card', 'wb-i-sm')}${c.card ? html`<a class="wb-ch-name" href="${openHref(d, c.card)}">${name}</a>` : name}<span class="wb-oc-meta" title="${metaOf(c)}">${metaOf(c)}</span></div>`;
  const rows = (c.rows ?? []).map((/** @type {any} */ r, /** @type {number} */ i) => partSvg(x, y + m.head + i * m.row, w, m.row, rowHtml(d, ch, r)));
  const foot = footOf(d, c);
  return html`<g class="${cx('wb-oc-card', 'wb-ch-card', leaf && 'is-leaf', c.open && 'is-open', selected && 'is-selected', !c.card && 'is-unplaced')}"><rect class="wb-oc-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="11"></rect>${partSvg(x, y, w, m.head, head)}${rows}${foot ? partSvg(x, y + h - m.foot, w, m.foot, foot) : ''}</g>`;
}

/** The composition's own card: its operations and what the card holding the others holds. @param {any} d @param {any} ch */
function compositionSvg(d, ch) {
  const { x, y, w, h } = ch.composition.box;
  const m = ch.metrics;
  const head = html`<div class="wb-oc-hd">${icon('canvas', 'wb-i-sm')}<span class="wb-oc-name">${C.composition}</span><span class="wb-oc-meta">${countsOf(d, ch)}</span></div>`;
  const rows = ch.composition.rows.map((/** @type {any} */ r, /** @type {number} */ i) => partSvg(x, y + m.head + i * m.row, w, m.row, rowHtml(d, ch, r)));
  return html`<g class="wb-oc-card is-root wb-ch-composition"><rect class="wb-oc-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="11"></rect>${partSvg(x, y, w, m.head, head)}${rows}</g>`;
}

/**
 * The chain: the composition's card, every card it reaches, the open card's calls; the cards counted under the operations
 * (as the grid's band says them); the run unread, said; and what each line means.
 * @param {any} d ctx.data (chain, inside, composition, selection)
 */
export function chainStage(d) {
  const ch = d.chain;
  const holder = ch.composition.rows.find((/** @type {any} */ r) => r.section === 'heading' && r.of === 'inside')?.within ?? '';
  const swatch = (/** @type {string} */ tone) => html`<svg class="wb-oc-swatch" viewBox="0 0 26 8" aria-hidden="true" focusable="false"><path class="${cx('wb-oc-link', `wb-oc-t-${tone}`)}" d="M1 4 H25"></path></svg>`;
  const links = ch.links.map((/** @type {any} */ l) => treeLink({ ...l, tone: TONE[/** @type {'operation'|'inside'} */ (l.kind)] }, `wb-ch-l-${l.kind}`));
  const boxes = [compositionSvg(d, ch), ...ch.cards.map((/** @type {any} */ c) => cardSvg(d, ch, c))];
  return html`<div class="wb-ch">
      ${insideList(d.inside)}
      ${ch.state === 'run-unread' ? html`<p class="wb-oc-note is-warn">${icon('gap', 'wb-i-xs')}<span>${fill(C.unread, { card: holder })}</span></p>` : ''}
      <div class="wb-oc-canvas wb-ch-canvas" tabindex="0" role="region" aria-label="${C.label}">${treeSvg(ch.extent, C.label, links, boxes)}</div>
      <div class="wb-oc-legend" role="group" aria-label="${C.legend}"><span class="wb-oc-lk">${swatch(TONE.operation)}<span>${C.legendOperation}</span></span><span class="wb-oc-lk">${swatch(TONE.inside)}<span>${fill(C.legendInside, { card: holder })}</span></span></div>
    </div>`;
}

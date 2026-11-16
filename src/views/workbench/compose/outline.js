// @ts-check
/**
 * The outline form (docs/capability-composer-plan.md CP4, 6.8; screen 15; designs/capability-composer core.js
 * CC.outline, screens/compose-more.js outlineBar): the same composition as a list, drawn from ctx.data.outlineForm
 * (contracts/workbench/compose/edits.schema.json outline). Each card with its declaration's fact, its inputs and
 * products and what each is bound to, and the forms that move, expand, re-pin, bind, unbind and remove; Arrange, Undo
 * and Redo; the way to the findings and the trail. The canvas's accessible form: for phones (where the canvas gives
 * way to it), for no script, for a screen reader (the canvas names itself and points here, #wb-ol); ?outline=1 makes it
 * the main view, with the way back to the canvas. Every edit the canvas offers by pointer is here as a form (CD5).
 *
 * Binding offers every input of every other card, listed and never pre-judged (CC4): the page compares nothing.
 * Placing a capability is the catalog panel's (its search and Add): the outline points there.
 *
 * Read only (outlineView), the simulate pages draw the same list with no form (6.7: on a phone the canvas gives way to
 * it; nothing is edited while simulating): the cards, their inputs, products and bindings, and what the simulation
 * lights, as the design draws it (core.js CC.outline readonly, CC.simOutline): a lit card, and its badge.
 *
 * A derived composition's operations (docs/compose-orchestration-plan.md 7.4) are listed above its cards, each a link to
 * inspect it (./scenario.js scenarioOutline); a card a claim names offers no Remove (its segment goes as one). While an
 * import's or a derivation's declaration read is pending and no card is placed, the outline says what comes next
 * (./pending.js readStep), as the empty canvas does.
 *
 * The frame's two facts here (a binding's, a card's declaration) are drawn by the frame's own chips, in the words the
 * frame words them once (src/views/workbench/compose/canvas.js bindingChip, declarationChip; 3.4, 6.5).
 *
 * OV3's proposal (CC9, CC2; screens 22 to 24): the one the canvas draws ghosted (canvas.js shownProposal) is listed
 * here too, in a section of its own above the cards, read only (each part's Apply and Dismiss are the OV3 panel's and
 * the inspector's): its author, OV3's summary as OV3's, its layout part's moves and its meaning part's operations by
 * identity, nothing judged (CC4). Each card it would move and each binding it would remove carry its mark where they
 * are listed, as the canvas marks them (core.js CC.outline proposal).
 */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { menu } from '../menus.js';
import { fill, fillHtml } from '../copy.js';
import { shortDigest, time } from '../format.js';
import { cc } from './frame.js';
import { keys } from '../shell.js';
import { bindingChip, declarationChip, OUTLINE_ID, pendingParts, shownProposal } from './canvas.js';
import { composeForm, counts, digestCode, here, rev, undoRedo } from './inspector.js';
import { claimedBy, scenarioOutline } from './scenario.js';
import { readStep } from './pending.js';

/** The edits region's words (content/workbench-compose edits). */
const E = cc.edits;
/** A proposal's words (content/workbench-compose proposal). */
const P = cc.proposal;

/**
 * How the outline is drawn: with its forms (the composer page), or read only (the simulate pages), with the binding
 * facts or, while a simulation plays, without them (CC7: every connector neutral), and what the simulation lights; and,
 * while OV3's proposal is shown, where it would move each card (moved) and which bindings it would remove (struck).
 * @typedef {{readonly: boolean, facts: boolean, lit: Set<string>, badges: Map<string, {text: string, icon: string}>, moved: Map<string, {x: number, y: number}>, struck: Set<string>}} OutlineView
 */
/** @type {OutlineView} */
const EDITING = { readonly: false, facts: true, lit: new Set(), badges: new Map(), moved: new Map(), struck: new Set() };

/** @param {{name?: string, capabilityId?: string, card: string}} e */
const nameOf = (e) => e.name ?? e.capabilityId ?? e.card;

/**
 * One card of the outline, with its menu of forms (unless read only) and its ports.
 * @param {any} d ctx.data @param {any} o outlineForm @param {any} c @param {OutlineView} [v]
 */
function cardItem(d, o, c, v = EDITING) {
  const O = E.outline;
  const name = nameOf({ ...c, card: c.id });
  const pos = c.position ?? { x: 0, y: 0 };
  const selected = !v.readonly && d.selection?.card === c.id;
  /** The card's menu of forms: never on a read-only outline. */
  const options = () => menu({ cls: 'wb-ol-menu', place: 'below-end', summaryCls: 'wb-icon-btn wb-sm', summary: icon('dots', 'wb-i-sm'), label: fill(O.menu, { name }), body: menuBody() });
  const menuBody = () => html`<a class="wb-mi" href="${here(d, { card: c.id })}">${icon('inspector', 'wb-i-sm')}<span class="wb-mi-text">${O.inspect}</span></a>
    ${composeForm(
      d,
      'compose-move',
      { card: c.id },
      html`<p class="wb-mlabel">${O.position}</p><span class="wb-ol-pos"><label>${O.column} <input class="wb-minput" type="number" name="x" value="${String(pos.x)}" min="0" max="${String(o.grid.x)}" required></label><label>${O.row} <input class="wb-minput" type="number" name="y" value="${String(pos.y)}" min="0" max="${String(o.grid.y)}" required></label><button class="wb-icon-btn wb-sm" type="submit" aria-label="${O.move}" title="${O.move}">${icon('move', 'wb-i-sm')}</button></span>`,
      { cls: 'wb-mform', meaning: false }
    )}
    ${composeForm(d, 'compose-expand', { card: c.id, expanded: c.expanded ? 'false' : 'true' }, html`<button class="wb-mi" type="submit">${icon(c.expanded ? 'collapse' : 'expand', 'wb-i-sm')}<span class="wb-mi-text">${c.expanded ? O.collapse : O.expand}</span></button>`, { cls: 'wb-mform', meaning: false })}
    ${c.declaration.state === 'newer' ? composeForm(d, 'compose-repin', { card: c.id }, html`<button class="wb-mi" type="submit">${icon('decl-newer', 'wb-i-sm')}<span class="wb-mi-text">${O.repin}</span></button>`, { cls: 'wb-mform' }) : ''}
    ${claimedBy(d, c.id).length
      ? '' /* a card a claim names stays while its segment does (card-called): the inspector says why */
      : html`<div class="wb-msep" role="separator"></div>${composeForm(d, 'compose-remove', { card: c.id }, html`<button class="wb-mi wb-mi-danger" type="submit">${icon('trash', 'wb-i-sm')}<span class="wb-mi-text">${O.remove}</span></button>`, { cls: 'wb-mform' })}`}`;

  /** @param {any} b @param {'in'|'out'} dir */
  const bindRow = (b, dir) => {
    // A binding OV3's proposal would remove: struck, with the proposal's mark (as the canvas marks its connector).
    const struck = v.struck.has(b.id);
    const mark = struck ? html`<span class="wb-fact wb-fact-p">${icon('proposal', 'wb-i-xs')}${P.marks.unbind}</span>` : '';
    if (v.readonly) {
      // The other end by its card's name, no link or form; its fact unless a simulation plays (every connector neutral).
      return html`<li class="${cx('wb-ol-bind', struck && 'is-struck')}">${v.facts ? bindingChip(b.fact) : ''}${mark}<span class="wb-ol-to">${dir === 'out' ? O.to : O.from} <b>${nameOf(b)}</b> <code>${b.contractId}</code></span><code class="wb-ol-bid">${b.id}</code></li>`;
    }
    const on = d.selection?.binding === b.id;
    return html`<li class="${cx('wb-ol-bind', on && 'is-selected', struck && 'is-struck')}"${on ? html` aria-current="true"` : ''}>${bindingChip(b.fact)}${mark}<span class="wb-ol-to">${dir === 'out' ? O.to : O.from} <a href="${here(d, { binding: b.id })}"><b>${nameOf(b)}</b></a> <code>${b.contractId}</code></span><code class="wb-ol-bid">${b.id}</code>${composeForm(d, 'compose-unbind', { binding: b.id }, html`<button class="wb-icon-btn wb-sm" type="submit" aria-label="${O.unbind}: ${b.id}" title="${O.unbind}">${icon('unbind', 'wb-i-xs')}</button>`)}</li>`;
  };
  // Every input of every other card, unjudged (CC4): one select per product, posting the same bind a drop does.
  const targets = o.targets.filter((/** @type {any} */ t) => t.card !== c.id);
  /** @param {any} p @param {number} i */
  const offer = (p, i) => {
    if (!targets.length) return html`<span class="wb-ol-none">${O.noTargets}</span>`;
    const id = `wb-ol-${c.id}-p${i}`;
    return composeForm(
      d,
      'compose-bind',
      { from: `${c.id}|${p.role}|${p.contractId}` },
      html`<label class="visually-hidden" for="${id}">${O.offer}: ${p.contractId}</label><select class="wb-ol-select" id="${id}" name="to" required aria-describedby="${id}-note"><option value="">${O.choose}</option>${targets.map((/** @type {any} */ t) => html`<option value="${t.card}|${t.role}|${t.contractId}">${nameOf(t)} · ${t.card} · ${t.contractId}</option>`)}</select><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('connect', 'wb-i-xs')}${O.bind}</button><span class="visually-hidden" id="${id}-note">${O.offerNote}</span>`,
      { cls: 'wb-ol-offer' }
    );
  };
  /** @param {any[]} list @param {string} ic @param {string} label @param {'in'|'out'} dir */
  const group = (list, ic, label, dir) =>
    list.length
      ? html`<div class="wb-ol-group"><p class="wb-ol-gl">${icon(ic, 'wb-i-xs')}${label}</p><ul>${list.map(
          (p, i) => html`<li class="wb-ol-port"><code class="wb-ol-contract">${p.contractId}</code>${p.bindings.length ? html`<ul class="wb-ol-binds">${p.bindings.map((/** @type {any} */ b) => bindRow(b, dir))}</ul>` : html`<span class="wb-ol-none">${O.none}</span>`}${dir === 'out' && !v.readonly ? offer(p, i) : ''}</li>`
        )}</ul></div>`
      : '';
  const scenarios = c.scenarioCount === undefined ? '' : html`<span>${c.scenarioCount === 1 ? O.scenario : fill(O.scenarios, { count: c.scenarioCount })}</span>`;
  // What a simulation puts on a card it lights (core.js CC.simOutline): a replay's kept step.
  const badge = v.badges.get(c.id);
  // Where OV3's proposal would move it (its layout part): the card is still where it is.
  const to = v.moved.get(c.id);
  return html`<li class="${cx('wb-ol-card', `dc-${c.declaration.state}`, selected && 'is-selected', v.lit.has(c.id) && 'is-lit')}" id="wb-ol-${c.id}"${selected ? html` aria-current="true"` : ''}>
      <div class="wb-ol-head">
        <span class="wb-ol-ico">${icon('card', 'wb-i-sm')}</span>
        <div class="wb-ol-name"><b>${name}</b><code>${c.capabilityId}</code><span class="wb-ol-meta">${icon('revision', 'wb-i-xs')}<code title="${c.definitionDigest}">${shortDigest(c.definitionDigest)}</code>${scenarios}<code class="wb-ol-bid">${c.id}</code></span></div>
        ${declarationChip(c.declaration.state)}
        ${to ? html`<span class="wb-fact wb-fact-p">${icon('move', 'wb-i-xs')}${P.marks.move} <small>${O.to} ${fill(P.at, to)}</small></span>` : ''}
        ${badge ? html`<span class="wb-fact wb-ol-badge">${icon(badge.icon, 'wb-i-xs')}${badge.text}</span>` : ''}
        ${v.readonly ? '' : options()}
      </div>
      <div class="wb-ol-ports">${group(c.inputs, 'input-mark', O.inputs, 'in')}${group(c.products, 'product-mark', O.products, 'out')}
        ${c.others.length ? html`<p class="wb-ol-others">${fill(O.others, { count: c.others.length })}: ${c.others.map((/** @type {any} */ k) => html`<code>${k.contractId}</code> <small>${k.role}</small> `)}</p>` : ''}</div>
    </li>`;
}

/**
 * The canvas's keyboard (6.8), as the outline bar lists it: each key and what it does, and the two modes (move, connect)
 * that also have their forms here.
 * @param {any} O the outline's words
 */
const keyList = (O) => html`<details class="wb-olx-keys" open><summary>${icon('keyboard', 'wb-i-xs')}<span>${O.keysTitle}</span>${icon('chev-down', 'wb-i-xs wb-cf-chev')}</summary>
  <ul class="wb-olx-kl">${O.keys.map((/** @type {{keys: string[], what: string}} */ k) => html`<li>${keys(...k.keys)}<span>${k.what}</span></li>`)}</ul>
  <ul class="wb-olx-modes">${[['move', O.modes.move], ['connect', O.modes.connect]].map(([ic, m]) => html`<li>${icon(/** @type {string} */ (ic), 'wb-i-xs')}<b>${/** @type {any} */ (m).name}</b><span>${/** @type {any} */ (m).what}</span></li>`)}</ul>
</details>`;

/** Each meaning operation's icon (designs/capability-composer collaborate.js OP_ICON). */
const OP_ICON = /** @type {Record<string, string>} */ ({ place: 'place', bind: 'connect', unbind: 'unbind' });
/** Why a meaning part cannot be applied, by its icon (contracts/workbench/compose/proposal blocked). */
const BLOCKED_ICON = /** @type {Record<string, string>} */ ({ 'not-declared': 'decl-gone', unavailable: 'signal-off', 'limit-cards': 'gap', 'limit-bindings': 'gap', 'canvas-full': 'gap' });

/**
 * OV3's proposal in the outline (CC9, CC2; screens 22 to 24): the one the canvas draws ghosted, listed read only. Its
 * author named, with the turn and the run that answered it; OV3's summary, as OV3's; then its two parts apart (CC2),
 * each with what it holds or, once applied, when: the layout part's moves, from where each card sits to where it would
 * go; the meaning part's operations by identity, as answered: each card it places with its capability as its declaration
 * was read, or not declared, or not read just now (CC3); each binding it adds or removes by its two ends, a claim the
 * estate judges once the part is applied (CC4); why the part cannot be applied when it cannot, and the way to inspect
 * each operation (the inspector, where the part is applied or the proposal dismissed).
 * @param {any} d ctx.data @param {any} item the shown proposal (canvas.js shownProposal)
 */
function proposalSection(d, item) {
  const O = E.outline;
  const done = item.applied ?? {};
  /** @param {{x: number, y: number}} p */
  const xy = (p) => fill(P.at, p);
  /** A part's group, or once applied, when (CC2: each apart). @param {'layout'|'meaning'} part @param {unknown} body */
  const group = (part, body) =>
    html`<section class="${cx('wb-pp-g', `wb-pp-${part}`)}" aria-label="${P[part]}"><header class="wb-pp-gh">${icon(part, 'wb-i-sm')}<b>${P[part]}</b>${done[part] ? html`<span class="wb-fact wb-ol-pp-done">${icon('check', 'wb-i-xs')}${fillHtml(P.applied, { time: time(done[part].at) })}</span>` : ''}</header>${done[part] ? '' : body}</section>`;

  const n = item.layout.length;
  const moves = item.layout.map(
    (/** @type {any} */ m) =>
      html`<li class="${cx('wb-pp-op', m.withMeaning && 'is-with')}"><span class="wb-pp-line"><code class="wb-pp-cid">${m.card}</code>${m.name ? html`<b>${m.name}</b>` : ''}</span><small class="wb-pp-xy">${m.from ? `${xy(m.from)} ` : ''}${O.to} ${xy(m.to)}${m.withMeaning ? ` · ${P.withMeaning}` : ''}</small></li>`
  );
  const layout = n ? group('layout', html`<p class="wb-pp-hint">${fill(P.layoutHint, { count: n === 1 ? P.move1 : fill(P.moves, { count: n }) })}</p><ol class="wb-pp-ops">${moves}</ol>`) : '';

  /** @param {string} op */
  const verb = (op) => html`<span class="wb-pp-verb">${icon(OP_ICON[op], 'wb-i-xs')}${P.op[op]}</span>`;
  /** A binding's end as answered: its card, its name when one is answered, its contract; a card the part places says so. @param {string} dir @param {any} e */
  const end = (dir, e) => html`<span class="wb-ol-to">${dir} <code class="wb-pp-cid">${e.end.card}</code>${e.name ? html` <b>${e.name}</b>` : ''} <code>${e.end.contractId}</code>${e.placed ? html` <small>${P.withMeaning}</small>` : ''}</span>`;
  const ops = item.meaning.map((/** @type {any} */ m) => {
    if (m.op !== 'place') return html`<li class="wb-pp-op"><span class="wb-pp-line">${verb(m.op)}<code class="wb-pp-cid">${m.binding}</code></span>${m.from ? html`${end(O.from, m.from)}${end(O.to, m.to)}` : ''}</li>`;
    const decl = m.declaration;
    const state =
      decl?.state === 'not-declared'
        ? html`<span class="wb-fact wb-fact-d dc-gone">${icon('decl-gone', 'wb-i-xs')}${P.notDeclared}</span>`
        : decl?.state === 'unavailable'
          ? html`<span class="wb-fact wb-fact-d dc-unreadable">${icon('decl-unreadable', 'wb-i-xs')}${P.unavailable}</span>`
          : '';
    return html`<li class="wb-pp-op"><span class="wb-pp-line">${verb('place')}<code class="wb-pp-cid">${m.card}</code>${state}</span><b class="wb-pp-name">${decl?.name ?? m.capabilityId}</b><small><code>${m.capabilityId}</code> <code>${m.namespaceId}</code>${decl?.state === 'declared' ? html` ${digestCode(decl.definitionDigest)}` : ''}${m.at ? ` · ${O.to} ${xy(m.at)}` : ''}</small></li>`;
  });
  const b = item.blocked;
  const named = b ? (b.card ?? (b.op === undefined ? undefined : item.meaning[b.op]?.card)) : undefined;
  const why = b ? html`<p class="wb-pp-hint">${icon(BLOCKED_ICON[b.reason], 'wb-i-xs')}<span>${fill(P.blocked[b.reason], { card: named ?? '' })}</span></p>` : '';
  const claim = item.meaning.some((/** @type {any} */ m) => m.op === 'bind') ? html`<p class="wb-pp-claim">${icon('bind-unchecked', 'wb-i-xs')}<span>${P.claim}</span></p>` : '';
  const inspect = html`<a class="wb-pp-more" href="${here(d, { inspect: 'proposal', turn: item.turn })}">${icon('inspector', 'wb-i-xs')}${P.inspect}${icon('chev-right', 'wb-i-xs')}</a>`;
  const k = item.meaning.length;
  const meaning = k ? group('meaning', html`<p class="wb-pp-hint">${fill(P.meaningHint, { count: k === 1 ? P.op1 : fill(P.ops, { count: k }) })}</p><ol class="wb-pp-ops">${ops}</ol>${why}${claim}${inspect}`) : '';

  const by = html`<p class="wb-pp-by">${icon('proposal', 'wb-i-xs')}<span>${P.author}</span><span>${P.turn} <code>${item.turn}</code></span>${item.runId ? html`<span>${P.run} <code>${item.runId}</code></span>` : ''}</p>`;
  return html`<section class="wb-ol-pp" aria-labelledby="wb-ol-pp-h"><h3 class="wb-ol-pp-h" id="wb-ol-pp-h">${icon('proposal', 'wb-i-sm')}${P.outline}</h3><div class="wb-pp">${by}<p class="wb-pp-sum">${item.record.summary}</p>${layout}${meaning}</div></section>`;
}

/**
 * The outline form (the composer page): every card with its forms, the outline's tools, and where to place one; and
 * OV3's proposal, when the canvas draws one (proposalSection, and its marks on the cards and bindings listed).
 * @param {any} d ctx.data
 */
export function outlineForm(d) {
  const O = E.outline;
  const o = d.outlineForm;
  const comp = d.composition;
  const n = comp.candidate.cards;
  const nb = comp.candidate.bindings;
  const item = shownProposal(d.proposal);
  const parts = item ? pendingParts(item) : { layout: false, meaning: false };
  /** @type {OutlineView} */
  const v = {
    ...EDITING,
    // A card the layout part would put somewhere else than it sits; a binding the meaning part would remove.
    moved: new Map(parts.layout ? item.layout.filter((/** @type {any} */ m) => m.from && (m.from.x !== m.to.x || m.from.y !== m.to.y)).map((/** @type {any} */ m) => [m.card, m.to]) : []),
    struck: new Set(parts.meaning ? item.meaning.filter((/** @type {any} */ m) => m.op === 'unbind').map((/** @type {any} */ m) => m.binding) : []),
  };
  // The outline as the main view (?outline=1): what it is, and the way back to the canvas.
  const bar = d.outline
    ? html`<section class="wb-olx" aria-label="${O.title}"><div class="wb-olx-head"><span class="wb-olx-ico">${icon('outline', 'wb-i-sm')}</span><div class="wb-olx-t"><b>${O.title}</b><span>${O.note}</span></div><a class="wb-btn wb-btn-ghost wb-btn-sm wb-olx-back" href="${here({ ...d, outline: false })}">${icon('canvas', 'wb-i-sm')}${O.back}</a></div>${keyList(O)}</section>`
    : '';
  const tools = html`<div class="wb-row" role="group" aria-label="${O.tools}">
      ${n > 1 ? composeForm(d, 'compose-arrange', {}, html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('arrange', 'wb-i-sm')}${O.arrange}</button>`, { meaning: false }) : ''}
      ${undoRedo(d, comp.canUndo === true, comp.canRedo === true, O)}
      <a class="wb-btn wb-btn-ghost wb-btn-sm" href="${here(d, { inspect: 'findings' })}">${icon('finding', 'wb-i-sm')}${O.findings}</a>
      <a class="wb-btn wb-btn-ghost wb-btn-sm" href="${here(d, { inspect: 'trail' })}">${icon('history', 'wb-i-sm')}${O.trail}</a>
    </div>`;
  // No cards while a declaration read is pending (./pending.js): what comes next, as the empty canvas says it (the band
  // above offers its action), in place of the call to place one.
  const cards = o.state === 'ok' ? html`<ol class="wb-ol-cards">${o.cards.map((/** @type {any} */ c) => cardItem(d, o, c, v))}</ol>` : html`<p class="wb-ol-empty">${icon('canvas', 'wb-i-sm')}${readStep(d)?.text ?? O.empty}</p>`;
  return html`<div class="wb-cc-olwrap">${bar}<section class="${cx('wb-ol', d.viewpoint === 'contracts' && 'vp-contracts')}" id="${OUTLINE_ID}" aria-labelledby="wb-ol-h">
      <header class="wb-ol-top"><h2 id="wb-ol-h">${icon('outline', 'wb-i-sm')}${O.title}</h2><span class="wb-ol-counts">${counts(n, nb)}</span><span class="wb-ol-rev">${rev(comp.candidate.revision)} ${digestCode(comp.candidate.digest)}</span></header>
      ${tools}
      ${item ? proposalSection(d, item) : ''}
      ${scenarioOutline(d)}
      ${cards}
      <p class="wb-ol-place"><a class="wb-ol-pl" href="#wb-cc-cat">${icon('place', 'wb-i-sm')}<span>${O.place}<small>${O.placeNote}</small></span></a></p>
    </section></div>`;
}

/**
 * The outline, read only (the simulate pages; 6.7, 6.8): the same composition as a list with no form, the canvas's
 * accessible form (the canvas points to it) and, on a phone, the canvas's place. Each card with its declaration, its
 * inputs, products and bindings (their facts unless a simulation plays: CC7), and what the simulation lights.
 * @param {any} d ctx.data (composition) @param {any} o the outline's data (compose/edits outline)
 * @param {{facts: boolean, lit?: string[], badges?: Map<string, {text: string, icon: string}>}} opts
 */
export function outlineView(d, o, opts) {
  const O = E.outline;
  const comp = d.composition;
  /** @type {OutlineView} */
  const v = { readonly: true, facts: opts.facts, lit: new Set(opts.lit ?? []), badges: opts.badges ?? new Map(), moved: new Map(), struck: new Set() };
  const cards = o.state === 'ok' ? html`<ol class="wb-ol-cards">${o.cards.map((/** @type {any} */ c) => cardItem(d, o, c, v))}</ol>` : html`<p class="wb-ol-empty">${icon('canvas', 'wb-i-sm')}${O.empty}</p>`;
  return html`<div class="wb-cc-olwrap"><section class="wb-ol" id="${OUTLINE_ID}" aria-labelledby="wb-ol-h">
      <header class="wb-ol-top"><h2 id="wb-ol-h">${icon('outline', 'wb-i-sm')}${O.title}</h2><span class="wb-ol-counts">${counts(comp.candidate.cards, comp.candidate.bindings)}</span><span class="wb-ol-rev">${rev(comp.candidate.revision)} ${digestCode(comp.candidate.digest)}</span></header>
      ${cards}
    </section></div>`;
}

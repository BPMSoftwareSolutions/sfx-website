// @ts-check
/**
 * OV3's proposals in the Capability Composer (docs/capability-composer-plan.md CC9, CC2, CC3, CC4, CC14; screens 22, 23
 * and 26; designs/capability-composer js/screens/collaborate.js tray, proposalFor, the meaning part inspected and
 * not-a-proposal; core.js CC.inference), drawn from ctx.data.proposal (contracts/workbench/compose/proposal.schema.json):
 *
 *   proposalAnswer     a finished turn's answer in the composition's OV3 panel, when OV3 answered with the proposal
 *                      contract. The proposal tray in OV3's own frame (6.9): what it was made for, as it stands or stale;
 *                      its author, OV3, by its turn and run; OV3's summary; its layout part and its meaning part apart,
 *                      each with its own Apply, or Apply unavailable with why, or when it was applied (CC2); Dismiss; and
 *                      the record as answered, one step away. Or, when the answer names the contract and does not meet
 *                      it, what it violates, above the answer as drawn (screen 26): nothing to apply
 *   proposalInspector  the inspector on a proposal's meaning part (?inspect=proposal&turn=, screen 23): each operation;
 *                      each place as the person's own reads resolve it (declared, not declared, not read just now); each
 *                      bind's two ends as a claim (CC4); the contracts involved, listed and never compared; Apply the
 *                      meaning part or why not, and Dismiss
 *
 * Every word is the copy's (src/content/workbench-compose.json proposal, and the frame's facts) or data: OV3's summary
 * and its operations as answered, a capability's words as declared (CC14). Nothing here applies anything: Apply and
 * Dismiss are the person's own posts (CC9, CC16), each with the candidate revision its form was rendered at.
 */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { miniEmblem } from '../art.js';
import { counted, fill, fillHtml } from '../copy.js';
import { time } from '../format.js';
import { dataPanel } from '../outcome/index.js';
import { absence, cc } from './frame.js';
import { composeForm, declarationFact, digestCode, here, panel } from './inspector.js';

/** The proposal's words (content/workbench-compose proposal). */
const P = cc.proposal;
/** The instruction box an Ask again goes to (./ov3.js). */
const ASK_BOX = 'wb-cc-ask-in';
/** An operation's icon, by its op. @type {Record<string, string>} */
const OP_ICON = { move: 'move', place: 'place', bind: 'connect', unbind: 'unbind' };
/** What each state says in OV3's frame. @type {Record<string, string>} */
const NOTE = { proposed: P.note, stale: P.noteStale, applied: P.noteApplied, dismissed: P.noteDismissed };

/** An id, short, with the whole of it in its title. @param {string} id */
const shortId = (id) => html`<code title="${id}">${Array.from(id).length > 10 ? `${Array.from(id).slice(0, 8).join('')}…` : id}</code>`;
/** A card or binding id as the tray names it. @param {string} id */
const cid = (id) => html`<code class="wb-pp-cid">${id}</code>`;
/** A position on the grid: column, row. @param {{x: number, y: number} | undefined} p */
const coords = (p) => (p ? `${p.x}, ${p.y}` : '—');
/** The name an end or a card shows: its declared name, else its id (CC14). @param {{name?: string, end?: {card: string}, card?: string}} e */
const nameOf = (e) => e.name ?? e.end?.card ?? e.card;

/**
 * OV3's frame (CC9; the design's CC.inference): what it drafted, named as OV3's, never in the finding's frame, tone or
 * mark.
 * @param {any} item @param {unknown} body @param {unknown} note
 */
function inference(item, body, note) {
  return html`<section class="wb-inf" aria-label="${P.title}">
    <header class="wb-inf-h"><span class="wb-inf-ava" aria-hidden="true">${miniEmblem(false)}</span><div><b>${icon('proposal', 'wb-i-xs')}${P.title}</b><span>${cc.ask.turn.by} · ${time(item.readAt)}</span></div></header>
    ${note ? html`<p class="wb-inf-note">${note}</p>` : ''}
    <div class="wb-inf-b">${body}</div>
  </section>`;
}

/**
 * The frame's facts about a proposal (the design's proposalFor): what it was made for, the candidate as it stands or an
 * earlier revision (6.4); and its author, OV3, by the turn and the run that answered it (CC9).
 * @param {any} d @param {any} item
 */
function madeFor(d, item) {
  const c = d.composition.candidate;
  const current = item.madeFor.digest === c.digest;
  const stale = item.state === 'stale';
  const made = item.madeFor.revision !== undefined ? fill(P.madeFor, { revision: item.madeFor.revision }) : P.madeForOther;
  const where = stale ? fill(P.staleFor, { now: c.revision }) : current ? P.asItStands : '';
  return html`<p class="wb-pp-for"><span class="${cx('wb-fact', 'wb-pp-st', stale ? 'is-stale' : current && 'is-current')}">${icon(stale ? 'stale' : current ? 'check-ask' : 'history', 'wb-i-xs')}${made}</span>${digestCode(item.madeFor.digest)}${where ? html`<span>${where}</span>` : ''}</p>
    <p class="wb-pp-by">${icon('proposal', 'wb-i-xs')}<span>${P.author}</span><span>${P.turn} ${shortId(item.turn)}</span>${item.runId ? html`<span>${P.run} ${shortId(item.runId)}</span>` : ''}</p>`;
}

/** Why a stale proposal cannot be applied (6.4). @param {any} d @param {any} item */
const staleWhy = (d, item) =>
  fill(item.madeFor.revision !== undefined ? P.staleApply : P.staleApplyOther, { revision: item.madeFor.revision ?? '', now: d.composition.candidate.revision });

/** Why a proposed meaning part cannot be applied, when it cannot (blocked). @param {any} item */
const blockedWhy = (item) => (item.blocked ? fill(P.blocked[item.blocked.reason], { card: item.blocked.card ?? '' }) : '');

/**
 * The part's Apply (CC2, CC9): a form while the proposal is proposed and the part can be applied; when it was applied;
 * else Apply drawn unavailable, with why.
 * @param {any} d @param {any} item @param {'layout'|'meaning'} part @param {string} why
 */
function applyPart(d, item, part, why) {
  const label = part === 'layout' ? P.applyLayout : P.applyMeaning;
  const applied = item.applied?.[part];
  if (applied) return html`<span class="wb-fact wb-pp-applied">${icon('check-circle', 'wb-i-xs')}${fillHtml(P.applied, { time: time(applied.at) })}</span>`;
  if (item.state !== 'proposed' && item.state !== 'stale') return '';
  if (item.state === 'proposed' && !why) {
    return composeForm(d, 'compose-apply', { turn: item.turn, part }, html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit" aria-label="${label}" title="${label}">${icon(part, 'wb-i-xs')}${P.apply}</button>`);
  }
  return html`<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true" aria-label="${label}" title="${why}">${icon(part, 'wb-i-xs')}${P.apply}</span>`;
}

/** The layout part, move by move: from where its card sits now to where the part puts it (column, row). @param {any} item */
function layoutRows(item) {
  const O = cc.edits.outline;
  return item.layout.map((/** @type {any} */ m) => html`<li class="${cx('wb-pp-op', m.withMeaning && 'is-with')}"><span class="wb-pp-line">${cid(m.card)}${m.name ? html`<b>${m.name}</b>` : ''}</span><small class="wb-pp-xy" title="${O.column}, ${O.row}">${coords(m.from)}<span aria-hidden="true"> → </span>${coords(m.to)}${m.withMeaning ? html` · ${P.withMeaning}` : ''}</small></li>`);
}

/** An operation's verb and its id. @param {string} op @param {string} id */
const opHead = (op, id) => html`<span class="wb-pp-line"><span class="wb-pp-verb">${icon(OP_ICON[op], 'wb-i-xs')}${P.op[op]}</span>${cid(id)}</span>`;

/** The meaning part, operation by operation, by identity: capabilities and contracts as named, nothing judged (CC4). @param {any} item */
function meaningRows(item) {
  return item.meaning.map((/** @type {any} */ m) => {
    if (m.op === 'place') {
      const name = m.declaration?.state === 'declared' ? m.declaration.name : undefined;
      return html`<li class="wb-pp-op">${opHead('place', m.card)}${name ? html`<b class="wb-pp-name">${name}</b>` : ''}<small><code>${m.capabilityId}</code></small></li>`;
    }
    if (m.op === 'unbind') return html`<li class="wb-pp-op">${opHead('unbind', m.binding)}${m.from ? html`<b class="wb-pp-name">${nameOf(m.from)} → ${nameOf(m.to)}</b>` : ''}</li>`;
    return html`<li class="wb-pp-op">${opHead('bind', m.binding)}<b class="wb-pp-name">${nameOf(m.from)} → ${nameOf(m.to)}</b><small><code>${m.from.end.contractId}</code> → <code>${m.to.end.contractId}</code></small></li>`;
  });
}

/** The record as answered, one step away (6.5: evidence is one step away). @param {any} item */
const recordData = (item) => html`<details class="wb-pp-data"><summary>${icon('database', 'wb-i-xs')}${P.data}</summary>${dataPanel(JSON.stringify(item.record, null, 2), true)}</details>`;

/**
 * The proposal tray (6.9; the design's tray): in OV3's frame, what it was made for, OV3's summary, its two parts as
 * separate groups each with its own Apply (CC2), the meaning part one step from its inspection; Dismiss, or for a stale
 * one Ask again; the record as answered.
 * @param {any} d @param {any} item
 */
function tray(d, item) {
  const rec = item.record;
  const stale = item.state === 'stale';
  const proposed = item.state === 'proposed';
  const why = stale ? staleWhy(d, item) : '';
  const blocked = proposed ? blockedWhy(item) : '';
  const layout = item.layout.length
    ? html`<section class="wb-pp-g wb-pp-layout" aria-label="${P.layout}">
        <header class="wb-pp-gh">${icon('layout', 'wb-i-sm')}<b>${P.layout}</b>${applyPart(d, item, 'layout', why)}</header>
        <p class="wb-pp-hint">${fill(P.layoutHint, { count: counted(item.layout.length, P.move1, P.moves) })}</p>
        <ol class="wb-pp-ops">${layoutRows(item)}</ol>
      </section>`
    : '';
  const meaning = item.meaning.length
    ? html`<section class="wb-pp-g wb-pp-meaning" aria-label="${P.meaning}">
        <header class="wb-pp-gh">${icon('meaning', 'wb-i-sm')}<b>${P.meaning}</b>${applyPart(d, item, 'meaning', why || blocked)}</header>
        <p class="wb-pp-hint">${fill(P.meaningHint, { count: counted(item.meaning.length, P.op1, P.ops) })}</p>
        <ol class="wb-pp-ops">${meaningRows(item)}</ol>
        ${blocked ? html`<p class="wb-pp-why">${icon(item.blocked.reason === 'not-declared' ? 'decl-gone' : 'info', 'wb-i-xs')}<span>${blocked}</span></p>` : ''}
        <a class="wb-pp-more" href="${here(d, { inspect: 'proposal', turn: item.turn })}">${icon('inspector', 'wb-i-xs')}${P.inspect}${icon('chev-right', 'wb-i-xs')}</a>
      </section>`
    : '';
  const act = proposed
    ? composeForm(d, 'compose-dismiss', { turn: item.turn }, html`<button class="wb-btn wb-btn-quiet wb-btn-sm" type="submit" aria-label="${P.dismissAll}" title="${P.dismissAll}">${icon('x', 'wb-i-xs')}${P.dismiss}</button>`)
    : stale
      ? html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#${ASK_BOX}">${icon('ask', 'wb-i-xs')}${fill(P.askAgain, { now: d.composition.candidate.revision })}</a>`
      : '';
  return inference(
    item,
    html`<div class="${cx('wb-pp', stale && 'is-stale')}">
      ${madeFor(d, item)}
      <p class="wb-pp-sum">${rec.summary}</p>
      ${stale ? html`<p class="wb-pp-why">${icon('stale', 'wb-i-xs')}<span>${why}</span></p>` : ''}
      ${layout}${meaning}
      <div class="wb-pp-foot">${act}${recordData(item)}</div>
    </div>`,
    NOTE[item.state]
  );
}

/**
 * What an answer naming the proposal contract violates (screen 26): the contract it names, then where and how, as data
 * the copy words. It is an answer, and nothing more: nothing on the canvas changes, and there is nothing to apply.
 * @param {any} item @param {string | undefined} contractId the contract the answer names, as drawn
 */
function violation(item, contractId) {
  const v = item.violation;
  const problem = fill(P.problems[v.keyword] ?? P.problems.other, { member: v.member ?? '' });
  return html`<div class="wb-nap is-violation">${icon('alert', 'wb-i-sm')}<div><b>${P.violates}</b>${contractId ? html`<p><code>${contractId}</code></p>` : ''}<p>${fillHtml(P.violatesText, { pointer: html`<code>${v.pointer === '' ? '""' : v.pointer}</code>`, problem, actual: P.actual[v.actual] })}</p></div></div>`;
}

/**
 * A finished turn's answer in the composition's OV3 panel when OV3 answered with the proposal contract: its tray, or for
 * one that violates it, what it violates above the answer as drawn.
 * @param {any} d ctx.data @param {any} item its proposal (compose/proposal item) @param {any} turn @param {unknown} answer the answer as drawn
 */
export function proposalAnswer(d, item, turn, answer) {
  if (item.state === 'violation') return html`${violation(item, turn.outcome?.contractId)}${answer}`;
  return tray(d, item);
}

/**
 * One capability a place names, as the person's own reads resolve it (CC3): declared, with its name, identity, pinned
 * revision, inputs and products, outcome variants and scenarios as declared and whose read it is; not declared, with
 * the catalog read that lists no such capability; or not read just now.
 * @param {any} m a place
 */
function resolved(m) {
  const dec = m.declaration;
  if (dec.state === 'not-declared') return absence({ icon: 'decl-gone', title: P.notDeclared, text: fillHtml(P.notDeclaredText, { time: time(dec.readAt), id: m.capabilityId, ns: m.namespaceId }), tone: 'danger' });
  if (dec.state !== 'declared') return absence({ icon: 'signal-off', title: P.unavailable, text: P.unavailableText, tone: 'warn' });
  const C = cc.edits.card;
  /** @param {{contractId: string}[]} list */
  const codes = (list) => (list.length ? list.map((k) => html`<code>${k.contractId}</code> `) : '—');
  return html`<div class="wb-pp-cap">
    <p class="wb-pp-cap-h"><b>${dec.name ?? m.capabilityId}</b>${declarationFact({ state: 'current' })}</p>
    <p class="wb-pp-cap-id"><code>${m.capabilityId}</code><code>${m.namespaceId}</code></p>
    <dl class="wb-cc-kv">
      <div><dt>${P.revision}</dt><dd>${digestCode(dec.definitionDigest)}${dec.revision ? html` <span>${fill(C.revision, { revision: dec.revision })}</span>` : ''}</dd></div>
      <div><dt>${C.inputs}</dt><dd>${codes(dec.inputs)}</dd></div>
      <div><dt>${C.products}</dt><dd>${codes(dec.products)}</dd></div>
      <div><dt>${P.outcomes}</dt><dd>${dec.variants?.length ? dec.variants.map((/** @type {string} */ v) => html`<code>${v}</code> `) : '—'}</dd></div>
      ${dec.scenarioCount !== undefined ? html`<div><dt>${P.scenarios}</dt><dd>${counted(dec.scenarioCount, cc.catalog.scenarioOne, cc.catalog.scenarios)}</dd></div>` : ''}
    </dl>
    <p class="wb-pp-cap-read">${icon('clock', 'wb-i-xs')}${fillHtml(cc.catalog.read, { time: time(dec.readAt) })}</p>
  </div>`;
}

/**
 * One end of a binding: its card, and the contract it names as the product it offers or the input it is offered to,
 * as answered (CC4: never compared).
 * @param {string} label @param {any} e an end (compose/proposal endName) @param {string} role product or input, in the copy's words
 */
const endLine = (label, e, role) =>
  html`<div class="wb-pp-end"><span class="wb-pp-endk">${label}</span><span class="wb-pp-endv">${cid(e.end.card)} ${e.name ? html`<b>${e.name}</b>` : ''}<small>${role} <code>${e.end.contractId}</code></small></span></div>`;

/**
 * Every contract the meaning part touches, and where: a list by identity, with no verdict (CC4). A place's as its
 * declaration answers them (while proposed), a bind's as its ends name them.
 * @param {any} item
 */
function contractsInvolved(item) {
  /** @type {Map<string, Set<string>>} */
  const rows = new Map();
  /** @param {string} contractId @param {string} where */
  const add = (contractId, where) => rows.set(contractId, (rows.get(contractId) ?? new Set()).add(where));
  for (const m of item.meaning) {
    if (m.op === 'place' && m.declaration?.state === 'declared') {
      for (const k of m.declaration.inputs) add(k.contractId, `${m.card} ${P.input}`);
      for (const k of m.declaration.products) add(k.contractId, `${m.card} ${P.product}`);
    }
    if (m.op === 'bind') {
      add(m.from.end.contractId, `${m.from.end.card} ${P.product}`);
      add(m.to.end.contractId, `${m.to.end.card} ${P.input}`);
    }
  }
  if (!rows.size) return '';
  return html`<section class="wb-pp-contracts" aria-label="${P.contracts}"><h4 class="wb-cc-h">${icon('contract', 'wb-i-xs')}${P.contracts}</h4>
    <ul>${[...rows].map(([k, where]) => html`<li><code>${k}</code><span>${[...where].join(' · ')}</span></li>`)}</ul>
    <p class="wb-pp-hint">${P.contractsNote}</p></section>`;
}

/**
 * The meaning part, operation by operation (screen 23): each place resolved against the person's reads while proposed
 * (otherwise by identity only), each bind's ends as a claim, each unbind's ends while the candidate holds it.
 * @param {any} item
 */
function operations(item) {
  /** The cards a place names whose capability is not declared: a bind from one names a contract no declaration carries. */
  const undeclared = new Set(item.meaning.filter((/** @type {any} */ m) => m.op === 'place' && m.declaration && m.declaration.state !== 'declared').map((/** @type {any} */ m) => m.card));
  return item.meaning.map((/** @type {any} */ m, /** @type {number} */ i) => {
    const head = html`<header class="wb-pp-oph"><span class="wb-pp-i">${i + 1}</span><span class="wb-pp-verb">${icon(OP_ICON[m.op], 'wb-i-xs')}${P.op[m.op]}</span>${cid(m.op === 'place' ? m.card : m.binding)}</header>`;
    if (m.op === 'place') {
      return html`<li class="wb-pp-opx">${head}${m.declaration
        ? html`<p class="wb-pp-k">${icon('catalog', 'wb-i-xs')}${P.resolved}</p>${resolved(m)}`
        : html`<p class="wb-pp-cap-id"><code>${m.capabilityId}</code><code>${m.namespaceId}</code></p>`}</li>`;
    }
    const ends = m.from ? html`<div class="wb-pp-ends">${endLine(P.from, m.from, P.product)}${endLine(P.to, m.to, P.input)}</div>` : '';
    if (m.op === 'unbind') return html`<li class="wb-pp-opx">${head}${ends}</li>`;
    const asAnswered = [m.from, m.to].filter((e) => undeclared.has(e.end.card));
    return html`<li class="wb-pp-opx">${head}${ends}${asAnswered.map((e) => html`<p class="wb-pp-hint">${icon('decl-gone', 'wb-i-xs')}<span><code>${e.end.contractId}</code> ${P.asAnswered}</span></p>`)}<p class="wb-pp-claim">${icon('bind-unchecked', 'wb-i-xs')}<span>${P.claim}</span></p></li>`;
  });
}

/**
 * The inspector on a proposal's meaning part (?inspect=proposal&turn=; screen 23), in the inspector's own frame: OV3's
 * proposal as the tray shows it, then each operation and the contracts involved; Apply the meaning part, or why not,
 * and Dismiss. One that violates the contract says what it violates.
 * @param {any} d ctx.data
 * @param {{sheet?: boolean}} [o] sheet: whether the page made this panel the phone's sheet
 */
export function proposalInspector(d, o = {}) {
  if (typeof o.sheet === 'boolean') d = { ...d, inspectorSheet: o.sheet };
  const item = (d.proposal.items ?? []).find((/** @type {any} */ i) => i.turn === d.selection.turn);
  const kicker = fillHtml(P.ofProposal, { turn: html`<a href="#turn-${d.selection.turn}">${shortId(d.selection.turn)}</a>` });
  if (!item || item.state === 'violation') {
    const turn = d.ov3.thread.conversation?.turns.find((/** @type {any} */ t) => t.turnId === d.selection.turn);
    return panel(d, { ic: 'meaning', title: P.meaningPart, kicker, body: html`<section class="wb-cc-section">${item ? violation(item, turn?.outcome?.contractId) : ''}</section>` });
  }
  const stale = item.state === 'stale';
  const proposed = item.state === 'proposed';
  const why = stale ? staleWhy(d, item) : proposed ? blockedWhy(item) : '';
  const body = inference(
    item,
    html`<div class="${cx('wb-pp', stale && 'is-stale')}">
      ${madeFor(d, item)}
      <p class="wb-pp-sum">${item.record.summary}</p>
      ${item.meaning.length ? html`<ol class="wb-pp-opsx">${operations(item)}</ol>` : ''}
      ${contractsInvolved(item)}
      ${recordData(item)}
    </div>`,
    NOTE[item.state]
  );
  const applied = item.applied?.meaning;
  const acts = proposed
    ? html`<div class="wb-pp-acts">${item.meaning.length
        ? why
          ? html`<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true" title="${why}">${icon('meaning', 'wb-i-xs')}${P.applyMeaning}</span>`
          : composeForm(d, 'compose-apply', { turn: item.turn, part: 'meaning' }, html`<button class="wb-btn wb-btn-accent wb-btn-sm" type="submit">${icon('meaning', 'wb-i-xs')}${P.applyMeaning}</button>`)
        : ''}${composeForm(d, 'compose-dismiss', { turn: item.turn }, html`<button class="wb-btn wb-btn-quiet wb-btn-sm" type="submit">${P.dismissAll}</button>`)}</div>`
    : '';
  const note = applied
    ? html`${icon('check-circle', 'wb-i-xs')}<span>${fillHtml(P.applied, { time: time(applied.at) })}</span>`
    : why
      ? html`${icon(stale ? 'stale' : 'decl-gone', 'wb-i-xs')}<span>${why}</span>`
      : proposed && item.meaning.length
        ? html`${icon('info', 'wb-i-xs')}<span>${fill(P.applyNote, { next: d.composition.candidate.revision + 1 })}</span>`
        : '';
  return panel(d, {
    ic: 'meaning',
    title: P.meaningPart,
    kicker,
    body: html`<section class="wb-cc-section">${body}</section>`,
    foot: acts || note ? html`${acts}${note ? html`<p class="wb-pp-footnote">${note}</p>` : ''}` : undefined,
  });
}

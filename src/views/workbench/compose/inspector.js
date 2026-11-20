// @ts-check
/**
 * The inspector (docs/capability-composer-plan.md CP4, CP7, CD18; screens 5, 9, 10 and the trail; designs/capability-
 * composer core.js CC.inspector, CC.finding, CC.factBinding, CC.factDecl, screens/compose.js capInspector and
 * bindingInspector, compose-more.js findingsPanel): the right panel, as the URL selects it (?card=, ?binding=,
 * ?inspect=findings|trail), drawn from ctx.data.inspector (contracts/workbench/compose/edits.schema.json inspector).
 *
 *   a card       its declaration's fact, whose read, when and the digests; what the estate declares now (its promise and
 *                user story, its scenarios, the root first, each by its name with its given, when and then, its outcome
 *                variants with their meanings), or what the card kept when that can't be read (CC13); its contracts by
 *                role with what each is bound to; Take the newer revision when one is declared (what differs, and the
 *                bindings it removes); expand or collapse, and the declared service that offers it, when one does (6.8);
 *                Remove
 *   a binding    its two ends side by side, as declared and unjudged (CC4); what drew it; the frame's fact and the
 *                estate's finding through its outcome view with its Data tab, or the absence that stands for one;
 *                Ask OV3 why (inference, apart from the finding: CC9); Remove
 *   findings     everything the last kept check said, per binding and about the whole; admissible as answered; when,
 *                whose read, and stale; today, that no check is published (U31)
 *   the trail    the kept revisions, newest first, with what made each (a proposal's part in the proposal's own words),
 *                Restore, Undo and Redo; the layout apart (CC2)
 *
 * A proposal's meaning part (?inspect=proposal&turn=, screen 23) is drawn by ./proposal.js in this panel's frame.
 *
 * The frame draws two of its facts here (3.4): a binding checked and holding, and a card's declaration current, each
 * from a member of its own, never from a code a view could restyle, in the words the frame gives them once for every
 * region (src/content/workbench-compose.json frame.facts; 6.5). Every word about a capability, a contract or a finding
 * is data (CC14); the frame's words are src/content/workbench-compose.json edits. Every action is a link or a form post
 * (CC16).
 */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { post } from '../forms.js';
import { time, shortDigest } from '../format.js';
import { fill, fillHtml, notices } from '../copy.js';
import { outcomeCard } from '../outcome/index.js';
import { absence, cc, paths, viewKept } from './frame.js';

/** The edits region's words (content/workbench-compose edits). */
const E = cc.edits;
/** The words of the frame's facts, worded once for every region (content/workbench-compose frame.facts; 3.4, 6.5). */
const FACTS = cc.frame.facts;

const BIND_ICON = /** @type {Record<string, string>} */ ({ unchecked: 'bind-unchecked', holds: 'check-circle', fails: 'bind-fails', stale: 'stale', unavailable: 'signal-off', 'not-published': 'gap' });
const BIND_WORD = /** @type {Record<string, string>} */ ({ unchecked: 'unchecked', holds: 'holds', fails: 'fails', stale: 'stale', unavailable: 'unavailable', 'not-published': 'notPublished' });
const DECL_ICON = /** @type {Record<string, string>} */ ({ current: 'decl-current', newer: 'decl-newer', gone: 'decl-gone', unreadable: 'decl-unreadable' });

/**
 * The frame's first fact (3.4): a binding checked for the candidate as it stands, with whether it holds as the estate's
 * own boolean; stale, with what it was; or unchecked (and the check's absences). Drawn the same everywhere.
 * @param {{state: string, holds?: boolean, was?: {holds: boolean, revision: number}}} f
 */
export function bindingFact(f) {
  const B = FACTS.binding;
  const k = f.state === 'checked' ? (f.holds ? 'holds' : 'fails') : f.state;
  const w = BIND_WORD[k] ?? 'unchecked';
  const was = f.state === 'stale' && f.was ? html` <small>${fill(B.was, { state: f.was.holds ? B.wasHolds : B.wasFails, revision: f.was.revision })}</small>` : '';
  return html`<span class="${cx('wb-fact', 'wb-fact-b', `st-${k}`)}" title="${B.text[w]}">${icon(BIND_ICON[k] ?? 'bind-unchecked', 'wb-i-xs')}${B[w]}${was}</span>`;
}

/**
 * The frame's second fact (3.4): a card's declaration, current, a newer revision, no longer declared or unreadable.
 * @param {{state: string}} f
 */
export function declarationFact(f) {
  const D = FACTS.declaration;
  return html`<span class="${cx('wb-fact', 'wb-fact-d', `dc-${f.state}`)}" title="${D.text[f.state]}">${icon(DECL_ICON[f.state] ?? 'decl-unreadable', 'wb-i-xs')}${D[f.state]}</span>`;
}

/**
 * The composition's own page with the viewer's view kept (viewpoint, altitude, the outline) and a selection: every
 * selection is a URL, so the inspector works without a script.
 * @param {any} d ctx.data @param {Record<string, string | undefined>} [extra]
 */
export const here = (d, extra = {}) =>
  paths.withQuery(paths.composition(d.composition.id), {
    ...(d.viewpoint && d.viewpoint !== 'capabilities' ? { viewpoint: d.viewpoint } : {}),
    ...(d.altitude && d.altitude !== 'assembly' ? { altitude: d.altitude } : {}),
    ...(d.outline ? { outline: '1' } : {}),
    ...viewKept(d),
    ...extra,
  });

/** A candidate revision as the frame names it: r8. @param {number} revision */
export const rev = (revision) => fill(E.revision, { revision });

/** A digest, short, with the whole of it in its title. @param {string} digest */
export const digestCode = (digest) => html`<code title="${digest}">${shortDigest(digest)}</code>`;

/**
 * A composer form (src/views/workbench/forms.js post): to the composition, with the candidate revision it was rendered
 * at when it changes meaning (plan 7.5: a stale form answers the conflict notice).
 * @param {any} d @param {string} intent @param {Record<string, string>} fields @param {unknown} body @param {{cls?: string, meaning?: boolean}} [o]
 */
export const composeForm = (d, intent, fields, body, o = {}) =>
  post({ cls: o.cls ?? 'wb-inline-form', action: paths.composition(d.composition.id), intent, token: d.token, fields: { ...(o.meaning === false ? {} : { at: String(d.composition.candidate.revision) }), ...fields }, body });

/**
 * Undo and Redo (CD18), each a form while there is something to return to, else drawn unavailable.
 * @param {any} d @param {boolean} canUndo @param {boolean} canRedo @param {{undo: string, redo: string}} words
 */
export function undoRedo(d, canUndo, canRedo, words) {
  /** @param {string} intent @param {string} ic @param {string} label @param {boolean} can */
  const one = (intent, ic, label, can) =>
    can
      ? composeForm(d, intent, {}, html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon(ic, 'wb-i-sm')}${label}</button>`)
      : html`<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true">${icon(ic, 'wb-i-sm')}${label}</span>`;
  return html`${one('compose-undo', 'undo', words.undo, canUndo)}${one('compose-redo', 'redo', words.redo, canRedo)}`;
}

/** How many cards and bindings: "3 cards · 1 binding". @param {number} cards @param {number} bindings */
export const counts = (cards, bindings) => {
  const O = E.outline;
  return `${cards === 1 ? O.cardsOne : fill(O.cards, { count: cards })} · ${bindings === 1 ? O.bindingsOne : fill(O.bindings, { count: bindings })}`;
};

/** Whose read: yours, or the reader as kept. @param {{readByYou: boolean, readBy: string, readByName?: string}} r */
const whoRead = (r) => (r.readByYou ? E.card.you : r.readByName ?? r.readBy);

/** The name a card or an end shows: its declared name as kept, else its capability id (CC14). @param {{name?: string, capabilityId?: string, card: string}} e */
const nameOf = (e) => e.name ?? e.capabilityId ?? e.card;

/**
 * A passage as declared (a promise, a user story): four lines, then Show all (no script: a checkbox and its label).
 * @param {string} label @param {string | undefined} text @param {string} none @param {string} id
 */
function passage(label, text, none, id) {
  const C = E.card;
  if (!text) return html`<div class="wb-ci-txt"><p class="wb-ci-l">${label}</p><p class="wb-ci-none">${none}</p></div>`;
  if (Array.from(text).length <= 200) return html`<div class="wb-ci-txt"><p class="wb-ci-l">${label}</p><p class="wb-ci-p">${text}</p></div>`;
  return html`<div class="wb-ci-txt wb-ci-clamp"><p class="wb-ci-l">${label}</p><input class="visually-hidden wb-ci-more-in" type="checkbox" id="${id}"><p class="wb-ci-p">${text}</p><label class="wb-ci-more" for="${id}"><span class="wb-ci-closed">${C.more}</span><span class="wb-ci-open">${C.less}</span></label></div>`;
}

/**
 * Screen 5: a card.
 * @param {any} d @param {any} c inspector.card
 */
function cardPanel(d, c) {
  const C = E.card;
  const cap = c.capability;
  const dec = c.declared;
  const fact = html`<div class="wb-ci-fact">
      <div class="wb-ci-f1">${declarationFact(c.declaration)}<span class="wb-ci-pin" title="${cap.definitionDigest}">${icon('revision', 'wb-i-xs')}${C.pins} <code>${shortDigest(cap.definitionDigest)}</code></span></div>
      <div class="wb-ci-f2"><span>${fillHtml(C.read, { time: time(cap.readAt), who: whoRead({ readByYou: c.readByYou, readBy: cap.readBy }) })}</span>${cap.answerDigest ? html`<span class="wb-ci-ans" title="${cap.answerDigest}">${C.answer} <code>${shortDigest(cap.answerDigest)}</code></span>` : ''}</div>
      <p class="wb-ci-ft">${FACTS.declaration.text[c.declaration.state]}</p>
    </div>`;

  // Take the newer revision (X6, CP7): what differs, member by member, with no verdict; the bindings it would remove.
  const t = c.take;
  const drops = t?.state === 'ok'
    ? t.drops.length
      ? html`${t.drops.length === 1 ? C.dropsOne : fill(C.drops, { count: t.drops.length })} ${t.drops.map((/** @type {string} */ id) => html`<code>${id}</code> `)}`
      : C.dropsNone
    : C.takeUnavailable;
  const newer = t
    ? html`<section class="wb-ci-newer" aria-label="${C.newer}">
        <p class="wb-ci-nh">${icon('decl-newer', 'wb-i-sm')}<b>${C.newer}</b></p>
        <p class="wb-ci-nt">${fillHtml(C.newerText, { digest: digestCode(t.digest) })}</p>
        ${t.state === 'ok' ? html`<p class="wb-ci-dh">${C.diff}</p><ul class="wb-ci-diff">${t.differs.map((/** @type {any} */ x) => html`<li${x.changed ? '' : html` class="is-same"`}><span>${C.members[x.member]}</span><b>${x.changed ? C.changed : C.same}</b></li>`)}</ul>` : ''}
        <p class="wb-ci-note">${drops}</p>
        ${composeForm(d, 'compose-repin', { card: c.id }, html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('decl-newer', 'wb-i-sm')}${C.take}</button>`, { cls: 'wb-ci-take' })}
        <p class="wb-ci-note">${C.takeNote}</p>
      </section>`
    : '';

  // No longer declared, not declared now, or unreadable: what the card kept, as kept (CC13), never a blank.
  const keptText = c.declaration.state === 'gone' ? C.keptGone : dec.state === 'not-declared' ? C.keptUndeclared : C.keptUnreadable;
  const kept = dec.state === 'ok' ? '' : absence({ icon: 'card', title: C.keptTitle, text: keptText });

  const intent = dec.state === 'ok'
    ? html`<section class="wb-cc-section wb-ci-intent">
        <h3 class="wb-cc-h">${C.declared}</h3>
        <p class="wb-ci-sub">${fillHtml(C.declaredNow, { time: time(dec.readAt) })}${dec.revision ? html` · ${fill(C.revision, { revision: dec.revision })}` : ''}${dec.answerDigest ? html` · ${C.answer} ${digestCode(dec.answerDigest)}` : ''}</p>
        ${c.declaration.state === 'newer' ? html`<p class="wb-ci-sub">${C.newerWords}</p>` : ''}
        ${passage(C.promise, dec.promise, C.promiseNone, `wb-ci-${c.id}-promise`)}
        ${passage(C.story, dec.userStory, C.storyNone, `wb-ci-${c.id}-story`)}
      </section>`
    : '';

  // Contracts by role, as answered when the card was placed; which roles are inputs and products is policy (CC14).
  /** @param {any} p @param {'in'|'out'} dir */
  const port = (p, dir) => html`<li class="wb-ci-port"><div class="wb-ci-ph">${icon(dir === 'in' ? 'input-mark' : 'product-mark', 'wb-i-xs')}<code class="wb-ci-contract">${p.contractId}</code><code class="wb-ci-role">${p.role}</code></div>
      ${p.bindings.length
        ? html`<ul class="wb-ci-binds">${p.bindings.map((/** @type {any} */ b) => html`<li class="wb-ci-b">${bindingFact(b.fact)}<a href="${here(d, { binding: b.id })}">${dir === 'in' ? C.from : C.to} <b>${nameOf(b)}</b></a><code class="wb-ol-bid">${b.id}</code></li>`)}</ul>`
        : html`<p class="wb-ci-none">${C.none}</p>`}</li>`;
  /** @param {string} label @param {any[]} list @param {'in'|'out'} dir */
  const group = (label, list, dir) => (list.length ? html`<div class="wb-ci-group"><p class="wb-ci-gl">${label}<small>${list.length}</small></p><ul>${list.map((p) => port(p, dir))}</ul></div>` : '');
  const others = c.ports.others;
  const contracts = html`<section class="wb-cc-section"><h3 class="wb-cc-h">${C.contracts}</h3>
      ${group(C.inputs, c.ports.inputs, 'in')}${group(C.products, c.ports.products, 'out')}
      ${others.length ? html`<div class="wb-ci-group"><p class="wb-ci-gl">${C.others}<small>${others.length}</small></p><ul>${others.map((/** @type {any} */ k) => html`<li class="wb-ci-port"><div class="wb-ci-ph">${icon('contract', 'wb-i-xs')}<code class="wb-ci-contract">${k.contractId}</code><code class="wb-ci-role">${k.role}</code></div></li>`)}</ul><p class="wb-ci-sub">${C.othersNote}</p></div>` : ''}
      <p class="wb-ci-sub">${C.contractsNote}</p>
    </section>`;

  // Scenarios and outcome variants: the declaration's now, or what the card kept (a count, the codes). Each scenario
  // declared now, the root first, by its name and id with its given, when and then as declared (X1); a scenario the
  // declaration names no id for is counted and not listed.
  const scenarioCount = dec.state === 'ok' ? dec.scenarios : cap.scenarioCount;
  /** @type {{id: string, name?: string, given?: string, when?: string, then?: string}[]} */
  const listed = dec.state === 'ok' ? dec.scenarioList : [];
  /** @param {{id: string, name?: string, given?: string, when?: string, then?: string}} s */
  const scenario = (s) => {
    const said = [[C.given, s.given], [C.when, s.when], [C.then, s.then]].filter(([, v]) => v);
    return html`<li class="wb-ci-scen">${s.name && s.name !== s.id ? html`<b>${s.name}</b>` : ''}<code>${s.id}</code>${said.length ? html`<dl>${said.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : ''}</li>`;
  };
  const scenarios = scenarioCount === undefined
    ? ''
    : html`<section class="wb-cc-section"><h3 class="wb-cc-h">${C.scenarios}<small class="wb-ci-count">${scenarioCount}</small></h3>${listed.length ? html`<ul class="wb-ci-scens">${listed.map(scenario)}</ul>` : ''}${!listed.length || listed.length < scenarioCount ? html`<p class="wb-ci-none">${fill(dec.state === 'ok' ? C.scenariosNow : C.scenariosKept, { count: scenarioCount })}</p>` : ''}</section>`;
  /** @type {{code: string, meaning?: string}[]} */
  const vlist = dec.state === 'ok' ? dec.variants : (cap.variants ?? []).map((/** @type {string} */ code) => ({ code }));
  const variants = html`<section class="wb-cc-section"><h3 class="wb-cc-h">${C.variants}<small class="wb-ci-count">${vlist.length}</small></h3>
      ${vlist.length ? html`<ul class="wb-ci-vars">${vlist.map((v) => html`<li><code>${v.code}</code>${v.meaning ? html`<span>${v.meaning}</span>` : html`<span class="wb-ci-none">${dec.state === 'ok' ? C.meaningNone : C.meaningKept}</span>`}</li>`)}</ul>` : ''}
    </section>`;

  // From a card (6.8): its circuit, in place (expand or collapse, a change of layout only: CC2); and the declared
  // service that offers it, when one does: the workbench's home with that service chosen, where nothing runs until its
  // approval (W1). Its name as declared (X1).
  const service = c.service
    ? html`<a class="wb-ci-link" href="${paths.withQuery(paths.home(), { service: c.service.id })}">${icon('route', 'wb-i-sm')}<span>${fill(C.service, { name: c.service.name ?? c.service.id })}</span>${icon('chev-right', 'wb-i-xs')}</a><p class="wb-ci-sub">${C.serviceNote}</p>`
    : '';
  const expand = html`<section class="wb-cc-section">${composeForm(d, 'compose-expand', { card: c.id, expanded: c.expanded ? 'false' : 'true' }, html`<button class="wb-ci-link" type="submit">${icon(c.expanded ? 'collapse' : 'expand', 'wb-i-sm')}<span>${c.expanded ? C.collapse : C.expand}</span>${icon('chev-right', 'wb-i-xs')}</button>`, { cls: 'wb-mform', meaning: false })}${service}</section>`;

  // A card inside another (docs/composition-lifecycle.md 2.3, 2.4): which, and that the card it is inside calls it.
  const inside = c.within ? html`<section class="wb-cc-section wb-ci-inside"><h3 class="wb-cc-h">${icon('nest', 'wb-i-xs')}${fill(C.insideTitle, { card: c.within })}</h3><p class="wb-ci-sub">${fill(C.insideText, { card: c.within })}</p></section>` : '';
  const foot = html`<div class="wb-ci-foot">${composeForm(d, 'compose-remove', { card: c.id }, html`<button class="wb-btn wb-btn-ghost wb-btn-sm wb-ci-del" type="submit">${icon('trash', 'wb-i-sm')}${C.remove}</button>`)}<span class="wb-ci-undo">${C.undoNote}</span></div>`;
  return panel(d, {
    ic: 'card',
    title: cap.name ?? cap.capabilityId,
    kicker: html`${fill(C.kicker, { card: c.id })} · <code>${cap.capabilityId}</code>`,
    body: html`<section class="wb-cc-section">${fact}${newer}${kept}</section>${inside}${intent}${contracts}${scenarios}${variants}${expand}`,
    foot,
  });
}

/**
 * The estate's finding about a binding, under the frame's fact; or the absence that stands for one (CC4, CC5, CC13).
 * @param {any} d @param {any} b inspector.binding
 */
function findingBlock(d, b) {
  const B = E.binding;
  const f = b.finding;
  if (f.state !== 'ok') {
    const ab = f.state === 'none' ? { icon: 'bind-unchecked', title: B.noneTitle, text: B.noneText }
      : f.state === 'unavailable' ? { icon: 'gap', title: cc.frame.facts.binding.unavailable, text: cc.canvas.status.unavailable, tone: /** @type {const} */ ('warn') }
        : { icon: 'gap', title: B.notJudged, text: B.notPublishedText };
    return html`<div class="wb-fd"><div class="wb-fd-fact"><div class="wb-fd-l1">${bindingFact(b.fact)}</div><div class="wb-fd-l2"><span>${fill(B.asItStands, { revision: d.composition.candidate.revision })}</span></div></div>${absence(ab)}</div>`;
  }
  const k = f.check;
  return html`<div class="${cx('wb-fd', !k.current && 'is-stale')}">
      <div class="wb-fd-fact"><div class="wb-fd-l1">${bindingFact(b.fact)}<span class="wb-fd-by">${icon('finding', 'wb-i-xs')}<b>${B.finding}</b></span></div>
        <div class="wb-fd-l2"><span>${fill(B.forRev, { revision: k.candidateRevision })}</span><span>${fillHtml(B.read, { time: time(k.readAt), who: whoRead(k) })}</span><span class="wb-fd-ans" title="${k.answerDigest}">${B.answer} <code>${shortDigest(k.answerDigest)}</code></span></div></div>
      ${f.records.map((/** @type {any} */ m, /** @type {number} */ i) => outcomeCard(m, { id: `wb-fd-${b.id}-${i}` }))}
    </div>`;
}

/**
 * Screen 9: a binding.
 * @param {any} d @param {any} b inspector.binding
 */
function bindingPanel(d, b) {
  const B = E.binding;
  /** @param {'from'|'to'} dir @param {any} e */
  const end = (dir, e) => html`<div class="wb-bi-end">
      <p class="wb-bi-dir">${icon(dir === 'from' ? 'product-mark' : 'input-mark', 'wb-i-xs')}${dir === 'from' ? B.from : B.to}</p>
      <a class="wb-bi-cap" href="${here(d, { card: e.card })}">${nameOf(e)}</a>
      <span class="wb-bi-ids"><code class="wb-ol-bid">${e.card}</code><code class="wb-ci-role">${e.role}</code></span>
      <code class="wb-bi-contract">${e.contractId}</code>
    </div>`;
  const ends = html`<div class="wb-bi-ends"><h3 class="wb-cc-h">${B.ends}</h3>
      <div class="wb-bi-pair">${end('from', b.from)}<span class="wb-bi-arrow" aria-hidden="true">${icon('arrow-right', 'wb-i-xs')}</span>${end('to', b.to)}</div>
      <p class="wb-bi-note">${B.endsNote}</p></div>`;
  // What drew it (CC6): the person's bind, a remedy or a proposal applied; or the revision it first appears in (a copy).
  const how = b.drawn && (['bind', 'apply'].includes(b.drawn.intent) ? B.by[b.drawn.by] : E.trail.intents[b.drawn.intent]);
  const origin = b.drawn ? html`<p class="wb-bi-origin">${icon('history', 'wb-i-xs')}<span>${fillHtml(B.drawn, { revision: b.drawn.revision, time: time(b.drawn.at), by: how })}</span></p>` : '';
  const findings = html`<p class="wb-bi-whole">${icon('finding', 'wb-i-xs')}<a href="${here(d, { inspect: 'findings' })}">${B.findings}${icon('chev-right', 'wb-i-xs')}</a></p>`;
  // Ask OV3 why: inference, apart from the finding (CC9), an objective approved before it runs (W1). Remove: an edit.
  const ask = b.ask
    ? composeForm(d, 'compose-ask', { binding: b.id, instruction: E.whyInstruction }, html`<button class="wb-btn wb-btn-ghost wb-btn-sm wb-bi-ask" type="submit">${icon('ask', 'wb-i-sm')}<span>${B.ask}</span></button>`)
    : '';
  const foot = html`<div class="wb-bi-foot">
      <div class="wb-bi-acts">${ask}${composeForm(d, 'compose-unbind', { binding: b.id }, html`<button class="wb-btn wb-btn-ghost wb-btn-sm wb-ci-del" type="submit">${icon('unbind', 'wb-i-sm')}${B.remove}</button>`)}</div>
      <p class="wb-bi-asknote">${icon(b.ask ? 'shield' : 'undo', 'wb-i-xs')}<span>${b.ask ? B.askNote : E.card.undoNote}</span></p>
    </div>`;
  return panel(d, {
    ic: 'binding',
    title: fill(B.title, { id: b.id }),
    kicker: html`${nameOf(b.from)} → ${nameOf(b.to)}`,
    body: html`<section class="wb-cc-section">${ends}${origin}</section><section class="wb-cc-section wb-bi-finding">${findingBlock(d, b)}${findings}</section>`,
    foot,
  });
}

/** A binding's two ends on one line: the product it offers and the input it is offered to. @param {any} b */
const endsLine = (b) =>
  html`<span class="wb-cf-ends"><span class="wb-cf-end"><b>${nameOf(b.from)}</b> <code>${b.from.contractId}</code></span><span class="wb-cf-end is-to">${icon('arrow-right', 'wb-i-xs wb-cf-to')}<b>${nameOf(b.to)}</b> <code>${b.to.contractId}</code></span></span>`;

/**
 * Screen 10: the candidate's findings.
 * @param {any} d @param {any} f inspector.findings
 */
function findingsPanel(d, f) {
  const F = E.findings;
  const k = f.check;
  const now = d.composition.candidate.revision;
  let head;
  if (k.state !== 'ok') head = absence({ icon: 'gap', title: F.notPublished, text: F.notPublishedText });
  else {
    const words = k.current ? (k.admissible ? F.admissible : F.notAdmissible) : fill(k.admissible ? F.wasAdmissible : F.wasNotAdmissible, { revision: k.candidateRevision });
    head = html`<div class="${cx('wb-cf-check', !k.current && 'is-stale')}">
        <div class="wb-cf-verdict"><span class="${cx('wb-fact', 'wb-cf-adm', k.current ? (k.admissible ? 'ad-yes' : 'ad-no') : 'ad-stale')}">${icon('admission', 'wb-i-xs')}${words}</span>${k.current ? html`<span class="wb-cf-count">${fill(k.judged === 1 ? F.summaryOne : F.summary, { held: k.held, all: k.judged })}</span>` : ''}</div>
        <dl class="wb-cc-kv">
          <div><dt>${F.checked}</dt><dd>${time(k.readAt)} · ${whoRead(k)}</dd></div>
          <div><dt>${F.judged}</dt><dd><span class="${cx('wb-cf-when', !k.current && 'is-stale')}">${rev(k.candidateRevision)}, ${k.current ? F.asItStands : fill(F.staleFor, { now })}</span> <span class="wb-cf-dg">${digestCode(k.candidateDigest)}</span></dd></div>
          <div><dt>${F.answer}</dt><dd><span class="wb-cf-dg">${digestCode(k.answerDigest)}</span></dd></div>
        </dl>
        ${k.current ? '' : html`<p class="wb-cf-note">${icon('stale', 'wb-i-xs')}<span>${fill(F.staleNote, { revision: k.candidateRevision, now })}</span></p>`}
      </div>`;
  }
  /** @param {any} b */
  const row = (b) => {
    const top = html`${bindingFact(b.fact)}<code class="wb-cf-bid">${b.id}</code>${endsLine(b)}`;
    const inspect = html`<a class="wb-cf-insp" href="${here(d, { binding: b.id })}">${icon('inspector', 'wb-i-xs')}${F.inspect}</a>`;
    if (!b.records?.length) return html`<li class="wb-cf-b is-plain"><div class="wb-cf-bs">${top}</div>${inspect}</li>`;
    return html`<li class="wb-cf-b"><details><summary class="wb-cf-bs">${top}${icon('chev-down', 'wb-i-xs wb-cf-chev')}</summary>
        <div class="wb-cf-bb">${b.records.map((/** @type {any} */ m, /** @type {number} */ i) => outcomeCard(m, { id: `wb-cf-${b.id}-${i}` }))}${inspect}</div></details></li>`;
  };
  const each = html`<section class="wb-cc-section">
      <h3 class="wb-cc-h">${icon('binding', 'wb-i-xs')}${F.each}<span class="wb-count">${f.bindings.length}</span></h3>
      ${f.bindings.length ? html`<ul class="wb-cf-list">${f.bindings.map(row)}</ul>` : absence({ icon: 'binding', title: F.noBindings })}
      ${f.departed?.length ? html`<p class="wb-cf-dep">${icon('unbind', 'wb-i-xs')}<span>${F.departed}: ${f.departed.map((/** @type {string} */ id) => html`<code>${id}</code> `)}</span></p>` : ''}
    </section>`;
  const w = f.whole;
  const whole = html`<section class="${cx('wb-cc-section', 'wb-cf-whole', k.state === 'ok' && !k.current && 'is-stale')}">
      <h3 class="wb-cc-h">${icon('finding', 'wb-i-xs')}${F.whole}</h3>
      ${w.state === 'ok'
        ? w.records.map((/** @type {any} */ m, /** @type {number} */ i) => outcomeCard(m, { id: `wb-cf-whole-${i}` }))
        : w.state === 'none'
          ? absence({ icon: 'finding', title: F.wholeNone })
          : w.state === 'unavailable'
            ? absence({ icon: 'gap', title: cc.frame.facts.binding.unavailable, text: cc.canvas.status.unavailable, tone: 'warn' })
            : html`<p class="wb-cf-graph is-none">${icon('gap', 'wb-i-xs')}<span>${F.notAnswered}</span></p>`}
    </section>`;
  const kicker = k.state !== 'ok' ? F.kickerNone : k.current ? F.kicker : F.kickerStale;
  return panel(d, { ic: 'finding', title: F.title, kicker, body: html`<div class="wb-cf">${head}${each}${whole}</div>` });
}

/** What a kept revision came from (its ref, CC6). @param {any} r */
function refOf(r) {
  const R = E.trail.ref;
  const ref = r.ref;
  if (!ref) return '';
  if (ref.compositionId !== undefined && ref.revision !== undefined) return fill(R.composition, { revision: ref.revision });
  if (ref.revision !== undefined) return fill(R.revision, { revision: ref.revision });
  if (ref.binding) return fill(R.remedy, { binding: ref.binding });
  if (ref.part) return fill(R.part, { part: ref.part });
  return '';
}

/**
 * The trail (CD18): the candidate's kept revisions with Restore, Undo and Redo; the layout apart (CC2).
 * @param {any} d @param {any} t inspector.trail
 */
function trailPanel(d, t) {
  const T = E.trail;
  /** @param {any} r */
  const row = (r) => {
    const now = r.revision === t.current.revision;
    // A proposal's part names the proposal and the part, in the proposal's own words (CC6, CC9; screen 24).
    const sub = r.by === 'proposal' && r.ref?.part ? fill(cc.proposal.trail, { part: r.ref.part }) : [T.by[r.by], refOf(r)].filter(Boolean).join(' · ');
    return html`<li class="${cx('wb-apl-r', now && 'is-now', r.by === 'proposal' && 'is-proposal')}">
        <span class="wb-apl-rev">${rev(r.revision)}</span>
        <span class="wb-apl-by">${icon(r.by === 'remedy' ? 'remedy' : r.by === 'proposal' ? 'proposal' : 'pencil', 'wb-i-xs')}<span><span class="wb-apl-what">${T.intents[r.intent]}${r.subject ? html` <code>${r.subject}</code>` : ''}</span><small>${sub} · ${time(r.at)} · ${counts(r.cards, r.bindings)} · ${digestCode(r.digest)}</small></span></span>
        ${now
          ? html`<span class="wb-apl-now">${T.now}</span>`
          : composeForm(d, 'compose-restore', { revision: String(r.revision) }, html`<button class="wb-btn wb-btn-quiet wb-btn-sm" type="submit" aria-label="${fill(T.restoreLabel, { revision: r.revision })}">${T.restore}</button>`)}
      </li>`;
  };
  const body = html`<section class="wb-cc-section">
      <p class="wb-ci-sub">${fill(T.current, { revision: t.current.revision })} · ${digestCode(t.current.digest)}</p>
      <div class="wb-row">${undoRedo(d, t.canUndo, t.canRedo, T)}</div>
    </section>
    <section class="wb-cc-section wb-apl-trail" aria-label="${T.title}">
      <div class="wb-apl-g"><p class="wb-apl-gh">${icon('meaning', 'wb-i-xs')}${T.meaning}</p>
        ${t.revisions.length ? html`<ol>${t.revisions.map(row)}</ol>` : absence({ icon: 'history', title: T.none })}
        ${t.older && t.revisions.length ? html`<p class="wb-ci-sub">${T.older}</p>` : ''}</div>
      <div class="wb-apl-g"><p class="wb-apl-gh">${icon('layout', 'wb-i-xs')}${T.layout}</p><p class="wb-ci-sub">${fill(T.layoutText, { revision: t.layout.revision })}</p></div>
    </section>`;
  const kicker = t.revisions.length === 1 ? T.kickerOne : fill(T.kicker, { count: t.revisions.length });
  return panel(d, { ic: 'history', title: T.title, kicker, body });
}

/** Nothing selected: how to select, and the way to the findings and the trail. @param {any} d */
function nonePanel(d) {
  const I = E.inspector;
  const link = (/** @type {string} */ ic, /** @type {string} */ label, /** @type {string} */ href) => html`<a class="wb-ci-link" href="${href}">${icon(ic, 'wb-i-sm')}<span>${label}</span>${icon('chev-right', 'wb-i-xs')}</a>`;
  return panel(d, {
    ic: 'inspector',
    title: I.title,
    body: html`<section class="wb-cc-section">${absence({ icon: 'inspector', title: I.noneTitle, text: I.noneText })}</section><section class="wb-cc-section">${link('finding', I.findings, here(d, { inspect: 'findings' }))}${link('history', I.trail, here(d, { inspect: 'trail' }))}</section>`,
    close: false,
  });
}

/**
 * The panel itself (design CC.inspector): its head with a close link (back to the composition, nothing selected), its
 * body and its foot. With something selected, a phone shows it as a sheet. Also the frame of a proposal's meaning part
 * inspected (./proposal.js).
 * @param {any} d @param {{ic: string, title: unknown, kicker?: unknown, body: unknown, foot?: unknown, close?: boolean}} p
 */
export function panel(d, p) {
  const I = E.inspector;
  const open = p.close !== false;
  // The page may name the phone's sheet itself (?panel=): then this panel is the sheet only when it is the one named.
  const sheet = typeof d.inspectorSheet === 'boolean' ? d.inspectorSheet : open;
  return html`<aside class="${cx('wb-cc-panel', 'wb-cc-insp', sheet && 'is-sheet')}" id="wb-cc-insp" aria-labelledby="wb-insp-h">
      <div class="wb-cc-ph"><span class="wb-cc-ph-ico">${icon(p.ic, 'wb-i-sm')}</span><div class="wb-cc-ph-t"><h2 id="wb-insp-h">${p.title}</h2>${p.kicker ? html`<span>${p.kicker}</span>` : ''}</div>${open ? html`<a class="wb-icon-btn wb-sm" href="${here(d)}" aria-label="${I.close}" title="${I.close}">${icon('x', 'wb-i-sm')}</a>` : ''}</div>
      <div class="wb-cc-pb">${p.body}</div>${p.foot ? html`<div class="wb-cc-pf">${p.foot}</div>` : ''}
    </aside>`;
}

/**
 * @param {any} d ctx.data
 * @param {{sheet?: boolean}} [o] sheet: whether the page made this panel the phone's sheet (the page decides when the
 *   viewer named a panel); otherwise the panel is the sheet whenever something is selected.
 */
export function inspectorPanel(d, o = {}) {
  if (typeof o.sheet === 'boolean') d = { ...d, inspectorSheet: o.sheet };
  const i = d.inspector;
  if (i.state !== 'ok') return nonePanel(d);
  if (i.kind === 'card') return cardPanel(d, i.card);
  if (i.kind === 'binding') return bindingPanel(d, i.binding);
  if (i.kind === 'findings') return findingsPanel(d, i.findings);
  return trailPanel(d, i.trail);
}

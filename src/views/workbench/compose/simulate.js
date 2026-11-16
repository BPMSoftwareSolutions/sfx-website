// @ts-check
/**
 * The simulate, review and assembly pages' bodies (docs/capability-composer-plan.md 3.6, RP1, RP2, PM; screens 16 to
 * 20, 27 to 31; designs/capability-composer core.js CC.simBanner, screens/simulate.js, screens/promote.js): the three
 * simulations side by side, each with its own control, banner and evidence basis on every frame (CC7); the walkthrough
 * (not published), the fixture test (not declared) and the evidence replay of one of the viewer's finished turns over
 * the canvas; review before admission; an admitted assembly and the assemblies list (not published).
 *
 * The frame draws three facts itself, from members that are not codes (3.4): whether a binding is checked for the
 * candidate as it stands and whether it holds, whether a card's declaration is current, and a simulation's kind, each
 * with the frame's own chip and words (./canvas.js bindingChip, declarationChip, simulationChip; content/workbench-compose
 * frame.facts), so they look the same on every screen. A walkthrough frame has no positive or negative tone (CC8). Every
 * word about a capability, a contract, a finding or a step is data (ctx.data, contracts/workbench/compose/simulate); a
 * finding's records are drawn through their published outcome views, else generically, each with its Data tab (CD12,
 * W10). The frame's words are src/content/workbench-compose.json simulate. Every action is a link (each is a GET); a
 * control that would run or play something unavailable is drawn unavailable (aria-disabled, no href), never hidden
 * (CC13). Nothing here runs anything.
 *
 * Every frame draws the canvas read only, with its zoom tools, and the outline read only beside it (6.7, 6.8): on a
 * phone the canvas gives way to the outline, which draws the cards, their inputs, products and bindings, and what the
 * simulation lights.
 */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { fill, fillHtml, counted } from '../copy.js';
import { time, seconds, shortDigest } from '../format.js';
import { copyButton } from '../outcome.js';
import { outcomeCard } from '../outcome/index.js';
import { absence, cc, paths, ui } from './frame.js';
import { post } from '../forms.js';
import { bindingChip, canvasSvg, declarationChip, simulationChip, viewToolbar } from './canvas.js';
import { outlineView } from './outline.js';
import { runCapturePanel, scenarioReview } from './scenario.js';
import { readStep } from './pending.js';

/** @typedef {'walkthrough'|'fixtures'|'replay'} Kind */

/** The simulate section of the composer's words (contracts/content/workbench-compose.schema.json simulate). */
const C = cc.simulate;
/** The three simulations, in the order the page draws them (compose-defs simulationKind). @type {Kind[]} */
const KINDS = ['walkthrough', 'fixtures', 'replay'];
/** The overview's rows for each kind. */
const ROWS = /** @type {const} */ (['basis', 'invokes', 'approval', 'waits']);
/**
 * Each simulation's look, the frame's own so a kind looks the same on every frame (CC7): its border pattern and colour
 * (the design's wb-sim- classes: dashed white, solid indigo, double lavender) and its icon.
 */
const LOOK = Object.freeze({
  walkthrough: { cls: 'projected', icon: 'walkthrough' },
  fixtures: { cls: 'fixtures', icon: 'fixture' },
  replay: { cls: 'replayed', icon: 'replay' },
});

/** @param {string} kind */
const look = (kind) => LOOK[/** @type {Kind} */ (kind)];

/** What an absence's state is called (6.4). @param {string} state */
const stateWord = (state) => (state === 'not-declared' ? C.states.notDeclared : C.states.notPublished);

/** A digest, short, with the whole of it in its title and a copy button. @param {string} value @param {string} what */
const digestCode = (value, what) => html`<code title="${value}">${shortDigest(value)}</code>${copyButton(value, what)}`;

/** A kept record as kept, pretty-printed (its Data disclosure): never named or judged here. @param {unknown} value */
function dataPanel(value) {
  const text = JSON.stringify(value, null, 2);
  return html`<div class="wb-out-data-head"><span>${C.data.caption}</span>${copyButton(text, C.data.copy)}</div><pre class="wb-out-json" tabindex="0" aria-label="${C.data.caption}"><code>${text}</code></pre>`;
}

/**
 * A finding's records (CD12, W10): each through the outcome view published for its contract, else generically, each
 * with its View and Data tabs (src/server/workbench/compose-records.js drew them; the inspector draws them the same).
 * @param {any[]} models @param {string} id a prefix for each record's own ids
 */
const records = (models, id) => html`<div class="wb-pm-recs">${models.map((m, i) => outcomeCard(m, { id: `${id}-${i}` }))}</div>`;

/** Whose read it was. @param {{yours: boolean, readByName?: string}} r */
const whose = (r) => (r.yours ? C.review.check.yourRead : r.readByName ? fill(C.review.check.readBy, { name: r.readByName }) : C.review.check.anotherRead);

/** The composer's inspector frame, holding one simulation's panel (the phone's sheet). @param {string} title @param {string} ic @param {unknown} kicker @param {unknown} body */
const panel = (title, ic, kicker, body) =>
  html`<aside class="wb-cc-panel wb-cc-insp is-sheet" aria-labelledby="wb-insp-h"><div class="wb-cc-ph"><span class="wb-cc-ph-ico">${icon(ic, 'wb-i-sm')}</span><div class="wb-cc-ph-t"><h2 id="wb-insp-h">${title}</h2><span>${kicker}</span></div></div><div class="wb-cc-pb">${body}</div></aside>`;

// ------------------------------------------------------------------------------------- 16: three simulations

/** @param {any} d ctx.data @param {Record<string, string | undefined>} q */
const simulateHref = (d, q) => paths.withQuery(paths.composeSimulate(d.composition.id), q);

/**
 * Each simulation's own control (CC7): three, and never one Play. One that can't be used today is drawn unavailable,
 * never hidden (CC13).
 * @param {any} d @param {Kind} kind @param {boolean} on
 */
function act(d, kind, on) {
  const inner = html`${icon(look(kind).icon, 'wb-i-sm')}<span>${C.kinds[kind].act}</span>`;
  return on
    ? html`<a class="${cx('wb-simc-act', `is-${look(kind).cls}`)}" href="${simulateHref(d, { kind })}">${inner}</a>`
    : html`<span class="${cx('wb-simc-act', `is-${look(kind).cls}`)}" aria-disabled="true">${inner}</span>`;
}

/** Screen 16: the three side by side, each with what it is, its basis, what it invokes, its approval and what it waits on. @param {any} d */
function overview(d) {
  const s = d.simulate;
  const cards = KINDS.map((kind) => {
    const k = C.kinds[kind];
    // The replay reads the store, so it is available today; the other two wait on the estate.
    const state = kind === 'replay' ? 'ok' : s[kind].state;
    return html`<section class="${cx('wb-simc', `wb-sim-${look(kind).cls}`)}" aria-labelledby="wb-simc-${kind}">
      <header class="wb-simc-h"><span class="wb-sim-ico">${icon(look(kind).icon, 'wb-i-sm')}</span><h3 id="wb-simc-${kind}">${k.title}</h3>${simulationChip(kind)}</header>
      <p class="wb-simc-what">${k.what}</p>
      <dl class="wb-simc-dl">${ROWS.map((r) => html`<div><dt>${C.overview.rows[r]}</dt><dd>${k.rows[r]}</dd></div>`)}</dl>
      ${state === 'ok' ? '' : absence({ title: stateWord(state), text: k.absent })}
      <div class="wb-simc-foot">${act(d, kind, state === 'ok')}</div>
    </section>`;
  });
  return html`<section class="wb-simc-wrap" aria-labelledby="wb-simc-t"><div class="wb-simc-top"><h2 id="wb-simc-t">${C.overview.title}</h2><p>${fill(C.overview.lede, { revision: d.composition.candidate.revision })}</p></div><div class="wb-simc-grid">${cards}</div></section>`;
}

// --------------------------------------------------------------------------- the banner on every frame (CC7)

/** The walkthrough's controls, drawn unavailable while there is nothing to play (no href). */
const walkControls = () =>
  html`<span class="wb-sim-ctl" role="group" aria-label="${C.controls.off}" aria-disabled="true">${[
    ['restart', C.controls.restart],
    ['step-back', C.controls.back],
    ['play', C.controls.play],
    ['step-fwd', C.controls.forward],
  ].map(([ic, label]) => html`<span class="wb-cc-tool" aria-disabled="true" title="${label}">${icon(ic, 'wb-i-sm')}</span>`)}</span>`;

/**
 * The banner a simulation draws on every frame (CC7; core.js CC.simBanner): its kind, its evidence basis and its own
 * control. The walkthrough's has no tone (CC8).
 * @param {any} d
 */
function banner(d) {
  const s = d.simulate;
  const kind = /** @type {Kind} */ (s.kind);
  const k = C.kinds[kind];
  const R = C.replay;
  let note = '';
  /** @type {unknown} */
  let control = '';
  /** @type {unknown} */
  let more = '';
  if (kind === 'walkthrough') {
    note = k.note;
    control = walkControls();
  } else if (kind === 'fixtures') {
    note = k.note;
    control = html`<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true">${icon('fixture', 'wb-i-sm')}${k.act}</span>`;
  } else {
    const r = s.replay;
    const ch = r.chosen;
    const choose = r.runs.state === 'ok'
      ? html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#wb-rp-runs">${icon('replay', 'wb-i-sm')}${R.choose}</a>`
      : html`<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true">${icon('replay', 'wb-i-sm')}${R.choose}</span>`;
    if (ch) {
      const count = ch.steps.state === 'ok' ? ch.steps.items.length : 0;
      note = ch.at ? fill(R.stepNote, { n: ch.at, count }) : k.text;
      control = html`<span class="wb-sim-run">${icon('history', 'wb-i-xs')}${ch.title}</span>${choose}`;
      more = html` · ${R.noGraph}`;
    } else {
      note = r.runs.state === 'ok' ? R.chooseNote : R.noneNote;
      control = choose;
    }
  }
  return html`<div class="${cx('wb-sim', `wb-sim-${look(kind).cls}`)}" role="status"><span class="wb-sim-ico">${icon(look(kind).icon, 'wb-i-sm')}</span><div class="wb-sim-t"><b>${k.title}</b>${simulationChip(kind)}<span>${note}</span><small>${k.basis}${more}</small></div>${control}</div>`;
}

// ------------------------------------------------------------------------ 17 to 19: what isn't there today

/** The walkthrough (17) and the fixture test (18, 19) as today's reads leave them: why there is nothing to play. @param {any} d */
function waiting(d) {
  const kind = /** @type {'walkthrough'|'fixtures'} */ (d.simulate.kind);
  const k = C.kinds[kind];
  const state = d.simulate[kind].state;
  return panel(k.title, look(kind).icon, stateWord(state), absence({ title: stateWord(state), text: k.page }));
}

// ---------------------------------------------------------------------------------------- 20: evidence replay

/** A finished run's kept steps, counted. @param {number} n */
const keptCount = (n) => (n === 0 ? C.replay.keptNone : counted(n, C.replay.keptOne, C.replay.kept));

/** @param {any} d @param {any} ch the chosen turn @param {number} [step] */
const replayHref = (d, ch, step) => simulateHref(d, { kind: 'replay', conversation: ch.conversationId, turn: ch.turnId, step: step === undefined ? undefined : String(step) });

/** The viewer's finished runs to choose from: only their own, from what their turns kept (CC12). @param {any} d */
function runList(d) {
  const R = C.replay;
  const runs = d.simulate.replay.runs;
  const items = runs.state === 'ok' ? runs.items : [];
  const rows = items.map((/** @type {any} */ run) => html`<li><a class="${cx('wb-rp-run', run.chosen && 'is-chosen')}" href="${replayHref(d, run)}"${run.chosen ? html` aria-current="true"` : ''}>
      <span class="wb-rp-radio" aria-hidden="true"></span>
      <span class="wb-rp-run-b"><b>${run.title}</b><span class="wb-rp-run-m"><span>${icon('clock', 'wb-i-xs')}${run.endedAt ? fillHtml(R.finished, { time: time(run.endedAt) }) : fillHtml(R.read, { time: time(run.readAt) })}</span><span>${keptCount(run.steps)}</span>${run.runState === 'failed' ? html`<span>${ui.turn.failed}</span>` : ''}</span></span></a></li>`);
  return html`<section class="wb-cc-section" id="wb-rp-runs" tabindex="-1" aria-labelledby="wb-rp-runs-h">
    <div class="wb-rp-h"><h3 class="wb-cc-h" id="wb-rp-runs-h">${icon('history', 'wb-i-xs')}${R.runs}</h3><span class="wb-count">${String(items.length)}</span></div>
    <p class="wb-rp-sub">${R.runsSub}</p>
    ${items.length ? html`<ul class="wb-rp-runs">${rows}</ul>${runs.more ? html`<p class="wb-rp-sub">${counted(runs.more, R.moreOne, R.more)}</p>` : ''}` : absence({ icon: 'history', title: R.noneTitle, text: R.noneText })}
  </section>`;
}

/** One kept step, over the cards whose capability it names, or listed with no card here. @param {any} d @param {any} ch @param {any} s @param {number} upTo */
function stepRow(d, ch, s, upTo) {
  const R = C.replay;
  const now = s.order === upTo;
  const later = s.order > upTo;
  // The declared name a card's read answered, else the label as kept; neither when it only repeats the id.
  const id = s.capability ?? s.label;
  const name = [s.name, s.label].find((n) => n !== undefined && n !== id);
  return html`<li class="${cx('wb-rp-step', s.cards.length ? 'is-lit' : 'is-none', now && 'is-now', later && 'is-later')}"><a class="wb-rp-a" href="${replayHref(d, ch, s.order)}"${now ? html` aria-current="step"` : ''}>
      <span class="wb-rp-n" aria-hidden="true">${String(s.order)}</span>
      <span class="wb-rp-b">${name !== undefined ? html`<b>${name}</b>` : ''}<code class="wb-rp-id">${id}</code>
        <span class="wb-rp-m"><span>${fill(R.timing, { start: seconds(s.startSeconds), seconds: seconds(s.seconds) })}</span>${later ? html`<span class="wb-rp-later">${R.notYet}</span>` : ''}<span class="wb-rp-where">${s.cards.length ? html`${icon('card', 'wb-i-xs')}${fill(R.on, { card: s.cards.join(', ') })}` : html`${icon('gap', 'wb-i-xs')}${R.noCard}`}</span></span>
      </span></a></li>`;
}

/** The chosen run's kept steps in the order kept, its receipts and its kept record (CD13). @param {any} d */
function chosenRun(d) {
  const R = C.replay;
  const ch = d.simulate.replay.chosen;
  const st = ch.steps;
  /** @type {unknown} */
  let steps;
  if (st.state === 'ok') {
    const lit = st.items.filter((/** @type {any} */ s) => s.cards.length).length;
    steps = html`<p class="wb-rp-sum">${fill(R.summary, { lit, none: st.items.length - lit })}</p>
      <ol class="wb-rp-steps">${st.items.map((/** @type {any} */ s) => stepRow(d, ch, s, ch.at ?? Infinity))}</ol>
      ${st.truncated ? html`<p class="wb-rp-sub">${R.truncated}</p>` : ''}`;
  } else if (st.state === 'unavailable') {
    steps = absence({ icon: 'gap', title: R.stepsUnavailableTitle, text: R.stepsUnavailableText, tone: 'warn' });
  } else {
    steps = absence({ icon: 'gap', title: R.stepsNoneTitle, text: ch.evidence ? R.stepsNoneText : R.noEvidenceText });
  }
  const events = ch.evidence?.eventsDigest;
  return html`<section class="wb-cc-section"><h3 class="wb-cc-h">${R.steps}</h3>${steps}${absence({ icon: 'gap', title: R.noGraph, text: R.noGraphText })}</section>
    <section class="wb-cc-section">
      <div class="wb-receipts">
        <span class="wb-rc" title="${ch.runId}">${icon('receipt', 'wb-i-xs')}${R.run} <code>${ch.runId.slice(0, 8)}</code>${copyButton(ch.runId, R.run)}</span>
        ${ch.digest ? html`<span class="wb-rc" title="${ch.digest}">${icon('shield', 'wb-i-xs')}${R.digest} ${digestCode(ch.digest, R.digest)}</span>` : ''}
        ${events ? html`<span class="wb-rc" title="${events}">${icon('database', 'wb-i-xs')}${R.events} ${digestCode(events, R.events)}</span>` : ''}
      </div>
      <a class="wb-rp-open" href="${paths.conversation(ch.conversationId)}">${icon('chat', 'wb-i-xs')}${R.open}</a>
      ${ch.evidence ? html`<details class="wb-rp-rec"><summary>${icon('database', 'wb-i-xs')}${R.record}</summary>${dataPanel(ch.evidence)}</details>` : ''}
    </section>`;
}

/** Screen 20's panel: the runs to choose from, then the chosen run's kept steps. @param {any} d */
function replayPanel(d) {
  const r = d.simulate.replay;
  const body = r.chosen
    ? html`${runList(d)}${chosenRun(d)}`
    : html`${runList(d)}${r.runs.state === 'ok' ? html`<p class="wb-rp-note">${icon('replay', 'wb-i-xs')}<span>${C.replay.chooseText}</span></p>` : ''}`;
  return panel(C.kinds.replay.title, 'replay', fill(C.replay.kicker, { revision: d.composition.candidate.revision }), body);
}

/**
 * What a replay puts on each card it lights, for the outline (core.js CC.simOutline): the last kept step, up to the one
 * drawn as now, that names the card's capability.
 * @param {any} ch the chosen run
 * @returns {Map<string, {text: string, icon: string}>}
 */
function keptBadges(ch) {
  /** @type {Map<string, {text: string, icon: string}>} */
  const out = new Map();
  if (ch.steps.state !== 'ok') return out;
  const upTo = ch.at ?? Infinity;
  for (const s of ch.steps.items) if (s.order <= upTo) for (const card of s.cards) out.set(card, { text: fill(C.replay.keptStep, { n: s.order }), icon: 'replay' });
  return out;
}

/**
 * The simulate page's regions (screens 16 to 20): the stage (the overview or a simulation's banner, the canvas's zoom
 * tools, the canvas read only with the simulation's overlay, and the outline read only beside it: during a simulation no
 * connector, on the canvas or in the outline, carries a binding's fact) and, for a simulation, its panel. On a phone the
 * canvas gives way to the outline (6.7).
 * @param {any} d ctx.data
 */
export function simulateBody(d) {
  const s = d.simulate;
  const kind = s.kind;
  const chosen = kind === 'replay' ? s.replay.chosen : undefined;
  const lit = chosen ? chosen.lit : [];
  const svg = kind ? canvasSvg(s.canvas, { overlay: { kind, lit }, readonly: true }) : canvasSvg(s.canvas, { readonly: true });
  const outline = outlineView(d, s.outline, { facts: !kind, lit, ...(chosen ? { badges: keptBadges(chosen) } : {}) });
  return html`<div class="wb-cc" id="wb-view" tabindex="-1">
    <section class="wb-cc-stage" aria-label="${cc.frame.regions.canvas}">
      ${viewToolbar()}
      ${kind ? banner(d) : overview(d)}
      <div class="wb-cc-canvas">${svg}</div>
      ${outline}
    </section>
    ${kind === 'replay' ? replayPanel(d) : kind ? waiting(d) : ''}
  </div>`;
}

// ------------------------------------------------------------------------------ 27 to 29: review before admission

/** A digest in full, where the exact value is the point. @param {string} value @param {string} what */
const whole = (value, what) => html`<span class="wb-pm-whole"><code>${value}</code>${copyButton(value, what)}</span>`;

/** The candidate, and the check kept about it (fact 1's source). @param {any} d */
function candidateCard(d) {
  const V = C.review;
  const K = V.check;
  const cand = d.composition.candidate;
  const ck = d.review.check;
  const ok = ck.state === 'ok';
  const checkRow = ok
    ? html`<dd${ck.current ? '' : html` class="is-stale"`}><span class="wb-pm-line">${icon(ck.current ? 'check-ask' : 'stale', 'wb-i-xs')}<span>${fillHtml(K.checked, { time: time(ck.readAt) })} · ${whose(ck)} · ${ck.current ? fill(K.current, { revision: ck.revision }) : fill(K.stale, { revision: ck.revision, now: cand.revision })}</span></span><span class="wb-pm-line wb-pm-sub">${K.answer} ${digestCode(ck.answerDigest, K.answerDigest)}</span></dd>`
    : html`<dd><span class="wb-pm-line">${icon('gap', 'wb-i-xs')}<span>${K.notPublished}</span></span></dd>`;
  const admissible = !ok
    ? html`<span class="wb-muted">${C.states.notPublished}</span>`
    : ck.current
      ? html`${ck.admissible ? K.admissible : K.notAdmissible}`
      : html`<span class="wb-muted">${fill(K.staleAnswer, { revision: ck.revision })}</span>`;
  const N = V.candidate;
  const authored = `${counted(cand.cards, N.capabilitiesOne, N.capabilities)} · ${counted(cand.bindings, N.bindingsOne, N.bindings)}`;
  const capture = d.composition.runCapture;
  const contains = capture ? `${fill(cc.runCapture.counts, capture)}${cand.cards || cand.bindings ? ` · ${authored}` : ''}` : authored;
  return html`<section class="wb-pm-card" aria-labelledby="pm-cand-h">
    <h3 class="wb-pm-h3" id="pm-cand-h">${icon('meaning', 'wb-i-xs')}${N.title}</h3>
    <dl class="wb-pm-kv">
      <div><dt>${N.candidate}</dt><dd><b>r${String(cand.revision)}</b>${whole(cand.digest, N.digest)}</dd></div>
      <div><dt>${N.contains}</dt><dd>${contains}</dd></div>
      <div><dt>${N.check}</dt>${checkRow}</div>
      <div><dt>${N.admissible}</dt><dd>${admissible}</dd></div>
      <div><dt>${N.graph}</dt><dd><span class="wb-muted">${stateWord(d.review.graph.state)}</span></dd></div>
    </dl>
  </section>`;
}

/**
 * What blocks a proposal, and why (CC10): every binding without a finding for the candidate as it stands, the check
 * itself when none is current and there is no binding to say so, and the act that is not declared (U35).
 * @param {any} d
 */
function blocks(d) {
  const V = C.review;
  const B = V.blocks;
  const cand = d.composition.candidate;
  const ck = d.review.check;
  /** @param {string} state */
  const by = (state) => d.review.bindings.filter((/** @type {any} */ b) => b.state === state);
  /** @param {any[]} list */
  const ids = (list) => html`${list.map((b, i) => html`${i ? ' ' : ''}<code>${b.id}</code>`)}`;
  const stale = by('stale');
  const notPublished = by('not-published');
  const items = [];
  if (stale.length) items.push(html`<li>${bindingChip({ state: 'stale' })}<div><p>${ids(stale)}: ${fill(B.stale, { revision: ck.revision, now: cand.revision })}</p></div></li>`);
  if (notPublished.length) items.push(html`<li>${bindingChip({ state: 'not-published' })}<div><p>${ids(notPublished)}: ${B.notPublished}</p></div></li>`);
  if (!d.review.bindings.length && !(ck.state === 'ok' && ck.current)) {
    items.push(ck.state === 'ok'
      ? html`<li>${bindingChip({ state: 'stale' })}<div><p>${fill(B.candidateStale, { revision: ck.revision, now: cand.revision })}</p></div></li>`
      : html`<li>${bindingChip({ state: 'not-published' })}<div><p>${B.candidateNotPublished}</p></div></li>`);
  }
  if (d.review.admission.state === 'no-source') items.push(html`<li><span class="wb-fact wb-pm-nd">${icon('gap', 'wb-i-xs')}${cc.promotion.sourceTitle}</span><div><p>${cc.promotion.noSource}</p></div></li>`);
  return html`<section class="wb-pm-card wb-pm-blocks" aria-labelledby="pm-bl-h">
    <h3 class="wb-pm-h3" id="pm-bl-h">${icon('lock', 'wb-i-xs')}${B.title}</h3>
    <ul class="wb-pm-bl">${items}</ul>
    <p class="wb-pm-why">${B.why}${ck.state === 'ok' ? '' : html` ${B.whyNotPublished}`}</p>
  </section>`;
}

/** Each capability at its exact revision (CC3), with its declaration now (fact 2). @param {any} d */
function capabilities(d) {
  const P = C.review.caps;
  const rows = d.review.cards.map((/** @type {any} */ c) => html`<li class="wb-pm-cap">
      <span class="wb-pm-ico" aria-hidden="true">${icon('card', 'wb-i-sm')}</span>
      <div class="wb-pm-cap-main">
        <div class="wb-pm-cap-h"><b>${c.name ?? c.capabilityId}</b><code class="wb-pm-cid">${c.card}</code></div>
        <code class="wb-pm-capid">${c.capabilityId}</code>
        <span class="wb-pm-meta"><span>${icon('revision', 'wb-i-xs')}${digestCode(c.definitionDigest, P.pins)}</span><span><code class="wb-pm-ns">${c.namespaceId}</code></span>${c.revision !== undefined ? html`<span>${fill(P.revision, { revision: c.revision })}</span>` : ''}<span>${fillHtml(P.read, { time: time(c.readAt) })} · ${whose(c)}</span></span>
        ${c.declaration.digest ? html`<span class="wb-pm-meta"><span>${fillHtml(P.newer, { digest: digestCode(c.declaration.digest, P.pins) })}</span></span>` : ''}
      </div>
      ${declarationChip(c.declaration.state)}
    </li>`);
  return html`<section class="wb-pm-sec" aria-labelledby="pm-caps-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-caps-h">${icon('card', 'wb-i-xs')}${P.title}</h3><span>${String(d.review.cards.length)}</span></div>${rows.length ? html`<ul class="wb-pm-caps">${rows}</ul>` : absence({ icon: 'card', title: P.noneTitle, text: P.noneText })}</section>`;
}

/** One end of a binding: the card's capability as read and the contract its declaration answered (CC4: never compared). @param {any} e */
const endOf = (e) => html`<span class="wb-pm-end"><b>${e.name ?? e.capabilityId ?? e.card}</b><code>${e.contractId}</code></span>`;

/** Each binding with its finding for the candidate as it stands (fact 1), or why it has none. @param {any} d */
function bindings(d) {
  const V = C.review;
  const N = V.binds;
  const ck = d.review.check;
  /** The frame's words for a binding's fact (frame.facts binding), for the absence that stands for a finding. */
  const B = cc.frame.facts.binding;
  const rows = d.review.bindings.map((/** @type {any} */ b) => {
    /** @type {unknown} */
    let body;
    if (b.state === 'checked' || b.state === 'stale') {
      const findings = b.findings ?? [];
      body = html`<p class="wb-pm-say">${fillHtml(N.judged, { revision: String(ck.revision), whose: whose(ck), time: time(ck.readAt) })}</p>${findings.length ? records(findings, `wb-pm-${b.id}`) : html`<p class="wb-pm-say">${N.noFindings}</p>`}`;
    } else {
      // Not published: no check is published to this consumer, so nothing has judged it (U31).
      body = absence({ icon: 'gap', title: B.notPublished, text: B.text.notPublished });
    }
    return html`<li><details class="wb-pm-bd"><summary><code class="wb-pm-cid">${b.id}</code><span class="wb-pm-ends">${endOf(b.from)}${icon('arrow-right', 'wb-i-xs wb-pm-arrow')}${endOf(b.to)}</span><span class="wb-pm-bd-facts">${bindingChip(b)}</span>${icon('chev-down', 'wb-i-xs wb-pm-chev')}</summary><div class="wb-pm-bd-body">${body}</div></details></li>`;
  });
  return html`<section class="wb-pm-sec" aria-labelledby="pm-binds-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-binds-h">${icon('binding', 'wb-i-xs')}${N.title}</h3><span>${String(d.review.bindings.length)}</span></div>${rows.length ? html`<ul class="wb-pm-binds">${rows}</ul>` : absence({ icon: 'binding', title: N.noneTitle, text: N.noneText })}</section>`;
}

/** What the estate said about the whole candidate, as answered, only from a check of it as it stands. @param {any} d */
function aboutWhole(d) {
  const W = C.review.whole;
  const ck = d.review.check;
  const now = d.composition.candidate.revision;
  const body = ck.state !== 'ok'
    ? absence({ icon: 'gap', title: C.states.notPublished, text: W.notPublishedText })
    : !ck.current
      ? absence({ icon: 'stale', title: fill(C.review.check.staleAnswer, { revision: ck.revision }), text: fill(W.staleText, { now }), tone: 'warn' })
      : ck.findings.length
        ? records(ck.findings, 'wb-pm-whole')
        : absence({ icon: 'finding', title: W.noneTitle, text: W.noneText });
  return html`<section class="wb-pm-sec" aria-labelledby="pm-whole-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-whole-h">${icon('finding', 'wb-i-xs')}${W.title}</h3></div><div class="wb-pm-whole-list">${body}</div></section>`;
}

/** The imported declaration under review: identity, revision, digest and its operations in order. @param {any} d */
function sourceSection(d) {
  const P = cc.promotion;
  const s = d.review.source;
  if (!s) return '';
  return html`<section class="wb-pm-sec" aria-labelledby="pm-src-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-src-h">${icon('card', 'wb-i-xs')}${P.sourceTitle}</h3><span>${fill(P.sourceCounts, { scenarios: s.scenarios, operations: s.operations, ports: s.ports })}</span></div>
    <dl class="wb-pm-kv">
      <div><dt>${P.sourceCapability}</dt><dd><code>${s.capabilityId}</code> <code class="wb-pm-ns">${s.namespaceId}</code></dd></div>
      <div><dt>${P.sourceRevision}</dt><dd><code>${s.capabilityRevision}</code></dd></div>
      <div><dt>${P.sourceDigest}</dt><dd>${digestCode(s.documentDigest, P.sourceDigest)}</dd></div>
      ${s.readRunId ? html`<div><dt>${P.sourceRun}</dt><dd><code>${s.readRunId}</code></dd></div>` : ''}
      <div><dt>${P.sourceContracts}</dt><dd>${s.contracts.map((/** @type {string} */ c, /** @type {number} */ i) => html`${i ? ' ' : ''}<code>${c}</code>`)}</dd></div>
    </dl>
    <details class="wb-pm-bd"><summary>${P.sourceSteps} <span>${String(s.steps.length)}</span></summary><ol class="wb-pm-steps">${s.steps.map((/** @type {any} */ st) => html`<li><code>${st.operation}</code> <span class="wb-muted">${st.kind}</span>${st.port ? html` <code>${st.port}</code>` : ''}${st.platform ? html` <span class="wb-muted">${st.platform}</span>` : ''}</li>`)}</ol></details>
  </section>`;
}

/** The latest promotion: its target and turn, and once its run finished, the answer as received or the run's failure. @param {any} a */
function promotionState(a) {
  const P = cc.promotion;
  const p = a.promotion;
  if (!p) return '';
  const r = a.result;
  const result = r
    ? html`<div class="wb-pm-card"><h4 class="wb-pm-h3">${P.resultTitle}</h4><dl class="wb-pm-kv wb-pm-kv-sm">
      <div><dt>${P.status}</dt><dd><b>${r.status}</b></dd></div>
      <div><dt>${P.target}</dt><dd><code>${r.target?.capabilityId ?? p.target.capabilityId}</code></dd></div>
      ${r.disposition ? html`<div><dt>${P.disposition}</dt><dd>${r.disposition}</dd></div>` : ''}
      ${Array.isArray(r.mapping) ? html`<div><dt>${P.mapping}</dt><dd>${fill(P.mappingCount, { count: r.mapping.length })}</dd></div>` : ''}
      ${Array.isArray(r.proof) ? html`<div><dt>${P.proof}</dt><dd>${r.proof.map((/** @type {any} */ c, /** @type {number} */ i) => html`${i ? ' · ' : ''}${c.kind} ${c.passed ? P.passed : P.failed}`)}</dd></div>` : ''}
      ${r.installed?.documentDigest ? html`<div><dt>${P.installed}</dt><dd>${digestCode(r.installed.documentDigest, P.installed)}${r.installed.capabilityRevision ? html` <span>${P.installedRevision} <code>${r.installed.capabilityRevision}</code></span>` : ''}</dd></div>` : ''}
      ${r.dsl?.digest ? html`<div><dt>${P.dsl}</dt><dd>${digestCode(r.dsl.digest, P.dsl)} ${fill(P.dslBytes, { bytes: r.dsl.bytes ?? 0 })}</dd></div>` : ''}
    </dl></div>`
    : a.failure
      ? absence({ icon: 'gap', title: P.failureTitle, text: [a.failure.code, a.failure.message].filter(Boolean).join(': ') || P.failed, tone: 'warn' })
      : '';
  return html`<div class="wb-pm-card"><h4 class="wb-pm-h3">${P.proposedTitle}</h4>
    <p>${fill(P.proposedText, { target: p.target.capabilityId, revision: p.revision })}</p>
    <p class="wb-muted">${fill(P.phase, { phase: a.phase ?? 'gone' })}</p>
    ${a.stale ? absence({ icon: 'stale', title: P.proposedTitle, text: P.staleText, tone: 'warn' }) : ''}
    <a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.conversation(p.conversationId)}">${icon('chat', 'wb-i-sm')}${P.proposedApprove}</a>
    ${result}
  </div>`;
}

/**
 * Proposing for admission (28) and the change followed (29): the promotion of an imported candidate under a target
 * identity (the capability policy/workbench compose.promotion declares). Proposing prepares the exact request in the
 * person's conversation; only its approval there admits it (CC10, CD10).
 * @param {any} d
 */
function admission(d) {
  const A = C.review.act;
  const P = cc.promotion;
  const cand = d.composition.candidate;
  const a = d.review.admission;
  // No declaration yet: the step that leads to one (a read pending, or a whole-run composition's read to propose), with
  // its action here, as the composer's band has it (./pending.js); else there is nothing to promote.
  const step = a.state === 'no-source' ? readStep(d) : null;
  const form = a.state === 'no-source'
    ? step
      ? html`<p><b>${step.title}</b></p>${step.phase ? html`<p class="wb-muted">${fillHtml(P.importPhase, { phase: step.phase })}</p>` : ''}<p>${step.text}</p><div class="wb-row">${step.actions}</div>`
      : absence({ icon: 'gap', title: P.sourceTitle, text: P.noSource })
    : html`<p>${P.promoteLede}</p>
    <p class="wb-muted">${fill(P.promoteCapability, { capability: a.capability })}</p>
    <p class="wb-muted">${P.proofCases}: ${(a.proofCases ?? []).map((/** @type {any} */ c, /** @type {number} */ i) => html`${i ? ', ' : ''}<code>${c.kind}</code>`)}</p>
    ${post({ cls: 'wb-row', action: paths.composition(d.composition.id), intent: 'compose-promote', token: d.token, fields: { at: String(cand.revision), digest: cand.digest }, body: html`<label class="wb-field"><span>${P.targetLabel}</span><input name="target" required maxlength="200" autocomplete="off" spellcheck="false"></label><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('admission', 'wb-i-sm')}${P.promoteAction}</button>` })}`;
  return html`<section class="wb-pm-act">
    <div class="wb-pm-act-h"><span class="wb-pm-act-ico" aria-hidden="true">${icon('admission', 'wb-i-sm')}</span><div><h3 id="pm-act-h">${P.promoteTitle}</h3><span>${A.sub}</span></div></div>
    <dl class="wb-pm-kv wb-pm-kv-sm">
      <div><dt>${A.candidate}</dt><dd>r${String(cand.revision)} ${digestCode(cand.digest, C.review.candidate.digest)}</dd></div>
    </dl>
    ${form}
    ${promotionState(a)}
  </section>`;
}

/**
 * Review before admission (screens 27 to 29), in the canvas's place: the candidate exactly as it would be proposed, at
 * its digest; what blocks a proposal; each capability at its exact revision; each binding with its finding; what the
 * estate said about the whole; the layout, named as not part of it (CC2); and proposing for admission.
 * @param {any} d ctx.data
 */
export function reviewBody(d) {
  const V = C.review;
  const L = V.layout;
  return html`<div class="wb-cc" id="wb-view" tabindex="-1">
    <section class="wb-cc-stage is-doc" aria-label="${V.label}"><div class="wb-cc-doc"><div class="wb-pm-doc">
      <header class="wb-pm-head"><p class="wb-kicker">${icon('checklist', 'wb-i-xs')}${fill(V.kicker, { revision: d.composition.candidate.revision })}</p><h2>${V.title}</h2><p class="wb-lede">${V.lede}</p></header>
      <div class="wb-pm-grid">
        <div class="wb-pm-main">
          ${candidateCard(d)}
          ${sourceSection(d)}
          ${scenarioReview(d)}
          ${runCapturePanel(d, true)}
          ${blocks(d)}
          ${capabilities(d)}
          ${bindings(d)}
          ${aboutWhole(d)}
          <section class="wb-pm-apart" aria-labelledby="pm-lay-h"><span class="wb-pm-ico" aria-hidden="true">${icon('layout', 'wb-i-sm')}</span><div><h3 id="pm-lay-h">${fill(L.title, { revision: d.composition.layout.revision })}</h3><p>${L.text}</p></div></section>
        </div>
        <aside class="wb-pm-aside" aria-labelledby="pm-act-h">${admission(d)}</aside>
      </div>
    </div></div></section>
  </div>`;
}

// ------------------------------------------------------------------------------- 1, 30, 31: assemblies (U30)

/** An admitted assembly (30, 31): no read is published, so nothing is drawn from memory or guessed. @param {any} d ctx.data */
export function assemblyBody(d) {
  const A = C.assembly;
  return html`<div class="wb-page-head"><div><p class="wb-kicker">${icon('assembly', 'wb-i-xs')}${A.kicker}</p><h1>${A.title}</h1><p class="wb-lede">${A.lede}</p></div></div>
    ${absence({ icon: 'gap', title: A.absentTitle, text: fill(A.absentText, { id: d.assembly.asked }) })}
    <div class="wb-section-h"><h2>${A.meanwhile}</h2></div>
    <div class="wb-row"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.compose()}">${icon('canvas', 'wb-i-sm')}${A.back}</a></div>`;
}

/** The compositions page's second list: the admitted assemblies as the estate declares them (U30: not published). @param {any} assemblies ctx.data.assemblies */
export function assembliesList(assemblies) {
  const A = C.assemblies;
  void assemblies;
  return html`<div class="wb-section-h"><h2>${A.title}</h2><span class="wb-muted">${A.sub}</span></div>${absence({ icon: 'gap', title: A.absentTitle, text: A.absentText })}`;
}

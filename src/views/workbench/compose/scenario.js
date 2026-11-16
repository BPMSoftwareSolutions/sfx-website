// @ts-check
/**
 * A derived composition's scenario in the Capability Composer (docs/compose-orchestration-plan.md 7.4, with section 4's
 * corrections; designs/compose-orchestration screens 4 to 7 and 10): the source capability's operations in their order,
 * each a step or a call, every call claimed as what the run called, drawn from ctx.data.scenario (compose/orchestration-
 * defs scenarioView), the operation inspected (ctx.data.operation, operationView) and the claims beside a run
 * (ctx.data.compare, comparison). Every box, row and link is placed by src/lib/orchestration-view.js; this module draws.
 *
 *   scenarioPanel(d)       above the canvas: the segment it was copied from and its counts, where it was derived from (a
 *                          link to the run's Orchestration tab), Compare with a run (a GET form, the derivation run by
 *                          default), Remove the segment (a post: the segment goes as one), the comparison when asked
 *                          for, and the tree: the composition's box with a row per operation (its steps shown, OD5),
 *                          each claimed card placed to its right and linked from every call that claims it
 *   scenarioOutline(d)     the same operations as a list, for the outline (?outline=1) and the phone
 *   operationInspector(d)  one operation (?inspect=operation&op=): a step is read-only (CC6); a claimed call names what
 *                          the run called and the run that showed it, and offers no other callee (section 4: that is
 *                          slice 2's composed call); the segment is removed as one
 *   scenarioChips(d)       the status strip's: derived from a run (a link back to its Orchestration tab), claims counted
 *   claimedBy(d, card)     the operations whose claims name a card: it stays while they do (card-called; the outline
 *                          offers no Remove for it, and the inspector says why: ./inspector.js)
 *   scenarioReview(d)      the review's: every operation and claim as it would be proposed, read-only
 *
 * A claimed call says "claimed", never "pinned": the run showed it, the promoted capability's own run verifies it (OD9).
 * Every selection is a URL (inspect, op, compare), so all of it works without a script; the OV3 panel stays beside it.
 * A derivation proposed and not yet applied is drawn with its declaration read, step by step (./pending.js readBand).
 * Words: src/content/workbench-compose.json scenario.
 */
import { html, cx } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { fill, fillHtml } from '../copy.js';
import { shortDigest, time } from '../format.js';
import { capturedOrchestration, kindBadge, partSvg, stepBadge, treeLink, treeSvg } from '../orchestration.js';
import { absence, cc, paths } from './frame.js';
import { composeForm, here, panel } from './inspector.js';

/** The scenario's words (content/workbench-compose scenario). */
const S = cc.scenario;
/** The comparison's words. */
const C = S.compare;

/** A complete retained run, distinct from an imported capability declaration. @param {any} d @param {boolean} [review] */
export function runCapturePanel(d, review = false) {
  const v = d.runCapture;
  if (!v) return '';
  const c = v.capture;
  const R = cc.runCapture;
  const path = review ? paths.composeReview(d.composition.id) : paths.composition(d.composition.id);
  return html`<section class="wb-sc wb-sc-run" aria-labelledby="wb-capture-h">
    <header class="wb-sc-head"><span class="wb-sc-ico" aria-hidden="true">${icon('route', 'wb-i-sm')}</span><div class="wb-sc-t"><h2 id="wb-capture-h">${R.title}</h2><span>${R.label}</span></div>
      <div class="wb-sc-acts"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.withQuery(paths.networkRun(c.source.runId), { tab: 'orchestration' })}">${icon('route', 'wb-i-sm')}${R.openRun}</a>${review ? '' : html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.composeReview(d.composition.id)}">${R.review}</a>`}</div></header>
    <p class="wb-sc-from"><span>${icon('route', 'wb-i-xs')}${fill(R.source, { run: c.source.runId })}</span><span>${icon('clock', 'wb-i-xs')}${time(c.source.readAt)}</span><span>${icon('list', 'wb-i-xs')}${fill(R.counts, { executions: c.run.executions.length, calls: c.run.calls.length, graphs: c.graphs.length })}</span></p>
    <div class="wb-sc-in">
      <p class="wb-sc-note">${c.bindingState === 'flow-only' ? R.flowOnly : R.unavailable}</p>
      ${capturedOrchestration(v.orchestration, path)}
      <details class="wb-rp-rec"><summary>${R.details}</summary><p>${R.eventsDigest}: <code>${c.source.eventsDigest}</code></p><pre class="wb-out-json" tabindex="0" aria-label="${R.details}"><code>${JSON.stringify({ graphs: c.graphs, flow: c.flow }, null, 2)}</code></pre></details>
    </div>
  </section>`;
}
/** Each comparison state's icon. */
const STATE_ICON = /** @type {Record<string, string>} */ ({ equal: 'equal', differs: 'difference', missing: 'gap' });

/** @param {number} n */
const num = (n) => n.toLocaleString('en-US');
/** A run id as the frame names it: its first eight. @param {string} id */
const short = (id) => id.slice(0, 8);

/**
 * The composition's own page with the view kept and the comparison kept while one is shown.
 * @param {any} d @param {Record<string, string | undefined>} [extra]
 */
const at = (d, extra = {}) => here(d, { ...(d.compare ? { compare: d.compare.runId } : {}), ...extra });

/** The run's Orchestration tab, opened at a call. @param {string} runId @param {number} [call] */
const orchestrationOf = (runId, call) => paths.withQuery(paths.networkRun(runId), { tab: 'orchestration', ...(call !== undefined ? { open: String(call) } : {}) });

/** A claim's comparison, by its operation's id, when a comparison is shown. @param {any} d @returns {Map<string, any>} */
const comparedOf = (d) => new Map(d.compare?.state === 'ok' ? d.compare.claims.map((/** @type {any} */ c) => [c.id, c]) : []);

/** A claim's state beside the run compared. @param {any} c */
const stateChip = (c) => html`<span class="${cx('wb-sc-cmp', `is-${c.state}`)}">${icon(STATE_ICON[c.state] ?? 'gap', 'wb-i-xs')}<span>${C.states[c.state]}</span></span>`;

/** The operations whose claims name a card. @param {any} d @param {string} card @returns {any[]} */
export const claimedBy = (d, card) => (d.scenario?.operations ?? []).filter((/** @type {any} */ o) => o.claim?.card === card);

/* ============================================================== forms and lines */
/** Remove the segment: one post, at the revision shown (the segment goes as one; its cards stay). @param {any} d @param {string} [cls] */
const removeForm = (d, cls) => composeForm(d, 'compose-segment-remove', {}, html`<button class="wb-btn wb-btn-ghost wb-btn-sm wb-ci-del" type="submit" title="${S.removeSegmentNote}">${icon('trash', 'wb-i-sm')}${S.removeSegment}</button>`, { cls: cx('wb-inline-form', cls) });

/**
 * Compare with a run: a GET form on the composition (its run id, the derivation run by default), keeping the view.
 * @param {any} d
 */
function compareForm(d) {
  const s = d.scenario;
  const value = d.compare?.runId ?? s.derivedFrom.runId;
  return html`<form class="wb-sc-cmpform" method="get" action="${paths.composition(d.composition.id)}" role="search" aria-label="${C.action}">
    ${d.outline ? html`<input type="hidden" name="outline" value="1">` : ''}
    <label class="wb-field"><span>${C.field}</span><input type="text" name="compare" value="${value}" required maxlength="36" autocomplete="off" spellcheck="false" pattern="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"></label>
    <button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('difference', 'wb-i-sm')}${C.submit}</button>
  </form>`;
}

/** Where the scenario came from and what it carries: one line. @param {any} d */
function fromLine(d) {
  const s = d.scenario;
  const f = s.derivedFrom;
  const seg = s.segment;
  const segment = seg.capabilityRevision ? fill(S.segment, { capability: seg.capabilityId, revision: seg.capabilityRevision }) : seg.capabilityId;
  return html`<p class="wb-sc-from">
    <span>${icon('derive', 'wb-i-xs')}${fillHtml(S.derivedFrom, { run: html`<a href="${orchestrationOf(f.runId, f.call)}"><code>${short(f.runId)}</code></a>` })}</span>
    <span>${icon('card', 'wb-i-xs')}${segment}</span>
    <span>${icon('list', 'wb-i-xs')}${fill(S.segmentCounts, { operations: num(seg.operations ?? s.counts.operations), steps: num(seg.steps ?? s.counts.steps), calls: num(seg.calls ?? s.counts.calls) })}</span>
    <span>${icon('link', 'wb-i-xs')}${fill(S.counts, { claims: num(s.counts.claims), calls: num(s.counts.calls) })}</span>
    <span class="wb-sc-read">${icon('clock', 'wb-i-xs')}${fillHtml(S.read, { time: time(f.readAt), who: f.yours ? S.you : f.readBy })}</span>
  </p>`;
}

/**
 * The claims beside the run compared (ctx.data.compare): each claim equal, differing (with what that run called there)
 * or not called, matched by its operation's name; the calls no claim names; or why the run could not be read.
 * @param {any} d
 */
function comparison(d) {
  const c = d.compare;
  if (!c) return '';
  const close = html`<a class="wb-icon-btn wb-sm" href="${here(d)}" aria-label="${cc.edits.inspector.close}" title="${cc.edits.inspector.close}">${icon('x', 'wb-i-sm')}</a>`;
  const head = html`<div class="wb-sc-cmp-h"><b>${fillHtml(C.title, { run: html`<a href="${orchestrationOf(c.runId)}"><code>${short(c.runId)}</code></a>` })}</b>${close}</div>`;
  if (c.state !== 'ok') {
    const text = c.state === 'none' ? C.none : c.state === 'unavailable' ? C.unavailable : c.state === 'disabled' ? C.disabled : C.needsIdentity;
    return html`<section class="wb-sc-cmpbox" aria-label="${C.action}">${head}${absence({ icon: c.state === 'none' ? 'gap' : 'signal-off', title: text, tone: 'warn' })}</section>`;
  }
  const k = c.counts;
  const rows = c.claims.map((/** @type {any} */ x) => html`<li class="${cx('wb-sc-cmp-r', `is-${x.state}`)}"><a href="${at(d, { inspect: 'operation', op: x.id })}"><code>${x.local}</code></a><span class="wb-sc-cmp-cap"><code>${x.claimed}</code></span>${stateChip(x)}${x.state === 'differs' ? html`<span class="wb-sc-cmp-was">${fillHtml(C.calledInstead, { capability: html`<code>${x.called.capabilityId}</code>` })}</span>` : ''}</li>`);
  const unclaimed = c.unclaimed.length
    ? html`<p class="wb-sc-cmp-k">${C.unclaimed}</p><ul class="wb-sc-cmp-list">${c.unclaimed.map((/** @type {any} */ u) => html`<li class="wb-sc-cmp-r"><code>${u.local ?? ''}</code><span class="wb-sc-cmp-cap"><code>${u.capabilityId}</code></span></li>`)}</ul>`
    : '';
  return html`<section class="wb-sc-cmpbox" aria-label="${C.action}">${head}
    <p class="wb-sc-cmp-sub">${fill(C.execution, { capability: c.execution.capabilityId })} · ${fill(C.counts, { equal: num(k.equal), differs: num(k.differs), missing: num(k.missing) })}</p>
    <ul class="wb-sc-cmp-list">${rows}</ul>${unclaimed}
  </section>`;
}

/* ===================================================================== the tree */
/**
 * The composition's box: its head (the composition, its candidate) and a row per operation, each a link to inspect it.
 * @param {any} d @param {Map<string, any>} compared
 */
function compositionBox(d, compared) {
  const s = d.scenario;
  const t = s.tree;
  const m = t.metrics;
  const { x, y, w, h } = t.composition;
  const c = d.composition;
  const selected = d.operation?.id;
  const head = html`<div class="wb-oc-hd">${icon('canvas', 'wb-i-sm')}<span class="wb-oc-name" title="${c.title}">${c.title}</span><span class="wb-oc-meta" title="${c.candidate.digest}">${fill(cc.canvas.status.candidate, { revision: c.candidate.revision })} · ${shortDigest(c.candidate.digest)}</span></div>`;
  const rows = s.operations.map((/** @type {any} */ o, /** @type {number} */ i) => {
    const cmp = compared.get(o.id);
    const badge = o.role === 'step' ? stepBadge(o.port) : o.kind ? kindBadge(o.kind) : '';
    const body = html`<span class="wb-oc-n">${o.position}</span>${icon(o.role === 'step' ? 'statement' : 'arrow-right', 'wb-i-xs')}<span class="wb-oc-op" title="${o.operationId}">${o.local}</span><span class="wb-oc-grow"></span>${cmp ? stateChip(cmp) : badge}`;
    return partSvg(x, y + m.head + i * m.row, w, m.row, html`<a class="${cx('wb-oc-row', o.role === 'step' ? 'is-step' : 'is-call', selected === o.id && 'is-selected')}" href="${at(d, { inspect: 'operation', op: o.id })}" aria-label="${fill(S.position, { position: o.position, total: s.counts.operations })}: ${o.local}"${selected === o.id ? html` aria-current="true"` : ''}>${body}</a>`);
  });
  return html`<g class="wb-oc-card is-root is-comp is-open"><rect class="wb-oc-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="11"></rect>${partSvg(x, y, w, m.head, head)}${rows}</g>`;
}

/** A claimed card, to the composition's right: its capability as pinned; a link that selects it. @param {any} d @param {any} k */
function claimedCard(d, k) {
  const m = d.scenario.tree.metrics;
  const { x, y, w, h } = k.box;
  const selected = d.selection?.card === k.card;
  const head = html`<a class="wb-oc-hd" href="${at(d, { card: k.card })}">${icon('card', 'wb-i-sm')}<span class="wb-oc-name" title="${k.capabilityId ?? k.card}">${k.capabilityId ?? k.card}</span><span class="wb-oc-meta">${k.card}${k.revision ? ` · r${k.revision}` : ''} · ${S.claimed}</span></a>`;
  const foot = k.inside > 0 ? partSvg(x, y + h - m.foot, w, m.foot, html`<span class="wb-oc-ft">${icon('nest', 'wb-i-xs')}<span>${k.inside === 1 ? S.insideOne : fill(S.inside, { count: num(k.inside) })}</span></span>`) : '';
  return html`<g class="${cx('wb-oc-card', 'is-claimed', k.inside === 0 && 'is-leaf', selected && 'is-selected')}"><rect class="wb-oc-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="11"></rect>${partSvg(x, y, w, m.head, head)}${foot}</g>`;
}

/** The scenario's tree as placed: the composition, its claimed cards and a link from every call to the card it claims. @param {any} d */
function treeOf(d) {
  const t = d.scenario.tree;
  const compared = comparedOf(d);
  return treeSvg(t.extent, S.label, t.links.map((/** @type {any} */ l) => treeLink(l)), [compositionBox(d, compared), ...t.cards.map((/** @type {any} */ k) => claimedCard(d, k))]);
}

/**
 * The scenario's panel above the canvas (screen 4, corrected): what it is, where it came from, its acts, the comparison
 * when one is shown, and its tree.
 * @param {any} d
 */
export function scenarioPanel(d) {
  if (!d.scenario) return '';
  return html`<section class="wb-sc" aria-labelledby="wb-sc-h">
    <header class="wb-sc-head"><span class="wb-sc-ico" aria-hidden="true">${icon('list', 'wb-i-sm')}</span><div class="wb-sc-t"><h2 id="wb-sc-h">${S.title}</h2><span>${S.label}</span></div>
      <div class="wb-sc-acts"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${orchestrationOf(d.scenario.derivedFrom.runId, d.scenario.derivedFrom.call)}">${icon('route', 'wb-i-sm')}${S.openRun}</a>${removeForm(d)}</div></header>
    ${fromLine(d)}
    ${compareForm(d)}
    ${comparison(d)}
    <div class="wb-sc-canvas" tabindex="0" role="region" aria-label="${S.label}">${treeOf(d)}</div>
  </section>`;
}

/* ================================================================== the outline */
/**
 * The scenario as a list (the outline, ?outline=1; the phone's view): every operation in order, a step with its port, a
 * call with its kind and the card it claims, each a link to inspect it; the comparison beside each claim when shown.
 * @param {any} d
 */
export function scenarioOutline(d) {
  const s = d.scenario;
  if (!s) return '';
  const compared = comparedOf(d);
  const items = s.operations.map((/** @type {any} */ o) => {
    const cmp = compared.get(o.id);
    const claim = o.claim ? html`<span class="wb-sc-ol-to">${icon('chev-right', 'wb-i-xs')}<a href="${at(d, { card: o.claim.card })}"><b>${o.claim.capabilityId}</b></a>${o.claim.revision ? html`<span class="wb-sc-ol-rev">r${o.claim.revision}</span>` : ''}</span>` : '';
    return html`<li class="${cx(o.role === 'step' && 'is-step', d.operation?.id === o.id && 'is-selected')}"><div class="wb-sc-ol-row"><span class="wb-oc-n">${o.position}</span>${icon(o.role === 'step' ? 'statement' : 'arrow-right', 'wb-i-xs')}<a class="wb-sc-ol-op" href="${at(d, { inspect: 'operation', op: o.id })}"><code>${o.local}</code></a>${o.role === 'step' ? stepBadge(o.port) : o.kind ? kindBadge(o.kind) : ''}${claim}${cmp ? stateChip(cmp) : ''}</div></li>`;
  });
  return html`<section class="wb-sc-ol" id="wb-sc-ol" aria-labelledby="wb-sc-ol-h">
    <header class="wb-ol-top"><h2 id="wb-sc-ol-h">${icon('list', 'wb-i-sm')}${S.title}</h2><span class="wb-ol-counts">${fill(S.counts, { claims: num(s.counts.claims), calls: num(s.counts.calls) })}</span></header>
    ${fromLine(d)}
    <div class="wb-row">${removeForm(d)}<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${orchestrationOf(s.derivedFrom.runId, s.derivedFrom.call)}">${icon('route', 'wb-i-sm')}${S.openRun}</a></div>
    ${compareForm(d)}
    ${comparison(d)}
    <ol class="wb-sc-ol-list">${items}</ol>
  </section>`;
}

/* ================================================================ the inspector */
/**
 * One operation, inspected (?inspect=operation&op=; screen 5 and 6, corrected): its place in order (with the way to the
 * one before and after), what it is, its claim with the run that showed it, the segment it was copied from and Remove
 * the segment. The OV3 panel stays beside it.
 * @param {any} d @param {{sheet?: boolean}} [o]
 */
export function operationInspector(d, o = {}) {
  const op = d.operation;
  const s = d.scenario;
  if (!op || !s) return '';
  if (typeof o.sheet === 'boolean') d = { ...d, inspectorSheet: o.sheet };
  const ops = s.operations;
  const i = ops.findIndex((/** @type {any} */ x) => x.id === op.id);
  const prev = ops[i - 1];
  const next = ops[i + 1];
  /** @param {any} x @param {string} ic */
  const step = (x, ic) => (x ? html`<a class="wb-icon-btn wb-sm" href="${at(d, { inspect: 'operation', op: x.id })}" aria-label="${fill(S.position, { position: x.position, total: op.total })}: ${x.local}" title="${x.local}">${icon(ic, 'wb-i-sm')}</a>` : html`<span class="wb-icon-btn wb-sm" aria-hidden="true">${icon(ic, 'wb-i-sm')}</span>`);
  const nav = html`<div class="wb-sc-nav">${step(prev, 'step-back')}<span>${fill(S.position, { position: op.position, total: op.total })}</span>${step(next, 'step-fwd')}</div>`;
  const cmp = comparedOf(d).get(op.id);
  const facts = html`<p class="wb-sc-opid"><code title="${op.operationId}">${op.operationId}</code></p><dl class="wb-cc-kv wb-sc-kv">
      <div><dt>${S.kind}</dt><dd>${op.role === 'step' ? stepBadge(op.port) : op.kind ? kindBadge(op.kind) : ''}</dd></div>
      <div><dt>${S.port}</dt><dd><code>${op.port}</code></dd></div>
      ${op.claim ? html`<div><dt>${S.calls}</dt><dd><code>${op.claim.capabilityId}</code></dd></div>` : ''}
    </dl>`;
  const claim = op.claim
    ? html`<section class="wb-cc-section"><h3 class="wb-cc-h">${S.claimed}</h3>
        <a class="wb-ci-link" href="${at(d, { card: op.claim.card })}">${icon('card', 'wb-i-sm')}<span><b>${op.claim.capabilityId}</b>${op.claim.revision ? html` <small>r${op.claim.revision}</small>` : ''}</span>${icon('chev-right', 'wb-i-xs')}</a>
        ${op.claim.definitionDigest ? html`<p class="wb-ci-sub" title="${op.claim.definitionDigest}">${icon('revision', 'wb-i-xs')} <code>${shortDigest(op.claim.definitionDigest)}</code></p>` : ''}
        <p class="wb-ci-sub">${fillHtml(S.shownBy, { run: html`<a href="${orchestrationOf(op.claim.shownBy.runId, op.claim.shownBy.call)}"><code>${short(op.claim.shownBy.runId)}</code></a>`, call: html`<code>${op.claim.shownBy.call}</code>` })}</p>
        ${cmp ? html`<p class="wb-ci-sub">${fillHtml(C.title, { run: html`<code>${short(d.compare.runId)}</code>` })}: ${stateChip(cmp)}${cmp.state === 'differs' ? html` ${fillHtml(C.calledInstead, { capability: html`<code>${cmp.called.capabilityId}</code>` })}` : ''}</p>` : ''}
        <p class="wb-sc-note">${S.claimNote}</p>
        <p class="wb-sc-note">${icon('info', 'wb-i-xs')} ${S.atRunTime}</p>
      </section>`
    : html`<section class="wb-cc-section"><h3 class="wb-cc-h">${S.step}</h3><p class="wb-sc-note">${icon('lock', 'wb-i-xs')} ${S.stepNote}</p></section>`;
  const seg = op.segment;
  const segment = html`<section class="wb-cc-section"><h3 class="wb-cc-h">${seg.capabilityRevision ? fill(S.segment, { capability: seg.capabilityId, revision: seg.capabilityRevision }) : seg.capabilityId}</h3>
      <p class="wb-sc-note">${S.removeSegmentNote}</p>${removeForm(d)}</section>`;
  return panel(d, {
    ic: op.role === 'step' ? 'statement' : 'arrow-right',
    title: op.local,
    kicker: html`${op.role === 'step' ? S.step : S.call} · ${fill(S.position, { position: op.position, total: op.total })}`,
    body: html`<section class="wb-cc-section">${nav}${facts}</section>${claim}${segment}`,
  });
}

/* ================================================================== elsewhere */
/**
 * The status strip's chips for a derived composition: where it was derived from (a link back to the run's Orchestration
 * tab, opened at the call) and its claims counted.
 * @param {any} d
 */
export function scenarioChips(d) {
  const s = d.composition?.scenario;
  if (!s) return '';
  const f = s.derivedFrom;
  return html`<a class="wb-cc-sx" href="${orchestrationOf(f.runId, f.call)}" title="${f.runId}">${icon('derive', 'wb-i-xs')}<span>${fill(S.derivedFrom, { run: short(f.runId) })}</span></a><span class="wb-cc-sx">${icon('link', 'wb-i-xs')}<span>${fill(S.counts, { claims: num(s.claims), calls: num(s.calls) })}</span></span>`;
}

/**
 * The review's scenario (screen 7, corrected): every operation as it would be proposed, each call claimed from the run
 * and verified by the promoted capability's run, read-only.
 * @param {any} d
 */
export function scenarioReview(d) {
  const s = d.scenario;
  if (!s) return '';
  const rows = s.operations.map((/** @type {any} */ o) => html`<tr class="${o.role === 'step' ? 'is-step' : 'is-call'}"><td class="wb-n">${o.position}</td><td><code>${o.local}</code></td><td>${o.role === 'step' ? stepBadge(o.port) : o.kind ? kindBadge(o.kind) : ''}</td><td>${o.claim ? html`<code>${o.claim.capabilityId}</code>${o.claim.revision ? html` <span class="wb-muted">r${o.claim.revision}</span>` : ''}<span class="wb-sc-rv-by">${fillHtml(S.shownBy, { run: html`<code>${short(o.claim.shownBy.runId)}</code>`, call: html`<code>${o.claim.shownBy.call}</code>` })}</span>` : html`<code class="wb-muted">${o.port}</code>`}</td></tr>`);
  return html`<section class="wb-pm-sec wb-sc-review" aria-labelledby="pm-sc-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-sc-h">${icon('list', 'wb-i-xs')}${S.title}</h3><span>${fill(S.segmentCounts, { operations: num(s.counts.operations), steps: num(s.counts.steps), calls: num(s.counts.calls) })}</span></div>
    ${fromLine(d)}
    <p class="wb-sc-check">${icon('check-circle', 'wb-i-xs')}<b>${S.reviewCheck}</b><span>${fill(S.reviewCheckCounts, { claims: num(s.counts.claims), calls: num(s.counts.calls) })}</span></p>
    <div class="wb-tbl-wrap"><table class="wb-tbl wb-sc-rv"><thead><tr><th scope="col" class="wb-n">#</th><th scope="col">${S.title}</th><th scope="col">${S.kind}</th><th scope="col">${S.claimed}</th></tr></thead><tbody>${rows}</tbody></table></div>
  </section>`;
}

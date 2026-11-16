// @ts-check
/**
 * Runs, inspected (docs/incident-operations-plan.md 7.8; 6.3 screens 23 to 29; RN1 to RN3): the runs track's views,
 * drawn to designs/incident-operations/js/screens/runs.js on the view data of workbench/operations/runs.
 *
 *   runsBody(d)        the Runs tab (23): the person's own runs, newest first, each with its three facets apart (the run
 *                      store's state, the outcome, the evidence) and where it started; the filters as links; "Inspect a
 *                      run by its id" as a GET form (its notice when the id is not one, or not one of theirs)
 *   runBody(d)         a run's page (24 to 29): its head, its tabs (summary, turns, evidence, timing, data, and the
 *                      Orchestration tab of docs/compose-orchestration-plan.md 7.4, drawn by ./orchestration.js) as a
 *                      tablist of links, its state (as read from the kept account, partial with Check now, unavailable
 *                      saying which read), and the tab's body
 *   continuesChip(c)   a turn that continues a kept continuation (src/views/workbench/turns.js)
 *
 * The frame draws the three facets apart and never colors "completed" as success (7.8). Every code is shown as answered,
 * with its words only from the outcome's published view (word: label and tone), else as itself; the outcome is drawn
 * through its view with its Data tab (outcomeCard). Repeats are counted, never multiplied or interpreted (RI13): the
 * pattern over the turns' codes is the workbench's and attaches no meaning. Without a script every tab, filter and act
 * is a link or a form post, and Check now is a link. Words: src/content/workbench-operations.json runs.
 */
import { html, cx, raw } from '../../lib/html.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { post } from './forms.js';
import { fill, fillHtml } from './copy.js';
import { time, seconds, exactSecondsBetween, shortDigest } from './format.js';
import { copyButton } from './outcome.js';
import { outcomeCard, dataPanel } from './outcome/index.js';
import { absence, opsCopy, sectionTabs, stateMark } from './operations-frame.js';
import { orchestrationTab } from './orchestration.js';

/** @typedef {{code: string, label?: string, tone?: string}} Word */
/** @typedef {{name: string, word: Word}} Named */

const C = opsCopy.runs;
const FILTERS = /** @type {const} */ (['all', 'not-fulfilled', 'failed', 'not-kept', 'running']);
const TONES = /** @type {Record<string, string>} */ ({ positive: 'wb-out-positive', neutral: 'wb-out-neutral', caution: 'wb-out-caution', negative: 'wb-out-negative' });
/** The bar grid of the timing tab: 50 steps of 2% (wb-pos-0..49, wb-len-1..50), never an inline style. */
const STEPS = 50;

/* ===================================================================== helpers */
const num = (/** @type {number} */ n) => n.toLocaleString('en-US');
const short = (/** @type {string} */ id) => id.slice(0, 8);
/** A code as answered, with its view's words when its view maps it, else as itself (W10, V7). @param {Word | undefined} w */
function word(w) {
  if (!w) return html`<span class="wb-muted">${C.outcomeNone}</span>`;
  if (w.label) return html`<span class="${cx('wb-out-chip', TONES[w.tone ?? 'neutral'] ?? TONES.neutral)}" title="${w.code}"><i aria-hidden="true"></i>${w.label}</span>`;
  return html`<span class="wb-out-chip wb-out-neutral wb-code-raw" title="${C.noView}"><i aria-hidden="true"></i><code>${w.code}</code></span>`;
}
/** The label a code is known by (its view's, else itself). @param {Word} w */
const wordText = (w) => w.label ?? w.code;
/** A run store's or the evidence's own code: never mapped, never toned (7.8). @param {unknown} c */
const storeCode = (c) => html`<code class="wb-rn-code">${c === null || c === undefined ? 'null' : String(c)}</code>`;
const keptMark = (/** @type {string} */ text) => html`<span class="wb-rn-mk wb-rn-mk-kept">${icon('ledger', 'wb-i-xs')}${text}</span>`;
const partialMark = (/** @type {string} */ text) => html`<span class="wb-rn-mk wb-rn-mk-partial">${icon('gap', 'wb-i-xs')}${text}</span>`;
const notKept = (/** @type {string} */ text) => html`<span class="wb-rn-nokeep">${icon('gap', 'wb-i-xs')}${text}</span>`;
const muted = (/** @type {unknown} */ t) => html`<span class="wb-muted">${t}</span>`;
/** @param {string} title @param {unknown} body @param {{icon?: string, sub?: string, cls?: string}} [o] */
const sec = (title, body, o = {}) => html`<section class="${cx('wb-rn-sec', o.cls)}" aria-label="${title}"><div class="wb-rn-h"><h2>${o.icon ? icon(o.icon, 'wb-i-sm') : ''}<span>${title}</span></h2>${o.sub ? html`<p>${o.sub}</p>` : ''}</div>${body}</section>`;
/** @param {Array<[string, unknown] | null | false | undefined>} rows */
const facts = (rows) => {
  const list = /** @type {[string, unknown][]} */ (rows.filter(Boolean));
  return list.length ? html`<dl class="wb-rn-dl">${list.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : '';
};
const tile = (/** @type {string} */ n, /** @type {unknown} */ label, /** @type {string} */ title = '') => html`<div${title ? html` title="${title}"` : ''}><b>${n}</b><span>${label}</span></div>`;
/** The read a fact came from. @param {string} name @param {string} [state] */
const readChip = (name, state) => html`<span class="wb-rn-read"${state ? html` title="${C.readStates[state]}"` : ''}>${icon('database', 'wb-i-xs')}<code>${name}</code></span>`;
/** @param {string[]} names */
const readsLine = (names) => (names.length ? html`<p class="wb-rn-reads"><span>${C.readsLabel}</span>${names.map((n) => readChip(n))}</p>` : '');
/** "1 to 3 and 5". @param {number[]} nums */
function ranges(nums) {
  /** @type {string[]} */
  const out = [];
  let s = null;
  let p = null;
  for (const n of nums) {
    if (s === null) { s = n; p = n; } else if (n === /** @type {number} */ (p) + 1) p = n; else { out.push(s === p ? `${s}` : `${s}–${p}`); s = n; p = n; }
  }
  if (s !== null) out.push(s === p ? `${s}` : `${s}–${p}`);
  return out.join(', ');
}
/** Seconds after admission, or ''. @param {string | undefined} from @param {string | undefined} to */
const after = (from, to) => {
  const s = exactSecondsBetween(from, to);
  return s === null ? '' : `+${seconds(s)}`;
};

/* ====================================================== the turns' order, counted */
/** A turn's codes as one key. @param {{codes: Named[]}} it */
const keyOf = (it) => it.codes.map((c) => `${c.name}=${c.word.code}`).join('|');
/** A turn's codes in its view's words. @param {{codes: Named[]}} it */
const turnWords = (it) => (it.codes.length ? it.codes.map((c, i) => html`${i ? html`<span class="wb-rn-then">·</span>` : ''}${word(c.word)}`) : muted(C.outcomeNone));
/**
 * Run-length rows over the turns: consecutive equal turns (all their codes equal) counted once (RI13).
 * @param {{turn: number, codes: Named[]}[]} its
 */
function runsOf(its) {
  /** @type {{key: string, first: number, last: number, n: number}[]} */
  const rows = [];
  its.forEach((it, i) => {
    const k = keyOf(it);
    const r = rows[rows.length - 1];
    if (r && r.key === k) { r.n += 1; r.last = i; } else rows.push({ key: k, first: i, last: i, n: 1 });
  });
  return rows;
}
/**
 * The longest stretch where the same rows (two or more) repeat at least twice, matched by codes only, whether each repeat
 * had the same counts, and the rows that begin the period again after it. A pattern over codes, not a cause.
 * @param {{key: string, first: number, last: number, n: number}[]} rows
 */
function repetition(rows) {
  /** @type {{s: number, p: number, reps: number} | null} */
  let best = null;
  for (let p = 2; p <= Math.floor(rows.length / 2); p += 1) {
    for (let s = 0; s + 2 * p <= rows.length; s += 1) {
      let reps = 1;
      while (s + (reps + 1) * p <= rows.length && rows.slice(s + reps * p, s + (reps + 1) * p).every((r, i) => r.key === rows[s + i].key)) reps += 1;
      if (reps >= 2 && (!best || reps * p > best.reps * best.p)) best = { s, p, reps };
    }
  }
  if (!best) return null;
  const unit = rows.slice(best.s, best.s + best.p);
  const end = best.s + best.reps * best.p;
  let tail = 0;
  while (end + tail < rows.length && tail < best.p && rows[end + tail].key === unit[tail].key) tail += 1;
  const b = best;
  const same = Array.from({ length: b.reps }, (_, k) => rows.slice(b.s + k * b.p, b.s + (k + 1) * b.p)).every((g) => g.every((r, i) => r.n === unit[i].n));
  return { ...b, unit, from: rows[b.s], to: rows[end - 1], tail: rows.slice(end, end + tail), same };
}

/* ======================================================================= Runs tab */
/** The run facet of a row: the run store's state as last read, else the conversation's phase. @param {any} run */
const rowRun = (run) => (run.state !== undefined
  ? html`${storeCode(run.state)}${run.exitCode !== undefined && run.exitCode !== null ? html`<span class="wb-rn-exit">exit ${run.exitCode}</span>` : ''}`
  : html`<span class="wb-muted">${fill(C.asLastRead, { phase: run.phase })}</span>`);
/** Where a run started, as text (a row is one link: nothing inside it links). @param {any} o */
const originText = (o) => (o.kind === 'inspected' ? C.origins.inspected : o.kind === 'incident' ? `${C.origins.incident} ${o.incidentId}` : `${C.origins[o.kind]}${o.title ? `: ${o.title}` : ''}`);

/** @param {any} row */
function runRow(row) {
  return html`<li class="wb-rn-row"><a class="wb-rn-row-a" href="${paths.networkRun(row.runId)}">
    <span class="wb-rn-row-ico" aria-hidden="true">${icon('receipt', 'wb-i-sm')}</span>
    <span class="wb-rn-row-main">
      <span class="wb-rn-row-t">${row.what ?? fill(C.runOf, { id: short(row.runId) })}</span>
      <span class="wb-rn-row-m">${row.capabilityId ? html`<code>${row.capabilityId}</code>` : ''}<span>${icon('route', 'wb-i-xs')}${originText(row.origin)}</span>${row.at ? html`<span>${time(row.at)}</span>` : ''}<code class="wb-rn-id" title="${row.runId}">${short(row.runId)}</code></span>
    </span>
    <span class="wb-rn-fac" role="group" aria-label="${C.facetsLabel}">
      <span class="wb-rn-f"><small>${C.facets.run}</small><span class="wb-rn-fv">${rowRun(row.run)}</span></span>
      <span class="wb-rn-f"><small>${C.facets.outcome}</small><span class="wb-rn-fv">${word(row.outcome)}</span></span>
      <span class="wb-rn-f"><small>${C.facets.evidence}</small><span class="wb-rn-fv">${row.kept ? keptMark(C.evidenceKept) : notKept(C.evidenceNotKept)}</span></span>
    </span>
    <span class="wb-rn-chev-go" aria-hidden="true">${icon('chev-right', 'wb-i-sm')}</span>
  </a></li>`;
}

/** @param {any} d workbench/operations-view#/$defs/runs */
export function runsBody(d) {
  const x = d.runs;
  const total = x.counts.all;
  const inspectNote = x.inspect
    ? html`<p class="wb-rn-inspect-n" role="alert">${icon(x.inspect.state === 'invalid' ? 'alert' : 'gap', 'wb-i-xs')}<span>${x.inspect.state === 'invalid' ? C.inspect.invalid : fillHtml(C.inspect.notFound, { runId: html`<code>${x.inspect.runId}</code>` })}</span></p>`
    : '';
  const inspect = html`<form class="wb-rn-inspect" method="get" action="${paths.networkRuns()}" role="search" aria-label="${C.inspect.label}">
      <div class="wb-rn-inspect-t"><b>${icon('inspect', 'wb-i-sm')}${C.inspect.label}</b><span>${C.inspect.hint}</span></div>
      <div class="wb-rn-inspect-f"><label class="wb-field"><span>${C.inspect.field}</span><input type="text" name="run" required maxlength="200" autocomplete="off" spellcheck="false" pattern="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}" title="${C.inspect.format}" placeholder="${C.inspect.placeholder}"${x.inspect ? raw(' aria-invalid="true"') : ''}></label><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('inspect', 'wb-i-sm')}${C.inspect.submit}</button></div>
      ${inspectNote}
    </form>`;
  if (x.state !== 'ok' && x.state !== 'none') return html`<p class="wbm-tab-lede">${C.lede}</p>${absence(x.state)}`;
  const filters = html`<nav class="wb-rn-filters" aria-label="${C.filtersLabel}">${FILTERS.map((f) => html`<a class="wb-rn-filter" href="${f === 'all' ? paths.networkRuns() : paths.withQuery(paths.networkRuns(), { filter: f })}" title="${C.filterTitles[f]}"${f === x.filter ? raw(' aria-current="page"') : ''}>${C.filters[f]}<small>${num(x.counts[f])}</small></a>`)}</nav>`;
  const list = !total
    ? html`<p class="wb-empty">${C.empty}</p>`
    : x.runs.length
      ? html`<ol class="wb-rn-list" aria-label="${C.listLabel}">${x.runs.map(runRow)}</ol>${x.more ? html`<p class="wb-rn-fine">${fill(C.more, { count: num(x.more) })}</p>` : ''}`
      : html`<div class="wb-rn-none"><p class="wb-empty">${C.emptyFilter}</p><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.networkRuns()}">${icon('list', 'wb-i-sm')}${C.showAll}</a></div>`;
  return html`<p class="wbm-tab-lede">${C.lede}</p>
    ${inspect}
    <div class="wb-rn-listhead">${filters}<p class="wb-rn-tally">${total === 1 ? C.tallyOne : fill(C.tally, { count: num(total) })}</p></div>
    ${list}`;
}

/* ===================================================================== run page */
/** The run's head: its id, what it is, where it started, whose read it is. @param {any} x @param {any} d */
function head(x, d) {
  const run = x.facets?.run?.run;
  const o = x.origin;
  const where = !o ? '' : o.kind === 'inspected'
    ? html`<span>${icon('route', 'wb-i-xs')}${C.origins.inspected}</span>`
    : html`<span>${icon('route', 'wb-i-xs')}${C.origins[o.kind]}${o.unit || o.kind === 'conversation' || o.kind === 'incident' ? html`: <a href="${paths.conversation(o.conversationId)}">${o.title ?? o.conversationId}</a>` : ''}${o.kind === 'incident' ? html` · ${o.incidentLink ? html`<a href="${paths.networkIncident(o.incidentId)}"><code>${o.incidentId}</code></a>` : html`<code>${o.incidentId}</code>`}` : ''}</span>`;
  const read = x.kept && x.readAt
    ? html`<p class="wb-asread">${icon('eye', 'wb-i-xs')}<span>${fillHtml(opsCopy.frame.asRead, { name: opsCopy.frame.you, time: time(x.readAt) })}</span>${keptMark(C.evidenceKept)}</p>`
    : x.readAt ? html`<p class="wb-asread">${icon('clock', 'wb-i-xs')}<span>${fillHtml(C.checkedAt, { time: time(x.readAt) })}</span></p>` : '';
  return html`<div class="wb-rn-top">
    <div class="wb-rn-top-t"><h2 class="wb-section-h">${icon('receipt', 'wb-i-sm')}<span>${fill(C.runOf, { id: short(x.runId) })}</span></h2><span class="wb-rn-inl"><code title="${x.runId}">${x.runId}</code>${copyButton(x.runId, C.inspect.field)}</span></div>
    <p class="wb-rn-top-m">${run?.capabilityId ? html`<code>${run.capabilityId}</code>` : ''}${where}${run?.admittedAt ? html`<span>${time(run.admittedAt)}</span>` : ''}</p>
    ${x.continues ? html`<p class="wb-rn-note">${icon('resume', 'wb-i-xs')}<span>${fillHtml(C.continuesRun, { id: html`<a href="${paths.networkRun(x.continues.runId)}"><code>${short(x.continues.runId)}</code></a>` })}</span></p>` : ''}
    ${(x.continuedBy ?? []).map((/** @type {any} */ t) => html`<p class="wb-rn-note">${icon('resume', 'wb-i-xs')}<span>${C.continuedBy}: <a href="${paths.conversation(t.conversationId)}">${t.runId ? html`<code>${short(t.runId)}</code>` : storeCode(t.phase)}</a></span></p>`)}
    ${read}
  </div>`;
}

/** The reads that were unavailable, each with its cause (7.8: "says which"). @param {any} x */
const failedReads = (x) => (x.reads ?? []).filter((/** @type {any} */ r) => r.state === 'unavailable');

/** The state above the tab's body: unavailable says which read; partial offers Check now. @param {any} x */
function banner(x) {
  const check = html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.withQuery(paths.networkRun(x.runId), x.tab === 'summary' ? {} : { tab: x.tab })}">${icon('refresh', 'wb-i-sm')}${C.checkNow}</a>`;
  if (x.state === 'unavailable') return html`<div class="wb-rn-banner">${absence('unavailable', { title: C.unavailable.title, text: C.unavailable.text })}<div class="wb-rn-check"><ul class="wb-rn-why">${failedReads(x).map((/** @type {any} */ r) => html`<li>${readChip(r.read, 'unavailable')}<span>${C.readCauses[r.cause]}</span></li>`)}</ul>${check}</div></div>`;
  if (x.state === 'partial') {
    const run = x.facets?.run?.run;
    const since = run?.startedAt ?? run?.admittedAt;
    return html`<div class="wb-rn-banner">${absence('partial', { title: C.partial.title, text: C.partial.text })}<div class="wb-rn-check">${run && since ? html`<p class="wb-rn-since">${icon('clock', 'wb-i-xs')}<span>${fillHtml(C.partial.runSince, { state: storeCode(run.state), time: time(since) })}</span></p>` : ''}${check}</div></div>`;
  }
  return '';
}

/* -------------------------------------------------------------- the three facets */
/** @param {any} x */
function facetsDetail(x) {
  const f = x.facets;
  const run = f.run.run;
  const ev = x.events;
  const took = run?.admittedAt && run?.endedAt ? exactSecondsBetween(run.admittedAt, run.endedAt) : null;
  const store = f.run.state === 'ok' && run
    ? facts([
      [C.facet.state, storeCode(run.state)],
      [C.facet.exitCode, run.exitCode === undefined || run.exitCode === null ? muted(C.facet.noExit) : storeCode(run.exitCode)],
      took !== null ? [C.facet.took, html`${seconds(took)} ${muted(C.facet.fromAdmission)}`] : null,
    ])
    : html`<p class="wb-muted">${f.run.state === 'unavailable' ? C.facet.unavailable : C.facet.noDocument}</p>`;
  const outcome = f.outcome.state === 'ok' || f.outcome.status
    ? html`${f.outcome.status ? word(f.outcome.status) : ''}${f.outcome.contractId ? html`<p class="wb-rn-fd-c">${icon('file', 'wb-i-xs')}<code>${f.outcome.contractId}</code></p>` : ''}${f.outcome.state === 'unavailable' ? html`<p class="wb-muted">${C.facet.unavailable}</p>` : ''}`
    : html`<p class="wb-muted">${f.outcome.state === 'unavailable' ? C.facet.unavailable : run?.endedAt ? C.facet.noOutcome : C.facet.noOutcomeYet}</p>`;
  const evidence = f.evidence.state === 'ok'
    ? facts([
      [C.facet.capture, f.evidence.captureStatus ? storeCode(f.evidence.captureStatus) : muted(C.facet.notReported)],
      [C.facet.trace, f.evidence.traceComplete === true ? C.facet.traceComplete : f.evidence.traceComplete === false ? C.facet.traceIncomplete : muted(C.facet.notReported)],
      ev ? [C.facet.events, fill(C.facet.eventsLine, { count: num(ev.count), dropped: num(ev.dropped) })] : null,
      x.payloads ? [C.facet.payloads, html`${x.payloads.without ? partialMark(opsCopy.frame.states.partial.title) : ''} ${fill(C.facet.payloadsLine, { kept: num(x.payloads.kept), testimonies: num(x.payloads.testimonies) })}`] : null,
    ])
    : html`<p class="wb-muted">${f.evidence.state === 'unavailable' ? C.facet.unavailable : C.facet.nothingRetained}</p>`;
  const col = (/** @type {string} */ key, /** @type {string} */ ic, /** @type {string} */ title, /** @type {unknown} */ body, /** @type {string[]} */ names) => html`<div class="wb-rn-fd" data-facet="${key}"><p class="wb-rn-fd-k">${icon(ic, 'wb-i-xs')}${title}</p>${body}${readsLine(names)}</div>`;
  return html`<div class="wb-rn-fac3" role="group" aria-label="${C.facetsLabel}">
      ${col('store', 'database', C.facets.run, store, ['readRun'])}
      ${col('outcome', 'contract', C.facets.outcome, outcome, ['readRunOutput'])}
      ${col('evidence', 'ledger', C.facets.evidence, evidence, ['readRetainedRun', 'readRunEvents'])}
    </div>${run?.state === 'completed' ? html`<p class="wb-rn-note">${icon('info', 'wb-i-xs')}<span>${C.completedNote}</span></p>` : ''}`;
}

/* --------------------------------------------------------------------- summary */
/** The outcome through its published view, with its Data tab (RI12, W10). @param {any} x */
const outcomeOf = (x) => (x.outcome ? outcomeCard(x.outcome, { id: `run-${short(x.runId)}` }) : absence(x.facets?.outcome?.state === 'unavailable' ? 'unavailable' : 'none', { title: C.facet.noOutcome, text: C.data.outcomeNone }));

/** What the evidence cannot tell: said, never assumed away. @param {any} x */
function cannot(x) {
  const its = x.iterations ?? [];
  /** @type {unknown[]} */
  const items = [];
  if (x.payloads?.without) items.push(fillHtml(C.cannot.payloads, { without: num(x.payloads.without), testimonies: num(x.payloads.testimonies), from: x.payloads.from ? time(x.payloads.from) : '—', to: x.payloads.to ? time(x.payloads.to) : '—' }));
  if (its.length) items.push(fill(C.cannot.pairing, { count: num(its.length) }), C.cannot.reason);
  if (x.facets?.evidence?.state === 'ok') items.push(C.cannot.flight);
  if (x.truncated) items.push(C.cannot.truncated);
  return html`<ul class="wb-rn-cant">${items.map((t) => html`<li>${icon('gap', 'wb-i-sm')}<div>${t}</div></li>`)}</ul>`;
}

/** What was kept: the reply and the continuation, as answered. @param {any} x */
function keptItems(x) {
  const c = x.continuation;
  if (!x.reply && !c) return '';
  return html`<div class="wb-rn-kept">
    ${x.reply ? html`<div class="wb-rn-kept-i"><p class="wb-rn-fd-k">${icon('chat', 'wb-i-xs')}${C.keptItems.reply}</p><blockquote class="wb-rn-quote">${x.reply}</blockquote></div>` : ''}
    ${c ? html`<div class="wb-rn-kept-i"><p class="wb-rn-fd-k">${icon('resume', 'wb-i-xs')}${C.keptItems.continuation} <code>${c.contractId}</code></p>${facts([[C.keptItems.reason, word(c.reason)], c.nextObligation ? [C.keptItems.nextObligation, c.nextObligation] : null, [C.keptItems.resumeWith, html`<span class="wb-rn-inl"><code>${c.conversationId}</code>${copyButton(c.conversationId, C.keptItems.resumeWith)}</span>`]])}</div>` : ''}
  </div>`;
}

/** What the person can do: Continue from a kept continuation (RN3), Ask again, or no act. @param {any} x @param {any} d */
function acts(x, d) {
  const c = x.continuation;
  const K = C.continueCard;
  const o = x.origin ?? { kind: 'inspected' };
  /** @type {unknown[]} */
  const cards = [];
  if (c) {
    const rows = html`<div class="wb-plan-grid">
      <div class="wb-plan-block wb-span2"><p class="wb-plan-h">${K.what}</p>${x.facets?.run?.run?.capabilityId ? html`<p class="wb-plan-row">${icon('network', 'wb-i-sm')}<code>${x.facets.run.run.capabilityId}</code></p>` : ''}${c.nextObligation ? html`<p class="wb-plan-objective">${c.nextObligation}</p>` : ''}</div>
      <div class="wb-plan-block"><p class="wb-plan-h">${K.on}</p><p class="wb-plan-row">${icon('resume', 'wb-i-sm')}<span>${fillHtml(K.onValue, { id: html`<code>${c.conversationId}</code>` })}</span></p></div>
      <div class="wb-plan-block"><p class="wb-plan-h">${K.where}</p><p class="wb-plan-row">${icon('chat', 'wb-i-sm')}<span>${o.conversationId ? K.whereHome : K.whereNew}</span></p></div>
      <div class="wb-plan-block"><p class="wb-plan-h">${K.authority}</p><p class="wb-plan-row">${icon('shield', 'wb-i-sm')}<span>${K.authorityValue}</span></p></div>
      <div class="wb-plan-block"><p class="wb-plan-h">${K.as}</p><p class="wb-plan-row">${icon('lock', 'wb-i-sm')}<span>${K.asValue}</span></p></div>
      <div class="wb-plan-block"><p class="wb-plan-h">${K.effect}</p><p class="wb-plan-row">${icon('play', 'wb-i-sm')}<span>${K.effectValue}</span></p></div>
      <div class="wb-plan-block"><p class="wb-plan-h">${K.repeats}</p><p class="wb-plan-row">${icon('loop', 'wb-i-sm')}<span>${K.repeatsValue}</span></p></div>
    </div>`;
    const act = c.act === 'offered'
      ? post({ cls: 'wb-inline-form', action: paths.networkRun(x.runId), intent: 'continue', token: d.token, body: html`<button class="wb-btn wb-btn-accent wb-btn-sm" type="submit">${icon('resume', 'wb-i-sm')}${C.continueAct}</button>` })
      : html`<p class="wb-rn-waits">${icon(c.act === 'proposed' ? 'hourglass' : 'gap', 'wb-i-xs')}<span>${c.act === 'proposed' ? K.proposed : K.noObjective}</span></p>`;
    cards.push(html`<div class="wb-rn-act wb-rn-act-wide"><h3>${icon('resume', 'wb-i-sm')}${K.title}</h3><p>${K.text}</p>${rows}${act}</div>`);
  }
  if (o.conversationId || c) {
    cards.push(html`<div class="wb-rn-act"><h3>${icon('compose', 'wb-i-sm')}${C.askCard.title}</h3><p>${C.askCard.text}</p><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${o.conversationId ? paths.conversation(o.conversationId) : paths.home()}">${icon('chat', 'wb-i-sm')}${o.conversationId ? C.askCard.open : C.askCard.start}</a></div>`);
  }
  const body = cards.length ? html`<div class="wb-rn-acts">${cards}</div>` : absence('not-declared', { title: C.noAct.title, text: C.noAct.text });
  return sec(C.sections.acts, body, { icon: 'act', sub: C.sections.actsSub });
}

/** Where it stopped: the last turn, and the run store's end. @param {any} x */
function stopped(x) {
  const its = x.iterations ?? [];
  const run = x.facets?.run?.run;
  const last = its[its.length - 1];
  const c = x.continuation;
  if (!last) return '';
  return sec(C.sections.stopped, html`<div class="wb-rn-stop">
      <span class="wb-rn-stop-ico" aria-hidden="true">${icon('stop', 'wb-i-sm')}</span>
      <div class="wb-rn-stop-main">
        <p class="wb-rn-stop-t"><b>${fill(C.stopped.turn, { turn: last.turn, count: num(its.length) })}</b>${turnWords(last)}</p>
        ${run?.endedAt ? html`<p class="wb-rn-stop-m">${fillHtml(C.stopped.end, { time: time(run.endedAt), code: storeCode(run.exitCode) })} ${run.admittedAt ? fill(C.stopped.after, { seconds: seconds(/** @type {number} */ (exactSecondsBetween(run.admittedAt, run.endedAt))) }) : ''}</p>` : ''}
        ${c ? html`<p class="wb-rn-stop-m">${C.stopped.continuation} ${word(c.reason)}${c.nextObligation ? html` <span class="wb-rn-q">“${c.nextObligation}”</span>` : ''}</p>` : ''}
      </div></div>`, { icon: 'stop' });
}

/** What it did, counted: turns, nested invocations, events; the outcome's counts; each turn by its codes. @param {any} x */
function counted(x) {
  const its = x.iterations ?? [];
  const nested = (x.nested ?? []).reduce((/** @type {number} */ n, /** @type {any} */ v) => n + v.count, 0);
  /** @type {Map<string, {it: any, n: number}>} */
  const byKey = new Map();
  for (const it of its) {
    const k = keyOf(it);
    const e = byKey.get(k);
    if (e) e.n += 1; else byKey.set(k, { it, n: 1 });
  }
  return sec(C.sections.counted, html`<div class="wb-counts">${its.length ? tile(num(its.length), C.counted.turns) : ''}${x.nested ? tile(num(nested), C.counted.nested) : ''}${x.events ? tile(num(x.events.count), C.counted.events) : ''}</div>
    ${(x.counts ?? []).length ? html`<p class="wb-rn-sub">${C.counted.answered}</p><div class="wb-counts wb-rn-bycode">${x.counts.map((/** @type {any} */ c) => tile(num(c.count), html`<code>${c.name}</code>`))}</div>` : ''}
    ${byKey.size ? html`<p class="wb-rn-sub">${C.counted.byCode}</p><div class="wb-counts wb-rn-bycode">${[...byKey.values()].map(({ it, n }) => tile(num(n), it.codes.map((/** @type {Named} */ c) => wordText(c.word)).join(' · '), keyOf(it)))}</div>` : ''}`, { icon: 'calc', sub: C.sections.countedSub });
}

/** In order, repeats counted: the pattern over the turns' codes, then the outcome through its view. @param {any} x */
function order(x) {
  const its = x.iterations ?? [];
  const rows = runsOf(its);
  const rep = repetition(rows);
  const turnAt = (/** @type {number} */ i) => its[i]?.turn;
  const unitHtml = (/** @type {any[]} */ u) => u.map((r, i) => html`${i ? html`<span class="wb-rn-then">${C.repeat.then}</span>` : ''}${turnWords(its[r.first])}${r.n > 1 ? html`<span class="wb-rn-x">× ${r.n}</span>` : ''}`);
  const repeat = rep
    ? html`<div class="wb-rn-repeat">
        <span class="wb-rn-repeat-ico" aria-hidden="true">${icon('loop', 'wb-i-sm')}</span>
        <div class="wb-rn-repeat-main">
          <p><b>${fill(C.repeat.title, { size: rep.p, times: rep.reps, from: turnAt(rep.from.first), to: turnAt(rep.to.last) })}</b>${rep.same ? html`, ${C.repeat.same}` : ''}:</p>
          <p class="wb-rn-seq">${unitHtml(rep.unit)}</p>
          ${rep.tail.length ? html`<p>${fill(C.repeat.tail, { count: rep.tail.length, from: turnAt(rep.tail[0].first), to: turnAt(rep.tail[rep.tail.length - 1].last) })}</p>` : ''}
          <p class="wb-rn-fine">${C.repeat.fine}</p>
        </div></div>`
    : html`<p class="wb-rn-fine">${C.repeat.none}</p>`;
  return sec(C.sections.order, html`${repeat}${outcomeOf(x)}`, { icon: 'timeline' });
}

/** The failure as answered: every text of the outcome that spans lines, verbatim, bounded (27). @param {any} x */
function failure(x) {
  const V = C.verbatim;
  const list = x.verbatim ?? [];
  const cut = list.some((/** @type {any} */ v) => v.length > [...v.text].length);
  const body = list.length
    ? html`${list.map((/** @type {any} */ v) => html`<div class="wb-rn-verb"><p class="wb-rn-verb-h"><code>${v.pointer || '/'}</code>${v.beside.map((/** @type {any} */ b) => html`<span>${b.name} <code>${b.value}</code></span>`)}</p>
        <p class="wb-rn-verb-k"><code>${v.member}</code><span>${fill(V.chars, { count: num(v.length) })}</span></p><pre class="wb-rn-pre" tabindex="0" aria-label="${`${v.pointer}/${v.member}`}">${v.text}</pre></div>`)}
      <p class="wb-rn-note">${icon('info', 'wb-i-xs')}<span>${V.bound} ${cut ? fill(V.someCut, { max: num(longest(x)) }) : V.noneCut}</span></p>`
    : absence('none', { title: V.noneTitle, text: V.noneText });
  const empties = (x.emptyDigests ?? []).map((/** @type {string} */ p) => html`<p class="wb-rn-note">${icon('digest', 'wb-i-xs')}<span>${fillHtml(V.emptyDigest, { pointer: html`<code>${p}</code>` })}</span></p>`);
  return sec(C.sections.failure, html`${body}${empties}`, { icon: 'alert', sub: C.sections.failureSub });
}
/** The longest text shown verbatim: where a cut text was cut (policy/workbench runs.textMaxChars). @param {any} x */
const longest = (x) => Math.max(...(x.verbatim ?? []).map((/** @type {any} */ v) => [...v.text].length), 0);

/** The run's own cells, each counted, with its time and variants (RI13). @param {any} x */
function cellsOf(x) {
  /** @type {Map<string, {altitude?: string, n: number, s: number, kept: number, variants: Set<string>}>} */
  const cells = new Map();
  for (const s of (x.spans ?? []).filter((/** @type {any} */ s) => s.kind === 'cell')) {
    const c = cells.get(s.name) ?? { altitude: s.altitude, n: 0, s: 0, kept: 0, variants: new Set() };
    c.n += 1;
    c.s += /** @type {number} */ (exactSecondsBetween(s.from, s.to) ?? 0);
    if (s.payloadKept) c.kept += 1;
    if (s.variant) c.variants.add(s.variant);
    cells.set(s.name, c);
  }
  return cells;
}
/** @param {any} x */
function cellsTable(x) {
  const T = C.cellsTable;
  const cells = cellsOf(x);
  if (!cells.size) return '';
  return html`<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">${T.cell}</th><th scope="col">${T.altitude}</th><th scope="col" class="wb-n">${T.times}</th><th scope="col" class="wb-n">${T.took}</th><th scope="col">${T.variant}</th><th scope="col">${T.payload}</th></tr></thead>
    <tbody>${[...cells].map(([name, c]) => html`<tr><td><code>${name}</code></td><td>${c.altitude ?? ''}</td><td class="wb-n">${num(c.n)}</td><td class="wb-n">${seconds(c.s)}</td><td>${[...c.variants].map((v) => storeCode(v))}</td><td>${c.kept === c.n ? keptMark(T.kept) : c.kept ? partialMark(fill(T.some, { kept: num(c.kept), count: num(c.n) })) : notKept(T.notKept)}</td></tr>`)}</tbody></table></div>`;
}

/** A run whose evidence is incomplete (28): what each read says, since when, what would change it. @param {any} x */
function summaryPartial(x) {
  const P = C.partial;
  const run = x.facets?.run?.run;
  const ev = x.events;
  const s = x.stream;
  const retained = x.facets?.evidence?.retained ?? {};
  const item = (/** @type {string} */ ic, /** @type {unknown} */ what, /** @type {unknown} */ when, /** @type {string} */ note, /** @type {string} */ read) => html`<li><span class="wb-rn-ex-ico" aria-hidden="true">${icon(ic, 'wb-i-sm')}</span><div class="wb-rn-ex-main"><p>${what}</p>${when ? html`<p class="wb-rn-ex-when">${when}</p>` : ''}${note ? html`<p class="wb-rn-ex-note">${note}</p>` : ''}</div>${read ? readChip(read) : ''}</li>`;
  const exists = [
    run ? item('database', fillHtml(P.storeRow, { state: storeCode(run.state) }), run.startedAt ? time(run.startedAt) : '', '', 'readRun') : item('database', C.facet.noDocument, '', '', 'readRun'),
    s ? item('signal', fillHtml(P.followerRow, { kind: html`<code>${s.lastEvent?.kind ?? '—'}</code>` }), s.lastEvent ? time(s.lastEvent.at) : time(s.updatedAt), fill(P.followerCount, { count: num(s.eventsSeen), cursor: s.cursor ?? '—' }), '') : '',
    x.what ? item('chat', P.askedRow, run?.admittedAt ? time(run.admittedAt) : '', '', '') : '',
  ];
  const missing = [
    !run?.endedAt ? item('stop', P.endRow, '', '', 'readRun') : '',
    x.facets?.outcome?.state !== 'ok' ? item('contract', P.outputRow, '', P.outputNote, 'readRunOutput') : '',
    item('ledger', fill(P.eventsRow, { count: num(ev?.count ?? 0) }), '', ev?.count ? '' : P.eventsNote, 'readRunEvents'),
    x.facets?.evidence?.state === 'ok' ? item('digest', fillHtml(P.captureRow, { status: storeCode(x.facets.evidence.captureStatus ?? '—'), cursor: html`<code>${retained.latestCursor ?? '—'}</code>` }), '', '', 'readRetainedRun') : '',
  ];
  /** @type {[unknown, unknown][]} */
  const dis = [];
  if (s && retained.latestCursor !== undefined && s.eventsSeen !== retained.latestCursor) dis.push([fill(P.followerVs, { count: num(s.eventsSeen) }), fillHtml(P.retainedVs, { cursor: html`<code>${num(retained.latestCursor)}</code>` })]);
  if (run?.endedAt && x.facets?.evidence?.captureStatus && x.facets.evidence.captureStatus !== 'complete') dis.push([fillHtml(P.endedVs, { time: time(run.endedAt) }), fillHtml(P.captureVs, { status: storeCode(x.facets.evidence.captureStatus) })]);
  const disHtml = dis.length
    ? html`<ul class="wb-rn-vs">${dis.map(([a, b]) => html`<li><p>${a}</p><span class="wb-rn-vs-sep" aria-hidden="true">${icon('reconcile', 'wb-i-xs')}</span><p>${b}</p></li>`)}</ul><p class="wb-rn-fine">${P.fine}</p>`
    : html`<p class="wb-rn-fine">${P.agree}</p>`;
  const change = html`<div class="wb-rn-change"><p><b>${P.change}</b></p><p>${P.changeNow}</p><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.networkRun(x.runId)}">${icon('refresh', 'wb-i-sm')}${C.checkNow}</a></div>`;
  return html`${sec(C.sections.facets, facetsDetail(x), { icon: 'layers', sub: C.sections.facetsSub })}
    ${sec(C.sections.exists, html`<ul class="wb-rn-ex">${exists}</ul>`, { icon: 'eye' })}
    ${sec(C.sections.missing, html`<ul class="wb-rn-ex wb-rn-ex-miss">${missing}</ul>`, { icon: 'gap' })}
    ${sec(C.sections.disagree, disHtml, { icon: 'reconcile', sub: C.sections.disagreeSub })}
    ${sec(C.sections.change, change, { icon: 'hourglass' })}`;
}

/** @param {any} x @param {any} d */
function summary(x, d) {
  if (x.state === 'partial' || (x.state === 'unavailable' && !x.kept)) return summaryPartial(x);
  const its = x.iterations ?? [];
  const lede = x.origin?.kind === 'inspected' ? html`<p class="wb-rn-lede">${C.inspectedLede}</p>` : '';
  if (its.length) {
    return html`${lede}${stopped(x)}
      ${sec(C.sections.facets, facetsDetail(x), { icon: 'layers', sub: C.sections.facetsSub })}
      ${counted(x)}
      ${order(x)}
      ${sec(C.sections.cannot, cannot(x), { icon: 'gap' })}
      ${keptItems(x) ? sec(C.sections.kept, keptItems(x), { icon: 'ledger' }) : ''}
      ${acts(x, d)}`;
  }
  const cells = cellsTable(x);
  return html`${lede}
    ${sec(C.sections.facets, facetsDetail(x), { icon: 'layers', sub: C.sections.facetsSub })}
    ${sec(C.sections.outcome, outcomeOf(x), { icon: 'contract', sub: C.sections.outcomeSub })}
    ${(x.verbatim ?? []).length || x.facets.outcome.status?.tone === 'negative' ? failure(x) : ''}
    ${cells ? sec(C.sections.cells, cells, { icon: 'cube', sub: C.sections.cellsSub }) : ''}
    ${sec(C.sections.cannot, cannot(x), { icon: 'gap' })}
    ${keptItems(x) ? sec(C.sections.kept, keptItems(x), { icon: 'ledger' }) : ''}
    ${acts(x, d)}`;
}

/* ------------------------------------------------------------------- turns tab */
/** @param {any} x */
function turnsTab(x) {
  const T = C.turns;
  const its = x.iterations ?? [];
  const nestedTable = (x.nested ?? []).length
    ? sec(T.nested, html`<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">${T.capability}</th><th scope="col" class="wb-n">${T.invocations}</th></tr></thead><tbody>${x.nested.map((/** @type {any} */ n) => html`<tr><td><code>${n.capabilityId}</code></td><td class="wb-n">${num(n.count)}</td></tr>`)}</tbody></table></div>`, { icon: 'cube', sub: T.nestedSub })
    : '';
  if (!its.length) {
    const cells = cellsTable(x);
    return html`${absence('none', { title: T.noneTitle, text: T.noneText })}${cells ? sec(C.sections.cells, cells, { icon: 'cube', sub: C.sections.cellsSub }) : ''}${nestedTable}`;
  }
  const rows = runsOf(its);
  const distinct = new Set(its.map(keyOf)).size;
  const turnRow = (/** @type {any} */ it) => html`<div class="wb-rn-tr wb-rn-tr-2"><span class="wb-rn-tc wb-rn-tc-n" data-k="${T.turn}"><b>${it.turn}</b></span><span class="wb-rn-tc wb-rn-tc-d" data-k="${T.codes}">${turnWords(it)}</span></div>`;
  const list = html`<div class="wb-rn-turns">
      <div class="wb-rn-thead wb-rn-tr-2" aria-hidden="true"><span>${T.turn}</span><span>${T.codes}</span></div>
      <ol class="wb-rn-tl" aria-label="${T.list}">${rows.map((r) => {
        const g = its.slice(r.first, r.last + 1);
        if (g.length === 1) return html`<li>${turnRow(g[0])}</li>`;
        return html`<li><details class="wb-rn-tg"><summary class="wb-rn-tr wb-rn-tr-g wb-rn-tr-2"><span class="wb-rn-tc wb-rn-tc-n">${icon('chev-right', 'wb-i-xs wb-rn-chev')}<b>${g[0].turn}–${g[g.length - 1].turn}</b></span><span class="wb-rn-tc wb-rn-tc-d">${turnWords(g[0])}<span class="wb-rn-x" title="${fill(T.grouped, { count: g.length })}">${fill(T.times, { count: g.length })}</span></span></summary><div class="wb-rn-tsub">${g.map(turnRow)}</div></details></li>`;
      })}</ol>
    </div>
    <p class="wb-rn-fine">${fill(T.fine, { turns: num(its.length), rows: num(rows.length) })}</p>`;
  return html`${sec(T.counted, html`<div class="wb-counts">${tile(num(its.length), T.turns)}${tile(num(rows.length), T.rows)}${tile(num(distinct), T.distinct)}</div>`, { icon: 'calc', sub: T.countedSub })}
    ${sec(T.list, list, { icon: 'loop', sub: T.listSub })}
    ${nestedTable}`;
}

/* ---------------------------------------------------------------- evidence tab */
/** @param {any} x */
function ledgerRows(x) {
  const L = C.ledger;
  const f = x.facets;
  const run = f.run.run;
  const ev = x.events;
  const ret = f.evidence.retained ?? {};
  const readState = (/** @type {string} */ n) => (x.reads ?? []).find((/** @type {any} */ r) => r.read === n)?.state;
  /** @type {{what: string, reads: string[], state: string, value: unknown, facts?: Array<[string, unknown] | null>, extra?: unknown, note?: string}[]} */
  const rows = [];
  rows.push({
    what: L.store, reads: ['readRun'], state: f.run.state === 'unavailable' ? 'unavailable' : run ? 'as-read' : 'none', value: run ? storeCode(run.state) : f.run.state === 'unavailable' ? C.facet.unavailable : C.facet.noDocument,
    facts: run ? [
      [C.facet.exitCode, run.exitCode === undefined || run.exitCode === null ? muted(C.facet.noExit) : storeCode(run.exitCode)],
      run.admittedAt ? [L.admitted, time(run.admittedAt)] : null,
      run.startedAt ? [L.started, time(run.startedAt)] : null,
      [L.ended, run.endedAt ? html`${time(run.endedAt)} ${muted(after(run.admittedAt, run.endedAt))}` : muted(C.facet.noExit)],
      run.partial !== undefined ? [L.partialRun, run.partial ? L.yes : L.no] : null,
    ] : [],
    note: run?.state === 'completed' ? C.completedNote : '',
  });
  const cap = f.evidence.captureStatus;
  rows.push({
    what: L.capture, reads: ['readRetainedRun'], state: f.evidence.state === 'unavailable' ? 'unavailable' : f.evidence.state !== 'ok' ? 'none' : cap === 'complete' && f.evidence.traceComplete ? 'kept' : 'partial',
    value: cap ? storeCode(cap) : f.evidence.state === 'unavailable' ? C.facet.unavailable : C.facet.nothingRetained,
    facts: f.evidence.state === 'ok' ? [
      [C.facet.trace, f.evidence.traceComplete ? C.facet.traceComplete : C.facet.traceIncomplete],
      ret.latestCursor !== undefined ? [L.latestCursor, html`<code>${num(ret.latestCursor)}</code>`] : null,
      ret.materialDigest ? [L.materialDigest, html`<code title="${ret.materialDigest}">${shortDigest(ret.materialDigest)}</code>`] : null,
    ] : [],
  });
  if (ev) {
    rows.push({
      what: L.events, reads: ['readRunEvents'], state: ev.count ? (ev.dropped ? 'partial' : x.kept ? 'kept' : 'as-read') : 'none', value: `${num(ev.count)} ${C.counted.events}`,
      facts: [
        ev.firstCursor !== undefined ? [L.cursors, fill(L.cursorsLine, { first: num(ev.firstCursor), last: num(ev.lastCursor) })] : null,
        [L.dropped, num(ev.dropped)],
        ev.captureRecords !== undefined ? [L.captureRecords, num(ev.captureRecords)] : null,
      ],
      extra: ev.kinds.length ? html`<details class="wb-rn-kinds"><summary>${fill(L.kinds, { count: num(ev.kinds.length) })}</summary><div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">${L.kind}</th><th scope="col" class="wb-n">${L.count}</th></tr></thead><tbody>${ev.kinds.map((/** @type {any} */ k) => html`<tr><td><code>${k.kind}</code></td><td class="wb-n">${num(k.count)}</td></tr>`)}</tbody></table></div>${ev.otherKinds ? html`<p class="wb-rn-fine">${fill(L.otherKinds, { count: num(ev.otherKinds) })}</p>` : ''}</details>` : '',
      note: ev.count ? '' : C.partial.eventsNote,
    });
  } else if (readState('readRunEvents') === 'unavailable') rows.push({ what: L.events, reads: ['readRunEvents'], state: 'unavailable', value: C.facet.unavailable });
  if (x.payloads) {
    const p = x.payloads;
    rows.push({
      what: L.payloads, reads: ['readRunEvents'], state: p.without ? 'partial' : 'kept', value: fill(C.facet.payloadsLine, { kept: num(p.kept), testimonies: num(p.testimonies) }),
      facts: [p.from ? [L.keptFrom, fillHtml(L.keptSpan, { from: time(p.from), to: time(p.to) })] : null, [L.without, fill(L.withoutLine, { count: num(p.without) })]],
    });
  }
  if (f.evidence.state === 'ok' && ret.graph) rows.push({ what: L.graph, reads: ['readRetainedRun'], state: ret.graph === 'kept' ? 'kept' : 'none', value: ret.graph === 'kept' ? L.stateWords.kept : L.stateWords.none, note: ret.graph === 'none' ? L.graphNone : '' });
  rows.push({
    what: L.output, reads: ['readRunOutput'], state: f.outcome.state === 'ok' ? (x.kept ? 'kept' : 'as-read') : f.outcome.state === 'unavailable' ? 'unavailable' : 'none',
    value: f.outcome.contractId ? html`<code>${f.outcome.contractId}</code>` : f.outcome.state === 'unavailable' ? C.facet.unavailable : C.facet.noOutcome,
    facts: [f.outcome.status ? [C.facet.state, word(f.outcome.status)] : null],
    extra: x.outcome ? html`<p class="wb-rn-fine"><a href="${paths.withQuery(paths.networkRun(x.runId), { tab: 'data' })}">${L.asData}</a></p>` : '',
  });
  if (x.continuation) {
    const c = x.continuation;
    rows.push({ what: L.continuation, reads: ['readRunOutput'], state: 'kept', value: html`<code>${c.contractId}</code>`, facts: [[C.keptItems.reason, word(c.reason)], c.nextObligation ? [C.keptItems.nextObligation, c.nextObligation] : null, [C.keptItems.resumeWith, html`<code>${c.conversationId}</code>`]] });
  }
  if (f.evidence.state === 'ok') rows.push({ what: L.flight, reads: ['readRetainedRun'], state: 'none', value: L.stateWords.none, note: L.flightNone });
  if (ret.trust) rows.push({ what: L.trust, reads: ['readRetainedRun'], state: 'as-read', value: storeCode(ret.trust) });
  if (x.stream) {
    const s = x.stream;
    rows.push({ what: L.follower, reads: [], state: 'as-read', value: fill(C.partial.followerCount, { count: num(s.eventsSeen), cursor: s.cursor ?? '—' }), facts: [s.lastEvent ? [C.ledger.kind, html`<code>${s.lastEvent.kind}</code> · ${time(s.lastEvent.at)}`] : null] });
  }
  rows.push({
    what: L.reads, reads: (x.reads ?? []).filter((/** @type {any} */ r) => r.state !== 'not-read').map((/** @type {any} */ r) => r.read), state: 'as-read',
    value: x.readAt ? fillHtml(L.readBy, { name: opsCopy.frame.you, time: time(x.readAt) }) : muted(C.facet.notReported),
    facts: (x.reads ?? []).map((/** @type {any} */ r) => [r.read, r.cause ? html`${C.readStates[r.state]}. ${C.readCauses[r.cause]}` : C.readStates[r.state]]),
    note: L.readsNote,
  });
  return rows;
}
/** A ledger state's mark: kept and partial are the account's own; the rest the frame's (6.4). @param {string} state */
const ledgerMark = (state) => (state === 'kept' ? keptMark(C.ledger.stateWords.kept) : state === 'partial' ? partialMark(C.ledger.stateWords.partial) : stateMark(state));
/** @param {any} x */
function evidenceTab(x) {
  const L = C.ledger;
  const rows = ledgerRows(x);
  const order = ['kept', 'partial', 'as-read', 'none', 'unavailable'];
  /** @type {Map<string, number>} */
  const by = new Map();
  rows.forEach((r) => by.set(r.state, (by.get(r.state) ?? 0) + 1));
  const counts = html`<div class="wb-counts">${tile(num(rows.length), L.pieces)}${order.filter((s) => by.has(s)).map((s) => tile(num(/** @type {number} */ (by.get(s))), L.stateWords[s]))}</div>`;
  const items = rows.map((r) => html`<li class="wb-rn-lg" data-state="${r.state}">
      <div class="wb-rn-lg-mk">${ledgerMark(r.state)}</div>
      <div class="wb-rn-lg-main">
        <div class="wb-rn-lg-h"><h3>${r.what}</h3><span class="wb-rn-lg-v">${r.value}</span></div>
        ${facts(r.facts ?? [])}${r.extra ?? ''}${r.note ? html`<p class="wb-rn-lg-note">${r.note}</p>` : ''}${readsLine(r.reads)}
      </div></li>`);
  return html`${sec(L.counted, counts, { icon: 'calc', sub: L.countedSub })}${sec(L.title, html`<ol class="wb-rn-ledger">${items}</ol>`, { icon: 'ledger', sub: L.titleSub })}`;
}

/* ------------------------------------------------------------------ timing tab */
const clamp = (/** @type {number} */ n, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, n));
const posOf = (/** @type {number} */ start, /** @type {number} */ total) => clamp(Math.round((start / total) * STEPS), 0, STEPS - 1);
const lenOf = (/** @type {number} */ length, /** @type {number} */ total, /** @type {number} */ pos) => clamp(Math.round((length / total) * STEPS), 1, STEPS - pos);
/** @param {any} x */
function timingTab(x) {
  const T = C.timing;
  const run = x.facets?.run?.run;
  if (!run?.endedAt || !run.admittedAt) {
    const s = x.stream;
    const rowsList = [
      run?.admittedAt ? [T.admitted, time(run.admittedAt), '+0.0s'] : null,
      s?.lastEvent && run?.admittedAt ? [T.lastSeen, time(s.lastEvent.at), after(run.admittedAt, s.lastEvent.at)] : null,
      x.readAt ? [T.thisRead, time(x.readAt), run?.admittedAt ? after(run.admittedAt, x.readAt) : ''] : null,
    ].filter(Boolean);
    return html`${absence('uncertain', { title: T.unendedTitle, text: T.unendedText })}
      ${sec(T.hasTime, html`<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">${T.what}</th><th scope="col">${T.at}</th><th scope="col" class="wb-n">${T.afterAdmission}</th></tr></thead><tbody>${rowsList.map((r) => html`<tr><td>${/** @type {any[]} */ (r)[0]}</td><td>${/** @type {any[]} */ (r)[1]}</td><td class="wb-n">${/** @type {any[]} */ (r)[2]}</td></tr>`)}</tbody></table></div>`, { icon: 'clock' })}`;
  }
  const total = /** @type {number} */ (exactSecondsBetween(run.admittedAt, run.endedAt)) || 0.001;
  const t0 = Date.parse(run.admittedAt);
  const top = html`<div class="wb-t3-top"><b>${seconds(total)}</b><span>${T.total}</span></div>`;
  const spans = (x.spans ?? []).map((/** @type {any} */ s) => ({ ...s, a: Math.max(0, (Date.parse(s.from) - t0) / 1000), b: Math.max(0, (Date.parse(s.to) - t0) / 1000) })).filter((/** @type {any} */ s) => s.a <= total);
  if (!spans.length) return html`${sec(T.where, html`<div class="wb-t3">${top}</div><p class="wb-rn-fine">${T.noSpans}</p>`, { icon: 'stopwatch', sub: T.whereSub })}`;
  const first = Math.min(...spans.map((/** @type {any} */ s) => s.a));
  const last = Math.min(total, Math.max(...spans.map((/** @type {any} */ s) => s.b)));
  const parts = [first, Math.max(0, last - first), Math.max(0, total - last)];
  const sum = parts.reduce((n, p) => n + p, 0) || 1;
  const cls = ['wb-rn-seg-q', 'wb-t3-a', 'wb-rn-seg-q'];
  const names = [T.before, T.inside, T.after];
  const t3 = html`<div class="wb-t3">${top}<div class="wb-t3-bar" aria-hidden="true">${parts.map((p, i) => (p > 0 ? html`<i class="${cx(cls[i], `wb-len-${lenOf(p, sum, 0)}`)}"></i>` : ''))}</div>
    <div class="wb-t3-legend">${parts.map((p, i) => html`<div><i class="${cls[i]}" aria-hidden="true"></i><b>${seconds(p)}</b><span>${names[i]}</span></div>`)}</div></div>`;
  // Consecutive spans of the same name are one bar, counted (RI13).
  /** @type {{name: string, kind: string, a: number, b: number, n: number}[]} */
  const groups = [];
  for (const s of spans) {
    const g = groups[groups.length - 1];
    if (g && g.name === s.name) { g.b = Math.max(g.b, s.b); g.n += 1; } else groups.push({ name: s.name, kind: s.kind, a: s.a, b: s.b, n: 1 });
  }
  const ticks = [0, total / 3, (2 * total) / 3, total];
  const wf = html`<div class="wb-wf wb-rn-wf" role="table" aria-label="${T.steps}">${groups.map((g) => {
    const p = posOf(g.a, total);
    const label = `${g.name}${g.n > 1 ? ` × ${g.n}` : ''}`;
    return html`<div class="${cx('wb-wf-row', g.kind === 'execution' && 'is-pick')}" role="row"><span class="wb-wf-name" role="cell" title="${label}">${g.kind === 'execution' ? icon('cube', 'wb-i-xs') : ''}<span>${label}</span></span><span class="wb-wf-track" role="cell"><i class="${cx(`wb-pos-${p}`, `wb-len-${lenOf(g.b - g.a, total, p)}`)}" aria-hidden="true"></i><span class="visually-hidden">${fill(T.startsAt, { time: seconds(g.a) })}</span></span><span class="wb-wf-dur" role="cell">${seconds(g.b - g.a)}</span></div>`;
  })}<div class="wb-wf-axis" aria-hidden="true"><span></span><div>${ticks.map((n) => html`<span>${seconds(n)}</span>`)}</div><span></span></div></div>`;
  return html`${sec(T.where, t3, { icon: 'stopwatch', sub: T.whereSub })}
    ${sec(T.steps, html`${wf}<p class="wb-rn-fine">${T.stepsFine}</p>`, { icon: 'timeline', sub: T.stepsSub })}
    ${sec(T.notIn, html`<ul class="wb-rn-cant"><li>${icon('gap', 'wb-i-sm')}<div>${T.notInText}</div></li></ul>`, { icon: 'gap' })}`;
}

/* -------------------------------------------------------------------- data tab */
/** @param {any} x */
function dataTab(x) {
  const D = C.data;
  const outcome = x.outcome && x.outcome.kind !== 'prose'
    ? html`<div class="wb-card"><div class="wb-card-b">${dataPanel(x.outcome.data, true)}</div></div>`
    : absence(x.facets?.outcome?.state === 'unavailable' ? 'unavailable' : 'none', { title: C.facet.noOutcome, text: D.outcomeNone });
  const account = x.kept
    ? (() => {
      const { facets, events, payloads, codes, counts, nested, iterations, spans, truncated } = x;
      const doc = {
        run: facets.run.run, retained: facets.evidence.retained, events, payloads,
        outcome: { contractId: facets.outcome.contractId, codes: (codes ?? []).map((/** @type {Named} */ c) => ({ name: c.name, code: c.word.code })), counts },
        nested, iterations: (iterations ?? []).map((/** @type {any} */ it) => ({ turn: it.turn, codes: it.codes.map((/** @type {Named} */ c) => ({ name: c.name, code: c.word.code })) })), spans, ...(truncated ? { truncated } : {}),
      };
      return html`<div class="wb-card"><div class="wb-card-h"><h3>${icon('braces', 'wb-i-sm')}${D.account}</h3>${keptMark(C.evidenceKept)}</div><div class="wb-card-b"><p class="wb-rn-fine">${D.accountCaption}</p>${dataPanel(JSON.stringify(doc, null, 2), true)}</div></div>`;
    })()
    : absence('partial', { title: C.evidenceNotKept, text: D.notKept });
  return html`${sec(D.outcome, outcome, { icon: 'contract' })}${sec(D.account, account, { icon: 'braces' })}`;
}

/** @param {any} d workbench/operations-view#/$defs/run */
export function runBody(d) {
  const x = d.run;
  const tabs = /** @type {string[]} */ (Object.keys(C.tabs)).map((key) => ({ key, label: C.tabs[key], href: key === 'summary' ? paths.networkRun(x.runId) : paths.withQuery(paths.networkRun(x.runId), { tab: key }), selected: key === x.tab }));
  if (!x.facets) {
    // The Orchestration tab says its own state (docs/compose-orchestration-plan.md 7.4); every other tab the frame's.
    const unread = x.tab === 'orchestration' ? orchestrationTab(x, d) : absence(x.state);
    return html`<section class="wb-stack wb-rn" aria-label="${C.run}">${head(x, d)}${sectionTabs(C.tabsLabel, tabs)}${unread}</section>`;
  }
  const body = x.tab === 'turns' ? turnsTab(x) : x.tab === 'evidence' ? evidenceTab(x) : x.tab === 'timing' ? timingTab(x) : x.tab === 'data' ? dataTab(x) : x.tab === 'orchestration' ? orchestrationTab(x, d) : summary(x, d);
  return html`<section class="wb-stack wb-rn" aria-label="${C.run}">
    ${head(x, d)}
    ${sectionTabs(C.tabsLabel, tabs)}
    ${banner(x)}
    <div class="wb-rn-body" role="tabpanel" aria-label="${C.tabs[x.tab]}">${body}</div>
  </section>`;
}

/** A turn that continues a kept continuation (RN3): it names the run it continues. @param {{runId: string} | undefined} c */
export function continuesChip(c) {
  if (!c) return '';
  return html`<a class="wb-mchip" href="${paths.networkRun(c.runId)}">${icon('resume', 'wb-i-xs')}${C.continues}</a>`;
}

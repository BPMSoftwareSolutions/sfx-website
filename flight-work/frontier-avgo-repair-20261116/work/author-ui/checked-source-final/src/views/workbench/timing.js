// @ts-check
/**
 * The review panel's Timing tab (docs/gcp-integration-plan.md 6.7, J4; screen 8): why it took that long, from the
 * run's retained evidence (view review.timing). The total from admission to the answer that showed completion; the
 * three situations (before the renderer began, inside it, after the page was ready); the step waterfall in seconds
 * after admission, a step that made a provider call marked; and each provider attempt with its release, workload,
 * sizes, time and its trace and span ids to copy. The workbench links nothing outside itself.
 *
 * Bars are placed with a bounded set of utility classes (wb-pos-0..49, wb-len-1..50: 2% steps), never an inline
 * style (the CSP forbids 'unsafe-inline'). Every number is the evidence's; nothing is estimated (WD3).
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill } from './copy.js';
import { icon } from './icons.js';
import { seconds, bytes, shortDigest } from './format.js';
import { copyButton } from './outcome.js';
import { panelNote } from './basis.js';

/** The bar grid: 50 steps of 2%. */
const STEPS = 50;
/** @param {number} n @param {number} lo @param {number} hi */
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
/** Where a bar starts, in grid steps. @param {number} start @param {number} total */
const posOf = (start, total) => clamp(Math.round((start / total) * STEPS), 0, STEPS - 1);
/** How long a bar is, in grid steps: at least one, never past the end. @param {number} length @param {number} total @param {number} pos */
const lenOf = (length, total, pos) => clamp(Math.round((length / total) * STEPS), 1, STEPS - pos);

/** The three situations' look, in their order (journey evidence timing situations). */
const SITUATION = /** @type {Record<string, string>} */ ({ before: 'wb-t3-a', inside: 'wb-t3-b', after: 'wb-t3-c' });

/** The total and the three situations. @param {any} t view review.timing */
function summary(t) {
  /** @type {string[]} */
  const keys = Object.keys(ui.timing.situations).filter((k) => typeof t.situations?.[k] === 'number');
  const sum = keys.reduce((n, k) => n + t.situations[k], 0);
  if (t.totalSeconds === undefined && !keys.length) return '';
  return html`<div class="wb-t3">
    ${t.totalSeconds !== undefined ? html`<div class="wb-t3-top"><b>${seconds(t.totalSeconds)}</b><span>${ui.timing.total}</span></div>` : ''}
    ${keys.length && sum > 0
      ? html`<div class="wb-t3-bar" aria-hidden="true">${keys.map((k) => html`<i class="${cx(SITUATION[k], `wb-len-${lenOf(t.situations[k], sum, 0)}`)}"></i>`)}</div>`
      : ''}
    ${keys.length ? html`<div class="wb-t3-legend">${keys.map((k) => html`<div><i class="${SITUATION[k]}" aria-hidden="true"></i><b>${seconds(t.situations[k])}</b><span>${ui.timing.situations[k]}</span></div>`)}</div>` : ''}
  </div>`;
}

/** The step waterfall: each step's bar at its seconds after admission. @param {any} t */
function waterfall(t) {
  if (!t.steps.length) return panelNote('quiet', 'info', ui.timing.noSteps);
  const total = Math.max(t.totalSeconds ?? 0, ...t.steps.map((/** @type {any} */ s) => s.startSeconds + s.seconds), 0.001);
  const providerCalls = new Set(t.attempts.map((/** @type {any} */ a) => a.capability).filter(Boolean));
  const ticks = [0, total / 3, (2 * total) / 3, total];
  return html`<div class="wb-wf" role="table" aria-label="${ui.timing.steps}">
    ${t.steps.map((/** @type {any} */ s) => {
      const pos = posOf(s.startSeconds, total);
      const pick = s.capability && providerCalls.has(s.capability);
      return html`<div class="${cx('wb-wf-row', pick && 'is-pick')}" role="row">
        <span class="wb-wf-name" role="cell">${pick ? icon('cube', 'wb-i-xs') : ''}<span>${s.label}</span></span>
        <span class="wb-wf-track" role="cell"><i class="${cx(`wb-pos-${pos}`, `wb-len-${lenOf(s.seconds, total, pos)}`)}" aria-hidden="true"></i><span class="visually-hidden">${fill(ui.timing.startsAt, { time: seconds(s.startSeconds) })}</span></span>
        <span class="wb-wf-dur" role="cell">${seconds(s.seconds)}</span>
      </div>`;
    })}
    <div class="wb-wf-axis" aria-hidden="true"><span></span><div>${ticks.map((n) => html`<span>${seconds(n)}</span>`)}</div><span></span></div>
  </div>`;
}

/** One provider attempt, as the evidence named it (journey attempt). @param {any} a @param {number} i */
function attempt(a, i) {
  const f = ui.timing.fields;
  /** @type {[string, unknown][]} */
  const rows = [
    [f.release, a.release ? html`<code title="${a.release}">${shortDigest(a.release)}</code>${copyButton(a.release, f.release)}` : null],
    [f.workload, a.workload ?? null],
    [f.request, a.requestBytes !== undefined ? bytes(a.requestBytes) : null],
    [f.answer, a.answerBytes !== undefined ? bytes(a.answerBytes) : null],
    [f.seconds, a.seconds !== undefined ? seconds(a.seconds) : null],
    [f.trace, a.trace ? html`<code>${a.trace}</code>${copyButton(a.trace, f.trace)}` : null],
    [f.span, a.span ? html`<code>${a.span}</code>${copyButton(a.span, f.span)}` : null],
  ];
  const shown = rows.filter(([, v]) => v !== null);
  return html`<div class="wb-attempt">
    <div class="wb-at-head"><span class="wb-run-ico" aria-hidden="true">${icon('cube', 'wb-i-sm')}</span><b>${fill(ui.timing.attempt, { n: i + 1 })}</b>${a.capability ? html`<code>${a.capability}</code>` : ''}${a.seconds !== undefined ? html`<span class="wb-tag wb-tag-orchid">${fill(ui.timing.answered, { time: seconds(a.seconds) })}</span>` : ''}</div>
    ${shown.length ? html`<dl class="wb-at-grid">${shown.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : ''}
    ${a.trace || a.span ? html`<div class="wb-at-foot">${icon('info', 'wb-i-xs')}<span>${ui.timing.linksNothing}</span></div>` : ''}
  </div>`;
}

/** The Timing tab's body. @param {any} r view review */
export function timingTab(r) {
  const t = r.timing;
  if (t.state !== 'ok') {
    return html`<section class="wb-rd-sec" aria-labelledby="wb-timing-h"><div class="wb-rd-h"><h3 id="wb-timing-h">${ui.timing.title}</h3><span>${ui.timing.sub}</span></div>${panelNote('quiet', 'info', ui.timing.state[t.state] ?? t.state)}</section>`;
  }
  return html`<section class="wb-rd-sec" aria-labelledby="wb-timing-h"><div class="wb-rd-h"><h3 id="wb-timing-h">${ui.timing.title}</h3><span>${ui.timing.sub}</span></div>${summary(t)}</section>
    <section class="wb-rd-sec" aria-labelledby="wb-steps-h"><div class="wb-rd-h"><h3 id="wb-steps-h">${ui.timing.steps}</h3><span>${ui.timing.stepsSub}</span></div>${waterfall(t)}</section>
    <section class="wb-rd-sec" aria-labelledby="wb-attempts-h"><div class="wb-rd-h"><h3 id="wb-attempts-h">${ui.timing.attempts}</h3></div>${t.attempts.length ? t.attempts.map(attempt) : panelNote('quiet', 'info', ui.timing.noAttempts)}</section>`;
}

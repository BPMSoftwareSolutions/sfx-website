// @ts-check
/**
 * A run's progress as the website followed it (docs/gcp-integration-plan.md 6.5, J2; screens 3, 4 and 10): how
 * the run's events are being followed (following, reconnecting, unavailable, ended), the steps with the state the
 * events gave each one, what the run kept so far, and when the events name no step, what they did say: how many
 * were seen and the last one's kind and time (6.5 rule 7). Step labels and messages are the run's and the
 * declaration's (view turn.progress; X1); nothing is inferred from time: no percentage, no estimate (WD3). The run's
 * own state ("reconciling", say) is the estate's word, shown where the run card shows it (W4).
 *
 * The running card these render into is swapped in by public/js/workbench.js as the server rendered it whenever the
 * state answer's progress revision or observation changes (GD9): this module is that card's one renderer.
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, seconds, exactSecondsBetween, shortDigest } from './format.js';
import { counted } from './services.js';

/** Each step state's look (journey stepState): its class and what its node shows. */
const STEP = /** @type {Record<string, {cls: string, node: string | null}>} */ ({
  pending: { cls: 'is-next', node: null },
  running: { cls: 'is-now', node: null },
  done: { cls: 'is-done', node: 'check' },
  failed: { cls: 'is-fail', node: 'x' },
  unknown: { cls: 'is-unknown', node: null },
});

/** States whose words show beside the step, not only to a screen reader: the ones a glance could misread. */
const SAID = new Set(['failed', 'unknown']);

/** @param {any} step @param {number} i */
function stepView(step, i) {
  const look = STEP[step.state] ?? STEP.unknown;
  const took = exactSecondsBetween(step.startedAt, step.endedAt);
  const words = ui.progress.stepState[step.state] ?? step.state;
  return html`<li class="${cx('wb-rs', look.cls)}">
    <span class="wb-rs-node" aria-hidden="true">${look.node ? icon(look.node, 'wb-i-xs') : step.state === 'unknown' ? '?' : String(i + 1)}</span>
    <div class="wb-rs-main">
      <span class="wb-rs-t">${step.label}</span>
      ${step.capability && step.capability !== step.label ? html`<span class="wb-rs-cap">${step.capability}</span>` : ''}
      ${step.message ? html`<span class="wb-rs-sub">${step.message}</span>` : ''}
      ${SAID.has(step.state) ? html`<span class="wb-rs-state">${words}</span>` : html`<span class="visually-hidden">${words}</span>`}
    </div>
    <span class="wb-rs-time">${took !== null ? seconds(took) : step.startedAt ? time(step.startedAt) : ''}</span>
  </li>`;
}

/** The steps, in the order the run's events (or its declaration) gave them. @param {any[]} steps */
export const routeList = (steps) => html`<ol class="wb-route" aria-label="${ui.progress.steps}">${steps.map(stepView)}</ol>`;

/** What the run kept so far: each digest an event named, labeled by the event's kind (6.5 rule 5). @param {any[]} kept @param {string} title */
export function keptList(kept, title) {
  return html`<div class="wb-kept"><span class="wb-eyebrow">${title}</span>${kept.map(
    (k) => html`<div class="wb-kept-row">${icon('check-circle', 'wb-i-xs')}<span>${k.label}</span><code title="${k.digest}">${shortDigest(k.digest)}</code><span class="wb-muted">${time(k.at)}</span></div>`
  )}</div>`;
}

/** A snapshot a bound cut short says so (X4). */
export const truncatedNote = () => html`<p class="wb-trunc">${icon('alert', 'wb-i-xs')}<span>${ui.progress.truncated}</span></p>`;

/** How the website is following the run (journey observation). @param {any} p a view turn.progress */
export function observationLine(p) {
  const title = ui.progress.observation[p.observation] ?? p.observation;
  const text = ui.progress.observationText[p.observation] ?? '';
  const last = p.lastEvent?.at ?? p.updatedAt;
  if (p.observation === 'following') {
    return html`<div class="wb-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><b>${title}</b>${last ? html`<span>${fillHtml(ui.progress.lastEvent, { time: time(last) })}</span>` : ''}<span>${text}</span></div>`;
  }
  const reconnecting = p.observation === 'reconnecting';
  return html`<div class="${cx('wb-reconnect', !reconnecting && 'wb-reconnect-quiet')}">${icon(reconnecting ? 'signal-off' : 'info', 'wb-i-sm')}<div><p><b>${title}</b>${reconnecting ? html` <span class="wb-spin-sm" aria-hidden="true"></span>` : ''}</p><p>${text}</p></div></div>`;
}

/** When the events name no step: what they did say (6.5 rule 7). @param {any} p */
function eventsSeen(p) {
  if (!p.eventsSeen) return html`<p class="wb-events"><span>${icon('clock', 'wb-i-xs')}${ui.progress.noEvents}</span></p>`;
  return html`<p class="wb-events"><span>${icon('waterfall', 'wb-i-xs')}${counted(p.eventsSeen, ui.progress.eventsOne, ui.progress.eventsMany)}</span>${p.lastEvent ? html`<span>${fillHtml(ui.progress.lastKind, { kind: html`<code>${p.lastEvent.kind}</code>`, time: time(p.lastEvent.at) })}</span>` : ''}</p>`;
}

/**
 * The running card's progress: the steps (or the events seen), what was kept so far, and a cut-short note.
 * @param {any} p a view turn.progress
 */
export function progressBody(p) {
  return html`${p.steps.length ? routeList(p.steps) : eventsSeen(p)}
    ${p.kept.length ? keptList(p.kept, ui.progress.kept) : ''}
    ${p.truncated ? truncatedNote() : ''}`;
}

/** What a screen reader hears when the card is swapped in (public/js/workbench.js). @param {any} p */
export function announcement(p) {
  const total = p.steps.length;
  const done = p.steps.filter((/** @type {any} */ s) => s.state === 'done').length;
  const now = p.steps.find((/** @type {any} */ s) => s.state === 'running');
  const steps = total ? fill(ui.progress.announce, { done, total }) : counted(p.eventsSeen, ui.progress.eventsOne, ui.progress.eventsMany);
  return [ui.progress.observation[p.observation] ?? p.observation, steps, now ? now.label : ''].filter(Boolean).join('. ');
}

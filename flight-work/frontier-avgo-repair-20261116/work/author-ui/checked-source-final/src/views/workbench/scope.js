// @ts-check
/**
 * The scope of a workplan started from a declared service, before approval (docs/gcp-integration-plan.md 6.6, J1;
 * screen 2): the service it came from, its promise, the inputs, the outcomes it can end in and a deadline only when
 * a declared objective states one, every row read from the declaration (view turn.scope; X1). Reading it ran
 * nothing (F). A scope that couldn't be read, or whose capability isn't declared, says so and assumes nothing (X8).
 */
import { html } from '../../lib/html.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';

/** @param {string} ic @param {unknown} key @param {unknown} value */
const row = (ic, key, value) => html`<div class="wb-scope-row">${icon(ic, 'wb-i-sm')}<span class="wb-scope-k">${key}</span><div class="wb-scope-v">${value}</div></div>`;

/** The outcomes a service declares: each variant's status and its declared meaning when read. @param {any[] | undefined} outcomes */
function outcomes(outcomes) {
  if (!outcomes?.length) return html`<span class="wb-muted">${ui.scope.notNamed}</span>`;
  return html`<div class="wb-oc-list">${outcomes.map((o) => html`<div><code>${o.status}</code>${o.meaning ? html`<span>${o.meaning}</span>` : ''}</div>`)}</div>`;
}

/** The rows of a scope read from the declaration (state ok). @param {any} s */
function rows(s) {
  return html`${(s.inputs ?? []).map((/** @type {any} */ i) => row('pencil', i.name, i.value ? html`<code>${i.value}</code>` : html`<span class="wb-muted">${ui.scope.notGiven}</span>`))}
    ${row('contract', ui.scope.outcomes, outcomes(s.outcomes))}
    ${s.deadline ? row('stopwatch', ui.scope.deadline, s.deadline) : ''}`;
}

/**
 * The approval card's blocks for a turn started from a service: the service it came from, and what it will give.
 * @param {any} turn a view turn with service (and, while it waits for approval, scope)
 */
export function scopeBlocks(turn) {
  const svc = turn.service;
  const s = turn.scope ?? { state: 'unavailable' };
  const ok = s.state === 'ok';
  const name = (ok ? s.name : undefined) ?? svc.name;
  return html`<div class="wb-plan-block wb-span2"><p class="wb-plan-h">${ui.scope.service}</p>
      <div class="wb-svc-mark">${name ? html`<b>${name}</b>` : ''}<code>${svc.capabilityId}</code>${ok && s.revision ? html`<span class="wb-tag wb-tag-indigo" title="${s.revision}">${fill(ui.scope.revision, { revision: shortDigest(s.revision) })}</span>` : ''}</div>
      ${ok && s.promise ? html`<p class="wb-promise">${s.promise}</p>` : ''}
    </div>
    <div class="wb-plan-block wb-span2"><p class="wb-plan-h">${ui.scope.title}</p>
      <div class="wb-scope">
        ${ok ? rows(s) : ''}
        <p class="${ok ? 'wb-from-decl' : 'wb-from-decl wb-from-none'}">${icon(ok ? 'check-circle' : 'info', 'wb-i-xs')}<span>${ui.scope.state[s.state] ?? s.state}</span>${ok && s.readAt ? html`<span class="wb-from-at">${fillHtml(ui.scope.readAt, { time: time(s.readAt) })}</span>` : ''}</p>
      </div>
    </div>`;
}

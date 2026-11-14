// @ts-check
/**
 * Runs, inspected (docs/incident-operations-plan.md 7.8; 6.3 screens 23 to 29; RN1 to RN3): the runs track's views.
 * STUBS at the foundation: the person's own runs (from their conversations and kept accounts), "Inspect a run by its id"
 * as a GET form (a valid id answers 303 to its page), a run's page with its tabs and its truthful state (as read when its
 * account was kept, partial while its evidence is incomplete), and Continue from a kept continuation as a form post that
 * proposes a turn waiting for approval (W1). The runs track builds the facets, the turns, the ledger and the timing here.
 *
 * Interface:
 *   runsBody(d)             the Runs tab's body; d: workbench/operations-view#/$defs/runs
 *   runBody(d)              a run's page body; d: workbench/operations-view#/$defs/run
 *   continuesChip(c)        a turn that continues a kept continuation (src/views/workbench/turns.js); c: runs part continues
 */
import { html } from '../../lib/html.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { post } from './forms.js';
import { absence, opsCopy, sectionTabs } from './operations-frame.js';

/** @param {any} d */
export function runsBody(d) {
  const x = d.runs;
  const C = opsCopy.runs;
  return html`<section class="wb-stack" aria-label="${C.run}">
    <form class="wb-rn-inspect" method="get" action="${paths.networkRuns()}" role="search" aria-label="${C.inspect.label}"><div class="wb-rn-inspect-f"><label class="wb-field"><span>${C.inspect.label}</span><input type="text" name="run" autocomplete="off" spellcheck="false" placeholder="${C.inspect.placeholder}"></label><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('inspect', 'wb-i-sm')}${C.inspect.submit}</button></div></form>
    ${x.runs.length
      ? html`<ul class="wb-stack">${x.runs.map((/** @type {any} */ r) => html`<li class="wb-card"><div class="wb-card-h"><h3><a href="${paths.networkRun(r.runId)}">${icon('receipt', 'wb-i-sm')}<code>${r.runId}</code></a></h3></div></li>`)}</ul>`
      : x.state === 'none' ? html`<p class="wb-empty">${C.empty}</p>` : absence(x.state)}
  </section>`;
}

/** @param {any} d */
export function runBody(d) {
  const x = d.run;
  const C = opsCopy.runs;
  const tabs = /** @type {string[]} */ (Object.keys(C.tabs)).map((key) => ({ key, label: C.tabs[key], href: paths.withQuery(paths.networkRun(x.runId), { tab: key }), selected: key === x.tab }));
  return html`<section class="wb-stack" aria-label="${C.run}">
    <h2 class="wb-section-h">${icon('receipt', 'wb-i-sm')}<code>${x.runId}</code></h2>
    ${sectionTabs(C.tabsLabel, tabs)}
    ${x.state === 'ok' ? '' : absence(x.state)}
    ${x.kept ? post({ cls: 'wb-inline-form', action: paths.networkRun(x.runId), intent: 'continue', token: d.token, body: html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('resume', 'wb-i-sm')}${C.continueAct}</button>` }) : ''}
  </section>`;
}

/** A turn that continues a kept continuation (RN3): it names the run it continues. @param {{runId: string} | undefined} c */
export function continuesChip(c) {
  if (!c) return '';
  return html`<a class="wb-mchip" href="${paths.networkRun(c.runId)}">${icon('resume', 'wb-i-xs')}${opsCopy.runs.continues}</a>`;
}

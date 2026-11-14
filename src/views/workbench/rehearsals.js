// @ts-check
/**
 * Rehearsals (docs/incident-operations-plan.md 6.3 screens 18 and 19; LR2, RD12): the health track's views. STUBS at the
 * foundation that draw the truthful state (6.4): no rehearsal read is published (U19). Every screen of a rehearsal says
 * it is one.
 *
 * Interface:
 *   rehearsalsBody(d)   the Rehearsals tab's body; d: workbench/operations-view#/$defs/rehearsals
 *   rehearsalBody(d)    one rehearsal's page body; d: workbench/operations-view#/$defs/rehearsal
 */
import { html } from '../../lib/html.js';
import { icon } from './icons.js';
import { absence, opsCopy, rehearsalBand } from './operations-frame.js';

/** @param {any} d */
export function rehearsalsBody(d) {
  const x = d.rehearsals;
  const C = opsCopy.rehearsals;
  /** @param {string} state @param {string} none */
  const block = (state, none) => (state === 'none' ? html`<p class="wb-empty">${none}</p>` : state === 'ok' || state === 'rehearsal' ? '' : absence(state));
  return html`<section class="wb-stack" aria-label="${C.rehearsals}">
    <h2 class="wb-section-h">${C.scenarios}</h2>${block(x.scenarios.state, C.noScenarios)}
    <h2 class="wb-section-h">${C.rehearsals}</h2>${block(x.rehearsals.state, C.noRehearsals)}
  </section>`;
}

/** @param {any} d */
export function rehearsalBody(d) {
  const x = d.rehearsal;
  return html`<section class="wb-stack" aria-label="${opsCopy.rehearsals.rehearsal}">
    ${x.cohort === 'rehearsal' ? rehearsalBand() : ''}
    <h2 class="wb-section-h">${icon('rehearsal', 'wb-i-sm')}<code>${x.rehearsalId}</code></h2>
    ${x.state === 'rehearsal' || x.state === 'ok' ? '' : absence(x.state)}
  </section>`;
}

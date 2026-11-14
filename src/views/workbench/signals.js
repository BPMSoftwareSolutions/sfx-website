// @ts-check
/**
 * Signals (docs/incident-operations-plan.md 6.3 screens 2 and 3; SL4): the health track's views. STUBS at the foundation
 * that draw the truthful state (6.4): no condition read is published (U20). A signal's kind is a shape, never a tone; its
 * evidence is shown as the source gave it, one step away (6.5).
 *
 * Interface:
 *   signalsBody(s)   the Service levels tab's Signals section; s: the health part's serviceLevels
 *   signalBody(d)    one signal's page body; d: workbench/operations-view#/$defs/signal
 */
import { html } from '../../lib/html.js';
import { icon } from './icons.js';
import { absence, opsCopy } from './operations-frame.js';

/** @param {any} s */
export function signalsBody(s) {
  return s.signals.state === 'none' ? html`<p class="wb-empty">${opsCopy.health.noSignals}</p>` : absence(s.signals.state);
}

/** @param {any} d */
export function signalBody(d) {
  const x = d.signal;
  return html`<section class="wb-stack" aria-label="${opsCopy.health.signal}">
    <h2 class="wb-section-h">${icon('signal', 'wb-i-sm')}<code>${x.signalId}</code></h2>
    ${x.state === 'ok' ? '' : absence(x.state)}
  </section>`;
}

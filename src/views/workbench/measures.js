// @ts-check
/**
 * The measures (docs/incident-operations-plan.md 6.3 screen 20; RI15, LR2): the health track's view. A STUB at the
 * foundation: no evaluation capability is declared, so no evaluation has been made and there is nothing to measure (7.4).
 * When it lands: the six measures side by side, each with its count and its cohort, real incidents and rehearsals apart,
 * never a composite.
 *
 * Interface: measuresBody(s); s: the health part's serviceLevels (its measures block).
 */
import { html } from '../../lib/html.js';
import { absence, opsCopy } from './operations-frame.js';

/** @param {any} s */
export function measuresBody(s) {
  return s.measures.state === 'none' ? html`<p class="wb-empty">${opsCopy.health.noMeasures}</p>` : absence(s.measures.state, s.measures.state === 'not-declared' ? { text: opsCopy.health.noMeasures } : {});
}

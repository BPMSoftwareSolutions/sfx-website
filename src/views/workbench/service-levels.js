// @ts-check
/**
 * The Service levels tab (docs/incident-operations-plan.md 6.3 screens 1, 2, 20; SL4, LR2; docs/gcp-integration-plan.md
 * M2): the health track's view. A STUB at the foundation: its three sections as a tab bar (objectives, signals,
 * measures), the services the condition read covers with whether each is observed (RI5: never drawn healthy for want of an
 * observation), and each section's truthful state (6.4): no evaluation capability is declared (the program's unit 9), and
 * no condition read is published (U20). Counts come first and there is no composite when the evaluation lands (RD10).
 *
 * Interface: serviceLevelsBody(d); d: workbench/operations-view#/$defs/serviceLevels (the health part's serviceLevels).
 */
import { html } from '../../lib/html.js';
import { paths } from './menus.js';
import { absence, facts, opsCopy, sectionTabs } from './operations-frame.js';
import { signalsBody } from './signals.js';
import { measuresBody } from './measures.js';

/** @param {any} d */
export function serviceLevelsBody(d) {
  const s = d.serviceLevels;
  const C = opsCopy.health;
  const tabs = /** @type {string[]} */ (Object.keys(C.sections)).map((key) => ({ key, label: C.sections[key], href: paths.withQuery(paths.networkServiceLevels(), { tab: key, ...(s.service ? { service: s.service } : {}) }), selected: key === s.tab }));
  const services = s.services;
  return html`<section class="wb-stack" aria-label="${C.sectionsLabel}">
    ${sectionTabs(C.sectionsLabel, tabs)}
    <h2 class="wb-section-h">${C.services}</h2>
    ${services.items?.length
      ? html`<ul class="wb-stack">${services.items.map((/** @type {any} */ x) => html`<li class="wb-card"><div class="wb-card-h"><h3><a href="${paths.withQuery(paths.networkServiceLevels(), { tab: s.tab, service: x.service })}"><code>${x.service}</code></a></h3>${facts(x.facts)}</div></li>`)}</ul>`
      : services.state === 'none' ? html`<p class="wb-empty">${C.noServices}</p>` : absence(services.state)}
    ${s.tab === 'objectives' ? absence(s.objectives.state) : s.tab === 'signals' ? signalsBody(s) : measuresBody(s)}
  </section>`;
}

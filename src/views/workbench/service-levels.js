// @ts-check
/**
 * The Service levels tab (docs/gcp-integration-plan.md M2, screen 15, GD6, GD10): the latest stored evaluation, once
 * an evaluation capability is declared and someone approves one run of it. None is declared yet (unit 9, U11), so
 * the tab says so and shows nothing else: nothing is sampled or estimated (X8, 8.7). Only a viewer holding the
 * operations role reaches it (403 otherwise, src/server/workbench/admin.js).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/networkServiceLevels, whose only state today is
 * no-capability; the evaluation's states join with the evaluate action.
 */
import { html } from '../../lib/html.js';
import { machineryCopy } from '../../content/workbench.js';
import { icon } from './icons.js';

/** The Service levels tab's body, below the network's head and tabs: no evaluation capability is declared yet. */
export function serviceLevelsBody() {
  const s = machineryCopy.serviceLevels;
  return html`<div class="wbm-void">
    <span class="wbm-void-ico">${icon('target', 'wb-i-lg')}</span>
    <h2>${s.noCapability}</h2>
    <p>${s.noCapabilityText}</p>
    <p class="wbm-role">${icon('lock', 'wb-i-xs')}<span>${s.role}</span></p>
  </div>`;
}

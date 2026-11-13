// @ts-check
/**
 * The catalog panel (docs/capability-composer-plan.md CP3, CD14; screen 3; designs/capability-composer core.js
 * CC.catalogPanel): search across the estate, sections as the estate answers them, rows with their declared name, id,
 * namespace, revision, scenario count and whether the circuit is available, and Add, which posts compose-place. Its
 * absences: none found, unavailable (last read shown as last read), a SideFX sign-in needed.
 * Scaffold of the foundation: the catalog track draws it from ctx.data.catalog (contracts/workbench/compose/catalog).
 */
import { html } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { cc } from './frame.js';

/** @param {any} d ctx.data */
export function catalogPanel(d) {
  void d;
  return html`<aside class="wb-cc-panel wb-cc-cat" aria-label="${cc.frame.regions.catalog}"><div class="wb-cc-ph"><span class="wb-cc-ph-ico">${icon('catalog', 'wb-i-sm')}</span><div class="wb-cc-ph-t"><h2>${cc.frame.regions.catalog}</h2></div></div></aside>`;
}

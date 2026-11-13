// @ts-check
/**
 * The inspector (docs/capability-composer-plan.md CP4, CP7; screens 5, 9, 10; designs/capability-composer core.js
 * CC.inspector): the selected card (intent, promise and user story as declared, contracts by role, scenarios, outcome
 * variants with their meanings, whose read, when and the digest, Take the newer revision, Remove), the selected binding
 * (both ends with their contracts side by side and unjudged, the finding when one exists, Ask OV3 why, Remove), or the
 * candidate's findings and the trail.
 * Scaffold of the foundation: the edits track draws it from ctx.data.inspector (contracts/workbench/compose/edits).
 */
import { html } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { cc } from './frame.js';

/** @param {any} d ctx.data */
export function inspectorPanel(d) {
  void d;
  return html`<aside class="wb-cc-panel wb-cc-insp" aria-label="${cc.frame.regions.inspector}"><div class="wb-cc-ph"><span class="wb-cc-ph-ico">${icon('inspector', 'wb-i-sm')}</span><div class="wb-cc-ph-t"><h2>${cc.frame.regions.inspector}</h2></div></div></aside>`;
}

// @ts-check
/**
 * The OV3 panel (docs/capability-composer-plan.md CB1, CB3, CD8, CD9; screens 21, 25, 26; designs/capability-composer
 * core.js CC.ov3Panel, CC.inference): the composition's own conversation (each turn as the conversation page renders
 * it), the instruction box labeled Ask OV3, which posts compose-ask; a candidate too large to send, and by how much; an
 * answer shown as an answer, OV3's account never in the estate's finding's frame (CC9).
 * Scaffold of the foundation: the ask track draws it from ctx.data.ov3 (contracts/workbench/compose/ask).
 */
import { html } from '../../../lib/html.js';
import { cc } from './frame.js';

/** @param {any} d ctx.data */
export function ov3Panel(d) {
  void d;
  return html`<aside class="wb-cc-panel wb-cc-ov3" aria-label="${cc.frame.regions.ov3}"><div class="wb-cc-ph"><div class="wb-cc-ph-t"><h2>${cc.frame.regions.ov3}</h2></div></div></aside>`;
}

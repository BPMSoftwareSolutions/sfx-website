// @ts-check
/**
 * The outline form (docs/capability-composer-plan.md CP4, 6.8; screen 15; designs/capability-composer core.js
 * CC.outline): the same composition as a list, each card with its inputs and products and its bindings, with the forms
 * that place, move, bind, unbind, remove, re-pin and expand. The canvas's accessible form: for phones, for no script,
 * for a screen reader; every edit the canvas offers by pointer is here as a form (CD5).
 * Scaffold of the foundation: the edits track draws it from ctx.data.outlineForm (contracts/workbench/compose/edits).
 */
import { html } from '../../../lib/html.js';
import { cc } from './frame.js';

/** @param {any} d ctx.data */
export function outlineForm(d) {
  void d;
  return html`<div class="wb-cc-olwrap" aria-label="${cc.frame.regions.outline}"></div>`;
}

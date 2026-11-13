// @ts-check
/**
 * The canvas (docs/capability-composer-plan.md 7.7, CC16; screens 4, 6 to 8, 11 to 14; designs/capability-composer
 * core.js CC.canvas, CC.toolbar, CC.statusStrip): the one renderer that takes the canvas's data and returns SVG through
 * the escaping templates (positions are geometry attributes, never inline style), its toolbar (zoom, fit, arrange,
 * viewpoint, altitude, undo and redo, the outline), and the status strip (the frame's facts about the composition).
 * The frame draws three facts itself (3.4): checked and holds, current, a simulation's kind.
 * Scaffold of the foundation: the canvas track draws it from ctx.data.canvas and ctx.data.status
 * (contracts/workbench/compose/canvas).
 */
import { html } from '../../../lib/html.js';
import { cc } from './frame.js';

/**
 * The canvas's SVG. opts.overlay: what a simulation draws over it (its kind, the cards it lights), for the simulate page.
 * @param {any} canvas ctx.data.canvas @param {{overlay?: {kind: string, lit?: string[]}, readonly?: boolean, labelledBy?: string}} [opts]
 */
export function canvasSvg(canvas, opts = {}) {
  void canvas, opts;
  return html`<svg class="wb-cv" role="img" aria-label="${cc.frame.regions.canvas}" viewBox="0 0 960 480"></svg>`;
}

/** The canvas's toolbar. @param {any} d ctx.data */
export function canvasToolbar(d) {
  void d;
  return '';
}

/** The status strip: draft or derived, the candidate's revision and digest, the last check. @param {any} d ctx.data */
export function statusStrip(d) {
  void d;
  return html`<div class="wb-cc-status" aria-label="${cc.frame.regions.status}"></div>`;
}

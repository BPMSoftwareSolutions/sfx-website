// @ts-check
/**
 * A teaching diagram's figure on a page of its own (/p/{id}/learning/flows/{diagram}; designs/infographic-layer), in the layout, trace, view
 * and theme its address carries, for the flows it offers and the edges in its focus. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: the diagram and the figure's state (contracts/query/workbench-learning).
 */
import { flowPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return flowPage(ctx);
}

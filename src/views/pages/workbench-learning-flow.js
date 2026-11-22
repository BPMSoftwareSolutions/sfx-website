// @ts-check
/**
 * A Reveal flow's diagram in one of its layouts (/p/{id}/learning/flows/{diagram}; designs/infographic-layer). The page is drawn by
 * src/views/workbench/learning.js. ctx.data: the diagram and the figure's state (contracts/query/workbench-learning v5).
 */
import { flowPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return flowPage(ctx);
}

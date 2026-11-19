// @ts-check
/**
 * A worked lab (/p/{id}/learning/courses/{course}/lessons/{lab}; designs/sidefx-learning-studio-enterprise-v04): a lesson of
 * the course that owns it, in the five activities. The page is drawn by src/views/workbench/learning.js. ctx.data:
 * contracts/workbench/learning-view.schema.json#/$defs/workedLab.
 */
import { workedLabPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return workedLabPage(ctx);
}

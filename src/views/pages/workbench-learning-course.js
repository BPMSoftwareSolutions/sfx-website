// @ts-check
/**
 * A course (/p/{id}/learning/courses/{course}); designs/learning-studio. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/course.
 */
import { coursePage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return coursePage(ctx);
}

// @ts-check
/**
 * An interactive lesson and its open tab (/p/{id}/learning/courses/{course}/lessons/{lesson}, ?tab=); designs/learning-studio. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/lesson.
 */
import { lessonPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return lessonPage(ctx);
}

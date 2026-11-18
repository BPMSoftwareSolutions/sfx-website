// @ts-check
/**
 * A course's pinned source file in the Learning Studio's reader (/p/{id}/learning/courses/{course}/source/{name});
 * designs/learning-studio v0.6. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/source.
 */
import { sourcePage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return sourcePage(ctx);
}

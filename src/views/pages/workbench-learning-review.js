// @ts-check
/**
 * A capstone review (/p/{id}/learning/reviews/{review}); designs/learning-studio. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/review.
 */
import { reviewPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return reviewPage(ctx);
}

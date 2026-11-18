// @ts-check
/**
 * A modernization lab (/p/{id}/learning/labs/{lab}); designs/learning-studio. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/lab.
 */
import { labPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return labPage(ctx);
}

// @ts-check
/**
 * A learning path (/p/{id}/learning/paths/{path}); designs/learning-studio. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/path.
 */
import { pathPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return pathPage(ctx);
}

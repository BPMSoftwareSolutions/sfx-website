// @ts-check
/**
 * The Learning Studio's catalog (/p/{id}/learning); designs/learning-studio. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/catalog.
 */
import { catalogPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return catalogPage(ctx);
}

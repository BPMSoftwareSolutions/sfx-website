// @ts-check
/**
 * The incident clinic (/p/{id}/learning/cases); designs/learning-studio. The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/cases.
 */
import { casesPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return casesPage(ctx);
}

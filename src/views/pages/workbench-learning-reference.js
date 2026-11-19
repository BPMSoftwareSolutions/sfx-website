// @ts-check
/**
 * A published reference in the Learning Studio's own reader (/p/{id}/learning/references/{reference};
 * designs/sidefx-learning-studio-enterprise-v04). The page is drawn by src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/reference.
 */
import { referencePage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return referencePage(ctx);
}

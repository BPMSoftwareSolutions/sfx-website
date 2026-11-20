// @ts-check
/**
 * A module's laboratory (/p/{id}/learning/courses/{course}/lessons/{slug}; designs/sidefx-learning-studio-event-reliability-v06): its
 * circuit of boundaries, and each condition the learner injects with the receipt its contracts require, opened by the address's
 * fragment. The page is drawn by src/views/workbench/learning.js from the module's data (content/workbench-learning-module, its
 * laboratory section). ctx.data: contracts/workbench/learning-view.schema.json#/$defs/laboratory.
 */
import { laboratoryPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return laboratoryPage(ctx);
}

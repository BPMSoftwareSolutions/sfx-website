// @ts-check
/**
 * A module's lesson (/p/{id}/learning/courses/{course}/lessons/{slug}; designs/sidefx-learning-studio-event-reliability-v06,
 * designs/learning-studio/AUTHORING.md): the governing rule first, the studio's six stages, then the module's sections by kind in its
 * own order, each scenario taken through the six stages. The page is drawn by src/views/workbench/learning.js from the module's data
 * (content/workbench-learning-module). ctx.data: contracts/workbench/learning-view.schema.json#/$defs/module.
 */
import { modulePage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return modulePage(ctx);
}

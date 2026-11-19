// @ts-check
/**
 * The Learning Studio's shared case study (/p/{id}/learning/case-studies/{study}; designs/sidefx-learning-studio-enterprise-v04).
 * The page is drawn by src/views/workbench/learning.js. ctx.data: contracts/workbench/learning-view.schema.json#/$defs/caseStudy.
 */
import { caseStudyPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return caseStudyPage(ctx);
}

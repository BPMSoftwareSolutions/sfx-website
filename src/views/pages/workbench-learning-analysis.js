// @ts-check
/**
 * Analyze code in the Learning Studio (/p/{id}/learning/courses/{course}/source/{name}/analysis): a course file's
 * published investigation, opened from the reader; designs/learning-studio v0.8. The page is drawn by
 * src/views/workbench/learning.js.
 * ctx.data: contracts/workbench/learning-view.schema.json#/$defs/analysis.
 */
import { analysisPage } from '../workbench/learning.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return analysisPage(ctx);
}

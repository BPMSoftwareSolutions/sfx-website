// @ts-check
/**
 * What a worked lab (content/workbench-learning-lab) names, wherever it names it: the code ids its activities reveal and
 * the published references it cites. The loader (src/server/workbench/learning-admin.js) checks each exists, and the pages
 * (src/views/workbench/learning.js) list where a reference is used.
 */

/** A lab's code ids: Explore's path and reveals, each answer, each Compare row, each drill, Explain and Check. @param {any} lab @returns {string[]} */
export const labCodeRefs = (lab) => [
  ...(lab.explore.path ? [lab.explore.path] : []),
  ...lab.explore.reveals.flatMap((/** @type {any} */ r) => r.code ?? []),
  ...(lab.predict.code ?? []), ...lab.predict.answers.flatMap((/** @type {any} */ a) => a.code ?? []),
  ...lab.compare.rows.flatMap((/** @type {any} */ r) => (r.code ?? []).flat()),
  ...(lab.compare.drills?.items ?? []).flatMap((/** @type {any} */ d) => d.code ?? []),
  ...(lab.explain.code ?? []), ...(lab.check.code ?? []),
];

/** A lab's published references: its basis, each reveal's, Predict's and each answer's, and Explain's. @param {any} lab @returns {string[]} */
export const labReferenceRefs = (lab) => [
  ...lab.basis,
  ...lab.explore.reveals.flatMap((/** @type {any} */ r) => (r.reference ? [r.reference] : [])),
  ...(lab.predict.references ?? []), ...lab.predict.answers.flatMap((/** @type {any} */ a) => a.references ?? []),
  ...(lab.explain.references ?? []),
];

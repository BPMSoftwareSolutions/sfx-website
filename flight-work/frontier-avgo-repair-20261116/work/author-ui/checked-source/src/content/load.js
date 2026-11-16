// @ts-check
/**
 * Content loader: reads src/content/<relPath> through the contract-validating data loader
 * (src/lib/data.js). Every content file is validated against its contract when it is loaded.
 */
import { dataExists, loadData } from '../lib/data.js';

export { loadData, assertDataContract } from '../lib/data.js';

/**
 * @param {string} relPath path relative to src/content/, e.g. 'changelog.json' or 'pages/intake.json'
 * @returns {any}
 */
export function loadContent(relPath) {
  return loadData(`content/${relPath}`);
}

/** Whether a content file exists. @param {string} relPath path relative to src/content/ */
export function contentExists(relPath) {
  return dataExists(`content/${relPath}`);
}

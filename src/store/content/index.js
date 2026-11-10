// @ts-check
/**
 * Picks the content store from configuration. The durable stores (file for development, Azure Blob for
 * production) are added here; until then every environment uses the memory store.
 */
import { createMemoryContentStore } from './memory.js';

export { createMemoryContentStore } from './memory.js';

/**
 * @param {import('../../config.js').Config} _config
 * @param {{logger?: import('../../lib/logger.js').Logger, fetchImpl?: typeof fetch}} [_deps]
 * @returns {import('./documents.js').ContentStore}
 */
export function createContentStore(_config, _deps = {}) {
  return createMemoryContentStore();
}

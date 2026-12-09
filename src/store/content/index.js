// @ts-check
/**
 * Picks the content store from configuration (the same precedence as the lead store, src/store/index.js):
 *   AZURE_STORAGE_BLOB_ENDPOINT        -> Azure Blob, Entra ID (managed identity on App Service, Azure CLI locally)
 *   AZURE_STORAGE_CONNECTION_STRING    -> Azure Blob, Shared Key (e.g. Azurite: UseDevelopmentStorage=true)
 *   otherwise                          -> JSON files in DATA_DIR/content
 * The container is CONTENT_CONTAINER. Production requires the blob endpoint (contracts/env.schema.json).
 */
import path from 'node:path';
import { azureCliTokenSource, cachedTokenProvider, managedIdentityTokenSource, parseConnectionString } from '../azure-auth.js';
import { blobBearerAuth, blobSharedKeyAuth, createBlobContentStore } from './blob.js';
import { createFileContentStore } from './file.js';

export { createMemoryContentStore } from './memory.js';
export { createFileContentStore } from './file.js';
export { createBlobContentStore } from './blob.js';

/**
 * @param {import('../../config.js').Config} config
 * @param {{logger?: import('../../lib/logger.js').Logger, fetchImpl?: typeof fetch, timeoutMs?: number}} [deps]
 *   timeoutMs: how long one request to Blob storage may take, for a tool that sends large files (default: policy/storage)
 * @returns {import('./documents.js').ContentStore}
 */
export function createContentStore(config, deps = {}) {
  const { storage, identity } = config;
  const container = storage.contentContainer;

  if (storage.blobEndpoint) {
    const onManagedIdentity = Boolean(identity.endpoint && identity.header);
    const source = onManagedIdentity
      ? managedIdentityTokenSource({
          endpoint: /** @type {string} */ (identity.endpoint),
          header: /** @type {string} */ (identity.header),
          clientId: storage.clientId,
          fetchImpl: deps.fetchImpl,
        })
      : azureCliTokenSource();
    const store = createBlobContentStore({ endpoint: storage.blobEndpoint, container, auth: blobBearerAuth(cachedTokenProvider(source)), logger: deps.logger, fetchImpl: deps.fetchImpl, ...(deps.timeoutMs ? { timeoutMs: deps.timeoutMs } : {}) });
    return Object.assign(store, { describe: `azure-blob ${store.endpoint}/${container} (${onManagedIdentity ? 'managed identity' : 'azure cli'})` });
  }

  if (storage.connectionString) {
    const cs = parseConnectionString(storage.connectionString);
    const store = createBlobContentStore({ endpoint: cs.blobEndpoint, container, auth: blobSharedKeyAuth(cs), logger: deps.logger, fetchImpl: deps.fetchImpl, ...(deps.timeoutMs ? { timeoutMs: deps.timeoutMs } : {}) });
    return Object.assign(store, { describe: `azure-blob ${store.endpoint}/${container} (shared key)` });
  }

  return createFileContentStore({ dir: path.join(storage.dataDir, 'content') });
}

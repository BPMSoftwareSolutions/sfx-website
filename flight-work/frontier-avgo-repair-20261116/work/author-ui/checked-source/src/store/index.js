// @ts-check
/**
 * Picks the lead store from configuration:
 *   AZURE_STORAGE_TABLE_ENDPOINT       -> Azure Table, Entra ID (managed identity on App Service, Azure CLI locally)
 *   AZURE_STORAGE_CONNECTION_STRING    -> Azure Table, Shared Key (e.g. Azurite: UseDevelopmentStorage=true)
 *   otherwise                          -> JSON-lines file in DATA_DIR
 */
import {
  azureCliTokenSource,
  bearerAuth,
  cachedTokenProvider,
  managedIdentityTokenSource,
  parseConnectionString,
  sharedKeyAuth,
} from './azure-auth.js';
import { createFileStore } from './file.js';
import { createTableStore } from './table.js';

export { createMemoryStore } from './memory.js';
export { createFileStore } from './file.js';
export { createTableStore } from './table.js';

/**
 * @param {import('../config.js').Config} config
 * @param {{logger?: import('../lib/logger.js').Logger, fetchImpl?: typeof fetch}} [deps]
 * @returns {import('./keys.js').LeadStore & {describe: string}}
 */
export function createStore(config, deps = {}) {
  const { storage, identity } = config;

  if (storage.tableEndpoint) {
    const onManagedIdentity = Boolean(identity.endpoint && identity.header);
    const source = onManagedIdentity
      ? managedIdentityTokenSource({
          endpoint: /** @type {string} */ (identity.endpoint),
          header: /** @type {string} */ (identity.header),
          clientId: storage.clientId,
          fetchImpl: deps.fetchImpl,
        })
      : azureCliTokenSource();
    const store = createTableStore({
      endpoint: storage.tableEndpoint,
      tableName: storage.tableName,
      auth: bearerAuth(cachedTokenProvider(source)),
      logger: deps.logger,
      fetchImpl: deps.fetchImpl,
    });
    return Object.assign(store, {
      describe: `azure-table ${storage.tableEndpoint}/${storage.tableName} (${onManagedIdentity ? 'managed identity' : 'azure cli'})`,
    });
  }

  if (storage.connectionString) {
    const cs = parseConnectionString(storage.connectionString);
    const store = createTableStore({
      endpoint: cs.tableEndpoint,
      tableName: storage.tableName,
      auth: sharedKeyAuth(cs),
      logger: deps.logger,
      fetchImpl: deps.fetchImpl,
    });
    return Object.assign(store, { describe: `azure-table ${cs.tableEndpoint}/${storage.tableName} (shared key)` });
  }

  const store = createFileStore({ dir: storage.dataDir });
  return Object.assign(store, { describe: `file ${store.file}` });
}

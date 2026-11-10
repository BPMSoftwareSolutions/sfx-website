// @ts-check
/**
 * Authentication for Azure Storage without the Azure SDK:
 *  - bearer tokens from the App Service managed identity endpoint, or from the Azure CLI locally
 *    (Table and Blob share them: same Entra ID resource)
 *  - Shared Key Lite signing for Table connection strings (incl. the Azurite emulator); Blob signs its
 *    own requests with full Shared Key (src/store/content/blob.js)
 */
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { validate as validateMsiToken } from '../generated/validators/msi-token.js';
import { validate as validateCliToken } from '../generated/validators/azure-cli-token.js';
import { describeErrors } from '../lib/validate.js';
import { storagePolicy } from '../policy/storage.js';

export const STORAGE_RESOURCE = storagePolicy.managedIdentity.resource;

/** Well-known Azurite / storage emulator account. */
const DEV_ACCOUNT = 'devstoreaccount1';
const DEV_KEY = 'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==';

/** @typedef {{token: string, expiresOnMs: number}} AccessToken */
/** @typedef {() => Promise<AccessToken>} TokenSource */

/**
 * @typedef {Object} TableAuth
 * @property {'bearer'|'sharedKey'} kind
 * @property {(method: string, url: URL, date: string) => Promise<Record<string, string>>} headers
 * @property {() => void} [invalidate]   drop any cached credential (called after a 401)
 */

/**
 * App Service / Functions managed identity (IDENTITY_ENDPOINT + IDENTITY_HEADER).
 * @param {{endpoint: string, header: string, clientId?: string | null, resource?: string, fetchImpl?: typeof fetch}} opts
 * @returns {TokenSource}
 */
export function managedIdentityTokenSource({ endpoint, header, clientId, resource = STORAGE_RESOURCE, fetchImpl = fetch }) {
  return async () => {
    const url = new URL(endpoint);
    url.searchParams.set('resource', resource);
    url.searchParams.set('api-version', storagePolicy.managedIdentity.apiVersion);
    if (clientId) url.searchParams.set('client_id', clientId);
    const res = await fetchImpl(url, { headers: { 'X-IDENTITY-HEADER': header }, signal: AbortSignal.timeout(storagePolicy.managedIdentity.requestTimeoutSeconds * 1000) });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 200);
      throw new Error(`Managed identity token request failed (${res.status}): ${detail}`);
    }
    const json = await res.json().catch(() => undefined);
    // contracts/external/msi-token.schema.json; the message lists paths and rules only, never the token.
    if (!validateMsiToken(json)) {
      throw new Error(`Managed identity response violates contracts/external/msi-token.schema.json: ${describeErrors(validateMsiToken.errors).join('; ')}`);
    }
    const token = /** @type {{access_token: string, expires_on: string | number}} */ (json);
    return { token: token.access_token, expiresOnMs: Number(token.expires_on) * 1000 };
  };
}

/**
 * Local development: reuse the developer's `az login` session.
 * @param {{resource?: string, run?: (args: string[]) => Promise<string>}} [opts]
 * @returns {TokenSource}
 */
export function azureCliTokenSource({ resource = STORAGE_RESOURCE, run = runAzureCli } = {}) {
  return async () => {
    const out = await run(['account', 'get-access-token', '--resource', resource, '--output', 'json']);
    let json;
    try {
      json = JSON.parse(out);
    } catch {
      json = undefined;
    }
    // contracts/external/azure-cli-token.schema.json; the message lists paths and rules only, never the token.
    if (!validateCliToken(json)) {
      throw new Error(`Azure CLI token output violates contracts/external/azure-cli-token.schema.json: ${describeErrors(validateCliToken.errors).join('; ')}`);
    }
    const token = /** @type {{accessToken: string, expires_on?: string | number, expiresOn?: string}} */ (json);
    // Newer CLIs give epoch seconds; older ones only local time, e.g. "2026-11-10 12:34:56.000000".
    // An unparsable local time counts as already expired, so the next call fetches a fresh token.
    const expiresOnMs = token.expires_on !== undefined ? Number(token.expires_on) * 1000 : Date.parse(String(token.expiresOn).replace(' ', 'T'));
    return { token: token.accessToken, expiresOnMs: Number.isFinite(expiresOnMs) ? expiresOnMs : 0 };
  };
}

/** @param {string[]} args @returns {Promise<string>} */
function runAzureCli(args) {
  return new Promise((resolve, reject) => {
    // `az` is a .cmd shim on Windows, which needs a shell. Arguments are constants, never user input.
    execFile('az', args, { shell: process.platform === 'win32', timeout: storagePolicy.azureCli.timeoutSeconds * 1000, windowsHide: true }, (err, stdout, stderr) => {
      if (err) reject(new Error(`Azure CLI token request failed: ${String(stderr || err.message).trim().slice(0, 300)}`));
      else resolve(stdout);
    });
  });
}

/**
 * Cache a token until `refreshMarginMs` before it expires; concurrent callers share one request.
 * @param {TokenSource} source
 * @param {{refreshMarginMs?: number, now?: () => number}} [opts]
 */
export function cachedTokenProvider(source, { refreshMarginMs = storagePolicy.tokens.refreshMarginSeconds * 1000, now = Date.now } = {}) {
  /** @type {AccessToken | null} */
  let cached = null;
  /** @type {Promise<AccessToken> | null} */
  let inflight = null;
  return {
    async getToken() {
      if (cached && now() < cached.expiresOnMs - refreshMarginMs) return cached.token;
      if (!inflight) {
        inflight = source()
          .then((t) => {
            cached = t;
            return t;
          })
          .finally(() => {
            inflight = null;
          });
      }
      return (await inflight).token;
    },
    invalidate() {
      cached = null;
    },
  };
}

/**
 * @param {{getToken: () => Promise<string>, invalidate: () => void}} provider
 * @returns {TableAuth}
 */
export function bearerAuth(provider) {
  return {
    kind: 'bearer',
    async headers() {
      return { Authorization: `Bearer ${await provider.getToken()}` };
    },
    invalidate: () => provider.invalidate(),
  };
}

/**
 * Shared Key Lite for the Table service:
 *   StringToSign = x-ms-date + "\n" + "/" + account + <encoded URI path> [+ "?comp=..."]
 * @param {{account: string, key: string}} opts
 * @returns {TableAuth}
 */
export function sharedKeyAuth({ account, key }) {
  const keyBytes = Buffer.from(key, 'base64');
  return {
    kind: 'sharedKey',
    async headers(_method, url, date) {
      const comp = url.searchParams.get('comp');
      const resource = `/${account}${url.pathname}${comp ? `?comp=${comp}` : ''}`;
      const signature = crypto.createHmac('sha256', keyBytes).update(`${date}\n${resource}`, 'utf8').digest('base64');
      return { Authorization: `SharedKeyLite ${account}:${signature}` };
    },
  };
}

/**
 * Parse an Azure Storage connection string into the Table and Blob endpoints + shared key.
 * @param {string} connectionString
 * @returns {{tableEndpoint: string, blobEndpoint: string, account: string, key: string}}
 */
export function parseConnectionString(connectionString) {
  /** @type {Record<string, string>} */
  const parts = {};
  for (const segment of connectionString.split(';')) {
    const i = segment.indexOf('=');
    if (i > 0) parts[segment.slice(0, i).trim()] = segment.slice(i + 1).trim();
  }
  if (/^true$/i.test(parts.UseDevelopmentStorage ?? '')) {
    return { tableEndpoint: `http://127.0.0.1:10002/${DEV_ACCOUNT}`, blobEndpoint: `http://127.0.0.1:10000/${DEV_ACCOUNT}`, account: DEV_ACCOUNT, key: DEV_KEY };
  }
  const account = parts.AccountName;
  const key = parts.AccountKey;
  if (!account || !key) {
    throw new Error('AZURE_STORAGE_CONNECTION_STRING must include AccountName and AccountKey (SAS connection strings are not supported).');
  }
  const protocol = parts.DefaultEndpointsProtocol || 'https';
  const suffix = parts.EndpointSuffix || 'core.windows.net';
  const tableEndpoint = (parts.TableEndpoint || `${protocol}://${account}.table.${suffix}`).replace(/\/+$/, '');
  const blobEndpoint = (parts.BlobEndpoint || `${protocol}://${account}.blob.${suffix}`).replace(/\/+$/, '');
  return { tableEndpoint, blobEndpoint, account, key };
}

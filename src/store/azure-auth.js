// @ts-check
/**
 * Authentication for Azure Table storage without the Azure SDK:
 *  - bearer tokens from the App Service managed identity endpoint, or from the Azure CLI locally
 *  - Shared Key Lite signing for connection strings (incl. the Azurite emulator)
 */
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

export const STORAGE_RESOURCE = 'https://storage.azure.com/';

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
    url.searchParams.set('api-version', '2019-08-01');
    if (clientId) url.searchParams.set('client_id', clientId);
    const res = await fetchImpl(url, { headers: { 'X-IDENTITY-HEADER': header }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 200);
      throw new Error(`Managed identity token request failed (${res.status}): ${detail}`);
    }
    const json = /** @type {{access_token?: string, expires_on?: string | number}} */ (await res.json());
    if (!json.access_token) throw new Error('Managed identity response did not include an access_token');
    const expiresOnMs = Number(json.expires_on) * 1000;
    return { token: json.access_token, expiresOnMs: Number.isFinite(expiresOnMs) && expiresOnMs > 0 ? expiresOnMs : Date.now() + 60 * 60 * 1000 };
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
    const json = JSON.parse(out);
    let expiresOnMs = Number(json.expires_on) * 1000;
    if (!Number.isFinite(expiresOnMs) || expiresOnMs <= 0) {
      // Older CLIs only return local time, e.g. "2026-11-10 12:34:56.000000".
      expiresOnMs = Date.parse(String(json.expiresOn ?? '').replace(' ', 'T'));
    }
    if (!json.accessToken) throw new Error('Azure CLI did not return an access token');
    return { token: json.accessToken, expiresOnMs: Number.isFinite(expiresOnMs) ? expiresOnMs : Date.now() + 30 * 60 * 1000 };
  };
}

/** @param {string[]} args @returns {Promise<string>} */
function runAzureCli(args) {
  return new Promise((resolve, reject) => {
    // `az` is a .cmd shim on Windows, which needs a shell. Arguments are constants, never user input.
    execFile('az', args, { shell: process.platform === 'win32', timeout: 30_000, windowsHide: true }, (err, stdout, stderr) => {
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
export function cachedTokenProvider(source, { refreshMarginMs = 5 * 60 * 1000, now = Date.now } = {}) {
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
 * Parse an Azure Storage connection string into a Table endpoint + shared key.
 * @param {string} connectionString
 * @returns {{tableEndpoint: string, account: string, key: string}}
 */
export function parseConnectionString(connectionString) {
  /** @type {Record<string, string>} */
  const parts = {};
  for (const segment of connectionString.split(';')) {
    const i = segment.indexOf('=');
    if (i > 0) parts[segment.slice(0, i).trim()] = segment.slice(i + 1).trim();
  }
  if (/^true$/i.test(parts.UseDevelopmentStorage ?? '')) {
    return { tableEndpoint: `http://127.0.0.1:10002/${DEV_ACCOUNT}`, account: DEV_ACCOUNT, key: DEV_KEY };
  }
  const account = parts.AccountName;
  const key = parts.AccountKey;
  if (!account || !key) {
    throw new Error('AZURE_STORAGE_CONNECTION_STRING must include AccountName and AccountKey (SAS connection strings are not supported).');
  }
  const protocol = parts.DefaultEndpointsProtocol || 'https';
  const suffix = parts.EndpointSuffix || 'core.windows.net';
  const tableEndpoint = (parts.TableEndpoint || `${protocol}://${account}.table.${suffix}`).replace(/\/+$/, '');
  return { tableEndpoint, account, key };
}

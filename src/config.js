// @ts-check
/**
 * Runtime configuration, read once from environment variables.
 * Names here are a contract with the Azure infrastructure (App Service app settings) — don't rename.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));

/**
 * @typedef {Object} Config
 * @property {string} nodeEnv
 * @property {boolean} isProduction
 * @property {boolean} onAppService            true when running on Azure App Service (WEBSITE_SITE_NAME is set)
 * @property {number} port
 * @property {string | null} siteUrl           absolute origin, e.g. "https://sidefx.example" (no trailing slash)
 * @property {string | null} canonicalHost     redirect all other hosts here (301)
 * @property {string} formSecret
 * @property {boolean} formSecretGenerated     true when FORM_SECRET was not provided
 * @property {number} formMinSeconds
 * @property {number} rateLimitMax
 * @property {number} rateLimitWindowSeconds
 * @property {{tableEndpoint: string | null, connectionString: string | null, clientId: string | null, tableName: string, dataDir: string}} storage
 * @property {{endpoint: string | null, header: string | null}} identity   App Service managed identity endpoint
 * @property {string} adminUser
 * @property {string | null} adminPassword     admin UI is disabled when null
 * @property {number} trustProxyHops
 * @property {string} logLevel
 * @property {string} version
 * @property {string} build    image tag baked in at build time (BUILD_ID); 'dev' when run from source
 */

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {Config}
 */
export function loadConfig(env = process.env) {
  const nodeEnv = str(env.NODE_ENV) ?? 'development';
  const isProduction = nodeEnv === 'production';
  const onAppService = Boolean(str(env.WEBSITE_SITE_NAME));
  const providedSecret = str(env.FORM_SECRET);

  const tableName = str(env.LEADS_TABLE_NAME) ?? 'leads';
  if (!/^[A-Za-z][A-Za-z0-9]{2,62}$/.test(tableName)) {
    throw new Error(`LEADS_TABLE_NAME "${tableName}" is not a valid Azure table name (3-63 alphanumerics, starting with a letter).`);
  }

  // On App Service, /home is persistent and survives redeploys (wwwroot does not).
  const defaultDataDir = onAppService ? '/home/data' : 'data';

  return {
    nodeEnv,
    isProduction,
    onAppService,
    port: int(env.PORT, 3000),
    siteUrl: origin(env.SITE_URL),
    canonicalHost: str(env.CANONICAL_HOST)?.toLowerCase() ?? null,
    formSecret: providedSecret ?? crypto.randomBytes(32).toString('hex'),
    formSecretGenerated: !providedSecret,
    formMinSeconds: num(env.FORM_MIN_SECONDS, 2),
    rateLimitMax: int(env.RATE_LIMIT_MAX, 5),
    rateLimitWindowSeconds: int(env.RATE_LIMIT_WINDOW_SECONDS, 600),
    storage: {
      tableEndpoint: str(env.AZURE_STORAGE_TABLE_ENDPOINT)?.replace(/\/+$/, '') ?? null,
      connectionString: str(env.AZURE_STORAGE_CONNECTION_STRING),
      clientId: str(env.AZURE_CLIENT_ID),
      tableName,
      dataDir: path.resolve(ROOT_DIR, str(env.DATA_DIR) ?? defaultDataDir),
    },
    identity: {
      endpoint: str(env.IDENTITY_ENDPOINT),
      header: str(env.IDENTITY_HEADER),
    },
    adminUser: str(env.ADMIN_USER) ?? 'admin',
    adminPassword: env.ADMIN_PASSWORD ? env.ADMIN_PASSWORD : null,
    trustProxyHops: int(env.TRUST_PROXY_HOPS, onAppService ? 1 : 0),
    logLevel: str(env.LOG_LEVEL)?.toLowerCase() ?? (isProduction ? 'info' : 'debug'),
    version: String(pkg.version ?? '0.0.0'),
    build: str(env.BUILD_ID) ?? 'dev',
  };
}

/** @param {string | undefined} v */
function str(v) {
  const s = v?.trim();
  return s ? s : null;
}

/** @param {string | undefined} v @param {number} fallback */
function int(v, fallback) {
  const n = Number.parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** @param {string | undefined} v @param {number} fallback */
function num(v, fallback) {
  const n = Number.parseFloat(String(v ?? ''));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** @param {string | undefined} v */
function origin(v) {
  const s = str(v);
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocol');
    return u.origin;
  } catch {
    throw new Error(`SITE_URL "${s}" must be an absolute http(s) URL, e.g. https://sidefx.example`);
  }
}

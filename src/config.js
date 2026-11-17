// @ts-check
/**
 * Runtime configuration, read once from environment variables.
 *
 * The variables and their rules are a contract: contracts/env.schema.json. It is compiled into
 * src/generated/validators/env.js, and loadConfig() refuses to start on any violation (fail fast).
 * Delivery files (Dockerfile, deploy script, Bicep, .env.example) are validated against the same
 * schema in CI, so a setting can't be renamed or mistyped in one place only.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate as validateEnvContract } from './generated/validators/env.js';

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
 * @property {{tableEndpoint: string | null, blobEndpoint: string | null, contentContainer: string, connectionString: string | null, clientId: string | null, tableName: string, dataDir: string}} storage
 * @property {{endpoint: string | null, header: string | null}} identity   App Service managed identity endpoint
 * @property {{origin: string | null, sessionKey: string | null, previousSessionKey: string | null}} sfxApi
 *   the declared SideFX API (docs/sfx-api-integration-plan.md): admin sign-in with a SideFX identity is
 *   enabled exactly when `origin` is set, and the env contract then requires `sessionKey`
 * @property {{server: string | null, database: string | null, user: string | null, password: string | null}} estateDatabase
 *   the estate's own database, for authoring a capability there without the estate (src/server/workbench/estate-database.js):
 *   configured exactly when `server` is set (the env contract then requires `database`); Entra sign-in unless `user` is set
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
  assertEnvContract(env);

  const nodeEnv = str(env.NODE_ENV) ?? 'development';
  const isProduction = nodeEnv === 'production';
  const onAppService = Boolean(str(env.WEBSITE_SITE_NAME));
  const providedSecret = str(env.FORM_SECRET);
  const tableName = str(env.LEADS_TABLE_NAME) ?? 'leads';

  // The file stores are a development fallback: production requires Azure Table and Blob storage (env contract).
  // Code-based App Service keeps /home across restarts; the container image sets DATA_DIR=/app/data.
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
      blobEndpoint: str(env.AZURE_STORAGE_BLOB_ENDPOINT)?.replace(/\/+$/, '') ?? null,
      contentContainer: str(env.CONTENT_CONTAINER) ?? 'content',
      connectionString: str(env.AZURE_STORAGE_CONNECTION_STRING),
      clientId: str(env.AZURE_CLIENT_ID),
      tableName,
      dataDir: path.resolve(ROOT_DIR, str(env.DATA_DIR) ?? defaultDataDir),
    },
    identity: {
      endpoint: str(env.IDENTITY_ENDPOINT),
      header: str(env.IDENTITY_HEADER),
    },
    sfxApi: {
      origin: str(env.SFX_API_ORIGIN),
      sessionKey: str(env.SESSION_KEY),
      previousSessionKey: str(env.SESSION_KEY_PREVIOUS),
    },
    estateDatabase: {
      server: str(env.ESTATE_DATABASE_SERVER),
      database: str(env.ESTATE_DATABASE_NAME),
      user: str(env.ESTATE_DATABASE_USER),
      password: env.ESTATE_DATABASE_PASSWORD ? env.ESTATE_DATABASE_PASSWORD : null,
    },
    adminUser: str(env.ADMIN_USER) ?? 'admin',
    adminPassword: env.ADMIN_PASSWORD ? env.ADMIN_PASSWORD : null,
    trustProxyHops: int(env.TRUST_PROXY_HOPS, onAppService ? 1 : 0),
    logLevel: str(env.LOG_LEVEL)?.toLowerCase() ?? (isProduction ? 'info' : 'debug'),
    version: String(pkg.version ?? '0.0.0'),
    build: str(env.BUILD_ID) ?? 'dev',
  };
}

/** Values the error message may show; anything secret-looking is reported by name only. */
const SECRET = /SECRET|PASSWORD|CONNECTION_STRING|HEADER|KEY/;

/**
 * Validate the app's environment against contracts/env.schema.json. Blank values count as unset,
 * matching how loadConfig reads them. Throws one error listing every violation.
 * @param {Record<string, string | undefined>} env
 */
export function assertEnvContract(env) {
  /** @type {Record<string, string>} */
  const present = {};
  for (const [name, value] of Object.entries(env)) {
    if (typeof value !== 'string' || value.trim() === '') continue;
    present[name] = name === 'ADMIN_PASSWORD' ? value : value.trim();
  }
  if (validateEnvContract(present)) return;

  // Generated (Ajv standalone) validators report failures on a runtime `.errors` property.
  /** @type {{errors?: {keyword: string, instancePath: string, schemaPath: string, params: Record<string, any>, message?: string}[] | null}} */
  const outcome = /** @type {any} */ (validateEnvContract);
  const problems = (outcome.errors ?? [])
    .filter((e) => e.keyword !== 'if')
    .map((e) => {
      if (e.keyword === 'required') {
        const when = e.schemaPath.includes('/then/') ? ' when NODE_ENV=production' : '';
        return `${e.params.missingProperty} is required${when}`;
      }
      const name = e.instancePath.replace(/^\//, '');
      const shown = SECRET.test(name) ? '' : ` (got "${present[name]}")`;
      return `${name} ${e.message}${shown}`;
    });
  throw new Error(`Invalid configuration (contracts/env.schema.json):\n  - ${[...new Set(problems)].join('\n  - ')}`);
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

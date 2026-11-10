// @ts-check
/**
 * /healthz (liveness: no dependencies) and /healthz/ready (storage reachable).
 * Payloads are contracts: contracts/health.schema.json and contracts/health-ready.schema.json.
 */
import { errorFields } from '../lib/logger.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/**
 * `policy` is the HTTP policy's `health` section and `endpoints` the system endpoints, both contracted
 * data (contracts/policy/http.schema.json, contracts/policy/endpoints.schema.json).
 * @param {{
 *   config: {version: string, build: string},
 *   store: import('../store/keys.js').LeadStore,
 *   logger: import('../lib/logger.js').Logger,
 *   http: import('../lib/http.js').Http,
 *   policy: {readinessTimeoutSeconds: number},
 *   endpoints: {health: string},
 *   now: () => number,
 *   startedAt: number,
 * }} deps
 */
export function createHealth({ config, store, logger, http, policy, endpoints, now, startedAt }) {
  const readyTimeoutMs = policy.readinessTimeoutSeconds * 1000;
  /** @param {Req} req @param {Res} res @param {string} pathname */
  return async function health(req, res, pathname) {
    if (pathname === endpoints.health) {
      // `build` lets deploys confirm the NEW container is serving, not the old one still draining.
      return http.sendJson(req, res, 200, { status: 'ok', version: config.version, build: config.build, uptimeSeconds: Math.round((now() - startedAt) / 1000) });
    }
    // `store` lets a deploy refuse an instance that fell back to the local file store; error details stay in the logs.
    try {
      await withTimeout(store.check(), readyTimeoutMs);
      http.sendJson(req, res, 200, { status: 'ok', store: store.kind, checks: { storage: 'ok' } });
    } catch (err) {
      logger.warn('readiness check failed', { store: store.kind, ...errorFields(err) });
      http.sendJson(req, res, 503, { status: 'degraded', store: store.kind, checks: { storage: 'error' } });
    }
  };
}

/**
 * @template T
 * @param {Promise<T>} promise @param {number} ms
 * @returns {Promise<T>}
 */
function withTimeout(promise, ms) {
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
  });
  return /** @type {Promise<T>} */ (Promise.race([promise, timeout]).finally(() => clearTimeout(timer)));
}

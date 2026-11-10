// @ts-check
/**
 * /healthz (liveness: no dependencies) and /healthz/ready (storage reachable).
 * Payloads are contracts: contracts/health.schema.json and contracts/health-ready.schema.json.
 */
import { sendJson } from '../lib/http.js';
import { errorFields } from '../lib/logger.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

const READY_TIMEOUT_MS = 5000;

/**
 * @param {{
 *   config: {version: string, build: string},
 *   store: import('../store/keys.js').LeadStore,
 *   logger: import('../lib/logger.js').Logger,
 *   now: () => number,
 *   startedAt: number,
 * }} deps
 */
export function createHealth({ config, store, logger, now, startedAt }) {
  /** @param {Req} req @param {Res} res @param {string} pathname */
  return async function health(req, res, pathname) {
    if (pathname === '/healthz') {
      // `build` lets deploys confirm the NEW container is serving, not the old one still draining.
      return sendJson(req, res, 200, { status: 'ok', version: config.version, build: config.build, uptimeSeconds: Math.round((now() - startedAt) / 1000) });
    }
    // `store` lets a deploy refuse an instance that fell back to the local file store; error details stay in the logs.
    try {
      await withTimeout(store.check(), READY_TIMEOUT_MS);
      sendJson(req, res, 200, { status: 'ok', store: store.kind, checks: { storage: 'ok' } });
    } catch (err) {
      logger.warn('readiness check failed', { store: store.kind, ...errorFields(err) });
      sendJson(req, res, 503, { status: 'degraded', store: store.kind, checks: { storage: 'error' } });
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

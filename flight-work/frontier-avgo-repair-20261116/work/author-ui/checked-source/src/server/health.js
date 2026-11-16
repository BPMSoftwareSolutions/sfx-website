// @ts-check
/**
 * /healthz (liveness: no dependencies) and /healthz/ready (lead storage and content storage reachable).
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
 *   content: import('../store/content/documents.js').ContentStore,
 *   logger: import('../lib/logger.js').Logger,
 *   http: import('../lib/http.js').Http,
 *   policy: {readinessTimeoutSeconds: number},
 *   endpoints: {health: string},
 *   now: () => number,
 *   startedAt: number,
 *   identity: {last: () => 'ok'|'unavailable'|'unknown'} | null,
 * }} deps
 */
export function createHealth({ config, store, content, logger, http, policy, endpoints, now, startedAt, identity }) {
  const readyTimeoutMs = policy.readinessTimeoutSeconds * 1000;

  /**
   * One readiness check: 'ok', or 'error' with the details in the logs only.
   * @param {'storage'|'content'} check @param {string} kind @param {() => Promise<void>} probe
   * @returns {Promise<'ok'|'error'>}
   */
  async function run(check, kind, probe) {
    try {
      await withTimeout(probe(), readyTimeoutMs);
      return 'ok';
    } catch (err) {
      logger.warn('readiness check failed', { check, store: kind, ...errorFields(err) });
      return 'error';
    }
  }

  /** @param {Req} req @param {Res} res @param {string} pathname */
  return async function health(req, res, pathname) {
    if (pathname === endpoints.health) {
      // `build` lets deploys confirm the NEW container is serving, not the old one still draining.
      return http.sendJson(req, res, 200, { status: 'ok', version: config.version, build: config.build, uptimeSeconds: Math.round((now() - startedAt) / 1000) });
    }
    // `store` and `content` let a deploy refuse an instance that fell back to a local file store; error
    // details stay in the logs.
    const [storage, contentCheck] = await Promise.all([run('storage', store.kind, () => store.check()), run('content', content.kind, () => content.check())]);
    const ok = storage === 'ok' && contentCheck === 'ok';
    // Identity is reported for operators and never moves `status` (docs/sfx-api-integration-plan.md, H7): an API
    // outage must never stall a website deploy. `last` is the client's most recent outcome, never a live probe.
    const identityState = { kind: identity ? 'sfx-api' : 'disabled', last: identity ? identity.last() : 'unknown' };
    http.sendJson(req, res, ok ? 200 : 503, { status: ok ? 'ok' : 'degraded', store: store.kind, content: content.kind, checks: { storage, content: contentCheck }, identity: identityState });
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

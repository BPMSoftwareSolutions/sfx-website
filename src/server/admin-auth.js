// @ts-check
/**
 * The admin gate: HTTP Basic authentication and failed-attempt lockout for everything under /admin (the
 * lead inbox and the content-management interface). One limiter serves both, so failures anywhere under
 * /admin count toward the same lockout. Bounds come from the HTTP policy's `admin.authFailures`; the realm
 * and messages are injected copy.
 */
import { clientIp } from '../lib/client-ip.js';
import { checkCredentials, parseBasicAuth } from '../lib/basic-auth.js';
import { createRateLimiter } from '../lib/rate-limit.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/**
 * @typedef {Object} GateCopy
 * @property {string} realm                       Basic auth realm (no quotes; contract-checked)
 * @property {{title: string, text: string}} tooManyAttempts
 * @property {{title: string, text: string}} signIn
 */

/**
 * @param {{
 *   config: {adminUser: string, adminPassword: string | null, trustProxyHops: number},
 *   logger: import('../lib/logger.js').Logger,
 *   policy: import('../policy/http.js').HttpPolicy,
 *   now: () => number,
 *   copy: GateCopy,
 *   respond: import('./respond.js').Responder,
 * }} deps
 */
export function createAdminGate({ config, logger, policy, now, copy, respond }) {
  const { authFailures } = policy.admin;
  const limiter = createRateLimiter({
    max: authFailures.max,
    windowMs: authFailures.windowSeconds * 1000,
    maxKeys: policy.limits.rateLimiterMaxKeys,
    now,
  });

  return {
    /** Whether admin is enabled at all (ADMIN_PASSWORD set); disabled admin answers 404. */
    enabled: () => Boolean(config.adminPassword),

    /**
     * Mark the response private to crawlers, then authenticate. Sends 429 (locked out) or 401 (missing or
     * wrong credentials) and returns null; returns the signed-in user otherwise.
     * @param {Req} req @param {Res} res
     * @returns {string | null}
     */
    authenticate(req, res) {
      res.setHeader('X-Robots-Tag', policy.headers.privateRobots);
      const ip = clientIp(req, config.trustProxyHops);
      const limiterKey = `admin:${ip}`;
      if (limiter.isBlocked(limiterKey)) {
        respond.sendSimple(req, res, 429, copy.tooManyAttempts.title, copy.tooManyAttempts.text, { 'Retry-After': String(authFailures.windowSeconds) });
        return null;
      }
      const header = req.headers.authorization;
      if (!config.adminPassword || !checkCredentials(parseBasicAuth(header), config.adminUser, config.adminPassword)) {
        // Browsers always make one unauthenticated request first; only count wrong credentials.
        if (header) {
          limiter.hit(limiterKey);
          logger.warn('admin authentication failed', { ip });
        }
        respond.sendSimple(req, res, 401, copy.signIn.title, copy.signIn.text, {
          'WWW-Authenticate': `Basic realm="${copy.realm}", charset="UTF-8"`,
        });
        return null;
      }
      return config.adminUser;
    },
  };
}

/** @typedef {ReturnType<typeof createAdminGate>} AdminGate */

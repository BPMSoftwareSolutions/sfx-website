// @ts-check
/**
 * The admin gate: authentication and failed-attempt lockout for everything under /admin (the lead inbox and
 * the content-management interface). One limiter serves every way in, so failures anywhere under /admin
 * count toward the same lockout. Bounds come from the HTTP policy's `admin.authFailures`; the realm and
 * messages are injected copy.
 *
 * It answers one question for every admin request: which viewer is this (src/server/viewer.js), and may they
 * use this surface (`role`)? Two ways in (docs/sfx-api-integration-plan.md, Phase 1):
 *   - HTTP Basic with ADMIN_PASSWORD: the only way while identity sign-in is disabled (SFX_API_ORIGIN
 *     unset), exactly as before; the break-glass way (decision HD6) once it is enabled.
 *   - A sealed session (src/server/session.js) from signing in with a SideFX identity, admitted by the
 *     access policy (src/policy/access.json).
 *
 * FOUNDATION: Basic only. The session path, the sign-in redirect and role checks for identity viewers are
 * plan items I1.2–I1.5.
 */
import { clientIp } from '../lib/client-ip.js';
import { checkCredentials, parseBasicAuth } from '../lib/basic-auth.js';
import { createRateLimiter } from '../lib/rate-limit.js';
import { ALL_ROLES } from './viewer.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('./viewer.js').Viewer} Viewer */
/** @typedef {import('./viewer.js').Role} Role */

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
 *   sessions: import('./session.js').Sessions,
 * }} deps
 */
export function createAdminGate({ config, logger, policy, now, copy, respond, sessions }) {
  const { authFailures } = policy.admin;
  const limiter = createRateLimiter({
    max: authFailures.max,
    windowMs: authFailures.windowSeconds * 1000,
    maxKeys: policy.limits.rateLimiterMaxKeys,
    now,
  });
  void sessions;

  return {
    /** Whether admin is enabled at all (ADMIN_PASSWORD set); disabled admin answers 404. */
    enabled: () => Boolean(config.adminPassword),

    /** The shared lockout, for every way in (sign-in counts its refusals here too). */
    limiter,

    /**
     * Mark the response private to crawlers, then authenticate. Sends 429 (locked out) or 401 (missing or
     * wrong credentials) and resolves null; resolves the viewer otherwise.
     * @param {Req} req @param {Res} res @param {Role} role  the surface being used
     * @returns {Promise<Viewer | null>}
     */
    async authenticate(req, res, role) {
      void role;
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
      return { kind: 'basic', name: config.adminUser, roles: [...ALL_ROLES], session: false };
    },
  };
}

/** @typedef {ReturnType<typeof createAdminGate>} AdminGate */

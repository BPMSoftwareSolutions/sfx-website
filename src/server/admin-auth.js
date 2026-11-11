// @ts-check
/**
 * The admin gate: authentication and failed-attempt lockout for everything under /admin (the lead inbox and
 * the content-management interface). One limiter serves every way in (Basic, sign-in, break-glass), so
 * failures anywhere under /admin count toward the same lockout. Bounds come from the HTTP policy's
 * `admin.authFailures`; the realm and messages are injected copy.
 *
 * It answers one question for every admin request: which viewer is this (src/server/viewer.js), and may they
 * use this surface (`role`)? Two ways in (docs/sfx-api-integration-plan.md, Phase 1):
 *   - HTTP Basic with ADMIN_PASSWORD: the only way while identity sign-in is disabled (SFX_API_ORIGIN
 *     unset), exactly as before; afterwards accepted whenever a browser or script presents it (the
 *     break-glass way, decision HD6), but never asked for except at the break-glass route.
 *   - A sealed session (src/server/session.js): from signing in with a SideFX identity, admitted by the
 *     access policy (src/policy/access.json), or from the break-glass route.
 *
 * With identity enabled, a request with neither is sent to the sign-in page (303) with the path it asked for,
 * and a viewer whose roles don't include the surface is refused (403). An identity session the API could not
 * recheck in time is refused (503), never trusted (H9).
 */
import { clientIp } from '../lib/client-ip.js';
import { checkCredentials, parseBasicAuth } from '../lib/basic-auth.js';
import { createRateLimiter } from '../lib/rate-limit.js';
import { readQuery } from '../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../generated/query.js';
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
 * The return path a sign-in should come back to, when the query contract accepts it (contracts/query/signin:
 * a path in the admin URL space), and it is not one of the identity endpoints themselves.
 * @param {string} candidate @param {string[]} excluded
 * @returns {string | undefined}
 */
export function validReturn(candidate, excluded) {
  const query = readQuery(/** @type {any} */ (querySchemas).signin, /** @type {any} */ (queryValidators).signin, new URLSearchParams({ return: candidate }));
  const path = query.return;
  if (typeof path !== 'string') return undefined;
  const bare = path.split('?')[0];
  return excluded.includes(bare) ? undefined : path;
}

/**
 * @param {{
 *   config: {adminUser: string, adminPassword: string | null, trustProxyHops: number},
 *   logger: import('../lib/logger.js').Logger,
 *   policy: import('../policy/http.js').HttpPolicy,
 *   now: () => number,
 *   copy: GateCopy,
 *   respond: import('./respond.js').Responder,
 *   http: import('../lib/http.js').Http,
 *   sessions: import('./session.js').Sessions,
 *   endpoints: {adminSignIn: string, adminSignOut: string, adminBreakGlass: string},
 *   identityCopy: {signIn: {title: string}, notices: Record<string, string>},
 * }} deps
 */
export function createAdminGate({ config, logger, policy, now, copy, respond, http, sessions, endpoints, identityCopy }) {
  const { authFailures } = policy.admin;
  const limiter = createRateLimiter({
    max: authFailures.max,
    windowMs: authFailures.windowSeconds * 1000,
    maxKeys: policy.limits.rateLimiterMaxKeys,
    now,
  });
  const identityPaths = [endpoints.adminSignIn, endpoints.adminSignOut, endpoints.adminBreakGlass];

  /** @param {Req} req */
  const lockoutKey = (req) => `admin:${clientIp(req, config.trustProxyHops)}`;

  /** @param {Req} req @param {Res} res */
  const sendLocked = (req, res) =>
    respond.sendSimple(req, res, 429, copy.tooManyAttempts.title, copy.tooManyAttempts.text, { 'Retry-After': String(authFailures.windowSeconds) });

  /**
   * Send the visitor to sign in, carrying where they were going (and why, when a session ended).
   * @param {Res} res @param {Req} req @param {string | undefined} notice
   */
  function toSignIn(res, req, notice) {
    const back = validReturn(String(req.url ?? ''), identityPaths);
    const params = new URLSearchParams();
    if (back) params.set('return', back);
    if (notice) params.set('notice', notice);
    const qs = params.toString();
    http.redirect(res, 303, qs ? `${endpoints.adminSignIn}?${qs}` : endpoints.adminSignIn);
  }

  return {
    /** Whether admin is enabled at all: ADMIN_PASSWORD set, or identity sign-in enabled. Disabled admin answers 404. */
    enabled: () => Boolean(config.adminPassword) || sessions.enabled,

    /** The shared lockout key for a request, and the limiter every way in counts its failures on. */
    lockoutKey,
    limiter,
    sendLocked,

    /**
     * Mark the response private to crawlers, then authenticate. Sends the refusal (429 locked out, 401 Basic
     * challenge, 303 to sign-in, 403 role, 503 identity unavailable) and resolves null; resolves the viewer
     * otherwise.
     * @param {Req} req @param {Res} res @param {Role} role  the surface being used
     * @returns {Promise<Viewer | null>}
     */
    async authenticate(req, res, role) {
      res.setHeader('X-Robots-Tag', policy.headers.privateRobots);
      const key = lockoutKey(req);
      if (limiter.isBlocked(key)) {
        sendLocked(req, res);
        return null;
      }
      const header = req.headers.authorization;
      const basicOk = Boolean(config.adminPassword) && checkCredentials(parseBasicAuth(header), config.adminUser, /** @type {string} */ (config.adminPassword));
      if (basicOk) return { kind: 'basic', name: config.adminUser, roles: [...ALL_ROLES], session: false };

      // Wrong Basic credentials, or Basic is the only way in: challenge, as before identity sign-in.
      if (header || !sessions.enabled) {
        // Browsers always make one unauthenticated request first; only count wrong credentials.
        if (header) {
          limiter.hit(key);
          logger.warn('admin authentication failed', { ip: key.slice('admin:'.length) });
        }
        respond.sendSimple(req, res, 401, copy.signIn.title, copy.signIn.text, {
          'WWW-Authenticate': `Basic realm="${copy.realm}", charset="UTF-8"`,
        });
        return null;
      }

      const read = await sessions.read(req, res, { write: req.method === 'POST' });
      if (read.state === 'viewer' && read.viewer.roles.includes(role)) return read.viewer;
      if (req.method === 'POST') req.resume(); // refused: drain the unread body so the client reads the answer
      if (read.state === 'viewer') {
        respond.sendSimple(req, res, 403, identityCopy.signIn.title, identityCopy.notices['not-admitted']);
      } else if (read.state === 'unavailable') {
        respond.sendSimple(req, res, 503, identityCopy.signIn.title, identityCopy.notices.unavailable);
      } else {
        toSignIn(res, req, read.state === 'none' ? undefined : read.state === 'not-admitted' ? 'not-admitted' : 'ended');
      }
      return null;
    },
  };
}

/** @typedef {ReturnType<typeof createAdminGate>} AdminGate */

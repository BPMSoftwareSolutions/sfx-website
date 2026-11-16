// @ts-check
/**
 * The admin session (Ring 0; docs/sfx-api-integration-plan.md, section 4.4 and H5, H6, H9).
 *
 * One cookie, named and shaped by src/policy/sfx-api.json (`session.cookie`, every attribute const in its
 * contract), holding a sealed payload (src/lib/seal.js) that is validated against
 * contracts/identity/session.schema.json after unsealing. Two kinds:
 *   - identity: from signing in with a SideFX identity. Carries the API bearer, so it is rechecked against the
 *     API (src/sfx-api/identity.js readSession) when older than `recheckSeconds`, or `writeRecheckSeconds` for
 *     a POST, and resealed with the new verifiedAt. `ended` clears it; `unavailable` past the bound fails
 *     closed (H9).
 *   - basic: issued by the break-glass route after Basic authentication (decision HD6). No API credential,
 *     no recheck; refused once ADMIN_PASSWORD is unset or ADMIN_USER changes.
 *
 * Read only on the admin URL space (the admin gate and the sign-in routes are its only callers): no public page
 * ever reads the cookie (H6, guard G13). A tampered, foreign-key, expired or contract-violating cookie is
 * refused and cleared, never trusted. Nothing here logs a bearer, a session id or the sealed value (H5).
 */
import { validate as validateSession } from '../generated/validators/identity-session.js';
import { describeErrors } from '../lib/validate.js';
import { ALL_ROLES } from './viewer.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('./viewer.js').Viewer} Viewer */
/** @typedef {import('../policy/access.js').AccessEntry} AccessEntry */
/**
 * The unsealed payload (contracts/identity/session.schema.json).
 * @typedef {{v: 1, kind: 'identity', token: string, sessionId: string, principalId: string, expiresAt: string, verifiedAt: string}} IdentityPayload
 * @typedef {{v: 1, kind: 'basic', name: string, expiresAt: string, verifiedAt: string}} BasicPayload
 * @typedef {IdentityPayload | BasicPayload} Payload
 */
/**
 * What a request's session cookie amounts to.
 *   none          no session cookie
 *   viewer        a live session: the viewer it names
 *   refused       a cookie that is not a valid session of this site (cleared)
 *   ended         a session that has ended: expired, revoked or signed out elsewhere (cleared)
 *   not-admitted  a live identity session whose principal the access policy no longer admits (cleared)
 *   unavailable   an identity session due for a recheck the API could not answer: fail closed (kept)
 * @typedef {{state: 'viewer', viewer: Viewer} | {state: 'none'|'refused'|'ended'|'not-admitted'|'unavailable'}} SessionRead
 */

/**
 * @param {{
 *   policy: import('../policy/sfx-api.js').SfxApiPolicy['session'],
 *   sealer: import('../lib/seal.js').Sealer | null,
 *   identity: import('../sfx-api/identity.js').Identity | null,
 *   access: import('../policy/access.js').AccessPolicy,
 *   config: {adminUser: string, adminPassword: string | null},
 *   logger: import('../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 */
export function createSessions({ policy, sealer, identity, access, config, logger, now }) {
  const enabled = Boolean(identity && sealer);
  const { cookie } = policy;
  /** Principals by lower-cased id: the API's ids are compared case-insensitively. */
  const admittedBy = new Map(access.principals.map((e) => [e.principalId.toLowerCase(), e]));
  const iso = (/** @type {number} */ t) => new Date(t).toISOString();
  /**
   * Who is told when a person's identity session ends on this site: expired, refused by its recheck, no longer
   * admitted, or signed out. The workbench's followers subscribe, so a bearer never outlives its session (X11,
   * docs/gcp-integration-plan.md). A listener's failure never changes the answer.
   * @type {Set<(principalId: string) => void>}
   */
  const endListeners = new Set();
  /** @param {string} principalId */
  const ended = (principalId) => {
    for (const listener of endListeners) {
      try {
        listener(principalId.toLowerCase());
      } catch (err) {
        logger.error('session end listener failed', { error: err instanceof Error ? err.name : 'unknown' });
      }
    }
  };

  /** @returns {import('../lib/seal.js').Sealer} */
  const seal = () => {
    if (!sealer) throw new Error('admin sessions are disabled (SESSION_KEY is not set)');
    return sealer;
  };

  /**
   * The session cookie's value, when the request carries exactly one. Two cookies of that name (one planted
   * by a sibling host, say) are refused rather than guessed between.
   * @param {Req} req @returns {string | null}
   */
  function cookieValue(req) {
    const header = req.headers.cookie;
    if (typeof header !== 'string' || !header) return null;
    const values = header
      .split(';')
      .map((p) => p.trim())
      .filter((p) => p.startsWith(`${cookie.name}=`))
      .map((p) => p.slice(cookie.name.length + 1));
    return values.length === 1 && values[0] ? values[0] : null;
  }

  /**
   * Set the cookie with exactly the policy's attributes, in the order contracts/observed/response-headers
   * pins. The value is base64url with dots (src/lib/seal.js), so it needs no escaping.
   * @param {Res} res @param {string} value @param {number} maxAgeSeconds
   */
  function setCookie(res, value, maxAgeSeconds) {
    const attrs = [
      `${cookie.name}=${value}`,
      `Path=${cookie.path}`,
      `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
      cookie.httpOnly ? 'HttpOnly' : '',
      cookie.secure ? 'Secure' : '',
      `SameSite=${cookie.sameSite}`,
    ].filter(Boolean);
    res.setHeader('Set-Cookie', attrs.join('; '));
  }

  /** @param {Res} res @param {Payload} payload */
  function write(res, payload) {
    setCookie(res, seal().seal(payload), (Date.parse(payload.expiresAt) - now()) / 1000);
  }

  /** @param {Res} res */
  function clear(res) {
    setCookie(res, '', 0);
  }

  /**
   * The cookie's payload, unsealed and validated, without any recheck: null when absent or not a valid
   * session of this site. `present`: the request carried the cookie. `current`: sealed with the current key.
   * @param {Req} req @returns {{payload: Payload | null, present: boolean, current: boolean}}
   */
  function unsealed(req) {
    const value = cookieValue(req);
    if (!value || !sealer) return { payload: null, present: value !== null, current: false };
    const opened = sealer.unseal(value);
    if (opened.ok === false) {
      logger.warn('admin session refused: not sealed by this site', { reason: opened.reason });
      return { payload: null, present: true, current: false };
    }
    if (!validateSession(opened.value)) {
      logger.warn('admin session refused: violates contracts/identity/session.schema.json', { problems: describeErrors(validateSession.errors) });
      return { payload: null, present: true, current: false };
    }
    return { payload: /** @type {Payload} */ (opened.value), present: true, current: opened.current };
  }

  /** @param {string} principalId @returns {AccessEntry | null} */
  const admitted = (principalId) => admittedBy.get(principalId.toLowerCase()) ?? null;

  return {
    /** Identity sign-in is enabled: SFX_API_ORIGIN and SESSION_KEY are set (the env contract requires both together). */
    enabled,

    /** The access policy's entry for a principal, compared case-insensitively; null when not admitted. */
    admitted,

    /**
     * The cookie's payload without a recheck (sign-out, signing in over a session): null unless it is a valid
     * session of this site.
     * @param {Req} req @returns {Payload | null}
     */
    peek(req) {
      return unsealed(req).payload;
    },

    /**
     * The viewer a request's session names, rechecked against the API when due. Sets a resealed or clearing
     * cookie on `res` as needed. Call it only on the admin URL space.
     * @param {Req} req @param {Res} res @param {{write: boolean}} opts  write: the request is a POST
     * @returns {Promise<SessionRead>}
     */
    async read(req, res, opts) {
      if (!enabled) return { state: 'none' };
      const opened = unsealed(req);
      if (!opened.payload) {
        if (opened.present) {
          clear(res);
          return { state: 'refused' };
        }
        return { state: 'none' };
      }
      const p = opened.payload;
      const t = now();
      if (!(Date.parse(p.expiresAt) > t)) {
        clear(res);
        if (p.kind === 'identity') ended(p.principalId);
        return { state: 'ended' };
      }

      if (p.kind === 'basic') {
        // The break-glass session is only as good as the password that issued it.
        if (!config.adminPassword || p.name !== config.adminUser) {
          clear(res);
          return { state: 'refused' };
        }
        if (!opened.current) write(res, p);
        return { state: 'viewer', viewer: { kind: 'basic', name: p.name, roles: [...ALL_ROLES], session: true } };
      }

      const entry = admitted(p.principalId);
      if (!entry) {
        clear(res);
        ended(p.principalId);
        return { state: 'not-admitted' };
      }
      const bound = (opts.write ? policy.writeRecheckSeconds : policy.recheckSeconds) * 1000;
      let session = p;
      if (!(t - Date.parse(p.verifiedAt) <= bound)) {
        const api = /** @type {import('../sfx-api/identity.js').Identity} */ (identity);
        const checked = await api.readSession(p.token);
        if (checked.disposition === 'unavailable') return { state: 'unavailable' };
        const same =
          checked.disposition === 'live' &&
          checked.session.principalId.toLowerCase() === p.principalId.toLowerCase() &&
          checked.session.sessionId.toLowerCase() === p.sessionId.toLowerCase();
        if (checked.disposition !== 'live' || !same) {
          clear(res);
          ended(p.principalId);
          return { state: 'ended' };
        }
        const expires = Math.min(Date.parse(p.expiresAt), Date.parse(checked.session.expiresAt));
        session = { ...p, expiresAt: iso(expires), verifiedAt: iso(t) };
        write(res, session);
      } else if (!opened.current) {
        write(res, session);
      }
      return { state: 'viewer', viewer: { kind: 'identity', principalId: p.principalId, name: entry.name, roles: [...entry.roles], session: true } };
    },

    /**
     * Seal a new identity session into the response, expiring at the API's expiry or after the policy's
     * maxAgeSeconds, whichever is sooner.
     * @param {Res} res @param {{token: string, sessionId: string, principalId: string, expiresAt: string}} opened
     */
    issueIdentity(res, opened) {
      const t = now();
      const expires = Math.min(Date.parse(opened.expiresAt), t + policy.maxAgeSeconds * 1000);
      write(res, { v: 1, kind: 'identity', token: opened.token, sessionId: opened.sessionId, principalId: opened.principalId, expiresAt: iso(expires), verifiedAt: iso(t) });
    },

    /** Seal a break-glass session (no API credential) for the Basic user. @param {Res} res @param {string} name */
    issueBasic(res, name) {
      const t = now();
      write(res, { v: 1, kind: 'basic', name, expiresAt: iso(t + policy.maxAgeSeconds * 1000), verifiedAt: iso(t) });
    },

    /** Clear the cookie. @param {Res} res */
    clear,

    /**
     * Subscribe to the end of identity sessions (X11): called with the principal id, lower case.
     * @param {(principalId: string) => void} listener
     */
    onEnd(listener) {
      endListeners.add(listener);
    },

    /** Tell the listeners a person signed out (src/server/sign-in.js). @param {string} principalId */
    ended,
  };
}

/** @typedef {ReturnType<typeof createSessions>} Sessions */

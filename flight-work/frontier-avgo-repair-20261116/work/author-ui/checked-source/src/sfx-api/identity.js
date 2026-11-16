// @ts-check
/**
 * Identity through the declared SideFX API (Ring 0; docs/sfx-api-integration-plan.md, section 4.5): sign in,
 * read a session, sign out. Each operation turns the transport's outcome into one disposition the website
 * acts on, so no caller ever sees an HTTP status, a refusal body or an unvalidated member.
 *
 * Only the members the contracts name are copied out of an answer. Instants are normalized to
 * Date.prototype.toISOString form (contracts/identity/defs.schema.json timestamp); an answer whose expiry
 * can't be read, or has already passed, is treated as unusable rather than trusted.
 */

/**
 * @typedef {{token: string, sessionId: string, principalId: string, expiresAt: string}} OpenedSession
 * @typedef {{principalId: string, sessionId: string, expiresAt: string}} LiveSession
 * @typedef {{disposition: 'signed-in', session: OpenedSession} | {disposition: 'input-invalid'|'rejected'|'throttled'|'unavailable'}} SignInResult
 * @typedef {{disposition: 'live', session: LiveSession} | {disposition: 'ended'|'unavailable'}} SessionReadResult
 * @typedef {{disposition: 'revoked'|'ended'|'unconfirmed'}} SignOutResult
 */

/**
 * @param {{client: import('./client.js').SfxApiClient, now?: () => number}} deps
 */
export function createIdentity({ client, now = Date.now }) {
  /** @param {unknown} v @returns {string | null} a future instant as toISOString, else null */
  const future = (v) => {
    const t = typeof v === 'string' ? Date.parse(v) : NaN;
    return Number.isFinite(t) && t > now() ? new Date(t).toISOString() : null;
  };

  return {
    /**
     * POST /sfx/v1/session. The password is sent once and kept nowhere.
     * @param {{identifier: string, password: string}} credentials
     * @param {{clientIp?: string | null, signal?: AbortSignal}} [opts]
     * @returns {Promise<SignInResult>}
     */
    async openSession(credentials, opts = {}) {
      const outcome = await client.call('openSession', {
        answer: 'session',
        request: { contract: 'signin', body: { identifier: credentials.identifier, password: credentials.password } },
        clientIp: opts.clientIp,
        signal: opts.signal,
      });
      if (outcome.kind === 'invalid-request') return { disposition: 'input-invalid' };
      if (outcome.kind === 'answer') {
        const b = /** @type {any} */ (outcome.body);
        const expiresAt = future(b.expiresAt);
        if (!expiresAt) return { disposition: 'unavailable' };
        return { disposition: 'signed-in', session: { token: b.token, sessionId: b.sessionId, principalId: b.principalId, expiresAt } };
      }
      if (outcome.kind === 'refused') {
        if (outcome.status === 400) return { disposition: 'input-invalid' };
        if (outcome.status === 401) return { disposition: 'rejected' };
        if (outcome.status === 429) return { disposition: 'throttled' };
      }
      return { disposition: 'unavailable' };
    },

    /**
     * GET /sfx/v1/session with the bearer: is this session still live, and whose is it?
     * @param {string} token @param {{signal?: AbortSignal}} [opts]
     * @returns {Promise<SessionReadResult>}
     */
    async readSession(token, opts = {}) {
      const outcome = await client.call('readSession', { answer: 'whoami', token, signal: opts.signal });
      if (outcome.kind === 'answer') {
        const b = /** @type {any} */ (outcome.body);
        const expiresAt = future(b.sessionExpiresAt);
        if (!expiresAt) return { disposition: 'ended' };
        return { disposition: 'live', session: { principalId: b.principalId, sessionId: b.sessionId, expiresAt } };
      }
      if (outcome.kind === 'refused' && outcome.status === 401) return { disposition: 'ended' };
      return { disposition: 'unavailable' };
    },

    /**
     * POST /sfx/v1/session/logout with the bearer. `unconfirmed` means nobody can say the session ended.
     * @param {string} token
     * @returns {Promise<SignOutResult>}
     */
    async revokeSession(token) {
      const outcome = await client.call('revokeSession', { answer: 'signout', token });
      if (outcome.kind === 'answer') return { disposition: 'revoked' };
      if (outcome.kind === 'refused' && outcome.status === 401) return { disposition: 'ended' };
      return { disposition: 'unconfirmed' };
    },

    /** The last call's outcome, for readiness (never a live probe). */
    last: () => client.last(),
  };
}

/** @typedef {ReturnType<typeof createIdentity>} Identity */

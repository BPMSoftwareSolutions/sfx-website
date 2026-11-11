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
 *     no recheck; refused once ADMIN_PASSWORD is unset.
 *
 * Read only on the admin URL space: no public page ever reads the cookie (H6, guard G13). A tampered,
 * foreign-key, expired or contract-violating cookie is refused and cleared, never trusted.
 *
 * FOUNDATION STUB: owned by the identity agent (plan items I1.1, I1.2). `enabled` is the real switch; the
 * methods are not implemented yet.
 */

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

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
export function createSessions(deps) {
  const enabled = Boolean(deps.identity && deps.sealer);
  return {
    /** Identity sign-in is enabled: SFX_API_ORIGIN and SESSION_KEY are set (the env contract requires both together). */
    enabled,
  };
}

/** @typedef {ReturnType<typeof createSessions>} Sessions */

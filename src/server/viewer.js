// @ts-check
/**
 * Who is using the admin surfaces (docs/sfx-api-integration-plan.md, Phase 1): the one shape the admin gate
 * returns (src/server/admin-auth.js), and the forms of it the rest of the server needs.
 *
 *   - a `basic` viewer authenticated with the break-glass Basic credentials (or, while identity sign-in is
 *     disabled, the only admin credentials);
 *   - an `identity` viewer signed in with a SideFX identity, admitted by the access policy (src/policy/access.json).
 *
 * Nothing here holds a credential: no bearer, password or session id reaches a viewer (plan H5).
 */

/** @typedef {import('../policy/access.js').Role} Role */
/**
 * @typedef {{kind: 'basic', name: string, roles: Role[]}
 *   | {kind: 'identity', principalId: string, name: string, roles: Role[]}} Viewer
 */
/** The actor stored content records (contracts/identity/actor.schema.json). @typedef {string | {principalId: string, name: string}} Actor */

/** Every role: a Basic viewer holds the admin password, which has always opened every admin surface. */
export const ALL_ROLES = /** @type {Role[]} */ (['content', 'leads']);

/**
 * What stored content records as the author of a change. A Basic viewer is recorded by name, exactly as
 * every document written before identity sign-in, so nothing stored changes shape for them.
 * @param {Viewer} viewer @returns {Actor}
 */
export function actorOf(viewer) {
  return viewer.kind === 'basic' ? viewer.name : { principalId: viewer.principalId, name: viewer.name };
}

/**
 * A stable key that binds a form token to the viewer who rendered the form. For a Basic viewer it is the
 * user name, as before identity sign-in, so forms rendered before an upgrade stay valid.
 * @param {Viewer} viewer @returns {string}
 */
export function viewerKey(viewer) {
  return viewer.kind === 'basic' ? viewer.name : `principal:${viewer.principalId.toLowerCase()}`;
}

/**
 * The form id of the sign-out form a viewer renders (src/lib/form-token.js): the sign-out post is verified
 * against the same id, so a token rendered for one viewer can't sign out another.
 * @param {Viewer} viewer @returns {string}
 */
export function signOutFormId(viewer) {
  return `admin-sign-out|${viewerKey(viewer)}`;
}

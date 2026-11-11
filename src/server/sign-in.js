// @ts-check
/**
 * Admin sign-in, sign-out and break-glass (docs/sfx-api-integration-plan.md, sections 4.3 and 4.5).
 *
 *   adminSignIn      GET: the sign-in page (identity/view signIn data, contracts/query/signin return path).
 *                    POST, in order: same-origin → content type → body limit (policy/sfx-api signIn) → the
 *                    shared admin lockout → signed time-trap token → contracts/identity/input/signin →
 *                    the API (src/sfx-api/identity.js openSession) → the access policy → seal the session
 *                    → 303 to the return path. Signing in over a live session revokes the old one first.
 *   adminSignOut     POST: same-origin → content type → body limit → token bound to the viewer
 *                    (src/server/viewer.js signOutFormId) → contracts/identity/input/signout → clear the
 *                    cookie, revoke at the API, 303 to sign-in with signed-out or revocation-unconfirmed.
 *   adminBreakGlass  GET, only while ADMIN_PASSWORD is set: Basic challenge, then a basic session and 303.
 *
 * Every refusal is a disposition with copy (src/content/identity.json); the password is never rendered again.
 * Answers 404 while identity sign-in is disabled (SFX_API_ORIGIN unset): admin then works exactly as before.
 *
 * FOUNDATION STUB: owned by the identity agent (plan items I1.3, I1.4).
 */

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/**
 * @param {{
 *   sessions: import('./session.js').Sessions,
 *   renderer: import('./render.js').Renderer,
 *   signOutTokens: ReturnType<typeof import('../lib/form-token.js').createFormTokens>,
 * }} deps  signOutTokens: the tokens every sign-out form is issued with (src/server/viewer.js createSignOutForm);
 *   a sign-out post is verified against signOutFormId(viewer)
 */
export function createSignIn({ sessions, renderer, signOutTokens }) {
  void signOutTokens;
  /** @param {Req} req @param {Res} res @param {URL} url */
  const notYet = (req, res, url) => renderer.notFound(req, res, url);
  void sessions;
  return {
    /** adminSignIn: GET the page, POST the form. @type {(req: Req, res: Res, url: URL) => Promise<unknown>} */
    signIn: async (req, res, url) => notYet(req, res, url),
    /** adminSignOut: POST. @type {(req: Req, res: Res, url: URL) => Promise<unknown>} */
    signOut: async (req, res, url) => notYet(req, res, url),
    /** adminBreakGlass: GET. @type {(req: Req, res: Res, url: URL) => Promise<unknown>} */
    breakGlass: async (req, res, url) => notYet(req, res, url),
  };
}

/** @typedef {ReturnType<typeof createSignIn>} SignIn */

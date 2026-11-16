// @ts-check
/**
 * Admin sign-in, sign-out and break-glass (docs/sfx-api-integration-plan.md, sections 4.3 and 4.5).
 *
 *   adminSignIn      GET: the sign-in page (contracts/identity/view.schema.json signIn data; ?return and ?notice
 *                    read through contracts/query/signin).
 *                    POST, in order: same-origin (Origin, else Referer, present and matching) → content type →
 *                    body limit (policy/sfx-api signIn.maxBodyBytes) → the shared admin lockout → the signed
 *                    form token → contracts/identity/input/signin → the API (src/sfx-api/identity.js
 *                    openSession, with the visitor's address) → the access policy → seal the session → 303 to
 *                    the return path, or without one to the viewer's landing (the workbench for a role that
 *                    includes it, docs/workbench-plan.md WD1). A signed-in visitor who opens the page is sent on
 *                    the same way. Signing in over a live identity session revokes the old one first; a
 *                    principal the access policy doesn't admit has its new API session revoked at once.
 *   adminSignOut     POST: same-origin → content type → body limit → a token bound to the viewer
 *                    (src/server/viewer.js signOutFormId) → contracts/identity/input/signout → clear the cookie,
 *                    revoke at the API, 303 to sign-in with `signed-out` or `revocation-unconfirmed` (H10).
 *   adminBreakGlass  GET, only while ADMIN_PASSWORD is set: the Basic challenge, then a break-glass session and
 *                    303 to the return path (decision HD6).
 *
 * Every refusal is a disposition with copy (src/content/identity.json). The identifier is kept on a refusal;
 * the password is never rendered again (H5). Rejected credentials count toward the shared lockout. While identity
 * sign-in is disabled (SFX_API_ORIGIN unset) admin works exactly as before: a GET of adminSignIn hands over (303)
 * to the admin surface asked for, whose Basic challenge is the way in, and everything else answers 404 (as does
 * adminSignIn when no ADMIN_PASSWORD is set either).
 *
 * The sign-in form token carries no minimum fill time (unlike the lead forms): a password manager fills and
 * submits a sign-in form within a second, and the shared lockout already damps guessing.
 */
import { firstHeader, readBody } from '../lib/http.js';
import { isSameOrigin } from '../lib/security.js';
import { clientIp } from '../lib/client-ip.js';
import { checkCredentials, parseBasicAuth } from '../lib/basic-auth.js';
import { readQuery } from '../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../generated/query.js';
import { validators as inputValidators } from '../generated/identity-input.js';
import { signOutFormId } from './viewer.js';
import { validReturn } from './admin-auth.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('./viewer.js').Viewer} Viewer */
/**
 * @typedef {'input-invalid'|'rejected'|'throttled'|'unavailable'|'not-admitted'|'ended'|'expired-form'|'signed-out'|'revocation-unconfirmed'} Disposition
 */

/** The form id the sign-in form's token is bound to (src/lib/form-token.js). */
const SIGN_IN_FORM = 'admin-sign-in';

/**
 * @typedef {{
 *   signIn: {title: string, description: string},
 *   notices: Record<Disposition, string>,
 *   breakGlass: {realm: string, title: string, text: string},
 * }} IdentityCopy
 */

/**
 * @param {{
 *   sessions: import('./session.js').Sessions,
 *   renderer: import('./render.js').Renderer,
 *   signOutTokens: ReturnType<typeof import('../lib/form-token.js').createFormTokens>,
 *   identity: import('../sfx-api/identity.js').Identity | null,
 *   gate: import('./admin-auth.js').AdminGate,
 *   config: {siteUrl: string | null, adminUser: string, adminPassword: string | null, trustProxyHops: number},
 *   http: import('../lib/http.js').Http,
 *   respond: import('./respond.js').Responder,
 *   logger: import('../lib/logger.js').Logger,
 *   endpoints: {admin: string, adminContent: string, adminWorkbench: string, adminSignIn: string, adminSignOut: string, adminBreakGlass: string},
 *   copy: IdentityCopy,
 *   protocol: {forbidden: {title: string, text: string}, unsupportedEncoding: {title: string, text: string}, badRequest: {title: string, text: string}},
 *   policy: {maxBodyBytes: number},
 *   robots: string,
 * }} deps  signOutTokens: the tokens every sign-out form is issued with (src/server/viewer.js createSignOutForm);
 *   a sign-out post is verified against signOutFormId(viewer). The sign-in form uses the same tokens under its
 *   own form id. `policy` is policy/sfx-api `signIn`; `robots` the HTTP policy's private X-Robots-Tag.
 */
export function createSignIn({ sessions, renderer, signOutTokens: tokens, identity, gate, config, http, respond, logger, endpoints, copy, protocol, policy, robots }) {
  const identityPaths = [endpoints.adminSignIn, endpoints.adminSignOut, endpoints.adminBreakGlass];
  const privateHeaders = () => ({ 'Cache-Control': http.cacheControl.private, 'X-Robots-Tag': robots });

  /** @param {URLSearchParams} params */
  const query = (params) => readQuery(/** @type {any} */ (querySchemas).signin, /** @type {any} */ (queryValidators).signin, params);

  /** Where the break-glass link goes, keeping the return path. @param {string | undefined} back */
  const breakGlassHref = (back) => (back ? `${endpoints.adminBreakGlass}?${new URLSearchParams({ return: back })}` : endpoints.adminBreakGlass);

  /**
   * The sign-in page, fresh or after a refusal.
   * @param {Req} req @param {Res} res @param {URL} url
   * @param {{identifier?: string, back?: string, notice?: Disposition}} state @param {number} [status]
   */
  function page(req, res, url, state, status = 200) {
    const data = {
      action: endpoints.adminSignIn,
      token: tokens.issue(SIGN_IN_FORM),
      identifier: (state.identifier ?? '').slice(0, 254),
      ...(state.back ? { return: state.back } : {}),
      ...(state.notice ? { notice: state.notice } : {}),
      ...(config.adminPassword ? { breakGlass: breakGlassHref(state.back) } : {}),
    };
    const p = { path: endpoints.adminSignIn, key: 'admin-sign-in', title: copy.signIn.title, description: copy.signIn.description, sitemap: false, noindex: true };
    return renderer.renderPage(req, res, url, /** @type {any} */ (p), { data }, status, privateHeaders());
  }

  /**
   * The checks every identity post passes before its handler reads it: same-origin, content type, body limit.
   * Sends the refusal itself and returns null; otherwise the posted fields (one value each).
   * @param {Req} req @param {Res} res
   * @returns {Promise<Map<string, string> | null>}
   */
  async function readPost(req, res) {
    res.setHeader('X-Robots-Tag', robots);
    const source = firstHeader(req.headers.origin) || firstHeader(req.headers.referer);
    if (!source || !isSameOrigin(req, config.siteUrl)) {
      req.resume();
      logger.warn('admin identity post rejected: not same-origin', { path: (req.url ?? '').split('?')[0] });
      respond.sendSimple(req, res, 403, protocol.forbidden.title, protocol.forbidden.text);
      return null;
    }
    const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/x-www-form-urlencoded') {
      req.resume();
      respond.sendSimple(req, res, 415, protocol.unsupportedEncoding.title, protocol.unsupportedEncoding.text);
      return null;
    }
    const body = await readBody(req, policy.maxBodyBytes);
    /** @type {Map<string, string>} */
    const fields = new Map();
    for (const [k, v] of new URLSearchParams(body.toString('utf8'))) if (!fields.has(k)) fields.set(k, v);
    return fields;
  }

  /** @param {Req} req @param {Res} res */
  const forbidden = (req, res) => respond.sendSimple(req, res, 403, protocol.forbidden.title, protocol.forbidden.text);

  /**
   * Where a viewer goes after signing in without a return path, and when they open the sign-in page while signed
   * in: the workbench for a SideFX identity whose roles include it (docs/workbench-plan.md WD1); otherwise the
   * editor for content, otherwise the leads. A break-glass viewer holds every role but no SideFX session, so it
   * can't run an objective (W3): it keeps the editor, where break-glass itself lands.
   * @param {Pick<Viewer, 'kind'|'roles'>} viewer
   */
  const landing = ({ kind, roles }) =>
    kind === 'identity' && roles.includes('workbench') ? endpoints.adminWorkbench : roles.includes('content') ? endpoints.adminContent : endpoints.admin;

  /** @param {Req} req @param {Res} res @param {URL} url */
  async function signInPost(req, res, url) {
    const fields = await readPost(req, res);
    if (!fields) return;
    const key = gate.lockoutKey(req);
    if (gate.limiter.isBlocked(key)) return gate.sendLocked(req, res);

    const token = tokens.verify(fields.get('_token') ?? '', SIGN_IN_FORM);
    if (!token.ok && token.reason !== 'expired') {
      logger.warn('admin sign-in rejected: form token', { reason: token.reason });
      return forbidden(req, res);
    }
    const back = validReturn(fields.get('return') ?? '', identityPaths);
    const identifier = fields.get('identifier') ?? '';
    if (!token.ok) return page(req, res, url, { identifier, back, notice: 'expired-form' }, 422);

    /** @type {Record<string, string>} */
    const input = Object.fromEntries(fields);
    if (input.return !== undefined && !back) delete input.return;
    if (!inputValidators.signin(input)) return page(req, res, url, { identifier, back, notice: 'input-invalid' }, 400);

    const api = /** @type {import('../sfx-api/identity.js').Identity} */ (identity);
    const result = await api.openSession({ identifier: input.identifier, password: input.password }, { clientIp: clientIp(req, config.trustProxyHops) });
    if (result.disposition !== 'signed-in') {
      if (result.disposition === 'rejected') {
        gate.limiter.hit(key);
        logger.warn('admin sign-in rejected', { ip: key.slice('admin:'.length) });
      }
      const status = { 'input-invalid': 400, rejected: 401, throttled: 429, unavailable: 503 }[result.disposition];
      return page(req, res, url, { identifier, back, notice: result.disposition }, status);
    }

    const entry = sessions.admitted(result.session.principalId);
    if (!entry) {
      await api.revokeSession(result.session.token);
      logger.warn('admin sign-in refused: principal not in the access policy', { principalId: result.session.principalId });
      return page(req, res, url, { identifier, back, notice: 'not-admitted' }, 403);
    }
    // Signing in over a live identity session ends the old one at the API too.
    const prior = sessions.peek(req);
    if (prior?.kind === 'identity' && prior.token !== result.session.token) await api.revokeSession(prior.token);
    sessions.issueIdentity(res, result.session);
    logger.info('admin signed in', { principalId: result.session.principalId });
    http.redirect(res, 303, back ?? landing({ kind: 'identity', roles: entry.roles }));
  }

  /** @param {Req} req @param {Res} res @param {URL} url */
  async function signIn(req, res, url) {
    if (!sessions.enabled) {
      // SideFX sign-in is off: the header's link still leads somewhere, to the admin surface asked for, whose
      // Basic challenge is the way in (the password, as before). With no password there is no admin to enter.
      if (!config.adminPassword) return renderer.notFound(req, res, url);
      if (!respond.allow(req, res, ['GET', 'HEAD'])) return;
      const q = query(url.searchParams);
      res.setHeader('X-Robots-Tag', robots);
      return http.redirect(res, 303, (q.return ? validReturn(q.return, identityPaths) : undefined) ?? endpoints.admin);
    }
    if (!respond.allow(req, res, ['GET', 'HEAD', 'POST'])) return;
    if (req.method === 'POST') return signInPost(req, res, url);
    const q = query(url.searchParams);
    const back = q.return ? validReturn(q.return, identityPaths) : undefined;
    // Already signed in: go straight on, as any site does, instead of asking again.
    const current = await sessions.read(req, res, { write: false });
    if (current.state === 'viewer') {
      res.setHeader('X-Robots-Tag', robots);
      return http.redirect(res, 303, back ?? landing(current.viewer));
    }
    return page(req, res, url, { back, notice: /** @type {Disposition | undefined} */ (q.notice) });
  }

  /** @param {Req} req @param {Res} res @param {URL} url */
  async function signOut(req, res, url) {
    if (!sessions.enabled) return renderer.notFound(req, res, url);
    if (!respond.allow(req, res, ['POST'])) return;
    const fields = await readPost(req, res);
    if (!fields) return;
    const payload = sessions.peek(req);
    /** @param {string} notice */
    const done = (notice) => http.redirect(res, 303, `${endpoints.adminSignIn}?${new URLSearchParams({ notice })}`);
    if (!payload) {
      // Nothing to end: no session of this site. Clear whatever the browser sent.
      sessions.clear(res);
      return done('signed-out');
    }
    /** @type {Viewer} */
    const viewer =
      payload.kind === 'identity'
        ? { kind: 'identity', principalId: payload.principalId, name: '', roles: [], session: true }
        : { kind: 'basic', name: payload.name, roles: [], session: true };
    // An expired sign-out form still proves the viewer meant it: only a missing or forged token is refused.
    const token = tokens.verify(fields.get('_token') ?? '', signOutFormId(viewer));
    if (!token.ok && token.reason !== 'expired') {
      logger.warn('admin sign-out rejected: form token', { reason: token.reason });
      return forbidden(req, res);
    }
    if (!inputValidators.signout(Object.fromEntries(fields))) return forbidden(req, res);
    sessions.clear(res);
    if (payload.kind === 'basic') return done('signed-out');
    // The session ends here, whatever the API answers about revocation: its followers stop now (X11).
    sessions.ended(payload.principalId);
    const api = /** @type {import('../sfx-api/identity.js').Identity} */ (identity);
    const revoked = await api.revokeSession(payload.token);
    logger.info('admin signed out', { principalId: payload.principalId, revocation: revoked.disposition });
    return done(revoked.disposition === 'unconfirmed' ? 'revocation-unconfirmed' : 'signed-out');
  }

  /** @param {Req} req @param {Res} res @param {URL} url */
  async function breakGlass(req, res, url) {
    if (!sessions.enabled || !config.adminPassword) return renderer.notFound(req, res, url);
    if (!respond.allow(req, res, ['GET', 'HEAD'])) return;
    res.setHeader('X-Robots-Tag', robots);
    const key = gate.lockoutKey(req);
    if (gate.limiter.isBlocked(key)) return gate.sendLocked(req, res);
    const header = req.headers.authorization;
    if (!checkCredentials(parseBasicAuth(header), config.adminUser, config.adminPassword)) {
      if (header) {
        gate.limiter.hit(key);
        logger.warn('admin break-glass authentication failed', { ip: key.slice('admin:'.length) });
      }
      return respond.sendSimple(req, res, 401, copy.breakGlass.title, copy.breakGlass.text, {
        'WWW-Authenticate': `Basic realm="${copy.breakGlass.realm}", charset="UTF-8"`,
      });
    }
    const q = query(url.searchParams);
    const back = q.return ? validReturn(q.return, identityPaths) : undefined;
    sessions.issueBasic(res, config.adminUser);
    logger.info('admin break-glass session issued', {});
    http.redirect(res, 303, back ?? endpoints.adminContent);
  }

  return {
    /** adminSignIn: GET the page, POST the form. */
    signIn,
    /** adminSignOut: POST. */
    signOut,
    /** adminBreakGlass: GET. */
    breakGlass,
  };
}

/** @typedef {ReturnType<typeof createSignIn>} SignIn */

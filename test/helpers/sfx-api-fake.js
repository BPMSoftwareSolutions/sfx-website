// @ts-check
/**
 * A stand-in for the declared SideFX API (sfx-api) on loopback: the identity operations the website calls
 * (src/policy/sfx-api.json), answering exactly as sfx-api-test answered on 2026-11-11 (plan item I0.1) and as
 * their contracts describe (contracts/external/sfx-api/), and the circuit catalog estate read, which answers
 * a live caller with the catalog (by default its contract's example; setCatalog replaces it) and anyone else
 * with 401 CALLER_REQUIRED. Test tooling only: the env contract refuses a loopback or plain-http
 * SFX_API_ORIGIN in production.
 *
 * Every request is recorded (method, path, headers, parsed body), so guards can prove what left the website:
 * that the bearer travels only in Authorization, that a password reaches only the sign-in body.
 *
 * Failure modes (setMode): every operation then answers the same way, so a guard can prove the website
 * survives it.
 *   normal     the real behavior
 *   down       connections are reset (a network failure)
 *   slow       answers after `slowMs` (pick it past the client's timeout)
 *   garbage    200 with a body that violates every answer contract
 *   html502    502 text/html, as App Service's front end answers when a kernel fails
 *   unavailable  503 {status: IDENTITY_UNAVAILABLE}, as the sign-in answered during the 2026-11-05 outage
 *   throttled  429 {status: THROTTLED}
 */
import crypto from 'node:crypto';
import http from 'node:http';
import { contractId, contractValidator } from './contracts.js';

/** @typedef {'normal'|'down'|'slow'|'garbage'|'html502'|'unavailable'|'throttled'} FakeMode */
/** @typedef {{method: string, path: string, headers: import('node:http').IncomingHttpHeaders, body: unknown}} FakeRequest */
/** @typedef {{principalId: string, sessionId: string, expiresAt: number, revoked: boolean}} FakeSession */

const IDENTIFIER = /^(?=.*\S)[^\x00-\x1F\x7F]{1,254}$/;
const PASSWORD = /^[^\x00]{1,1024}$/;
const BEARER = /^Bearer ([A-Za-z0-9+/]{43}=)$/;

/** An instant with 7 fractional digits, as the identity database writes them (the website normalizes). @param {number} ms */
const dbInstant = (ms) => new Date(ms).toISOString().replace(/\.(\d{3})Z$/, '.$10000Z');

/**
 * @param {import('node:test').TestContext | {after: (fn: () => unknown) => void}} t
 * @param {{sessionSeconds?: number, slowMs?: number, now?: () => number}} [opts]
 */
export async function fakeSfxApi(t, opts = {}) {
  const sessionMs = (opts.sessionSeconds ?? 8 * 3600) * 1000;
  const now = opts.now ?? Date.now;
  /** @type {Map<string, {password: string, principalId: string}>} */
  const accounts = new Map();
  /** @type {Map<string, FakeSession>} token -> session */
  const sessions = new Map();
  /** @type {FakeRequest[]} */
  const requests = [];
  /** @type {FakeMode} */
  let mode = 'normal';
  /** The circuit catalog GET /sfx/v1/circuits answers a live caller: its contract's own example (an array). @type {unknown} */
  let catalog = structuredClone(/** @type {any} */ (contractValidator().getSchema(contractId('external/sfx-api/circuits.schema.json')))?.schema.examples[0]);

  /** @param {import('node:http').ServerResponse} res @param {number} status @param {unknown} body */
  const json = (res, status, body) => {
    const text = JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text), 'cache-control': 'no-store', connection: 'close' });
    res.end(text);
  };
  const callerRequired = { error: { code: 'CALLER_REQUIRED' } };

  /** @param {import('node:http').IncomingMessage} req */
  const live = (req) => {
    const m = BEARER.exec(String(req.headers.authorization ?? ''));
    const s = m ? sessions.get(m[1]) : undefined;
    return s && !s.revoked && s.expiresAt > now() ? { token: /** @type {RegExpExecArray} */ (m)[1], session: s } : null;
  };

  const server = http.createServer(async (req, res) => {
    /** @type {Buffer[]} */
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    let body;
    try {
      body = raw ? JSON.parse(raw) : undefined;
    } catch {
      body = raw;
    }
    const path = (req.url ?? '').split('?')[0];
    requests.push({ method: String(req.method), path, headers: req.headers, body });

    if (mode === 'down') return req.socket.destroy();
    if (mode === 'slow') await new Promise((r) => setTimeout(r, opts.slowMs ?? 2000));
    if (mode === 'garbage') return json(res, 200, { status: 'SOMETHING_ELSE', token: 'not a bearer' });
    if (mode === 'html502') {
      res.writeHead(502, { 'content-type': 'text/html' });
      return res.end('<html><body><h1>502 - Web server received an invalid response</h1></body></html>');
    }
    if (mode === 'unavailable') return json(res, 503, { status: 'IDENTITY_UNAVAILABLE' });
    if (mode === 'throttled') return json(res, 429, { status: 'THROTTLED' });

    if (req.method === 'POST' && path === '/sfx/v1/session') {
      const input = /** @type {any} */ (body);
      if (!input || typeof input !== 'object' || !IDENTIFIER.test(String(input.identifier ?? '')) || !PASSWORD.test(String(input.password ?? ''))) {
        return json(res, 400, { status: 'LOGIN_INPUT_INVALID' });
      }
      const account = accounts.get(input.identifier);
      if (!account || account.password !== input.password) return json(res, 401, { status: 'AUTHENTICATION_REJECTED' });
      const token = crypto.randomBytes(32).toString('base64');
      const session = { principalId: account.principalId, sessionId: crypto.randomUUID(), expiresAt: now() + sessionMs, revoked: false };
      sessions.set(token, session);
      return json(res, 200, { status: 'AUTHENTICATED', tokenType: 'Bearer', token, sessionId: session.sessionId, principalId: session.principalId, expiresAt: dbInstant(session.expiresAt) });
    }
    if (req.method === 'GET' && path === '/sfx/v1/session') {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      const s = caller.session;
      return json(res, 200, { status: 'READ', kind: 'user', principalId: s.principalId, sessionId: s.sessionId, sessionExpiresAt: dbInstant(s.expiresAt) });
    }
    if (req.method === 'POST' && path === '/sfx/v1/session/logout') {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      caller.session.revoked = true;
      return json(res, 200, { status: 'REVOKED' });
    }
    if (req.method === 'GET' && path === '/sfx/v1/circuits') {
      if (!live(req)) return json(res, 401, callerRequired);
      return json(res, 200, catalog);
    }
    return json(res, 404, { error: { code: 'OPERATION_NOT_DECLARED' } });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
  });

  return {
    /** The SFX_API_ORIGIN to give the app. */
    origin: `http://127.0.0.1:${port}`,
    /**
     * An account that can sign in. Returns its principal id.
     * @param {string} identifier @param {string} password @param {string} [principalId]
     */
    addAccount(identifier, password, principalId = crypto.randomUUID()) {
      accounts.set(identifier, { password, principalId });
      return principalId;
    },
    /** @param {FakeMode} next */
    setMode(next) {
      mode = next;
    },
    /** Replace the circuit catalog live callers read (default: the circuits contract's example). @param {unknown} next */
    setCatalog(next) {
      catalog = next;
    },
    /** End a session as the identity service would (revoked elsewhere). @param {string} token */
    revoke(token) {
      const s = sessions.get(token);
      if (s) s.revoked = true;
    },
    /** Every request received, in order. */
    requests,
    /** Live and ended sessions by bearer. */
    sessions,
  };
}

/** @typedef {Awaited<ReturnType<typeof fakeSfxApi>>} FakeSfxApi */

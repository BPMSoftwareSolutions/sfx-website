// @ts-check
/**
 * The declared SideFX API's transport (Ring 0; docs/sfx-api-integration-plan.md, H1–H5).
 *
 * The website reaches estate and identity data only through this module (H1), server to server (H2), and
 * only through the operations src/policy/sfx-api.json names, each with a fixed method and path (H3). Every
 * body it sends is validated against its request contract before it leaves, and every answer against its
 * contract in contracts/external/sfx-api/ before anything reads it (H4): an answer that violates its
 * contract counts as the API being unavailable and is never partly used. A credential never appears in a
 * log record (H5): only the operation, status, duration, outcome and refusal code do.
 *
 * Calls never follow a redirect (a bearer must not travel elsewhere), time out per attempt, refuse an
 * answer larger than the policy's bound unread, and retry only an operation the policy marks retryable,
 * only on a gateway or availability status or a network failure.
 *
 * The policy is injected (src/app.js), so this module never reaches src/policy/ (G1).
 */
import crypto from 'node:crypto';
import { validators } from '../generated/sfx-api.js';
import { describeErrors } from '../lib/validate.js';

/**
 * @typedef {import('../policy/sfx-api.js').SfxApiPolicy} SfxApiPolicy
 * @typedef {import('../policy/sfx-api.js').SfxApiOperationName} OperationName
 * @typedef {keyof typeof validators} ContractName
 */

/**
 * The outcome of one call. `answer`: a 200 whose body satisfies the answer contract, with the SHA-256 of its
 * bytes exactly as received (`sha256:<hex>`, the provenance of an estate reading, plan H12). `refused`: a
 * 4xx/5xx whose body satisfies the refusal contract. `unavailable`: anything else. `invalid-request`: the body
 * violated its request contract and nothing was sent.
 * @typedef {{kind: 'answer', status: number, body: unknown, digest: string}
 *   | {kind: 'refused', status: number, code: string}
 *   | {kind: 'unavailable', reason: 'timeout'|'network'|'status'|'not-json'|'too-large'|'contract', status?: number}
 *   | {kind: 'invalid-request'}} Outcome
 */

/**
 * `params`: the values of a path's named parameters (policy/sfx-api v3: only {runId}); each must match its
 * pattern, else nothing is sent. `idempotencyKey`: sent in the operation's declared idempotency header (admitRun).
 * @typedef {{
 *   answer: ContractName,
 *   request?: {contract: ContractName, body: Record<string, unknown>},
 *   token?: string,
 *   clientIp?: string | null,
 *   signal?: AbortSignal,
 *   params?: {runId?: string},
 *   idempotencyKey?: string,
 * }} CallOptions
 */

/** What each path parameter may hold: an API run id (contracts/workbench/defs.schema.json runId). */
const PATH_PARAMS = /** @type {const} */ ({ runId: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/ });

/** An idempotency key: a lower-case UUID (contracts/workbench/defs.schema.json idempotencyKey). */
const IDEMPOTENCY_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The operation's path with its parameters filled, or null when one is missing or doesn't match its pattern.
 * @param {string} template @param {{runId?: string} | undefined} params
 * @returns {string | null}
 */
export function fillPath(template, params) {
  let ok = true;
  const path = template.replace(/\{([A-Za-z]+)\}/g, (_, name) => {
    const pattern = /** @type {Record<string, RegExp>} */ (PATH_PARAMS)[name];
    const value = /** @type {Record<string, string | undefined>} */ (params ?? {})[name];
    if (!pattern || typeof value !== 'string' || !pattern.test(value)) {
      ok = false;
      return '';
    }
    return encodeURIComponent(value);
  });
  return ok ? path : null;
}

/** 'ok' when the API last answered within its contract, 'unavailable' when it didn't, 'unknown' before any call. */
/** @typedef {'ok'|'unavailable'|'unknown'} LastOutcome */

/**
 * @param {{
 *   origin: string,
 *   policy: SfxApiPolicy,
 *   logger: import('../lib/logger.js').Logger,
 *   fetch?: typeof globalThis.fetch,
 *   now?: () => number,
 *   sleep?: (ms: number) => Promise<void>,
 * }} deps
 */
export function createSfxApiClient({ origin, policy, logger, fetch: doFetch = globalThis.fetch, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const base = new URL(origin).origin;
  /** @type {LastOutcome} */
  let last = 'unknown';

  /**
   * @param {OperationName} name
   * @param {CallOptions} opts
   * @returns {Promise<Outcome>}
   */
  async function call(name, opts) {
    const op = policy.operations[name];
    if (opts.request) {
      const validate = validators[opts.request.contract];
      if (!validate(opts.request.body)) {
        logger.debug('sfx-api request refused by its contract; nothing sent', { operation: name, problems: describeErrors(validate.errors) });
        return { kind: 'invalid-request' };
      }
    }
    const path = fillPath(op.path, opts.params);
    if (path === null) {
      logger.debug('sfx-api path parameter refused; nothing sent', { operation: name });
      return { kind: 'invalid-request' };
    }
    /** @type {Record<string, string>} */
    const headers = { accept: 'application/json' };
    if (opts.request) headers['content-type'] = 'application/json';
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    if (policy.forwardClientIp && opts.clientIp) headers['x-client-ip'] = opts.clientIp;
    if ('idempotencyHeader' in op) {
      if (typeof opts.idempotencyKey !== 'string' || !IDEMPOTENCY_KEY.test(opts.idempotencyKey)) {
        logger.debug('sfx-api idempotency key refused; nothing sent', { operation: name });
        return { kind: 'invalid-request' };
      }
      headers[op.idempotencyHeader] = opts.idempotencyKey;
    }
    const url = `${base}${policy.prefix}${path}`;
    const delays = op.retry ? [0, ...policy.retryDelaysMs] : [0];
    // An estate read declares its own bound (a catalog is larger than any identity answer); the rest share the policy's.
    const cap = 'maxResponseBytes' in op && typeof op.maxResponseBytes === 'number' ? op.maxResponseBytes : policy.maxResponseBytes;
    // The statuses that carry an answer: 200, or what the operation declares (an admission answers 202).
    const accept = 'accept' in op ? op.accept : [200];
    const started = now();

    /** @type {Outcome} */
    let outcome = { kind: 'unavailable', reason: 'network' };
    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt]) await sleep(delays[attempt]);
      outcome = await attemptOnce(url, op.method, headers, cap, accept, opts);
      const retryable = outcome.kind === 'unavailable' && (outcome.reason === 'network' || outcome.reason === 'timeout' || (outcome.status !== undefined && policy.retryStatuses.includes(outcome.status)));
      const refusedTransient = outcome.kind === 'refused' && policy.retryStatuses.includes(outcome.status);
      if (!(retryable || refusedTransient) || opts.signal?.aborted) break;
    }

    const failed = outcome.kind === 'unavailable' || (outcome.kind === 'refused' && outcome.status >= 500);
    last = failed ? 'unavailable' : 'ok';
    const fields = {
      operation: name,
      outcome: outcome.kind,
      ms: now() - started,
      ...('status' in outcome && outcome.status !== undefined ? { status: outcome.status } : {}),
      ...(outcome.kind === 'refused' ? { code: outcome.code } : {}),
      ...(outcome.kind === 'unavailable' ? { reason: outcome.reason } : {}),
    };
    if (failed) logger.warn('sfx-api call failed', fields);
    else logger.debug('sfx-api call', fields);
    return outcome;
  }

  /**
   * @param {string} url @param {string} method @param {Record<string, string>} headers @param {number} cap
   * @param {number[]} accept the statuses whose body is an answer
   * @param {CallOptions} opts
   * @returns {Promise<Outcome>}
   */
  async function attemptOnce(url, method, headers, cap, accept, opts) {
    const timeout = AbortSignal.timeout(policy.requestTimeoutSeconds * 1000);
    const signal = opts.signal ? AbortSignal.any([timeout, opts.signal]) : timeout;
    /** @type {Response} */
    let res;
    try {
      res = await doFetch(url, { method, headers, body: opts.request ? JSON.stringify(opts.request.body) : undefined, redirect: 'error', signal });
    } catch {
      return { kind: 'unavailable', reason: timeout.aborted ? 'timeout' : 'network' };
    }
    let bytes;
    try {
      bytes = await readCapped(res, cap);
    } catch {
      return { kind: 'unavailable', reason: timeout.aborted ? 'timeout' : 'network', status: res.status };
    }
    if (bytes === null) return { kind: 'unavailable', reason: 'too-large', status: res.status };
    let body;
    try {
      body = JSON.parse(bytes.toString('utf8'));
    } catch {
      return { kind: 'unavailable', reason: 'not-json', status: res.status };
    }
    if (accept.includes(res.status)) {
      const validate = validators[opts.answer];
      if (validate(body)) return { kind: 'answer', status: res.status, body, digest: `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}` };
      logger.warn('sfx-api answer violates its contract', { contract: opts.answer, problems: describeErrors(validate.errors) });
      return { kind: 'unavailable', reason: 'contract', status: res.status };
    }
    if (res.status >= 400 && validators.refusal(body)) {
      const code = typeof body.status === 'string' ? body.status : body.error.code;
      return { kind: 'refused', status: res.status, code };
    }
    if (res.status >= 400) logger.warn('sfx-api refusal violates its contract', { status: res.status, problems: describeErrors(validators.refusal.errors) });
    return { kind: 'unavailable', reason: res.status >= 400 ? 'contract' : 'status', status: res.status };
  }

  return {
    call,
    /** @returns {LastOutcome} */
    last: () => last,
  };
}

/**
 * The body's bytes, or null when it exceeds `cap` bytes (refused unread past the bound).
 * @param {Response} res @param {number} cap
 * @returns {Promise<Buffer | null>}
 */
async function readCapped(res, cap) {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > cap) {
    await res.body?.cancel();
    return null;
  }
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  /** @type {Uint8Array[]} */
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/** @typedef {ReturnType<typeof createSfxApiClient>} SfxApiClient */

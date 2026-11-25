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
 * Calls never follow a redirect (a bearer must not travel elsewhere), time out per attempt (the operation's own
 * timeoutSeconds, else the policy's requestTimeoutSeconds), refuse an answer larger than the operation's bound
 * unread, and retry only an operation the policy marks retryable, only on a gateway or availability status or a
 * network failure. A path parameter or a query parameter is sent only when the policy's pattern for it accepts
 * the value, and a query parameter only when the operation lists it.
 *
 * A stream operation (policy kind `stream`, the run event stream) is opened, not called: open() answers the
 * response itself once its head arrived with the operation's media type, and the stream reader (./stream.js)
 * reads the frames. Its refusals are mapped exactly as a call's are.
 *
 * The policy is injected (src/app.js), so this module never reaches src/policy/ (G1).
 */
import crypto from 'node:crypto';
import { validators } from '../generated/sfx-api.js';
import { describeErrors } from '../lib/validate.js';

/**
 * @typedef {import('../policy/sfx-api.js').SfxApiPolicy} SfxApiPolicy
 * @typedef {import('../policy/sfx-api.js').SfxApiOperationName} OperationName
 * @typedef {import('../policy/sfx-api.js').SfxApiPathName} PathName
 * @typedef {import('../policy/sfx-api.js').SfxApiQueryName} QueryName
 * @typedef {keyof typeof validators} ContractName
 */

/**
 * The outcome of one call. `answer`: a 200 whose body satisfies the answer contract, with the SHA-256 of its
 * bytes exactly as received (`sha256:<hex>`, the provenance of an estate reading, plan H12). `refused`: a
 * 4xx/5xx whose body satisfies the refusal contract, with its code and, when the body named one, its message
 * (a failed dispatch's reason: the code is then the generic CELL_EXECUTION_FAILED). `unavailable`: anything
 * else. `invalid-request`: the body, a path or a query parameter violated its contract or pattern and nothing
 * was sent.
 * @typedef {{kind: 'answer', status: number, body: unknown, digest: string, text: string}
 *   | {kind: 'refused', status: number, code: string, message?: string}
 *   | {kind: 'unavailable', reason: 'timeout'|'network'|'status'|'not-json'|'too-large'|'contract', status?: number}
 *   | {kind: 'invalid-request'}} Outcome
 */

/**
 * Why a read brought no usable answer, as the closed code a page states (docs/incident-operations-plan.md 7.8: "A read that
 * fails, breaks its contract or passes its bound is unavailable and says which"): failed, no answer to use (a timeout, the
 * network, a status or a refusal); contract, an answer outside its contract (not JSON, a body its contract refuses, an
 * answer about another run); bound, an answer past its response bound or one that expands past its decoded bound. Nothing
 * of a broken answer is carried with it (H4).
 * @typedef {'failed'|'contract'|'bound'} ReadFailure
 */

/**
 * The cause of a call that brought no answer: the client's own outcome, as a ReadFailure.
 * @param {Exclude<Outcome, {kind: 'answer'}>} outcome
 * @returns {ReadFailure}
 */
export function failureOf(outcome) {
  if (outcome.kind !== 'unavailable') return 'failed';
  if (outcome.reason === 'too-large') return 'bound';
  if (outcome.reason === 'contract' || outcome.reason === 'not-json') return 'contract';
  return 'failed';
}

/**
 * The outcome of opening a stream operation: `stream` with the response, whose body the caller reads and cancels;
 * otherwise a call's outcome (a refusal, unavailable, invalid-request).
 * @typedef {{kind: 'stream', response: Response} | Exclude<Outcome, {kind: 'answer'}>} OpenOutcome
 */

/**
 * `params`: the values of a path's named parameters; each must match its policy pattern, else nothing is sent.
 * `query`: query parameters, each one the operation lists and matching its pattern. `idempotencyKey`: sent in the
 * operation's declared idempotency header (admitRun).
 * @typedef {{
 *   answer: ContractName,
 *   request?: {contract: ContractName, body: Record<string, unknown>},
 *   token?: string,
 *   clientIp?: string | null,
 *   signal?: AbortSignal,
 *   params?: Partial<Record<PathName, string>>,
 *   query?: Partial<Record<QueryName, string>>,
 *   idempotencyKey?: string,
 * }} CallOptions
 */

/** An idempotency key: a lower-case UUID (contracts/workbench/defs.schema.json idempotencyKey). */
const IDEMPOTENCY_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The operation's path with its parameters filled, or null when one is missing or doesn't match its pattern.
 * @param {string} template @param {Partial<Record<string, string>> | undefined} params @param {Readonly<Record<string, RegExp>>} patterns
 * @returns {string | null}
 */
export function fillPath(template, params, patterns) {
  let ok = true;
  const path = template.replace(/\{([A-Za-z]+)\}/g, (_, name) => {
    const pattern = patterns[name];
    const value = (params ?? {})[name];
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
  // The policy's patterns, compiled once: a value they refuse is never sent.
  const pathPatterns = Object.freeze(Object.fromEntries(Object.entries(policy.pathParameters).map(([name, source]) => [name, new RegExp(source, 'u')])));
  const queryPatterns = Object.freeze(Object.fromEntries(Object.entries(policy.queryParameters).map(([name, source]) => [name, new RegExp(source, 'u')])));

  /**
   * The operation's URL, or null when a parameter is refused.
   * @param {OperationName} name @param {CallOptions | Omit<CallOptions, 'answer'>} opts
   */
  function urlOf(name, opts) {
    const op = /** @type {Record<string, any>} */ (policy.operations[name]);
    const path = fillPath(op.path, opts.params, pathPatterns);
    if (path === null) return null;
    const allowed = /** @type {string[]} */ (op.query ?? []);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(opts.query ?? {})) {
      if (value === undefined) continue;
      const pattern = /** @type {Record<string, RegExp>} */ (queryPatterns)[key];
      if (!allowed.includes(key) || !pattern || !pattern.test(value)) return null;
      params.set(key, value);
    }
    const qs = params.toString();
    return `${base}${policy.prefix}${path}${qs ? `?${qs}` : ''}`;
  }

  /** The request headers every call carries. @param {CallOptions | Omit<CallOptions, 'answer'>} opts @param {string} accept */
  function headersOf(opts, accept) {
    /** @type {Record<string, string>} */
    const headers = { accept };
    if ('request' in opts && opts.request) headers['content-type'] = 'application/json';
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    if (policy.forwardClientIp && opts.clientIp) headers['x-client-ip'] = opts.clientIp;
    return headers;
  }

  /** The operation's timeout per attempt, in ms. @param {OperationName} name */
  const timeoutOf = (name) => {
    const op = /** @type {{timeoutSeconds?: number}} */ (policy.operations[name]);
    return (op.timeoutSeconds ?? policy.requestTimeoutSeconds) * 1000;
  };

  /**
   * @param {OperationName} name
   * @param {CallOptions} opts
   * @returns {Promise<Outcome>}
   */
  async function call(name, opts) {
    const op = /** @type {Record<string, any>} */ (policy.operations[name]);
    if (!op) {
      logger.debug('sfx-api operation not declared; nothing sent', { operation: name });
      return { kind: 'invalid-request' };
    }
    if (opts.request) {
      const validate = validators[opts.request.contract];
      if (!validate(opts.request.body)) {
        logger.debug('sfx-api request refused by its contract; nothing sent', { operation: name, problems: describeErrors(validate.errors) });
        return { kind: 'invalid-request' };
      }
    }
    const url = urlOf(name, opts);
    if (url === null) {
      logger.debug('sfx-api parameter refused; nothing sent', { operation: name });
      return { kind: 'invalid-request' };
    }
    const headers = headersOf(opts, 'application/json');
    if ('idempotencyHeader' in op) {
      if (typeof opts.idempotencyKey !== 'string' || !IDEMPOTENCY_KEY.test(opts.idempotencyKey)) {
        logger.debug('sfx-api idempotency key refused; nothing sent', { operation: name });
        return { kind: 'invalid-request' };
      }
      headers[op.idempotencyHeader] = opts.idempotencyKey;
    }
    const delays = op.retry ? [0, ...policy.retryDelaysMs] : [0];
    // An estate or run read declares its own bound (a catalog is larger than any identity answer); the rest share the policy's.
    const cap = typeof op.maxResponseBytes === 'number' ? op.maxResponseBytes : policy.maxResponseBytes;
    // The statuses that carry an answer: 200, or what the operation declares (an admission answers 202).
    const accept = Array.isArray(op.accept) ? op.accept : [200];
    const started = now();

    /** @type {Outcome} */
    let outcome = { kind: 'unavailable', reason: 'network' };
    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt]) await sleep(delays[attempt]);
      outcome = await attemptOnce(url, op.method, headers, cap, accept, timeoutOf(name), opts);
      const retryable = outcome.kind === 'unavailable' && (outcome.reason === 'network' || outcome.reason === 'timeout' || (outcome.status !== undefined && policy.retryStatuses.includes(outcome.status)));
      const refusedTransient = outcome.kind === 'refused' && policy.retryStatuses.includes(outcome.status);
      if (!(retryable || refusedTransient) || opts.signal?.aborted) break;
    }
    record(name, outcome, started);
    return outcome;
  }

  /**
   * Log one call's outcome (operation, status, duration, code; never a credential, H5) and keep the API's state.
   * @param {OperationName} name @param {Outcome | OpenOutcome} outcome @param {number} started
   */
  function record(name, outcome, started) {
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
  }

  /**
   * @param {string} url @param {string} method @param {Record<string, string>} headers @param {number} cap
   * @param {number[]} accept the statuses whose body is an answer @param {number} timeoutMs
   * @param {CallOptions} opts
   * @returns {Promise<Outcome>}
   */
  async function attemptOnce(url, method, headers, cap, accept, timeoutMs, opts) {
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = opts.signal ? AbortSignal.any([timeout, opts.signal]) : timeout;
    const failureReason = () => signal.aborted && signal.reason?.name === 'TimeoutError' ? 'timeout' : 'network';
    /** @type {Response} */
    let res;
    try {
      res = await doFetch(url, { method, headers, body: opts.request ? JSON.stringify(opts.request.body) : undefined, redirect: 'error', signal });
    } catch {
      return { kind: 'unavailable', reason: failureReason() };
    }
    let bytes;
    try {
      bytes = await readCapped(res, cap);
    } catch {
      return { kind: 'unavailable', reason: failureReason(), status: res.status };
    }
    if (bytes === null) return { kind: 'unavailable', reason: 'too-large', status: res.status };
    // The answer's exact text, as parsed: a caller that keeps a part of the answer keeps that part's own text (the run's
    // structured outcome, Consumer Stability C09), the bytes the digest is of.
    const text = bytes.toString('utf8');
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return { kind: 'unavailable', reason: 'not-json', status: res.status };
    }
    if (accept.includes(res.status)) {
      const validate = validators[opts.answer];
      if (validate(body)) return { kind: 'answer', status: res.status, body, digest: `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`, text };
      logger.warn('sfx-api answer violates its contract', { contract: opts.answer, problems: describeErrors(validate.errors) });
      return { kind: 'unavailable', reason: 'contract', status: res.status };
    }
    return refusalOf(res.status, body);
  }

  /**
   * A non-answer status as its outcome: a refusal within its contract, else the API unavailable.
   * @param {number} status @param {unknown} body
   * @returns {Exclude<Outcome, {kind: 'answer'}>}
   */
  function refusalOf(status, body) {
    if (status >= 400 && validators.refusal(body)) {
      const b = /** @type {any} */ (body);
      if (typeof b.status === 'string') return { kind: 'refused', status, code: b.status };
      return { kind: 'refused', status, code: b.error.code, ...(typeof b.error.message === 'string' ? { message: b.error.message } : {}) };
    }
    if (status >= 400) logger.warn('sfx-api refusal violates its contract', { status, problems: describeErrors(validators.refusal.errors) });
    return { kind: 'unavailable', reason: status >= 400 ? 'contract' : 'status', status };
  }

  /**
   * Open a stream operation (policy kind `stream`): one GET with the bearer in Authorization only, never retried
   * (the follower decides a reconnect). The response is answered once its head arrived with a 200 and the
   * operation's media type; the caller reads its body and cancels it. Anything else is a call's outcome. The
   * operation's timeout bounds the wait for the head only.
   * @param {'streamRunEvents'} name
   * @param {{token: string, params: Partial<Record<PathName, string>>, query?: Partial<Record<QueryName, string>>, signal?: AbortSignal}} opts
   * @returns {Promise<OpenOutcome>}
   */
  async function open(name, opts) {
    const op = policy.operations[name];
    const url = urlOf(name, opts);
    if (url === null) {
      logger.debug('sfx-api parameter refused; nothing sent', { operation: name });
      return { kind: 'invalid-request' };
    }
    const started = now();
    const head = new AbortController();
    const timer = setTimeout(() => head.abort(), timeoutOf(name));
    timer.unref?.();
    const signal = opts.signal ? AbortSignal.any([head.signal, opts.signal]) : head.signal;
    /** @type {OpenOutcome} */
    let outcome;
    try {
      const res = await doFetch(url, { method: op.method, headers: headersOf(opts, op.accept), redirect: 'error', signal });
      clearTimeout(timer);
      const type = String(res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      if (res.status === 200 && type === op.accept) outcome = { kind: 'stream', response: res };
      else if (res.status === 200) {
        await res.body?.cancel();
        logger.warn('sfx-api stream answered another media type', { operation: name });
        outcome = { kind: 'unavailable', reason: 'contract', status: 200 };
      } else {
        let bytes = null;
        try {
          bytes = await readCapped(res, policy.maxResponseBytes);
        } catch {
          bytes = null;
        }
        let body;
        try {
          body = bytes === null ? undefined : JSON.parse(bytes.toString('utf8'));
        } catch {
          body = undefined;
        }
        outcome = body === undefined ? { kind: 'unavailable', reason: 'not-json', status: res.status } : refusalOf(res.status, body);
      }
    } catch {
      clearTimeout(timer);
      outcome = { kind: 'unavailable', reason: head.signal.aborted ? 'timeout' : 'network' };
    }
    record(name, outcome, started);
    return outcome;
  }

  return {
    call,
    open,
    /** @returns {LastOutcome} */
    last: () => last,
    /** Whether the policy declares an operation (an optional one only when the policy names it). @param {OperationName} name */
    declares: (name) => Boolean(policy.operations[name]),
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

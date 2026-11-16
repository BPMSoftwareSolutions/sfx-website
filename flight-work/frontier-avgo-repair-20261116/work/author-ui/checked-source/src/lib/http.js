// @ts-check
/**
 * Low-level HTTP helpers: response sending (compression, ETag/304, HEAD), redirects,
 * bounded body reading and content negotiation.
 *
 * Policy values (cache directives per response class, compression thresholds and levels, offered
 * encodings) come only from the HTTP policy (src/policy/http.json). The composition root builds
 * the sender with createHttp(policy) and injects it.
 */
import crypto from 'node:crypto';
import zlib from 'node:zlib';

/** @typedef {import('../policy/http.js').HttpPolicy} HttpPolicy */
/** @typedef {import('../policy/http.js').CacheDirective} CacheDirective */

/**
 * Serialize a structured cache directive from the policy into a Cache-Control value.
 * @param {CacheDirective} d
 */
export function cacheControlHeader(d) {
  if ('noStore' in d) return 'no-store';
  if ('noCache' in d) return 'no-cache';
  return ['public', `max-age=${d.maxAgeSeconds}`, d.immutable ? 'immutable' : null].filter(Boolean).join(', ');
}

export class HttpError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

/**
 * First value of a possibly repeated / comma-joined header.
 * @param {string | string[] | undefined} value
 */
export function firstHeader(value) {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v) return '';
  return v.split(',')[0].trim();
}

/**
 * Pick the best supported content-coding from an Accept-Encoding header.
 * @param {string | string[] | undefined} header
 * @param {readonly string[]} available offered codings in preference order (policy `compression.encodings`)
 * @returns {string | null}
 */
export function negotiateEncoding(header, available) {
  const value = Array.isArray(header) ? header.join(',') : header;
  if (!value) return null;
  /** @type {Map<string, number>} */
  const accepted = new Map();
  for (const part of value.split(',')) {
    const [name, ...params] = part.trim().toLowerCase().split(';');
    if (!name) continue;
    let q = 1;
    for (const p of params) {
      const [k, v] = p.trim().split('=');
      if (k === 'q') {
        const n = Number(v);
        q = Number.isFinite(n) ? n : 0;
      }
    }
    accepted.set(name.trim(), q);
  }
  for (const enc of available) {
    const q = accepted.has(enc) ? accepted.get(enc) : accepted.get('*');
    if (q !== undefined && q > 0) return enc;
  }
  return null;
}

/**
 * Weak comparison of an If-None-Match header against an ETag.
 * @param {string | string[] | undefined} header
 * @param {string} etag
 */
export function etagMatches(header, etag) {
  const value = Array.isArray(header) ? header.join(',') : header;
  if (!value) return false;
  if (value.trim() === '*') return true;
  const bare = etag.replace(/^W\//, '');
  return value.split(',').some((t) => t.trim().replace(/^W\//, '') === bare);
}

/**
 * @param {import('node:http').ServerResponse} res
 * @param {string} token
 */
export function addVary(res, token) {
  const existing = String(res.getHeader('Vary') ?? '');
  const parts = existing.split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.some((p) => p.toLowerCase() === token.toLowerCase())) parts.push(token);
  res.setHeader('Vary', parts.join(', '));
}

/**
 * @typedef {Object} SendOptions
 * @property {number} [status]
 * @property {string | Buffer} [body]
 * @property {string} [contentType]
 * @property {string} [cacheControl]
 * @property {Record<string, string>} [headers]
 * @property {boolean} [compress]  compress when the client accepts it and the body exceeds the policy's
 *                                 compression.dynamic.compressAboveBytes (default true)
 * @property {boolean} [etag]      add a weak ETag and honour If-None-Match (200 responses only)
 */

/**
 * Response sender bound to an HTTP policy.
 * @param {HttpPolicy} policy
 */
export function createHttp(policy) {
  const { encodings, dynamic } = policy.compression;
  /** Cache-Control value per response class (policy `cache`). */
  const cacheControl = Object.freeze({
    page: cacheControlHeader(policy.cache.page),
    private: cacheControlHeader(policy.cache.private),
    versionedAsset: cacheControlHeader(policy.cache.versionedAsset),
    unversionedAsset: cacheControlHeader(policy.cache.unversionedAsset),
    feed: cacheControlHeader(policy.cache.feed),
  });

  /**
   * Send a complete response. HEAD requests get headers only.
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   * @param {SendOptions} opts
   */
  function send(req, res, opts) {
    const status = opts.status ?? 200;
    let body = Buffer.isBuffer(opts.body) ? opts.body : Buffer.from(opts.body ?? '', 'utf8');

    for (const [k, v] of Object.entries(opts.headers ?? {})) res.setHeader(k, v);
    if (opts.contentType) res.setHeader('Content-Type', opts.contentType);
    if (opts.cacheControl) res.setHeader('Cache-Control', opts.cacheControl);

    const compress = opts.compress ?? true;
    if (compress) addVary(res, 'Accept-Encoding');

    if (opts.etag && status === 200) {
      const tag = `W/"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 22)}"`;
      res.setHeader('ETag', tag);
      if (etagMatches(req.headers['if-none-match'], tag)) {
        res.statusCode = 304;
        res.removeHeader('Content-Type');
        res.end();
        return;
      }
    }

    if (compress && body.length > dynamic.compressAboveBytes) {
      const enc = negotiateEncoding(req.headers['accept-encoding'], encodings);
      if (enc === 'br') {
        body = zlib.brotliCompressSync(body, {
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: dynamic.brotliQuality,
            [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length,
          },
        });
        res.setHeader('Content-Encoding', 'br');
      } else if (enc === 'gzip') {
        body = zlib.gzipSync(body, { level: dynamic.gzipLevel });
        res.setHeader('Content-Encoding', 'gzip');
      }
    }

    res.statusCode = status;
    res.setHeader('Content-Length', body.length);
    if (req.method === 'HEAD') res.end();
    else res.end(body);
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   * @param {number} status
   * @param {unknown} html
   * @param {Record<string, string>} [headers]
   */
  function sendHtml(req, res, status, html, headers = {}) {
    send(req, res, {
      status,
      body: String(html),
      contentType: 'text/html; charset=utf-8',
      cacheControl: headers['Cache-Control'] ?? cacheControl.page,
      headers,
      etag: true,
    });
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   * @param {number} status
   * @param {unknown} data
   */
  function sendJson(req, res, status, data) {
    send(req, res, {
      status,
      body: JSON.stringify(data),
      contentType: 'application/json; charset=utf-8',
      cacheControl: cacheControl.private,
      compress: false,
    });
  }

  /**
   * @param {import('node:http').ServerResponse} res
   * @param {301|302|303|307|308} status
   * @param {string} location
   */
  function redirect(res, status, location) {
    res.statusCode = status;
    res.setHeader('Location', location);
    res.setHeader('Content-Length', 0);
    // A PRG redirect answers a POST: never stored.
    if (status === 303) res.setHeader('Cache-Control', cacheControl.private);
    res.end();
  }

  return { send, sendHtml, sendJson, redirect, cacheControl };
}

/** @typedef {ReturnType<typeof createHttp>} Http */

/**
 * Read a request body into memory, rejecting with HttpError(413) beyond `limit` bytes.
 * @param {import('node:http').IncomingMessage} req
 * @param {number} limit
 * @returns {Promise<Buffer>}
 */
export function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > limit) {
      req.resume(); // drain so the client can read our response
      reject(new HttpError(413, 'Request body too large'));
      return;
    }
    /** @type {Buffer[]} */
    const chunks = [];
    let size = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > limit) {
        settled = true;
        reject(new HttpError(413, 'Request body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

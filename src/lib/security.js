// @ts-check
/**
 * Security headers applied to every response, plus request-origin helpers.
 */
import { firstHeader } from './http.js';

const BASE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
];

const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()';

/**
 * @param {import('node:http').IncomingMessage} req
 */
export function isHttps(req) {
  const proto = firstHeader(req.headers['x-forwarded-proto']).toLowerCase();
  if (proto) return proto === 'https';
  return Boolean(/** @type {import('node:tls').TLSSocket} */ (req.socket).encrypted);
}

/**
 * @param {{isProduction: boolean}} opts
 */
export function createSecurityHeaders({ isProduction }) {
  const csp = (isProduction ? [...BASE_CSP, 'upgrade-insecure-requests'] : BASE_CSP).join('; ');

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  return function applySecurityHeaders(req, res) {
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (isProduction || isHttps(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    }
  };
}

/** @param {string} host */
function normalizeHost(host) {
  return host.trim().toLowerCase().replace(/:(80|443)$/, '');
}

/**
 * Hosts this request may legitimately originate from: the Host header, proxy-provided
 * hosts (X-Forwarded-Host, App Service's Disguised-Host) and the configured SITE_URL.
 * @param {import('node:http').IncomingMessage} req
 * @param {string | null} siteUrl
 */
export function allowedHosts(req, siteUrl) {
  const hosts = new Set();
  for (const value of [req.headers.host, firstHeader(req.headers['x-forwarded-host']), firstHeader(req.headers['disguised-host'])]) {
    if (value) hosts.add(normalizeHost(String(value)));
  }
  if (siteUrl) hosts.add(normalizeHost(new URL(siteUrl).host));
  return hosts;
}

/**
 * CSRF-style check for form posts: the Origin (or, failing that, Referer) must be one of
 * our hosts. Requests carrying neither header (non-browser clients) are allowed through —
 * they still face the token, honeypot and rate limit.
 * @param {import('node:http').IncomingMessage} req
 * @param {string | null} siteUrl
 */
export function isSameOrigin(req, siteUrl) {
  const origin = firstHeader(req.headers.origin);
  if (origin === 'null') return false;
  const source = origin || firstHeader(req.headers.referer);
  if (!source) return true;
  let host;
  try {
    host = normalizeHost(new URL(source).host);
  } catch {
    return false;
  }
  return allowedHosts(req, siteUrl).has(host);
}

/**
 * Absolute origin for canonical URLs: SITE_URL when configured, otherwise derived from
 * the request (proxy-aware). The Host header is validated to keep it out of markup otherwise.
 * @param {import('node:http').IncomingMessage} req
 * @param {string | null} siteUrl
 */
export function requestOrigin(req, siteUrl) {
  if (siteUrl) return siteUrl;
  const proto = isHttps(req) ? 'https' : 'http';
  const rawHost = firstHeader(req.headers['x-forwarded-host']) || String(req.headers.host ?? '');
  const host = /^[a-z0-9.-]+(:\d{1,5})?$/i.test(rawHost) || /^\[[0-9a-f:.]+\](:\d{1,5})?$/i.test(rawHost) ? rawHost : 'localhost';
  return `${proto}://${host.toLowerCase()}`;
}

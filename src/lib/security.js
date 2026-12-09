// @ts-check
/**
 * Security headers applied to every response, plus request-origin helpers.
 *
 * Header VALUES come only from the HTTP policy (src/policy/http.json, contract
 * contracts/policy/http.schema.json, injected by the composition root). This module only knows the
 * header names and how to serialize the structured policy into them.
 */
import { firstHeader } from './http.js';

/** @typedef {import('../policy/http.js').HttpPolicy} HttpPolicy */

/**
 * @param {import('node:http').IncomingMessage} req
 */
export function isHttps(req) {
  const proto = firstHeader(req.headers['x-forwarded-proto']).toLowerCase();
  if (proto) return proto === 'https';
  return Boolean(/** @type {import('node:tls').TLSSocket} */ (req.socket).encrypted);
}

/**
 * Content-Security-Policy value: directives in policy order, then production-only directives.
 * @param {HttpPolicy['csp']} csp
 * @param {boolean} isProduction
 */
export function cspHeader(csp, isProduction) {
  const parts = Object.entries(csp.directives).map(([name, sources]) => `${name} ${sources.join(' ')}`);
  if (isProduction) parts.push(...csp.productionDirectives);
  return parts.join('; ');
}

/** @param {Record<string, string[]>} features */
export function permissionsPolicyHeader(features) {
  return Object.entries(features)
    .map(([feature, allow]) => `${feature}=(${allow.join(' ')})`)
    .join(', ');
}

/** @param {HttpPolicy['headers']['hsts']} hsts */
export function hstsHeader(hsts) {
  return [`max-age=${hsts.maxAgeSeconds}`, hsts.includeSubDomains ? 'includeSubDomains' : null, hsts.preload ? 'preload' : null].filter(Boolean).join('; ');
}

/**
 * The security headers a response carries, in the order they are set.
 * @param {HttpPolicy} policy
 * @param {{isProduction: boolean, https: boolean}} when
 * @returns {[string, string][]}
 */
export function securityHeaders(policy, { isProduction, https }) {
  const h = policy.headers;
  /** @type {[string, string][]} */
  const headers = [
    ['Content-Security-Policy', cspHeader(policy.csp, isProduction)],
    ['X-Content-Type-Options', h.contentTypeOptions],
    ['Referrer-Policy', h.referrerPolicy],
    ['X-Frame-Options', h.frameOptions],
    ['Permissions-Policy', permissionsPolicyHeader(h.permissionsPolicy)],
    ['Cross-Origin-Opener-Policy', h.crossOriginOpenerPolicy],
    ['Cross-Origin-Resource-Policy', h.crossOriginResourcePolicy],
  ];
  // appliesWhen is pinned by the contract to 'production-or-https': HSTS can never be switched off.
  if (h.hsts.appliesWhen === 'production-or-https' && (isProduction || https)) headers.push(['Strict-Transport-Security', hstsHeader(h.hsts)]);
  return headers;
}

/**
 * @param {{isProduction: boolean, policy: HttpPolicy}} opts
 */
export function createSecurityHeaders({ isProduction, policy }) {
  const plain = securityHeaders(policy, { isProduction, https: false });
  const secure = securityHeaders(policy, { isProduction, https: true });

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  return function applySecurityHeaders(req, res) {
    for (const [name, value] of isHttps(req) ? secure : plain) res.setHeader(name, value);
  };
}

/**
 * The response classes the review adds (docs/gcp-integration-plan.md GD12; policy/http v2 responseClasses), and the design page Workbench › Designs adds (v3),
 * as the headers each sets over the site-wide ones the router already applied:
 *   reviewPage         the review page: the site's Content-Security-Policy with frame-src this origin, nothing else
 *                      changed, so its sandboxed frame can show the delivered document
 *   designPage         a published design shown in Workbench › Designs: the site's Content-Security-Policy with frame-src
 *                      this origin, nothing else changed, so it can frame the design where the app serves it
 *   designFile         what the app serves at the designs endpoint: the design's own Content-Security-Policy (the class's
 *                      directives), X-Frame-Options and Cache-Control, so a design runs as it does where it is made
 *   deliveredDocument  a delivered page's verified bytes: their own Content-Security-Policy (a sandbox with no
 *                      allowances, then the class's directives), X-Frame-Options, Cache-Control, nosniff, the content
 *                      type and the disposition (inline, or attachment for a download)
 * Values come only from the policy; this module knows the header names and how to serialize them.
 * @param {{isProduction: boolean, policy: HttpPolicy}} opts
 */
export function createResponseClasses({ isProduction, policy }) {
  const classes = policy.responseClasses;
  const reviewCsp = cspHeader({ ...policy.csp, directives: { ...policy.csp.directives, 'frame-src': classes.reviewPage.frameSrc } }, isProduction);
  const designCsp = cspHeader({ ...policy.csp, directives: { ...policy.csp.directives, 'frame-src': classes.designPage.frameSrc } }, isProduction);
  const fileCsp = Object.entries(classes.designFile.csp).map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ');
  const doc = classes.deliveredDocument;
  const documentCsp = [['sandbox', ...doc.csp.sandbox].join(' '), ...Object.entries(doc.csp.directives).map(([name, sources]) => `${name} ${sources.join(' ')}`)].join('; ');
  return {
    /** @returns {Record<string, string>} */
    reviewPage: () => ({ 'Content-Security-Policy': reviewCsp }),
    /** @returns {Record<string, string>} */
    designPage: () => ({ 'Content-Security-Policy': designCsp }),
    /** @returns {Record<string, string>} */
    designFile: () => ({ 'Content-Security-Policy': fileCsp, 'X-Frame-Options': classes.designFile.frameOptions, 'Cache-Control': classes.designFile.cacheControl }),
    /**
     * @param {{download: boolean, filename: string}} opts filename: a safe file name (letters, digits, dots, dashes)
     * @returns {Record<string, string>}
     */
    deliveredDocument: ({ download, filename }) => ({
      'Content-Security-Policy': documentCsp,
      'X-Frame-Options': doc.frameOptions,
      'X-Content-Type-Options': doc.contentTypeOptions,
      'Content-Disposition': `${download ? doc.disposition.download : doc.disposition.inline}; filename="${filename}"`,
    }),
    /** The class's cache directive and content type. */
    deliveredCacheControl: doc.cacheControl,
    deliveredContentType: doc.contentType,
  };
}

/** @typedef {ReturnType<typeof createResponseClasses>} ResponseClasses */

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

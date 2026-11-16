// @ts-check
/**
 * Protocol-level responses: the minimal self-contained page used for 400/401/403/405/413/415/429
 * (and as the fallback when a view can't render), plus the HTTP method guard.
 */
import { escapeHtml } from '../lib/html.js';
import { fill } from './text.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/**
 * @typedef {Object} RespondCopy
 * @property {string} backTo                                link text, `{site}` placeholder
 * @property {{title: string, text: string}} methodNotAllowed   `{methods}` placeholder
 */

/**
 * `stylesheet` is the base stylesheet path (contracts/policy/endpoints.schema.json).
 * @param {{http: import('../lib/http.js').Http, assetUrl: (p: string) => string, stylesheet: string, siteName: string, copy: RespondCopy}} deps
 */
export function createResponder({ http, assetUrl, stylesheet, siteName, copy }) {
  /** @param {string} title @param {string} message */
  function simplePage(title, message) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} — ${escapeHtml(siteName)}</title>
<link rel="stylesheet" href="${escapeHtml(assetUrl(stylesheet))}">
</head>
<body>
<main id="main" class="simple-page wrap">
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(message)}</p>
<p><a class="btn ghost" href="/">${escapeHtml(fill(copy.backTo, { site: siteName }))}</a></p>
</main>
</body>
</html>`;
  }

  /**
   * @param {Req} req @param {Res} res @param {number} status @param {string} title @param {string} message
   * @param {Record<string, string>} [headers]
   */
  function sendSimple(req, res, status, title, message, headers = {}) {
    http.send(req, res, { status, body: simplePage(title, message), contentType: 'text/html; charset=utf-8', cacheControl: http.cacheControl.private, headers, compress: false });
  }

  /**
   * Method guard: true when the method is allowed, otherwise sends 405 and returns false.
   * @param {Req} req @param {Res} res @param {string[]} methods
   */
  function allow(req, res, methods) {
    if (methods.includes(req.method ?? 'GET')) return true;
    const { title, text } = copy.methodNotAllowed;
    sendSimple(req, res, 405, title, fill(text, { methods: methods.join(', ') }), { Allow: methods.join(', ') });
    return false;
  }

  return { simplePage, sendSimple, allow };
}

/** @typedef {ReturnType<typeof createResponder>} Responder */

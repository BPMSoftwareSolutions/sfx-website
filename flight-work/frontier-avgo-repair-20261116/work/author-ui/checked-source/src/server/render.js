// @ts-check
/**
 * Page rendering: PageContext building, view rendering through the injected loader, and the
 * 404 / 500 pages (with self-contained fallbacks when those views can't render).
 */
import { HttpError } from '../lib/http.js';
import { requestOrigin } from '../lib/security.js';
import { errorFields } from '../lib/logger.js';
import { ViewNotFoundError } from './views.js';
import { parseUrl } from './url.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../content/site.js').PageDef} PageDef */
/** @typedef {import('../views/layout.js').PageContext} PageContext */
/** @typedef {{key: string, title: string, description: string}} ErrorPageDef */

/**
 * @typedef {Object} RenderCopy
 * @property {{text: string}} notFoundFallback   body of the plain 404 page when the view can't render
 * @property {{text: string}} errorFallback      body of the plain 500 page when the view can't render
 * @property {{title: string}} requestTooLarge   413 title
 * @property {{title: string}} requestError      title for other protocol errors
 */

/**
 * @param {{
 *   http: import('../lib/http.js').Http,
 *   loadView: import('./views.js').ViewLoader,
 *   assetUrl: (p: string) => string,
 *   siteUrl: string | null,
 *   logger: import('../lib/logger.js').Logger,
 *   errorPages: {notFound: ErrorPageDef, error: ErrorPageDef},
 *   respond: import('./respond.js').Responder,
 *   copy: RenderCopy,
 *   signInHref?: string | null,
 *   pageReadings?: (page: PageDef) => Promise<PageContext['readings'] | undefined>,
 * }} deps  signInHref: where the header's "Sign in" link goes (src/app.js decides it from configuration), or null.
 *   pageReadings: the stored estate readings a registered page's content cites (src/app.js), undefined for a page
 *   that cites none. It never throws: a reading the store can't give is left out (src/server/cms/readings.js).
 */
export function createRenderer({ http, loadView, assetUrl, siteUrl, logger, errorPages, respond, copy, signInHref = null, pageReadings }) {
  const { sendHtml } = http;
  /** @param {Req} req */
  function origin(req) {
    return requestOrigin(req, siteUrl);
  }

  /**
   * @param {Req} req @param {URL} url @param {PageDef} page @param {Partial<PageContext>} extra
   * @returns {PageContext}
   */
  function buildCtx(req, url, page, extra) {
    // Views never receive the raw query string: query parameters reach a page only through its route's
    // query contract and declared prefill rules (form state), never as unvalidated input.
    // `signIn`: the header's sign-in link, decided by configuration alone: the same for every visitor (H6).
    return { path: page.path, asset: assetUrl, origin: origin(req), page, ...(signInHref ? { signIn: { href: signInHref } } : {}), ...extra };
  }

  /** @param {string} key @param {PageContext} ctx */
  async function renderKey(key, ctx) {
    const mod = await loadView(key);
    if (!mod || typeof mod.default !== 'function') throw new ViewNotFoundError(key);
    return String(mod.default(ctx));
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page
   * @param {Partial<PageContext>} extra
   * @param {number} status
   * @param {Record<string, string>} [headers]
   */
  async function renderPage(req, res, url, page, extra, status, headers = {}) {
    // Estate readings come from the content store, never the API, and are the same for every visitor (plan H6).
    const readings = pageReadings ? await pageReadings(page) : undefined;
    let body;
    try {
      body = await renderKey(page.key, buildCtx(req, url, page, readings ? { ...extra, readings } : extra));
    } catch (err) {
      if (err instanceof ViewNotFoundError) {
        logger.warn('view module missing; serving 404', { key: page.key });
        return notFound(req, res, url);
      }
      throw err;
    }
    sendHtml(req, res, status, body, headers);
  }

  /** @param {Req} req @param {Res} res @param {URL} url */
  async function notFound(req, res, url) {
    const def = errorPages.notFound;
    const page = { path: url.pathname, key: def.key, title: def.title, description: def.description, sitemap: false, noindex: true };
    let body;
    try {
      body = await renderKey(def.key, buildCtx(req, url, page, { status: 404 }));
    } catch (err) {
      if (!(err instanceof ViewNotFoundError)) logger.error('not-found view failed', errorFields(err, { stack: true }));
      body = respond.simplePage(def.title, copy.notFoundFallback.text);
    }
    sendHtml(req, res, 404, body);
  }

  /** @param {Req} req @param {Res} res @param {unknown} err */
  async function handleError(req, res, err) {
    if (err instanceof HttpError) {
      if (res.headersSent) return void res.destroy();
      const headers = err.status === 413 ? { Connection: 'close' } : {};
      return respond.sendSimple(req, res, err.status, err.status === 413 ? copy.requestTooLarge.title : copy.requestError.title, err.message, headers);
    }

    logger.error('request failed', { method: req.method, path: (req.url ?? '').split('?')[0], ...errorFields(err, { stack: true }) });
    if (res.headersSent) return void res.destroy();
    for (const h of ['Content-Encoding', 'ETag', 'Content-Type', 'Cache-Control', 'Location', 'Content-Disposition', 'WWW-Authenticate', 'Retry-After']) {
      res.removeHeader(h);
    }

    const url = parseUrl(req.url) ?? new URL('http://internal.invalid/');
    const def = errorPages.error;
    const page = { path: url.pathname, key: def.key, title: def.title, description: def.description, sitemap: false, noindex: true };
    let body;
    try {
      body = await renderKey(def.key, buildCtx(req, url, page, { status: 500 }));
    } catch (viewErr) {
      if (!(viewErr instanceof ViewNotFoundError)) logger.error('error view failed', errorFields(viewErr));
      body = respond.simplePage(def.title, copy.errorFallback.text);
    }
    sendHtml(req, res, 500, body, { 'Cache-Control': http.cacheControl.private });
  }

  return { origin, renderPage, notFound, handleError };
}

/** @typedef {ReturnType<typeof createRenderer>} Renderer */

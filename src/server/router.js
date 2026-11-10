// @ts-check
/**
 * Request lifecycle and dispatch: security headers, request logging, routing (health, canonical host,
 * trailing slash, feeds, admin, registry pages and forms, static assets, 404) and error handling.
 * The ORDER of routing decisions is behavior; keep it.
 */
import { redirect } from '../lib/http.js';
import { serveAsset } from '../lib/static.js';
import { parseUrl } from './url.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../content/site.js').PageDef} PageDef */

/**
 * @param {{
 *   config: {canonicalHost: string | null},
 *   logger: import('../lib/logger.js').Logger,
 *   assets: ReturnType<typeof import('../lib/static.js').createStaticAssets>,
 *   applySecurityHeaders: (req: Req, res: Res) => void,
 *   findPage: (path: string) => PageDef | undefined,
 *   hasForm: (formId: string) => boolean,
 *   copy: {badRequest: {title: string, text: string}},
 *   respond: import('./respond.js').Responder,
 *   renderer: import('./render.js').Renderer,
 *   forms: import('./forms.js').FormPipeline,
 *   admin: (req: Req, res: Res, url: URL, kind: 'page'|'csv') => Promise<unknown>,
 *   health: (req: Req, res: Res, pathname: string) => Promise<unknown>,
 *   feeds: import('./feeds.js').Feeds,
 * }} deps
 */
export function createHandler(deps) {
  const { config, logger, assets, applySecurityHeaders, findPage, hasForm, copy, respond, renderer, forms, admin, health, feeds } = deps;
  const { allow } = respond;

  /** @param {Req} req @param {Res} res */
  async function route(req, res) {
    const url = parseUrl(req.url);
    if (!url) return respond.sendSimple(req, res, 400, copy.badRequest.title, copy.badRequest.text);
    const { pathname } = url;

    // Platform health probes reach instances directly, so they bypass host redirects.
    if (pathname === '/healthz' || pathname === '/healthz/ready') {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return health(req, res, pathname);
    }

    if (config.canonicalHost) {
      const host = String(req.headers.host ?? '').toLowerCase().replace(/:\d+$/, '');
      if (host && host !== config.canonicalHost) {
        return redirect(res, 301, `https://${config.canonicalHost}${pathname}${url.search}`);
      }
    }

    if (pathname.length > 1 && pathname.endsWith('/')) {
      const trimmed = '/' + pathname.replace(/^\/+|\/+$/g, '');
      return redirect(res, 301, trimmed + url.search);
    }
    if (pathname === '/index.html') return redirect(res, 301, '/' + url.search);

    switch (pathname) {
      case '/robots.txt':
        if (!allow(req, res, ['GET', 'HEAD'])) return;
        return feeds.robots(req, res);
      case '/sitemap.xml':
        if (!allow(req, res, ['GET', 'HEAD'])) return;
        return feeds.sitemap(req, res);
      case '/changelog.xml':
        if (!allow(req, res, ['GET', 'HEAD'])) return;
        return feeds.atom(req, res);
      case '/admin':
        return admin(req, res, url, 'page');
      case '/admin/leads.csv':
        return admin(req, res, url, 'csv');
    }

    const page = findPage(pathname);
    if (page) {
      const formId = page.form && hasForm(page.form) ? page.form : undefined;
      if (req.method === 'POST' && formId) return forms.handlePost(req, res, url, page, formId);
      if (!allow(req, res, formId ? ['GET', 'HEAD', 'POST'] : ['GET', 'HEAD'])) return;
      return renderer.renderPage(req, res, url, page, formId ? { form: forms.freshForm(formId, url) } : {}, 200, formId ? { 'Cache-Control': 'no-store' } : {});
    }

    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return renderer.notFound(req, res, url);
    }
    const asset = assets.get(decoded);
    if (asset) {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return serveAsset(req, res, asset, url.searchParams.get('v'));
    }

    return renderer.notFound(req, res, url);
  }

  /** @param {Req} req @param {Res} res */
  return async function handler(req, res) {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      logger.debug('request', {
        method: req.method,
        path: (req.url ?? '').split('?')[0],
        status: res.statusCode,
        ms: Number((process.hrtime.bigint() - started) / 1000n) / 1000,
      });
    });
    try {
      applySecurityHeaders(req, res);
      await route(req, res);
    } catch (err) {
      await renderer.handleError(req, res, err);
    }
  };
}

// @ts-check
/**
 * Request lifecycle and dispatch: security headers, request logging, routing (health, canonical host,
 * trailing slash, feeds, admin, registry pages and forms, static assets, 404) and error handling.
 * The ORDER of routing decisions is behavior; keep it.
 */
import { parseUrl } from './url.js';
import { enforceHeaderContract, readQuery } from '../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../generated/query.js';
import { schemas as requestSchemas, validators as requestValidators } from '../generated/request.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../content/site.js').PageDef} PageDef */

/**
 * The content system's entry points (src/server/cms/public.js, src/server/cms/admin.js).
 * @typedef {{
 *   listing: (req: Req, res: Res, url: URL, page: PageDef) => Promise<unknown>,
 *   item: (req: Req, res: Res, url: URL, collectionPage: PageDef, slug: string) => Promise<unknown>,
 *   media: (req: Req, res: Res, url: URL) => Promise<unknown>,
 *   marks: (req: Req, res: Res, url: URL) => Promise<unknown>,
 *   feed: (req: Req, res: Res) => Promise<unknown>,
 *   admin: (req: Req, res: Res, url: URL) => Promise<unknown>,
 * }} CmsRoutes
 */

/**
 * `endpoints` are the system endpoint paths and aliases (contracts/policy/endpoints.schema.json).
 * @param {{
 *   config: {canonicalHost: string | null},
 *   endpoints: import('../policy/endpoints.js').Endpoints,
 *   http: import('../lib/http.js').Http,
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
 *   cms: CmsRoutes,
 *   signIn: import('./sign-in.js').SignIn,
 *   workbench: {admin: (req: Req, res: Res, url: URL) => Promise<unknown>, designs: (req: Req, res: Res, url: URL) => Promise<unknown>, designsAt: (pathname: string) => boolean},
 * }} deps  workbench: the agentic workbench (src/server/workbench/admin.js), everything at or below adminWorkbench, and the published designs
 *   at or below the designs endpoint and the repository folders their pages read from the root (designsAt).
 */
export function createHandler(deps) {
  const { config, endpoints, http, logger, assets, applySecurityHeaders, findPage, hasForm, copy, respond, renderer, forms, admin, health, feeds, cms, signIn, workbench } = deps;
  const { allow } = respond;
  const { redirect } = http;
  /** @typedef {(req: Req, res: Res, url: URL) => unknown} SystemRoute */
  /** Endpoint path -> handler, built from the system endpoints contract (no paths in code). @type {Map<string, SystemRoute>} */
  const systemRoutes = new Map();
  systemRoutes.set(endpoints.robots, (req, res) => allow(req, res, ['GET', 'HEAD']) && feeds.robots(req, res));
  systemRoutes.set(endpoints.sitemap, (req, res) => allow(req, res, ['GET', 'HEAD']) && feeds.sitemap(req, res));
  systemRoutes.set(endpoints.feed, (req, res) => allow(req, res, ['GET', 'HEAD']) && feeds.atom(req, res));
  systemRoutes.set(endpoints.articlesFeed, (req, res) => allow(req, res, ['GET', 'HEAD']) && cms.feed(req, res));
  systemRoutes.set(endpoints.admin, (req, res, url) => admin(req, res, url, 'page'));
  systemRoutes.set(endpoints.adminCsv, (req, res, url) => admin(req, res, url, 'csv'));
  // Admin identity (docs/sfx-api-integration-plan.md): each endpoint checks its own methods.
  systemRoutes.set(endpoints.adminSignIn, (req, res, url) => signIn.signIn(req, res, url));
  systemRoutes.set(endpoints.adminSignOut, (req, res, url) => signIn.signOut(req, res, url));
  systemRoutes.set(endpoints.adminBreakGlass, (req, res, url) => signIn.breakGlass(req, res, url));
  const healthPaths = new Set([endpoints.health, endpoints.ready]);

  /** @param {Req} req @param {Res} res */
  async function route(req, res) {
    const url = parseUrl(req.url);
    if (!url) return respond.sendSimple(req, res, 400, copy.badRequest.title, copy.badRequest.text);
    const { pathname } = url;

    // Platform health probes reach instances directly, so they bypass host redirects.
    if (healthPaths.has(pathname)) {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return health(req, res, pathname);
    }

    if (config.canonicalHost) {
      const host = String(req.headers.host ?? '').toLowerCase().replace(/:\d+$/, '');
      if (host && host !== config.canonicalHost) {
        return redirect(res, 301, `https://${config.canonicalHost}${pathname}${url.search}`);
      }
    }

    // The published designs (Workbench › Designs), behind the workbench's gate: before the trailing slash is taken off, since a design's
    // folder address keeps it (its relative references start there).
    if (workbench.designsAt(pathname)) return workbench.designs(req, res, url);

    if (pathname.length > 1 && pathname.endsWith('/')) {
      const trimmed = '/' + pathname.replace(/^\/+|\/+$/g, '');
      return redirect(res, 301, trimmed + url.search);
    }
    if (Object.hasOwn(endpoints.aliases, pathname)) return redirect(res, 301, endpoints.aliases[pathname] + url.search);

    const system = systemRoutes.get(pathname);
    if (system) return system(req, res, url);

    // The content-management interface: everything at or below its endpoint (authentication is its own).
    if (pathname === endpoints.adminContent || pathname.startsWith(endpoints.adminContent + '/')) return cms.admin(req, res, url);
    // The agentic workbench (docs/workbench-plan.md): everything at or below its endpoint (authentication is its own).
    if (pathname === endpoints.adminWorkbench || pathname.startsWith(endpoints.adminWorkbench + '/')) return workbench.admin(req, res, url);
    if (pathname.startsWith(endpoints.media + '/')) {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return cms.media(req, res, url);
    }
    if (pathname.startsWith(endpoints.marks + '/')) {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return cms.marks(req, res, url);
    }

    const page = findPage(pathname);
    if (page?.collection) {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return cms.listing(req, res, url, page);
    }
    if (page) {
      const formId = page.form && hasForm(page.form) ? page.form : undefined;
      if (req.method === 'POST' && formId) return forms.handlePost(req, res, url, page, formId);
      if (!allow(req, res, formId ? ['GET', 'HEAD', 'POST'] : ['GET', 'HEAD'])) return;
      // Form pages carry a fresh signed token: never stored (policy cache.private).
      return renderer.renderPage(req, res, url, page, formId ? { form: forms.freshForm(formId, url, page) } : {}, 200, formId ? { 'Cache-Control': http.cacheControl.private } : {});
    }

    // A collection item: <collection page path>/<slug> (an article at its permanent URL).
    const cut = pathname.lastIndexOf('/');
    const collectionPage = cut > 0 ? findPage(pathname.slice(0, cut)) : undefined;
    if (collectionPage?.collection) {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return cms.item(req, res, url, collectionPage, pathname.slice(cut + 1));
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
      // contracts/query/asset.schema.json: ?v is an 8-hex fingerprint; anything else is ignored (served as unversioned).
      return assets.serve(req, res, asset, readQuery(querySchemas.asset, /** @type {any} */ (queryValidators.asset), url.searchParams).v ?? null);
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
      // contracts/request/headers.schema.json: nothing below this line reads a header value that
      // violates the contract (violating values are removed; only their names are logged).
      const dropped = enforceHeaderContract(req.headers, requestSchemas.headers, /** @type {any} */ (requestValidators.headers));
      if (dropped.length) logger.debug('request headers dropped by contract', { headers: dropped });
      applySecurityHeaders(req, res);
      await route(req, res);
    } catch (err) {
      await renderer.handleError(req, res, err);
    }
  };
}

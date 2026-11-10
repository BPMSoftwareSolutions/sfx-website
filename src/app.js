// @ts-check
/**
 * Request handling for the SideFX website: pages, lead forms, admin, health, SEO and static files.
 *
 *   const app = createApp({ config, store, logger });
 *   http.createServer(app.handler).listen(config.port);
 *
 * Views are loaded lazily through `loadView(key)` (default: import src/views/pages/<key>.js),
 * which tests replace with stubs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from './config.js';
import { pages, errorPages, findPage, thanksPath, site } from './content/site.js';
import { forms, formIds, validationMessage } from './content/forms.js';
import { findRole } from './content/careers.js';
import { entries as changelogEntries } from './content/changelog.js';
import { validators } from './generated/lead-forms.js';
import { escapeHtml } from './lib/html.js';
import { HttpError, firstHeader, readBody, redirect, send, sendHtml, sendJson } from './lib/http.js';
import { createStaticAssets, serveAsset } from './lib/static.js';
import { createSecurityHeaders, isSameOrigin, requestOrigin } from './lib/security.js';
import { clientIp } from './lib/client-ip.js';
import { createRateLimiter } from './lib/rate-limit.js';
import { createFormTokens } from './lib/form-token.js';
import { emptyValues, validateSubmission } from './lib/validate.js';
import { checkCredentials, parseBasicAuth } from './lib/basic-auth.js';
import { toCsv } from './lib/csv.js';
import { changelogAtom, robotsTxt, sitemapXml } from './lib/seo.js';
import { errorFields } from './lib/logger.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('./content/site.js').PageDef} PageDef */
/** @typedef {string} FormId   a lead form id: a contracts/lead-form/<id>.schema.json */
/** @typedef {(key: string) => Promise<{default?: (ctx: import('./views/layout.js').PageContext) => unknown} | undefined>} ViewLoader */

export class ViewNotFoundError extends Error {
  /** @param {string} key */
  constructor(key) {
    super(`View not found: ${key}`);
    this.name = 'ViewNotFoundError';
    this.key = key;
  }
}

/**
 * @param {string} [viewsDir]
 * @returns {ViewLoader}
 */
export function defaultViewLoader(viewsDir = path.join(ROOT_DIR, 'src', 'views', 'pages')) {
  return async (key) => {
    if (!/^[a-z0-9-]+$/.test(key)) throw new ViewNotFoundError(key);
    const file = path.join(viewsDir, `${key}.js`);
    if (!fs.existsSync(file)) throw new ViewNotFoundError(key);
    return import(pathToFileURL(file).href);
  };
}

const BODY_LIMIT = 32 * 1024;
const ADMIN_LIST_LIMIT = 500;
const ADMIN_CSV_LIMIT = 10_000;
const ADMIN_MAX_FAILURES = 10;

/** Form-level messages rendered by the form views as `ctx.form.notice`. */
export const NOTICES = /** @type {const} */ ({
  rateLimited: { kind: 'error', text: 'Too many submissions from your network. Please wait a few minutes and try again.' },
  tooFast: { kind: 'info', text: 'That was quick! Please check your details and submit again.' },
  expired: { kind: 'info', text: 'This form expired. Please review your details and submit again.' },
  storeFailed: { kind: 'error', text: 'We couldn’t save your request — please try again in a minute.' },
});

/** CSV export: system fields around every lead-form field (derived from the contracts, deduplicated). */
const CSV_COLUMNS = [
  { key: 'createdAt', header: 'Received (UTC)' },
  { key: 'type', header: 'Type' },
  ...[...new Map(formIds.flatMap((id) => Object.entries(forms[id]).map(([key, def]) => [key, { key, header: def.column }]))).values()],
  { key: 'source', header: 'Source page' },
  { key: 'id', header: 'Id' },
];

/**
 * @param {{
 *   config: import('./config.js').Config,
 *   store: import('./store/keys.js').LeadStore,
 *   logger: import('./lib/logger.js').Logger,
 *   loadView?: ViewLoader,
 *   publicDir?: string,
 *   now?: () => number,
 * }} opts
 */
export function createApp(opts) {
  const { config, store, logger } = opts;
  const now = opts.now ?? Date.now;
  const loadView = opts.loadView ?? defaultViewLoader();
  const assets = createStaticAssets(opts.publicDir ?? path.join(ROOT_DIR, 'public'), { dev: !config.isProduction });
  const applySecurityHeaders = createSecurityHeaders({ isProduction: config.isProduction });
  const tokens = createFormTokens({ secret: config.formSecret, minSeconds: config.formMinSeconds, now });
  const formLimiter = createRateLimiter({ max: config.rateLimitMax, windowMs: config.rateLimitWindowSeconds * 1000, now });
  const adminLimiter = createRateLimiter({ max: ADMIN_MAX_FAILURES, windowMs: 15 * 60 * 1000, now });
  const startedAt = now();
  const lastmod = new Date(startedAt).toISOString().slice(0, 10);

  /** @param {Req} req @param {Res} res */
  async function handler(req, res) {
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
      await handleError(req, res, err);
    }
  }

  /* --------------------------------------------------------------- routing */

  /** @param {Req} req @param {Res} res */
  async function route(req, res) {
    const url = parseUrl(req.url);
    if (!url) return sendSimple(req, res, 400, 'Bad request', 'The request URL could not be understood.');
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
        return send(req, res, { body: robotsTxt(origin(req)), contentType: 'text/plain; charset=utf-8', cacheControl: 'public, max-age=3600' });
      case '/sitemap.xml':
        if (!allow(req, res, ['GET', 'HEAD'])) return;
        return send(req, res, { body: sitemapXml(origin(req), pages, lastmod), contentType: 'application/xml; charset=utf-8', cacheControl: 'public, max-age=3600' });
      case '/changelog.xml':
        if (!allow(req, res, ['GET', 'HEAD'])) return;
        return send(req, res, {
          body: changelogAtom(origin(req), changelogEntries, { siteName: site.name }),
          contentType: 'application/atom+xml; charset=utf-8',
          cacheControl: 'public, max-age=3600',
        });
      case '/admin':
        return admin(req, res, url, 'page');
      case '/admin/leads.csv':
        return admin(req, res, url, 'csv');
    }

    const page = findPage(pathname);
    if (page) {
      const formId = page.form && Object.hasOwn(forms, page.form) ? page.form : undefined;
      if (req.method === 'POST' && formId) return handleFormPost(req, res, url, page, formId);
      if (!allow(req, res, formId ? ['GET', 'HEAD', 'POST'] : ['GET', 'HEAD'])) return;
      return renderPage(req, res, url, page, formId ? { form: freshForm(formId, url) } : {}, 200, formId ? { 'Cache-Control': 'no-store' } : {});
    }

    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return notFound(req, res, url);
    }
    const asset = assets.get(decoded);
    if (asset) {
      if (!allow(req, res, ['GET', 'HEAD'])) return;
      return serveAsset(req, res, asset, url.searchParams.get('v'));
    }

    return notFound(req, res, url);
  }

  /* ----------------------------------------------------------------- views */

  /** @param {Req} req */
  function origin(req) {
    return requestOrigin(req, config.siteUrl);
  }

  /**
   * @param {Req} req
   * @param {URL} url
   * @param {PageDef} page
   * @param {Partial<import('./views/layout.js').PageContext>} extra
   * @returns {import('./views/layout.js').PageContext}
   */
  function buildCtx(req, url, page, extra) {
    return { path: page.path, asset: assets.url, origin: origin(req), query: queryObject(url), page, ...extra };
  }

  /** @param {string} key @param {import('./views/layout.js').PageContext} ctx */
  async function renderKey(key, ctx) {
    const mod = await loadView(key);
    if (!mod || typeof mod.default !== 'function') throw new ViewNotFoundError(key);
    return String(mod.default(ctx));
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page
   * @param {Partial<import('./views/layout.js').PageContext>} extra
   * @param {number} status
   * @param {Record<string, string>} [headers]
   */
  async function renderPage(req, res, url, page, extra, status, headers = {}) {
    let body;
    try {
      body = await renderKey(page.key, buildCtx(req, url, page, extra));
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
      body = simplePage(def.title, 'The page you were looking for doesn’t exist or has moved.');
    }
    sendHtml(req, res, 404, body);
  }

  /** @param {Req} req @param {Res} res @param {unknown} err */
  async function handleError(req, res, err) {
    if (err instanceof HttpError) {
      if (res.headersSent) return void res.destroy();
      const headers = err.status === 413 ? { Connection: 'close' } : {};
      return sendSimple(req, res, err.status, err.status === 413 ? 'Request too large' : 'Request error', err.message, headers);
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
      body = simplePage(def.title, 'An unexpected error occurred. Please try again in a moment.');
    }
    sendHtml(req, res, 500, body, { 'Cache-Control': 'no-store' });
  }

  /**
   * Minimal self-contained page for protocol-level responses (400/401/403/405/413/415/429)
   * and as a fallback when a view can't be rendered.
   * @param {string} title @param {string} message
   */
  function simplePage(title, message) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} — ${escapeHtml(site.name)}</title>
<link rel="stylesheet" href="${escapeHtml(assets.url('/css/site.css'))}">
</head>
<body>
<main id="main" class="simple-page wrap">
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(message)}</p>
<p><a class="btn ghost" href="/">Back to ${escapeHtml(site.name)}</a></p>
</main>
</body>
</html>`;
  }

  /**
   * @param {Req} req @param {Res} res @param {number} status @param {string} title @param {string} message
   * @param {Record<string, string>} [headers]
   */
  function sendSimple(req, res, status, title, message, headers = {}) {
    send(req, res, { status, body: simplePage(title, message), contentType: 'text/html; charset=utf-8', cacheControl: 'no-store', headers, compress: false });
  }

  /** @param {Req} req @param {Res} res @param {string[]} methods */
  function allow(req, res, methods) {
    if (methods.includes(req.method ?? 'GET')) return true;
    sendSimple(req, res, 405, 'Method not allowed', `This address accepts ${methods.join(', ')} requests only.`, { Allow: methods.join(', ') });
    return false;
  }

  /* ----------------------------------------------------------------- forms */

  /**
   * Fresh FormState for a GET render.
   *
   * /contact prefills (the only place this happens; views never read the query string for form state):
   *   ?role=<slug>   kept only if it is an open careers role (the contract's `position` enum is generated
   *                  from the same careers content), and then the topic is "careers"
   *   ?topic=<id>    kept only if it is one of the contract's topic options; otherwise "sales"
   * @param {FormId} formId @param {URL} url
   * @returns {import('./content/forms.js').FormState}
   */
  function freshForm(formId, url) {
    const values = emptyValues(forms[formId]);
    if (formId === 'contact') {
      const role = url.searchParams.get('role') ?? '';
      const topic = url.searchParams.get('topic') ?? '';
      values.position = findRole(role) ? role : '';
      values.topic = values.position ? 'careers' : (forms.contact.topic.options ?? []).includes(topic) ? topic : 'sales';
    }
    return { values, errors: {}, token: tokens.issue(formId), notice: null };
  }

  /**
   * Re-render a form after a failed submission.
   * @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page @param {FormId} formId
   * @param {{values: Record<string, string>, errors?: Record<string, string>, notice?: {kind: 'error'|'info', text: string}}} state
   * @param {number} status
   * @param {Record<string, string>} [headers]
   */
  function renderForm(req, res, url, page, formId, state, status, headers = {}) {
    /** @type {import('./content/forms.js').FormState} */
    const form = {
      values: { ...emptyValues(forms[formId]), ...state.values },
      errors: state.errors ?? {},
      token: tokens.issue(formId),
      notice: state.notice ?? null,
    };
    return renderPage(req, res, url, page, { form }, status, { 'Cache-Control': 'no-store', ...headers });
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page @param {FormId} formId */
  async function handleFormPost(req, res, url, page, formId) {
    if (!isSameOrigin(req, config.siteUrl)) {
      req.resume();
      logger.warn('form rejected: cross-origin request', { form: formId, origin: firstHeader(req.headers.origin) });
      return sendSimple(req, res, 403, 'Forbidden', 'Forms can only be submitted from this website.');
    }

    const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/x-www-form-urlencoded') {
      req.resume();
      return sendSimple(req, res, 415, 'Unsupported form encoding', 'Please submit the form from the website.');
    }

    const body = await readBody(req, BODY_LIMIT);
    const params = new URLSearchParams(body.toString('utf8'));
    const fields = forms[formId];
    const { values, submission, issues } = validateSubmission(fields, validators[/** @type {keyof typeof validators} */ (formId)], params);
    const errors = Object.fromEntries(Object.entries(issues).map(([name, issue]) => [name, validationMessage(name, fields[name], issue)]));

    const limit = formLimiter.hit(`form:${clientIp(req, config.trustProxyHops)}`);
    if (!limit.allowed) {
      logger.warn('form rate limited', { form: formId });
      return renderForm(req, res, url, page, formId, { values, notice: NOTICES.rateLimited }, 429, {
        'Retry-After': String(limit.retryAfterSeconds),
      });
    }

    // Honeypot: bots fill every field. Pretend success so they learn nothing.
    if ((params.get('website') ?? '').trim()) {
      logger.info('form honeypot triggered', { form: formId });
      return redirect(res, 303, thanksPath(page));
    }

    const token = tokens.verify(params.get('_token') ?? '', formId);
    if (!token.ok) {
      logger.info('form token rejected', { form: formId, reason: token.reason });
      return renderForm(req, res, url, page, formId, { values, notice: token.reason === 'too-fast' ? NOTICES.tooFast : NOTICES.expired }, 422);
    }

    if (Object.keys(errors).length > 0) {
      return renderForm(req, res, url, page, formId, { values, errors }, 422);
    }

    // contracts/lead.schema.json: the validated fields, then the system fields LAST so nothing
    // submitted can overwrite them (lead-form contracts also forbid those names).
    const lead = {
      ...submission,
      type: formId,
      createdAt: new Date(now()).toISOString(),
      source: page.path,
      userAgent: String(req.headers['user-agent'] ?? '').slice(0, 256),
    };
    try {
      const { id } = await store.save(lead);
      logger.info('lead saved', { id, type: formId, store: store.kind });
    } catch (err) {
      logger.error('lead save failed', { type: formId, store: store.kind, ...errorFields(err) });
      return renderForm(req, res, url, page, formId, { values, notice: NOTICES.storeFailed }, 503);
    }
    return redirect(res, 303, thanksPath(page));
  }

  /* ----------------------------------------------------------------- admin */

  /** @param {Req} req @param {Res} res @param {URL} url @param {'page'|'csv'} kind */
  async function admin(req, res, url, kind) {
    if (!config.adminPassword) return notFound(req, res, url);
    if (!allow(req, res, ['GET', 'HEAD'])) return;
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    const ip = clientIp(req, config.trustProxyHops);
    const limiterKey = `admin:${ip}`;
    if (adminLimiter.isBlocked(limiterKey)) {
      return sendSimple(req, res, 429, 'Too many attempts', 'Too many failed sign-in attempts. Try again later.', { 'Retry-After': '900' });
    }
    const header = req.headers.authorization;
    if (!checkCredentials(parseBasicAuth(header), config.adminUser, config.adminPassword)) {
      // Browsers always make one unauthenticated request first; only count wrong credentials.
      if (header) {
        adminLimiter.hit(limiterKey);
        logger.warn('admin authentication failed', { ip });
      }
      return sendSimple(req, res, 401, 'Sign in required', 'Enter the admin credentials to view leads.', {
        'WWW-Authenticate': 'Basic realm="SideFX admin", charset="UTF-8"',
      });
    }

    const typeParam = url.searchParams.get('type') ?? '';
    const type = formIds.includes(typeParam) ? typeParam : 'all';

    if (kind === 'csv') {
      const leads = await store.list({ type: type === 'all' ? undefined : type, limit: ADMIN_CSV_LIMIT });
      const date = new Date(now()).toISOString().slice(0, 10);
      return send(req, res, {
        body: toCsv(leads, CSV_COLUMNS),
        contentType: 'text/csv; charset=utf-8',
        cacheControl: 'no-store',
        headers: { 'Content-Disposition': `attachment; filename="sidefx-leads-${type}-${date}.csv"` },
      });
    }

    /** @type {import('./store/keys.js').Lead[]} */
    let all = [];
    /** @type {import('./store/keys.js').Lead[]} */
    let leads = [];
    /** @type {string | undefined} */
    let error;
    try {
      all = await store.list({ limit: ADMIN_LIST_LIMIT });
      leads = type === 'all' ? all : await store.list({ type, limit: ADMIN_LIST_LIMIT });
    } catch (err) {
      logger.error('admin lead listing failed', { store: store.kind, ...errorFields(err) });
      error = 'Leads could not be loaded from storage. Check the storage configuration and try again.';
    }
    /** Counts within the most recent ADMIN_LIST_LIMIT leads (not all-time totals). */
    const counts = { all: all.length, ...Object.fromEntries(formIds.map((id) => [id, all.filter((l) => l.type === id).length])) };
    const page = { path: '/admin', key: 'admin', title: 'Leads', description: 'Lead administration', sitemap: false, noindex: true };
    return renderPage(req, res, url, page, { data: { leads, type, counts, limit: ADMIN_LIST_LIMIT, error } }, error ? 503 : 200, {
      'Cache-Control': 'no-store',
    });
  }

  /* ---------------------------------------------------------------- health */

  /** @param {Req} req @param {Res} res @param {string} pathname */
  async function health(req, res, pathname) {
    if (pathname === '/healthz') {
      // `build` lets deploys confirm the NEW container is serving, not the old one still draining.
      return sendJson(req, res, 200, { status: 'ok', version: config.version, build: config.build, uptimeSeconds: Math.round((now() - startedAt) / 1000) });
    }
    // contracts/health-ready.schema.json. `store` lets a deploy refuse an instance that fell back to
    // the local file store; error details stay in the logs.
    try {
      await withTimeout(store.check(), 5000);
      sendJson(req, res, 200, { status: 'ok', store: store.kind, checks: { storage: 'ok' } });
    } catch (err) {
      logger.warn('readiness check failed', { store: store.kind, ...errorFields(err) });
      sendJson(req, res, 503, { status: 'degraded', store: store.kind, checks: { storage: 'error' } });
    }
  }

  return { handler, assets, store, config };
}

/* --------------------------------------------------------------- helpers */

/**
 * Parse the request target. Leading runs of slashes/backslashes are collapsed so
 * "//evil.example/x" can never be read as a host.
 * @param {string | undefined} raw
 * @returns {URL | null}
 */
export function parseUrl(raw) {
  let target = raw || '/';
  if (!target.startsWith('/') && !target.startsWith('\\')) {
    try {
      const abs = new URL(target); // absolute-form request target
      target = abs.pathname + abs.search;
    } catch {
      return null;
    }
  }
  target = target.replace(/^[/\\]+/, '/');
  try {
    return new URL(target, 'http://internal.invalid');
  } catch {
    return null;
  }
}

/** @param {URL} url @returns {Record<string, string>} */
function queryObject(url) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [k, v] of url.searchParams) if (!Object.hasOwn(out, k)) out[k] = v;
  return out;
}

/**
 * @template T
 * @param {Promise<T>} promise @param {number} ms
 * @returns {Promise<T>}
 */
function withTimeout(promise, ms) {
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
  });
  return /** @type {Promise<T>} */ (Promise.race([promise, timeout]).finally(() => clearTimeout(timer)));
}

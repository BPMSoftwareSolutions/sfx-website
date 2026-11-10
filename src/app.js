// @ts-check
/**
 * Composition root for the SideFX website.
 *
 *   const app = createApp({ config, store, logger });
 *   http.createServer(app.handler).listen(config.port);
 *
 * This is the ONLY server module that imports content (Ring 2). It reads the page registry, lead
 * forms, careers, changelog and messages, and injects them into the server modules in src/server/,
 * which never import content or views themselves (test/invariants/deps.test.js):
 *
 *   server/router.js    request lifecycle and dispatch
 *   server/render.js    PageContext, view rendering, 404/500
 *   server/respond.js   protocol pages and the method guard
 *   server/forms.js     lead-form pipeline (anti-abuse order is a security invariant)
 *   server/admin.js     Basic-auth admin, lead listing, CSV export
 *   server/health.js    /healthz, /healthz/ready
 *   server/feeds.js     robots.txt, sitemap.xml, Atom changelog
 *
 * Views are loaded lazily through `loadView(key)` (default: import src/views/pages/<key>.js),
 * which tests replace with stubs.
 */
import path from 'node:path';
import { ROOT_DIR } from './config.js';
import { pages, errorPages, findPage, thanksPath, site } from './content/site.js';
import { forms, formIds, validationMessage } from './content/forms.js';
import { findRole } from './content/careers.js';
import { entries as changelogEntries } from './content/changelog.js';
import { loadContent } from './content/load.js';
import { validators } from './generated/lead-forms.js';
import { createStaticAssets } from './lib/static.js';
import { createSecurityHeaders } from './lib/security.js';
import { createRateLimiter } from './lib/rate-limit.js';
import { createFormTokens } from './lib/form-token.js';
import { ViewNotFoundError, defaultViewLoader } from './server/views.js';
import { parseUrl } from './server/url.js';
import { createResponder } from './server/respond.js';
import { createRenderer } from './server/render.js';
import { createFormPipeline } from './server/forms.js';
import { createAdmin } from './server/admin.js';
import { createHealth } from './server/health.js';
import { createFeeds } from './server/feeds.js';
import { createHandler } from './server/router.js';

export { ViewNotFoundError, defaultViewLoader, parseUrl };

/** @typedef {import('./server/views.js').ViewLoader} ViewLoader */
/** @typedef {import('./server/forms.js').Notices} Notices */

/**
 * Server and admin copy (contracts/content/messages.schema.json).
 * @typedef {{
 *   notices: Notices,
 *   protocol: import('./server/respond.js').RespondCopy & import('./server/render.js').RenderCopy & {
 *     badRequest: {title: string, text: string},
 *     forbidden: {title: string, text: string},
 *     unsupportedEncoding: {title: string, text: string},
 *   },
 *   admin: import('./server/admin.js').AdminCopy,
 * }} Messages
 */

/** @type {Messages} */
const messages = loadContent('messages.json');

/** Form-level messages rendered by the form views as `ctx.form.notice` (copy: src/content/messages.json). */
export const NOTICES = messages.notices;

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
  const startedAt = now();
  const copy = messages.protocol;

  const respond = createResponder({ assetUrl: assets.url, siteName: site.name, copy });
  const renderer = createRenderer({ loadView, assetUrl: assets.url, siteUrl: config.siteUrl, logger, errorPages, respond, copy });

  const formPipeline = createFormPipeline({
    config,
    forms,
    validators,
    validationMessage,
    isOpenRole: (slug) => Boolean(findRole(slug)),
    thanksPath,
    tokens: createFormTokens({ secret: config.formSecret, minSeconds: config.formMinSeconds, now }),
    limiter: createRateLimiter({ max: config.rateLimitMax, windowMs: config.rateLimitWindowSeconds * 1000, now }),
    store,
    logger,
    now,
    notices: NOTICES,
    copy,
    renderer,
    respond,
  });

  const handler = createHandler({
    config,
    logger,
    assets,
    applySecurityHeaders: createSecurityHeaders({ isProduction: config.isProduction }),
    findPage,
    hasForm: (formId) => Object.hasOwn(forms, formId),
    copy,
    respond,
    renderer,
    forms: formPipeline,
    admin: createAdmin({ config, store, logger, now, formIds, forms, copy: messages.admin, renderer, respond }),
    health: createHealth({ config, store, logger, now, startedAt }),
    feeds: createFeeds({
      pages,
      changelogEntries,
      siteName: site.name,
      lastmod: new Date(startedAt).toISOString().slice(0, 10),
      origin: renderer.origin,
    }),
  });

  return { handler, assets, store, config };
}

// @ts-check
/**
 * Machine-readable feeds: robots.txt, sitemap.xml and the Atom changelog. The page registry and the
 * changelog entries are injected by the composition root. Sitemap and feed are served as the
 * serialization of their models (src/lib/seo.js); `models(origin)` exposes exactly those models so
 * tests can observe them against contracts/observed/{sitemap,atom-feed}.schema.json.
 */
import { atomModel, atomXmlFrom, robotsModel, robotsTxtFrom, sitemapModel, sitemapXmlFrom } from '../lib/seo.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/**
 * `crawlers` is the robots policy (contracts/policy/crawlers.schema.json), `sitemapPath` the system
 * endpoint advertised in robots.txt, and every feed uses the HTTP policy's `cache.feed` class via `http`.
 * `contentUrls` lists the pages the content store publishes (listed articles), which the sitemap adds
 * after the registered pages.
 * @param {{
 *   pages: import('../content/site.js').PageDef[],
 *   changelogEntries: import('../content/changelog.js').ChangelogEntry[],
 *   crawlers: import('../policy/crawlers.js').CrawlerPolicy,
 *   sitemapPath: string,
 *   siteName: string,
 *   lastmod: string,
 *   origin: (req: Req) => string,
 *   http: import('../lib/http.js').Http,
 *   contentUrls: () => Promise<{path: string, lastmod: string}[]>,
 * }} deps
 */
export function createFeeds({ pages, changelogEntries, crawlers, sitemapPath, siteName, lastmod, origin, http, contentUrls }) {
  const cacheControl = http.cacheControl.feed;
  /** @param {string} o */
  const models = (o) => ({
    robots: robotsModel(o, crawlers, sitemapPath),
    atom: atomModel(o, changelogEntries, { siteName, lastmod }),
  });
  return {
    models,
    /** @param {Req} req @param {Res} res */
    robots: (req, res) => http.send(req, res, { body: robotsTxtFrom(models(origin(req)).robots), contentType: 'text/plain; charset=utf-8', cacheControl }),
    /** @param {Req} req @param {Res} res */
    sitemap: async (req, res) =>
      http.send(req, res, { body: sitemapXmlFrom(sitemapModel(origin(req), pages, lastmod, await contentUrls())), contentType: 'application/xml; charset=utf-8', cacheControl }),
    /** @param {Req} req @param {Res} res */
    atom: (req, res) =>
      http.send(req, res, { body: atomXmlFrom(models(origin(req)).atom), contentType: 'application/atom+xml; charset=utf-8', cacheControl }),
  };
}

/** @typedef {ReturnType<typeof createFeeds>} Feeds */

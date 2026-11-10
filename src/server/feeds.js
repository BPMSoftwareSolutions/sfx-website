// @ts-check
/**
 * Machine-readable feeds: robots.txt, sitemap.xml and the Atom changelog. The page registry and the
 * changelog entries are injected by the composition root.
 */
import { send } from '../lib/http.js';
import { changelogAtom, robotsTxt, sitemapXml } from '../lib/seo.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

const CACHE = 'public, max-age=3600';

/**
 * @param {{
 *   pages: import('../content/site.js').PageDef[],
 *   changelogEntries: import('../content/changelog.js').ChangelogEntry[],
 *   siteName: string,
 *   lastmod: string,
 *   origin: (req: Req) => string,
 * }} deps
 */
export function createFeeds({ pages, changelogEntries, siteName, lastmod, origin }) {
  return {
    /** @param {Req} req @param {Res} res */
    robots: (req, res) => send(req, res, { body: robotsTxt(origin(req)), contentType: 'text/plain; charset=utf-8', cacheControl: CACHE }),
    /** @param {Req} req @param {Res} res */
    sitemap: (req, res) => send(req, res, { body: sitemapXml(origin(req), pages, lastmod), contentType: 'application/xml; charset=utf-8', cacheControl: CACHE }),
    /** @param {Req} req @param {Res} res */
    atom: (req, res) =>
      send(req, res, {
        body: changelogAtom(origin(req), changelogEntries, { siteName }),
        contentType: 'application/atom+xml; charset=utf-8',
        cacheControl: CACHE,
      }),
  };
}

/** @typedef {ReturnType<typeof createFeeds>} Feeds */

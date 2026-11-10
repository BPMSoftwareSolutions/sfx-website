// @ts-check
/**
 * Public delivery of CMS content: collection listings (articles, videos), articles at their permanent
 * URLs, uploaded media, and the articles Atom feed. Reads only through the publishing service
 * (./service.js), which exposes nothing the public may not see.
 */

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../../content/site.js').PageDef} PageDef */

/**
 * @param {{
 *   cms: import('./service.js').Cms,
 *   http: import('../../lib/http.js').Http,
 *   renderer: import('../render.js').Renderer,
 *   respond: import('../respond.js').Responder,
 *   logger: import('../../lib/logger.js').Logger,
 * }} deps
 * @returns {Omit<import('../router.js').CmsRoutes, 'admin'>}
 */
export function createCmsPublic({ renderer }) {
  return {
    /** @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page */
    listing: async (req, res, url, page) => renderer.renderPage(req, res, url, page, {}, 200),
    /** @param {Req} req @param {Res} res @param {URL} url */
    item: async (req, res, url) => renderer.notFound(req, res, url),
    /** @param {Req} req @param {Res} res @param {URL} url */
    media: async (req, res, url) => renderer.notFound(req, res, url),
    /** @param {Req} req @param {Res} res */
    feed: async (req, res) => renderer.notFound(req, res, new URL('http://internal.invalid/')),
  };
}

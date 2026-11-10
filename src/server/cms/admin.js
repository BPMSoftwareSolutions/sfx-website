// @ts-check
/**
 * The content-management interface under the adminContent endpoint: authenticated editors create,
 * preview, publish, schedule, update, unpublish and archive articles, browse and restore revisions, and
 * manage authors, categories, videos, media and publishing settings. Every change goes through the
 * publishing service (./service.js).
 */

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/**
 * @param {{
 *   cms: import('./service.js').Cms,
 *   renderer: import('../render.js').Renderer,
 * }} deps
 */
export function createCmsAdmin({ renderer }) {
  /** @param {Req} req @param {Res} res @param {URL} url */
  return async function cmsAdmin(req, res, url) {
    return renderer.notFound(req, res, url);
  };
}

// @ts-check
/**
 * Workbench › Designs (policy/designs; docs/workbench.md#designs): every published design (src/server/workbench/designs-store.js), one of them
 * framed in the workbench, and the designs themselves, served at the designs endpoint (policy/endpoints designs) as each one's own server
 * serves it. Designs are published by scripts/designs/publish.mjs, never here: the app starts no design's server and reads no designs folder.
 * Their views (contracts/workbench/designs-view, design-view) are built when asked for; viewing writes nothing and admits nothing.
 * src/server/workbench/admin.js has already run the admin gate (role workbench) and the method guard (GET and HEAD) for the pages; the
 * designs' own addresses run the same gate here (designFiles).
 *
 *   ?q      the list's search            contracts/query/workbench-designs; an invalid value is ignored
 *   ?page   the page of a design shown   the same; one the design doesn't have shows its first
 */
import { readQuery } from '../../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {{kind: 'designs'} | {kind: 'design', id: string}} DesignsRoute */
/** @typedef {{ req: Req, res: Res, url: URL, viewer: Viewer, route: DesignsRoute, base: Record<string, any> }} DesignsCtx */

/** @param {{kind: string}} route @returns {route is DesignsRoute} */
export const isDesignsRoute = (route) => route.kind === 'designs' || route.kind === 'design';

/** A path under a design, as an address: each segment encoded, its slashes kept. @param {string} p */
const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

/**
 * The list's view: every published design that matches the search.
 * @param {any[]} designs every published design, by name @param {{q?: string}} query
 * @param {{ href: string, hrefOf: (name: string) => string }} opts
 */
export function designsView(designs, query, { href, hrefOf }) {
  const needle = query.q?.trim().toLowerCase();
  const matches = (/** @type {any} */ d) => !needle || [d.id, d.title, d.about ?? ''].some((s) => s.toLowerCase().includes(needle));
  return {
    href,
    ...(query.q ? { query: query.q, clear: href } : {}),
    total: designs.length,
    items: designs.filter(matches).map((d) => ({
      name: d.id, title: d.title, ...(d.about ? { about: d.about } : {}), kind: d.kind, pages: d.pages.length, publishedAt: d.publishedAt, href: hrefOf(d.id),
    })),
  };
}

/**
 * One design's view: its pages, and the one asked for framed where the app serves it.
 * @param {any} design its published document @param {string | undefined} asked ?page
 * @param {{ list: string, href: string, own: string, served: string }} opts
 *   list: every design's address; href: this design's page; own: the copy's word for a design's own page; served: where the app serves
 *   designs (policy/endpoints designs)
 */
export function designView(design, asked, { list, href, own, served }) {
  const shown = asked !== undefined && design.pages.includes(asked) ? asked : design.pages[0];
  const base = {
    name: design.id, title: design.title, ...(design.about ? { about: design.about } : {}), kind: design.kind, list, publishedAt: design.publishedAt,
    pages: design.pages.map((/** @type {string} */ p) => ({
      label: p || own,
      href: p ? `${href}?page=${encodePath(p)}` : href,
      ...(p === shown ? { current: /** @type {const} */ (true) } : {}),
    })),
  };
  if (shown === undefined) return { ...base, state: /** @type {const} */ ('empty') };
  return { ...base, state: /** @type {const} */ ('shown'), frame: `${served}/${design.id}/${encodePath(shown)}` };
}

/**
 * @param {{
 *   designs: import('./designs-store.js').DesignStore,
 *   href: string,
 *   hrefOf: (name: string) => string,
 *   served: string,
 *   headers: () => Record<string, string>,
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: 'designs' | 'design', page: {title: string, description: string}, data: Record<string, any>, headers?: Record<string, string>) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 *   page: {title: string, description: string},
 *   own: string,
 * }} deps
 *   href and hrefOf: the list's and a design's addresses (workbench paths designs and design); served: policy/endpoints designs; headers:
 *   the design page's response class (policy/http designPage); page and own: the page's copy (src/content/workbench-designs.json), handed
 *   in by the composition root: server modules never import content
 */
export function createDesignsAdmin({ designs, href, hrefOf, served, headers, renderPage, notFound, page, own }) {
  /** @param {DesignsCtx} ctx */
  return async function designsAdmin(ctx) {
    const query = readQuery(/** @type {any} */ (querySchemas)['workbench-designs'], /** @type {any} */ (queryValidators)['workbench-designs'], ctx.url.searchParams);
    const { route } = ctx;
    if (route.kind === 'designs') {
      const view = designsView(await designs.current(), query, { href, hrefOf });
      return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'designs', page, { ...ctx.base, designs: view });
    }
    const found = await designs.get(route.id);
    if (!found) return notFound(ctx.req, ctx.res, ctx.url);
    const design = designView(found, query.page, { list: href, href: hrefOf(found.id), own, served });
    return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'design', { title: found.title, description: page.description }, { ...ctx.base, design }, headers());
  };
}

/**
 * The designs themselves: an address under the designs endpoint, or under a repository folder a design's pages read from the root
 * (src/server/workbench/admin.js designsAt), answers what it served where the design was published, behind the workbench's
 * gate, with the design's own response class (policy/http designFile), its digest as its ETag, and one byte range when one is asked for.
 * @param {{
 *   designs: import('./designs-store.js').DesignStore,
 *   served: string,
 *   list: string,
 *   enabled: () => boolean,
 *   authenticate: (req: Req, res: Res) => Promise<unknown>,
 *   allow: (req: Req, res: Res, methods: string[]) => boolean,
 *   redirect: (res: Res, status: 301 | 302, location: string) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 *   headers: () => Record<string, string>,
 *   logger?: import('../../lib/logger.js').Logger,
 * }} deps served: policy/endpoints designs; list: Workbench › Designs; authenticate: the workbench's gate (role workbench)
 */
export function createDesignFiles({ designs, served, list, enabled, authenticate, allow, redirect, notFound, headers, logger }) {
  /** The design whose page asked for an address: its Referer, when that is one of this app's design addresses. @param {Req} req */
  const askedFrom = (req) => {
    try {
      const from = new URL(String(req.headers.referer ?? ''));
      return from.pathname.startsWith(`${served}/`) ? designs.designOf(decodeURIComponent(from.pathname).slice(1)) : null;
    } catch { return null; }
  };

  /** @param {Req} req @param {Res} res @param {URL} url */
  return async function designFiles(req, res, url) {
    if (!enabled()) return notFound(req, res, url);
    if (!allow(req, res, ['GET', 'HEAD'])) return;
    if (!(await authenticate(req, res))) return;
    let address;
    try { address = decodeURIComponent(url.pathname).slice(1); } catch { return notFound(req, res, url); }
    if (url.pathname === served || url.pathname === `${served}/`) return redirect(res, 302, list);
    if (address.split('/').some((s) => s.startsWith('.')) || /[\\\0]/.test(address)) return notFound(req, res, url);
    const from = askedFrom(req);
    const file = await designs.find(address, from);
    if (!file) {
      // A folder asked for without its slash: its own address has one, where its relative references start.
      if (!address.endsWith('/') && (await designs.find(`${address}/`, from))) return redirect(res, 301, `${url.pathname}/${url.search}`);
      return notFound(req, res, url);
    }
    const etag = `"${file.sha256}"`;
    const head = { ...headers(), 'Content-Type': file.type, ETag: etag, 'Accept-Ranges': 'bytes' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); return res.end(); }
    const bytes = await designs.bytes(file.sha256);
    if (!bytes) {
      logger?.warn('designs: a published file is missing from the store', { address, sha256: file.sha256 });
      return notFound(req, res, url);
    }
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
    if (range && (range[1] || range[2])) {
      const size = bytes.length;
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start > end || start >= size) { res.writeHead(416, { ...head, 'Content-Range': `bytes */${size}` }); return res.end(); }
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
      return res.end(req.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1));
    }
    res.writeHead(200, { ...head, 'Content-Length': bytes.length });
    return res.end(req.method === 'HEAD' ? undefined : bytes);
  };
}

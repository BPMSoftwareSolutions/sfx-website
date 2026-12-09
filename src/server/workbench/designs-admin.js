// @ts-check
/**
 * Workbench › Designs (/designs under the adminWorkbench endpoint; policy/designs): every design in the repository's designs folder, and one
 * design served on this machine and shown framed in the workbench. Opening a design serves it (src/server/workbench/design-host.js): its own
 * server is started, or the server of the repository's files; the page waits for it to answer, then frames the page asked for where it is
 * served, with a link that opens it in its own tab. A design still starting is drawn as starting and asks again; one whose server didn't
 * start is drawn with what that server printed last. Their views (contracts/workbench/designs-view, design-view) are built when asked for;
 * nothing is written. src/server/workbench/admin.js has already run the admin gate (role workbench) and the method guard (GET and HEAD).
 *
 *   ?q      the list's search            contracts/query/workbench-designs; an invalid value is ignored
 *   ?page   the page of a design shown   the same; one the design doesn't have shows its first
 */
import { readQuery } from '../../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {import('./design-host.js').Design} Design */
/** @typedef {import('./design-host.js').Served} Served */
/** @typedef {{kind: 'designs'} | {kind: 'design', id: string}} DesignsRoute */
/** @typedef {{ req: Req, res: Res, url: URL, viewer: Viewer, route: DesignsRoute, base: Record<string, any> }} DesignsCtx */

/** @param {{kind: string}} route @returns {route is DesignsRoute} */
export const isDesignsRoute = (route) => route.kind === 'designs' || route.kind === 'design';

/**
 * The list's view: every design that matches the search, each with how it stands now.
 * @param {Design[]} designs every design, by folder name @param {(d: Design) => Served} statusOf @param {{q?: string}} query
 * @param {{ href: string, hrefOf: (name: string) => string, available: boolean }} opts
 */
export function designsView(designs, statusOf, query, { href, hrefOf, available }) {
  const needle = query.q?.trim().toLowerCase();
  const matches = (/** @type {Design} */ d) => !needle || [d.name, d.title, d.about ?? ''].some((s) => s.toLowerCase().includes(needle));
  return {
    href,
    available,
    ...(query.q ? { query: query.q, clear: href } : {}),
    total: designs.length,
    items: designs.filter(matches).map((d) => ({
      name: d.name, title: d.title, ...(d.about ? { about: d.about } : {}), kind: d.kind, state: statusOf(d).state, pages: d.pages.length, href: hrefOf(d.name),
    })),
  };
}

/**
 * One design's view: its pages, and the one asked for framed where it is served, or how its server stands.
 * @param {Design} design @param {Served | null} served null: it has nothing to serve @param {string | undefined} asked ?page
 * @param {{ list: string, href: string, own: string, refreshSeconds: number, folder: string }} opts
 *   list: every design's address; href: this design's; own: the copy's word for a design's own page; folder: policy/designs folder, where a
 *   design is served under
 */
export function designView(design, served, asked, { list, href, own, refreshSeconds, folder }) {
  const shown = asked && design.pages.includes(asked) ? asked : design.pages[0];
  const base = {
    name: design.name, title: design.title, ...(design.about ? { about: design.about } : {}), kind: design.kind, list,
    pages: design.pages.map((p) => ({
      label: p || own,
      href: p ? `${href}?page=${encodeURIComponent(p).replace(/%2F/g, '/')}` : href,
      ...(p === shown ? { current: /** @type {const} */ (true) } : {}),
    })),
  };
  if (!served) return { ...base, state: /** @type {const} */ ('empty') };
  if (served.state === 'serving' && served.origin) {
    return { ...base, state: /** @type {const} */ ('serving'), address: served.origin, frame: `${served.origin}/${folder}/${design.name}/${shown.split('/').map(encodeURIComponent).join('/')}` };
  }
  if (served.state === 'failed') {
    return { ...base, state: /** @type {const} */ ('failed'), output: served.output ?? [], code: served.code ?? null, ...(served.seconds ? { seconds: served.seconds } : {}) };
  }
  return { ...base, state: /** @type {const} */ ('starting'), refresh: refreshSeconds };
}

/**
 * @param {{
 *   host: import('./design-host.js').DesignHost,
 *   href: string,
 *   hrefOf: (name: string) => string,
 *   refreshSeconds: number,
 *   folder: string,
 *   headers: () => Record<string, string>,
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: 'designs' | 'design', page: {title: string, description: string}, data: Record<string, any>, headers?: Record<string, string>) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 *   page: {title: string, description: string},
 *   own: string,
 * }} deps
 *   href and hrefOf: the list's and a design's addresses (workbench paths designs and design); refreshSeconds: policy/designs
 *   start.refreshSeconds; folder: policy/designs folder; headers: the design page's response class (policy/http designPage); page and own: the page's copy
 *   (src/content/workbench-designs.json), handed in by the composition root: server modules never import content
 */
export function createDesignsAdmin({ host, href, hrefOf, refreshSeconds, folder, headers, renderPage, notFound, page, own }) {
  /** @param {DesignsCtx} ctx */
  return async function designsAdmin(ctx) {
    const query = readQuery(/** @type {any} */ (querySchemas)['workbench-designs'], /** @type {any} */ (queryValidators)['workbench-designs'], ctx.url.searchParams);
    const { route } = ctx;
    if (route.kind === 'designs') {
      const designs = designsView(host.list(), (d) => host.status(d), query, { href, hrefOf, available: host.available() });
      return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'designs', page, { ...ctx.base, designs });
    }
    const found = host.find(route.id);
    if (!found) return notFound(ctx.req, ctx.res, ctx.url);
    const served = found.pages.length ? await host.open(found) : null;
    const design = designView(found, served, query.page, { list: href, href: hrefOf(found.name), own, refreshSeconds, folder });
    const refresh = design.state === 'starting' ? { Refresh: String(refreshSeconds) } : {};
    return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'design', { title: found.title, description: page.description }, { ...ctx.base, design }, { ...headers(), ...refresh });
  };
}

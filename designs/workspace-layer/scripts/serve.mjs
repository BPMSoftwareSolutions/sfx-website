// @ts-check
/**
 * Serves the workspace layer's design on this machine only (127.0.0.1): the review page, and any workspace's page, built when asked for (scripts/pages.mjs)
 * from its data and what it names where it lives, held to every check first (scripts/render.mjs problems), at the situation the address carries
 * (?stores=120). Nothing is written for a workspace: it is its data, and a new one is a new data/workspaces/<id>.json, seen on the next request. One
 * that breaks a check is answered with what was found, not drawn.
 *
 * The figures a workspace places are the infographic layer's, by reference: this server starts that layer's own server beside it and hands it every
 * request for its pages, runtime, stylesheets, fonts and retained artwork, and for the scene layer's (the Spatial view). What this server builds itself,
 * with that layer's own modules (scripts/figures.mjs): a Reveal flow in a layout for every diagram a workspace places (its flows/<diagram> pages), and
 * a figure derived from an infographic with a workspace's overrides, bound to the page's situation (figures/<workspace>/<figure>), kept under its own
 * id while the server runs so its own trace, view and theme links find it. Nothing needs a restart: data is read on every request, and --watch restarts
 * the server when the layer's own code changes. Ctrl+C stops both.
 *
 * A design whose own page a workspace holds in an iframe (data/layer.json beside) is served the same way: its own server is started beside this one,
 * and every request under its address is handed to it, so the page is that design's, drawn by its own code from its own data.
 *
 * A workspace's report (workspaces/<id>/report.html or .md, with the situation on the address) is the page's own data written as a file to download.
 *
 * Another design built on this layer (its own data/layer.json, block types and workspaces; designs/sre-dashboard) is served by the same server with its
 * folder as the root: its pages under its own served path, the stylesheets and runtime of any design under /designs/<design>/styles and /scripts.
 *
 *   node --watch designs/workspace-layer/scripts/serve.mjs [--port <port>] [--design <folder under designs/>]   then open the address it prints
 *
 *   import { start } from './serve.mjs';          a server on a port of its own (0: any free one), for a design's root (default: this one)
 *   const s = await start(0, root); s.url; await s.close();
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, loadLayer, held } from './layer.mjs';
import { problems, renderWorkspace } from './render.mjs';
import { workspacePageOf, todayPageOf, reviewOf, refusedOf } from './pages.mjs';
import { todayOf } from './today.mjs';
import { reportOf, reportHtml, reportMarkdown } from './report.mjs';
import { figuresOf, isDerived, INFOGRAPHIC_BASE } from './figures.mjs';

const IG = path.join(ROOT, 'designs/infographic-layer/scripts');
const ig = {
  pages: await import(pathToFileURL(path.join(IG, 'pages.mjs')).href),
  serve: await import(pathToFileURL(path.join(IG, 'serve.mjs')).href),
};
const HTML = 'text/html; charset=utf-8', TEXT = 'text/plain; charset=utf-8', CSS = 'text/css; charset=utf-8', JS = 'text/javascript; charset=utf-8';
/** The members of an address that are the page's own, not the situation's: the names the workspace contract keeps from inputs. */
const OWN = new Set(JSON.parse(fs.readFileSync(path.join(DESIGN, 'contracts/workspace.draft.schema.json'), 'utf8')).properties.inputs.propertyNames.allOf[1].not.enum);

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body @param {Record<string, string>} [more] */
const send = (res, status, type, body, more = {}) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...more }); res.end(body); };
/** The situation an address carries: every member that is not the page's own. @param {URL} url */
const inputsOf = (url) => Object.fromEntries([...url.searchParams].filter(([k]) => !OWN.has(k)));

/**
 * The theme a request is drawn in: the one its address asks for (?theme=, remembered in a cookie for every page after), else the one remembered, else
 * the workspace's own, else the layer's default. @param {any} L @param {URL} url @param {http.IncomingMessage} req @param {string} [own] @param {string} [cookie]
 */
const themeFor = (L, url, req, own, cookie = L.layer.themes.cookie) => {
  const T = L.layer.themes, asked = url.searchParams.get('theme'), kept = new RegExp(`(?:^|;\\s*)${cookie}=([a-z]+)`).exec(req.headers.cookie ?? '')?.[1];
  const pick = [asked, kept, own, T.default].find((t) => t && T.list.some((/** @type {any} */ x) => x.id === t)) ?? T.default;
  return { theme: pick, remember: asked === pick ? { 'set-cookie': `${cookie}=${pick}; Path=/; SameSite=Lax; Max-Age=31536000` } : {} };
};

/** The designs served beside this server (data/layer.json beside): where each is served, and its own server's origin. @type {{ served: string, origin: string }[]} */
const besides = [];

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} origin the infographic layer's server */
function proxy(req, res, origin) {
  const out = http.request(`${origin}${req.url}`, { method: req.method, headers: { ...req.headers, host: new URL(origin).host } }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
  out.on('error', (e) => { if (!res.headersSent) send(res, 502, TEXT, String(e)); });
  req.pipe(out);
}

/** The infographic layer's page of a figure it holds, as its address asks (trace, flows, embed, theme). @param {any} G @param {string} id @param {URL} url @param {string} theme */
const figurePage = (G, id, url, theme) => ig.pages.pageOf(G, id, { trace: url.searchParams.get('trace') ?? undefined, theme, together: ({ all: true, one: false })[url.searchParams.get('flows') ?? ''], embed: url.searchParams.has('embed') });

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} origin @param {string} root the design's folder */
async function answer(req, res, origin, root) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, TEXT, 'GET only');
  let url;
  try { url = new URL(req.url ?? '/', 'http://127.0.0.1'); } catch { return send(res, 400, TEXT, 'bad address'); }
  const p = decodeURIComponent(url.pathname);
  const L0 = loadLayer(root), BASE = L0.base;
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p === BASE) { const { theme, remember } = themeFor(L0, url, req); return send(res, 200, HTML, await reviewOf(L0, { theme, figures: figuresOf() }), remember); }
  // Another design's own pages a workspace holds in an iframe (data/layer.json beside): passed to that design's own server, unchanged.
  const by = besides.find((b) => p.startsWith(b.served));
  if (by) return proxy(req, res, by.origin);
  // Any design's stylesheets and runtime, read where they are kept.
  const asset = /^\/designs\/([a-z0-9-]+)\/(styles\/[A-Za-z0-9_.-]+\.css|scripts\/[A-Za-z0-9_.-]+\.js)$/.exec(p);
  if (asset && fs.existsSync(path.join(ROOT, 'designs', asset[1], asset[2]))) return send(res, 200, asset[2].endsWith('.css') ? CSS : JS, fs.readFileSync(path.join(ROOT, 'designs', asset[1], asset[2])));
  // A workspace's page at the situation its address carries, after every check; the app's own page of the one it draws at parity, for the review.
  for (const [prefix, kind] of [[`${BASE}workspaces/`, 'page'], [`${BASE}today/`, 'today']]) {
    if (!p.startsWith(prefix)) continue;
    const L = L0, rest = p.slice(prefix.length), asReport = /^(.+)\/report\.(html|md)$/.exec(rest), id = asReport ? asReport[1] : rest, ws = L.workspaces[id], { theme, remember } = themeFor(L, url, req, ws?.theme);
    // The report of the page at this situation, as a file to download (HTML, printable; or Markdown), after the same checks.
    if (asReport && kind === 'page' && ws) {
      const F = figuresOf(), inputs = inputsOf(url), found = [...L.found, ...problems(L, id, { figures: F, inputs })];
      if (found.length) return send(res, 422, HTML, refusedOf(L, id, found, { theme }), remember);
      const r = reportOf(L, id, { inputs, figures: F }), md = asReport[2] === 'md';
      return send(res, 200, md ? 'text/markdown; charset=utf-8' : HTML, md ? reportMarkdown(L, r) : reportHtml(L, r), { 'content-disposition': `attachment; filename="${id}-report.${asReport[2]}"` });
    }
    if (!ws) return send(res, 404, HTML, refusedOf(L, id, [L.words.noWorkspace.replace('{id}', id)], { theme }), remember);
    if (kind === 'today') {
      if (!ws.parity) return send(res, 404, TEXT, L.words.parityNone);
      return send(res, 200, HTML, todayPageOf(L, id, (await todayOf(L, ws)).body, { theme }), remember);
    }
    const F = figuresOf(), inputs = inputsOf(url), found = [...L.found, ...problems(L, id, { figures: F, inputs })];
    return found.length ? send(res, 422, HTML, refusedOf(L, id, found, { theme }), remember) : send(res, 200, HTML, workspacePageOf(L, id, { theme, inputs, figures: F }).html, remember);
  }
  // A figure derived from an infographic with a workspace's overrides, at the situation the address carries: built with the infographic layer's own
  // modules, held to its checks, and kept under its own id for the links its page makes to itself.
  const Fg = L0.layer.figures;
  if (p.startsWith(Fg.derived)) {
    const [wsId, figureId] = p.slice(Fg.derived.length).split('/'), ws = L0.workspaces[wsId];
    if (!ws) return send(res, 404, TEXT, L0.words.noWorkspace.replace('{id}', wsId));
    const F = figuresOf(), inputs = inputsOf(url), { theme } = themeFor(L0, url, req, ws.theme);
    const figure = renderWorkspace(L0, wsId, { theme, inputs, figures: F }).figures.find((f) => f.id === figureId);
    if (!figure || figure.kind !== 'infographic' || !(figure.things || figure.without)) return send(res, 404, TEXT, L0.words.noFigure.replace('{workspace}', wsId).replace('{id}', figureId ?? ''));
    const d = F.derive(wsId, figureId, figure.ref, figure.things ?? [], figure.without);
    if (!d) return send(res, 404, TEXT, `${figure.ref}: the infographic layer has no such infographic`);
    const found = F.problemsOf(d.G, 'infographic', d.id);
    if (found.length) return send(res, 422, HTML, ig.pages.refusedOf(d.G, d.id, found, undefined, theme));
    return send(res, 200, HTML, figurePage(d.G, d.id, url, theme));
  }
  // A derived figure's own links (a trace, a view, the theme, the flows) come back to it by id.
  if (p.startsWith(`${INFOGRAPHIC_BASE}infographics/`)) {
    const id = p.slice(`${INFOGRAPHIC_BASE}infographics/`.length);
    const F = figuresOf(), x = isDerived(id) ? { G: F.held(id) } : /--/.test(id) ? F.infographicOf(id) : null;
    if (x?.G) {
      const G = x.G, { theme } = themeFor(L0, url, req, G.looks[G.infographics[id].look]?.theme, 'ig-theme');
      return send(res, 200, HTML, figurePage(G, id, url, theme));
    }
  }
  // A Reveal flow in a layout, built with the infographic layer's own modules for every diagram a workspace places (and its own), embedded or not.
  if (p.startsWith(Fg.flows)) {
    const F = figuresOf(), diagram = p.slice(Fg.flows.length), { G, list } = F.flowsOf(diagram);
    if (!list.length) return send(res, 404, TEXT, `no Reveal flow ${diagram} offers layouts`);
    const y = list.find((/** @type {any} */ x) => x.layout === url.searchParams.get('layout')) ?? list.find((/** @type {any} */ x) => x.layout === G.layer.layouts.default) ?? list[0];
    const doc = y.kind === 'sheet' ? G.sheets[y.id] : G.infographics[y.id];
    const asked = url.searchParams.get('theme'), { theme } = themeFor(L0, url, req, G.looks[doc.look]?.theme, 'ig-theme');
    const found = F.problemsOf(G, y.kind, y.id);
    if (found.length) return send(res, 422, HTML, ig.pages.refusedOf(G, y.id, found, undefined, theme));
    const remember = asked === theme ? { 'set-cookie': `ig-theme=${theme}; Path=/; SameSite=Lax; Max-Age=31536000` } : {};
    return send(res, 200, HTML, ig.pages.flowPageOf(G, diagram, y.layout, { trace: url.searchParams.get('trace') ?? undefined, theme, embed: url.searchParams.has('embed') }), remember);
  }
  // Everything else a figure needs is the infographic layer's own server's: its pages, runtime, stylesheet and fonts, the scene layer's, the app's public folder, retained artwork.
  return proxy(req, res, origin);
}

/**
 * A server on this machine, on a port (0: any free one), with the infographic layer's beside it, for a design's root (default: this one).
 * @param {number} port @param {string} [root] @returns {Promise<{url: string, close: () => Promise<void>}>}
 */
export async function start(port, root = DESIGN) {
  // What the design's pages read live (data/layer.json live), read once with the reader it names and held in memory while the server runs; never written.
  for (const d of /** @type {{ file: string, reader: string }[]} */ (loadLayer(root).layer.live ?? [])) {
    const reader = await import(pathToFileURL(path.join(ROOT, d.reader)).href);
    held.set(d.file, await reader.hold(d.file));
  }
  const figures = await ig.serve.start(0);
  const origin = new URL(figures.url).origin, base = loadLayer(root).base;
  // Each design a workspace holds in an iframe, served by its own server on a free port beside this one.
  const others = [];
  for (const b of /** @type {{ served: string, server: string }[]} */ (loadLayer(root).layer.beside ?? [])) {
    const s = await (await import(pathToFileURL(path.join(ROOT, b.server)).href)).start(0);
    others.push(s);
    besides.push({ served: b.served, origin: new URL(s.url).origin });
  }
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { answer(req, res, origin, root).catch((e) => { console.error(e); if (!res.headersSent) send(res, 500, TEXT, String(e?.stack ?? e)); }); });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${address.port}${base}`, close: async () => { await figures.close(); for (const o of others) await o.close(); await new Promise((done) => { server.closeAllConnections(); server.close(() => done(undefined)); }); } });
    });
  });
}

/** The design's folder a command line names (--design <folder under designs/>), else this one. @param {string[]} args */
export const rootOf = (args) => { const at = args.indexOf('--design'); return at >= 0 ? path.join(ROOT, 'designs', args[at + 1]) : DESIGN; };

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port'), root = rootOf(args);
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4182, root);
  const L = loadLayer(root);
  console.log(`${L.words.title}: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(L.workspaces)) console.log(`  ${s.url}workspaces/${id}`);
}

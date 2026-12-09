// @ts-check
/**
 * Serves the simulation layer's review pages on this machine only (127.0.0.1), GET only. Prototype only: nothing here ships. Every page is built when it
 * is asked for (scripts/pages.mjs) from the layer's data, read on every request, so nothing needs a restart but this file's own code (--watch).
 *
 *   node --watch designs/simulation-layer/scripts/serve.mjs [--port 4189]        then open the address it prints
 *
 *   /designs/simulation-layer/                                     the review page (and / answers with a redirect to it)
 *   .../runs/<binding>?<situation>&scenario=<id|none>&t=<hh:mm>|at=<seconds>&item=<id>&stage=<id>     a run's page
 *   .../experiments/<file>/<id>?t=<hh:mm>|at=<seconds>&item=<id>                                        an experiment's page
 *   .../worlds/<scene>?<situation>&scenario=<id|none>                                                   a world in 3D: a scene of the scene layer that plays the run
 *   .../styles/simulation.css                                       the stylesheet;  /public/...  the repository's public folder, read-only
 *   ?theme=dark|light on any page, remembered in a cookie (dark by default). A run or experiment that found something is answered 422, listing it.
 *
 *   import { start } from './serve.mjs';   const s = await start(0); s.url; await s.close();       port 0 takes any free port
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, loadLayer } from './layer.mjs';
import { BASE, ROUTES, reviewOf, runPageOf, experimentPageOf, worldPageOf, refusedOf } from './pages.mjs';

/** The files a world in 3D loads that live in other designs, read-only: the scene layer's runtime and stylesheet, and this layer's engine. */
const STATIC = new Map([
  ['/designs/scene-layer/scripts/scene.js', 'designs/scene-layer/scripts/scene.js'],
  ['/designs/scene-layer/scripts/timeline.js', 'designs/scene-layer/scripts/timeline.js'],
  ['/designs/scene-layer/styles/scene.css', 'designs/scene-layer/styles/scene.css'],
]);

const HTML = 'text/html; charset=utf-8';
const TYPES = /** @type {Record<string, string>} */ ({ '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.webp': 'image/webp' });
const COOKIE = 'sim-theme';

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body @param {Record<string, string>} [more] */
function send(res, status, type, body, more = {}) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...more });
  res.end(body);
}

/** The theme a request is drawn in: the one its address asks for (remembered in a cookie), else the remembered one, else the first the layer lists. @param {any} L @param {URL} url @param {http.IncomingMessage} req */
function themeOf(L, url, req) {
  const themes = /** @type {string[]} */ (L.layer.pages.themes), asked = url.searchParams.get('theme'), kept = new RegExp(`(?:^|;\\s*)${COOKIE}=([a-z]+)`).exec(req.headers.cookie ?? '')?.[1];
  const theme = [asked, kept].find((t) => t && themes.includes(t)) ?? themes[0];
  return { theme, remember: asked === theme ? { 'set-cookie': `${COOKIE}=${theme}; Path=/; SameSite=Lax; Max-Age=31536000` } : {} };
}

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function handle(req, res) {
  if (req.method !== 'GET') return send(res, 405, 'text/plain; charset=utf-8', '', { allow: 'GET' });
  const url = new URL(req.url ?? '/', 'http://127.0.0.1'), p = decodeURIComponent(url.pathname), L = loadLayer(), { theme, remember } = themeOf(L, url, req);
  if (p === '/') return send(res, 302, HTML, '', { location: BASE });
  if (p === BASE) return send(res, L.found.length ? 422 : 200, HTML, L.found.length ? refusedOf(L, L.words.title ?? '', L.found, { theme }) : reviewOf(L, { theme }), remember);
  if (p === ROUTES.styles) return send(res, 200, TYPES['.css'], fs.readFileSync(path.join(DESIGN, 'styles/simulation.css')));
  const kept = STATIC.get(p);
  if (kept) return send(res, 200, TYPES[path.extname(kept)], fs.readFileSync(path.join(ROOT, kept)));
  if (p.startsWith('/public/')) {
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(path.join(ROOT, 'public') + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return notFound(res, L, theme);
    return send(res, 200, TYPES[path.extname(file)] ?? 'application/octet-stream', fs.readFileSync(file));
  }
  if (L.found.length) return send(res, 422, HTML, refusedOf(L, L.words.title ?? '', L.found, { theme }), remember);
  if (p.startsWith(ROUTES.runs)) {
    const binding = p.slice(ROUTES.runs.length);
    if (!L.bindings[binding]) return notFound(res, L, theme);
    const { html, found } = runPageOf(L, binding, url.searchParams, { theme });
    return send(res, found.length ? 422 : 200, HTML, html, remember);
  }
  if (p.startsWith(ROUTES.worlds)) {
    const { html, found } = worldPageOf(L, p.slice(ROUTES.worlds.length), url.searchParams, { theme });
    return send(res, found.length ? 422 : 200, HTML, html, remember);
  }
  if (p.startsWith(ROUTES.experiments)) {
    const [file, id, ...rest] = p.slice(ROUTES.experiments.length).split('/');
    if (rest.length || !L.experiments[file]?.experiments.some((/** @type {any} */ x) => x.id === id)) return notFound(res, L, theme);
    const { html, found } = experimentPageOf(L, file, id, url.searchParams, { theme });
    return send(res, found.length ? 422 : 200, HTML, html, remember);
  }
  return notFound(res, L, theme);
}

/** @param {http.ServerResponse} res @param {any} L @param {string} theme */
const notFound = (res, L, theme) => send(res, 404, HTML, refusedOf(L, L.words.title ?? '', [L.words.notFound], { theme }));

/** A server on a port of its own (0: any free one), on this machine only. @param {number} port */
export function start(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { try { handle(req, res); } catch (e) { send(res, 500, 'text/plain; charset=utf-8', String(/** @type {Error} */ (e).stack ?? e)); } });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const { port: bound } = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${bound}${BASE}`, close: () => new Promise((done) => { server.closeAllConnections?.(); server.close(() => done(undefined)); }) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const i = process.argv.indexOf('--port'), port = i >= 0 ? Number(process.argv[i + 1]) : 4189;
  const s = await start(port);
  console.log(s.url);
}

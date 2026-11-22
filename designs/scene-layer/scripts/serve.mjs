// @ts-check
/**
 * Serves the scene layer's design on this machine only (127.0.0.1): the review page, and any scene's page, built when asked for (scripts/pages.mjs) from
 * the scene's data and the object types where they live, held to every check first (scripts/layer.mjs). Nothing is written for a scene: a scene is its
 * data, and a new one is a new data/scenes/<id>.json, seen on the next request. A scene that breaks a check is answered with what was found, not drawn.
 * The files it serves as they are: the app's public folder, and the layer's runtime, its time and its stylesheet; nothing else. Ctrl+C stops it.
 * Nothing needs a restart: the data, the runtime and the stylesheet are read on every request, the contracts again whenever one changes on disk
 * (layer.mjs), and under --watch Node restarts the server itself when the layer's own code changes (this file, layer.mjs, pages.mjs, timeline.js).
 *
 *   node --watch designs/scene-layer/scripts/serve.mjs [--port <port>]  then open the address it prints
 *
 *   import { start } from './serve.mjs';                                 a server on a port of its own (0: any free one), as look.mjs uses it
 *   const s = await start(0); s.url; await s.close();
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, loadLayer, problems } from './layer.mjs';
import { BASE, pageOf, refusedOf, reviewOf } from './pages.mjs';

/** @type {Record<string, string>} */
const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
/** The files served as they are. */
const STATIC = [
  { prefix: '/public/', dir: path.join(ROOT, 'public'), only: null },
  { prefix: `${BASE}scripts/`, dir: path.join(DESIGN, 'scripts'), only: ['scene.js', 'timeline.js'] },
  { prefix: `${BASE}styles/`, dir: path.join(DESIGN, 'styles'), only: null },
];
const HTML = 'text/html; charset=utf-8';

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain; charset=utf-8', 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, 'text/plain; charset=utf-8', 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p === BASE) return send(res, 200, HTML, reviewOf(loadLayer()));
  if (p.startsWith(`${BASE}scenes/`)) {
    const id = p.slice(`${BASE}scenes/`.length), L = loadLayer();
    if (!Object.hasOwn(L.scenes, id)) return send(res, 404, 'text/plain; charset=utf-8', `no scene ${id}`);
    const found = problems(L, id);
    return found.length ? send(res, 422, HTML, refusedOf(L, id, found)) : send(res, 200, HTML, pageOf(L, id));
  }
  for (const s of STATIC) {
    if (!p.startsWith(s.prefix)) continue;
    const rel = p.slice(s.prefix.length), file = path.resolve(s.dir, rel);
    if ((s.only && !s.only.includes(rel)) || !file.startsWith(s.dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) break;
    return send(res, 200, TYPES[path.extname(file)] ?? 'application/octet-stream', fs.readFileSync(file));
  }
  return send(res, 404, 'text/plain; charset=utf-8', 'not found');
}

/** A server on this machine, on a port (0: any free one). @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>} */
export function start(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(answer);
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${address.port}${BASE}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4180);
  console.log(`The scene layer: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(loadLayer().scenes)) console.log(`  ${s.url}scenes/${id}`);
}

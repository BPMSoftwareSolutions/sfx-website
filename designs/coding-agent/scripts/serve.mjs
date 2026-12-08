// @ts-check
/**
 * Serves the coding agent design on this machine only (127.0.0.1), GET only: its pages, scripts, styles, data and contracts; bundle.json,
 * everything the pages read, put together from data/ on every request (scripts/bundle.mjs); icons.svg, the app's own icon sprite; the
 * Workbench's own stylesheets and fonts (public/css, public/fonts) and the modules its conversation is drawn with (its icons and emblem,
 * src/views/workbench, with what they import); and circuit maintenance's engine, read where that design keeps it, for its SEJ evaluator.
 * The destinations a line opens, Circuit Maintenance and Run Analysis, are those designs' own servers, started beside this one on free
 * ports and closed with it, so each opens as it is. Nothing is written for a page. Ctrl+C stops it.
 *
 *   node designs/coding-agent/scripts/serve.mjs [--port <port>]    default 4194
 *
 *   Review page: http://127.0.0.1:4194/designs/coding-agent/
 *   Screens:     http://127.0.0.1:4194/designs/coding-agent/prototype.html
 *   A scene:     http://127.0.0.1:4194/designs/coding-agent/prototype.html?scene=pickup
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, bundle } from './bundle.mjs';

export { DESIGN };
const BASE = '/designs/coding-agent/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.md': 'text/markdown; charset=utf-8' };
const SERVED = ['index.html', 'prototype.html', 'js/', 'styles/', 'data/', 'contracts/'];
/** What else the pages read, each path as the page asks for it and where the repository keeps it: whole folders, or single files. */
const SHARED = [
  { at: '/css/site.css', file: 'public/css/site.css' },
  { at: '/css/workbench.css', file: 'public/css/workbench.css' },
  { at: '/fonts/', dir: 'public/fonts/' },
  { at: '/src/lib/html.js', file: 'src/lib/html.js' },
  { at: '/src/generated/tokens.js', file: 'src/generated/tokens.js' },
  { at: '/src/views/workbench/icons.js', file: 'src/views/workbench/icons.js' },
  { at: '/src/views/workbench/art.js', file: 'src/views/workbench/art.js' },
  { at: '/designs/circuit-maintenance/js/', dir: 'designs/circuit-maintenance/js/' },
];
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
/** @param {http.ServerResponse} res @param {string} file */
const sendFile = (res, file) => send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(file))] ?? 'application/octet-stream', fs.readFileSync(file));
const missing = (/** @type {string} */ file, /** @type {string} */ within) => !file.startsWith(within) || !fs.existsSync(file) || !fs.statSync(file).isFile();

/** @param {Record<string, string>} away @returns {(req: http.IncomingMessage, res: http.ServerResponse) => void} */
const answerer = (away) => (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, 'text/plain', 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  for (const s of SHARED) {
    if (s.file && p === s.at) return sendFile(res, path.join(ROOT, s.file));
    if (s.dir && p.startsWith(s.at)) {
      const dir = path.join(ROOT, s.dir), file = path.resolve(dir, p.slice(s.at.length));
      return missing(file, dir) ? send(res, 404, 'text/plain', 'not found') : sendFile(res, file);
    }
  }
  if (!p.startsWith(BASE)) return send(res, 404, 'text/plain', 'not found');
  const rel = p.slice(BASE.length) || 'index.html';
  if (rel === 'bundle.json') return send(res, 200, TYPES['.json'], JSON.stringify(bundle({ away })));
  if (rel === 'icons.svg') return send(res, 200, TYPES['.svg'], String(iconSprite().value ?? iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const file = path.resolve(DESIGN, rel);
  if (!SERVED.some((s) => (s.endsWith('/') ? rel.startsWith(s) : rel === s)) || missing(file, DESIGN + path.sep)) return send(res, 404, 'text/plain', 'not found');
  return sendFile(res, file);
};

/**
 * This design's server on a port (0: any free one), and the destinations' own servers beside it.
 * @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>}
 */
export async function start(port) {
  /** @type {Record<string, string>} */
  const away = {};
  /** @type {{ close: () => Promise<void> }[]} */
  const others = [];
  for (const design of ['circuit-maintenance', 'run-analysis']) {
    const { start: begin } = await import(pathToFileURL(path.join(ROOT, 'designs', design, 'scripts/serve.mjs')).href);
    const s = await begin(0);
    away[design] = s.url;
    others.push(s);
  }
  return new Promise((resolve, reject) => {
    const answer = answerer(away);
    const server = http.createServer((req, res) => { try { answer(req, res); } catch (e) { if (!res.headersSent) send(res, 500, 'text/plain', String(e)); } });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const a = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({
        url: `http://127.0.0.1:${a.port}${BASE}`,
        close: async () => { await new Promise((done) => { server.closeAllConnections(); server.close(() => done(undefined)); }); for (const o of others) await o.close(); },
      });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4194);
  console.log(`Coding agent design: ${s.url} (Ctrl+C stops it)`);
  console.log(`  screens:   ${s.url}prototype.html`);
  for (const id of bundle().story.scenes) console.log(`  scene:     ${s.url}prototype.html?scene=${id}`);
}

// @ts-check
/**
 * Serves the run analysis design on this machine only (127.0.0.1), GET only: its pages, scripts, styles, data and contracts; bundle.json, what
 * the pages read, put together on every request (scripts/bundle.mjs); icons.svg, the app's own icon sprite (src/views/workbench/icons.js);
 * and, by reference, what it draws with from elsewhere in the repository: circuit maintenance's blueprint drawing and its styles, the app's
 * own reading of a run's calls (src/lib/run-calls.js), and code and JSON in colour as the app's one editor renderer draws them (the coding
 * agent design's js/syntax.js, the app's lexer src/lib/source-syntax.js and its palette public/css/workbench-learning.css). Nothing is
 * written. Ctrl+C stops it.
 *
 *   node designs/run-analysis/scripts/serve.mjs [--port <port>]    default 4194
 *
 *   Review page: http://127.0.0.1:4194/designs/run-analysis/
 *   Workspace:   http://127.0.0.1:4194/designs/run-analysis/prototype.html
 *   A scene:     http://127.0.0.1:4194/designs/run-analysis/prototype.html?scene=invisible
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, CM, bundle } from './bundle.mjs';

export { DESIGN };
const BASE = '/designs/run-analysis/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const SERVED = ['index.html', 'prototype.html', 'js/', 'styles/', 'data/', 'contracts/', 'voice/'];
/** What it reads from elsewhere, by reference: a path under the repository's root, and the folders or files under it it may serve. */
const BORROWED = [
  { base: '/designs/circuit-maintenance/', dir: CM, served: ['js/', 'styles/', 'data/glyphs.json'] },
  { base: '/src/lib/', dir: path.join(ROOT, 'src/lib'), served: ['run-calls.js', 'source-syntax.js', 'markdown.js', 'html.js'] },
  { base: '/designs/coding-agent/', dir: path.join(ROOT, 'designs/coding-agent'), served: ['js/syntax.js'] },
  { base: '/css/', dir: path.join(ROOT, 'public/css'), served: ['workbench-learning.css'] },
];
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
/** A file under a folder, if it may be served. @param {string} dir @param {string} rel @param {string[]} served */
const fileIn = (dir, rel, served) => {
  const file = path.resolve(dir, rel);
  return served.some((s) => (s.endsWith('/') ? rel.startsWith(s) : rel === s)) && file.startsWith(dir + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
};

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, 'text/plain', 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  for (const b of BORROWED) if (p.startsWith(b.base)) {
    const file = fileIn(b.dir, p.slice(b.base.length), b.served);
    return file ? send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(file))] ?? 'application/octet-stream', fs.readFileSync(file)) : send(res, 404, 'text/plain', 'not found');
  }
  if (!p.startsWith(BASE)) return send(res, 404, 'text/plain', 'not found');
  const rel = p.slice(BASE.length) || 'index.html';
  if (rel === 'bundle.json') return send(res, 200, TYPES['.json'], JSON.stringify(bundle()));
  if (rel === 'icons.svg') return send(res, 200, TYPES['.svg'], String(iconSprite().value ?? iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const file = fileIn(DESIGN, rel, SERVED);
  if (!file) return send(res, 404, 'text/plain', 'not found');
  return send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(file))] ?? 'application/octet-stream', fs.readFileSync(file));
}

/** A server on this machine, on a port (0: any free one). @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>} */
export function start(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { try { answer(req, res); } catch (e) { if (!res.headersSent) send(res, 500, 'text/plain', String(e)); } });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const a = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${a.port}${BASE}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4194);
  console.log(`Run analysis design: ${s.url} (Ctrl+C stops it)`);
  console.log(`  workspace: ${s.url}prototype.html`);
  for (const id of Object.keys(bundle().scenes)) console.log(`  scene:     ${s.url}prototype.html?scene=${id}`);
}

// @ts-check
/**
 * Serves the agent phone design on this machine only (127.0.0.1): its pages, scripts, styles and data, GET only. Ctrl+C stops it.
 *
 *   node designs/agent-phone/scripts/serve.mjs [--port <port>]    default 4197
 *
 *   Review page: http://127.0.0.1:4197/designs/agent-phone/
 *   Prototype:   http://127.0.0.1:4197/designs/agent-phone/prototype.html?scene=renewals
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '/designs/agent-phone/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const SERVED = ['index.html', 'prototype.html', 'js/', 'styles/', 'data/', 'contracts/'];

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, 'text/plain', 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (!p.startsWith(BASE)) return send(res, 404, 'text/plain', 'not found');
  const rel = p.slice(BASE.length) || 'index.html';
  const file = path.resolve(DESIGN, rel);
  if (!SERVED.some((s) => (s.endsWith('/') ? rel.startsWith(s) : rel === s)) || !file.startsWith(DESIGN + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'text/plain', 'not found');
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
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4197);
  console.log(`Agent phone design: ${s.url} (Ctrl+C stops it)`);
  console.log(`  prototype: ${s.url}prototype.html`);
}

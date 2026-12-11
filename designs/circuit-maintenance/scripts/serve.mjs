// @ts-check
/**
 * Serves the circuit maintenance design on this machine only (127.0.0.1), GET only: its pages, scripts, styles, data and contracts; bundle.json,
 * everything the pages read, put together from data/ on every request (scripts/bundle.mjs); icons.svg, the app's own icon sprite
 * (src/views/workbench/icons.js); the emblems the circuits name, from the infographic layer's artwork, where they are kept; and the capability
 * experience's chart and document engines (data/experience.json engine). When it starts it reads the kept run a UI/UX contract is previewed with
 * (scripts/evidence.mjs), with the session of the installed SideFX CLI, and holds it in memory. Nothing is written for a page. Ctrl+C stops it.
 *
 *   node designs/circuit-maintenance/scripts/serve.mjs [--port <port>]    default 4192
 *
 *   Review page: http://127.0.0.1:4192/designs/circuit-maintenance/
 *   Workbench:   http://127.0.0.1:4192/designs/circuit-maintenance/prototype.html
 *   A scene:     http://127.0.0.1:4192/designs/circuit-maintenance/prototype.html?scene=troubleshoot
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, bundle, readJson } from './bundle.mjs';
import { readEvidence } from './evidence.mjs';

export { DESIGN };
const BASE = '/designs/circuit-maintenance/';
const ART = '/designs/infographic-layer/data/artwork/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const SERVED = ['index.html', 'prototype.html', 'js/', 'styles/', 'data/', 'contracts/', 'voice/'];
/** Code and JSON in colour, as the app's one editor renderer draws them, answered where the repository keeps them: the coding agent design's
 * js/syntax.js, the app's lexer it imports, and the app's palette. */
const COLOUR = { '/designs/coding-agent/js/syntax.js': 'designs/coding-agent/js/syntax.js', '/src/lib/source-syntax.js': 'src/lib/source-syntax.js', '/src/lib/markdown.js': 'src/lib/markdown.js', '/src/lib/html.js': 'src/lib/html.js', '/css/workbench-learning.css': 'public/css/workbench-learning.css' };
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);

/** The kept run the preview reads, read once when the server starts and held in memory only. @type {any} */
let evidence;

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, 'text/plain', 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p.startsWith(ART)) {
    const name = p.slice(ART.length);
    const file = path.join(ROOT, 'designs/infographic-layer/data/artwork', name);
    if (!/^[0-9a-f]{64}\.png$/.test(name) || !fs.existsSync(file)) return send(res, 404, 'text/plain', 'not found');
    res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'max-age=3600' });
    return res.end(fs.readFileSync(file));
  }
  // The capability experience's own chart and document engines, by reference (data/experience.json engine): the preview draws with them.
  const engine = Object.values(readJson('data/experience.json').engine).filter((v) => typeof v === 'string');
  if (engine.includes(p.slice(1))) return send(res, 200, TYPES['.js'], fs.readFileSync(path.join(ROOT, p.slice(1))));
  if (Object.hasOwn(COLOUR, p)) return send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(p))], fs.readFileSync(path.join(ROOT, COLOUR[/** @type {keyof COLOUR} */ (p)])));
  if (!p.startsWith(BASE)) return send(res, 404, 'text/plain', 'not found');
  const rel = p.slice(BASE.length) || 'index.html';
  if (rel === 'bundle.json') return send(res, 200, TYPES['.json'], JSON.stringify(bundle({ evidence })));
  // The capability experience's own stylesheet, by reference (data/experience.json look): the UI/UX contract's preview wears that design's look.
  if (rel === 'experience.css') return send(res, 200, 'text/css; charset=utf-8', fs.readFileSync(path.join(ROOT, readJson('data/experience.json').look)));
  if (rel === 'icons.svg') return send(res, 200, TYPES['.svg'], String(iconSprite().value ?? iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const file = path.resolve(DESIGN, rel);
  if (!SERVED.some((s) => (s.endsWith('/') ? rel.startsWith(s) : rel === s)) || !file.startsWith(DESIGN + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'text/plain', 'not found');
  return send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(file))] ?? 'application/octet-stream', fs.readFileSync(file));
}

/** A server on this machine, on a port (0: any free one). @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>} */
export async function start(port) {
  evidence = await readEvidence(readJson('data/experience.json').preview);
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
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4192);
  console.log(`Circuit maintenance design: ${s.url} (Ctrl+C stops it)`);
  console.log(`  workbench: ${s.url}prototype.html`);
  for (const id of bundle().story.scenes) console.log(`  scene:     ${s.url}prototype.html?scene=${id}`);
  console.log(evidence.read ? `  preview:   ${evidence.read.label}, read live and held in memory` : `  preview:   nothing read (${evidence.because})`);
}

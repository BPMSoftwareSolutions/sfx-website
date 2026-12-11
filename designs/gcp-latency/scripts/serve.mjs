// @ts-check
/**
 * Serves the GCP latency workbench design on this machine only (127.0.0.1): its review page and its prototype. Prototype only: nothing here ships.
 * Only GET is answered; unknown paths are 404. Data is read on every request, so an edit of a case shows on the next one. Ctrl+C stops it.
 *
 *   node designs/gcp-latency/scripts/serve.mjs [--port 4187]        then open the address it prints
 *
 *   import { start } from './serve.mjs';   start({ port }) -> Promise<{ url, close }>; port 0 takes any free port
 *
 * What it answers, under /designs/gcp-latency/:
 *   index.html (the review), prototype.html, app.js, app.css     the pages, drawn by app.js from the answers below
 *   api/cases                                                    every case's header and its findings' verdicts, as the engine finds them now
 *   api/view?case=<id>[&<lever>=<value>...]                      the view of a case (contracts/view.draft.schema.json), at the levers the address sets
 *   api/catalogue                                                the products, their signals, causes and levers, the methods and the probe language
 *   api/probe?case=<id>&text=<probe>[&run=1][&at=<caret>][&<lever>=<value>...]   a probe read, compiled, kept as code, run when asked, and
 *                                                                what may be written at the caret
 *   api/words                                                    every word the pages say (data/panel.json)
 *   api/sprite                                                   the app's glyphs (src/views/workbench/icons.js), as one SVG sprite
 *   api/marks                                                    each product mark's retained tile (the infographic layer's artwork), by asset id
 *   data/*, contracts/*                                          the design's JSON, read-only
 * and the infographic layer's retained artwork the marks name, at /designs/infographic-layer/artwork/<sha256>.png.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, load, viewOf, casesOf, runProbe } from './engine.mjs';
import { suggest } from './probe.mjs';

const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const { figuresOf } = await import(pathToFileURL(path.join(ROOT, 'designs/workspace-layer/scripts/figures.mjs')).href);

const BASE = '/designs/gcp-latency/';
const ARTWORK = '/designs/infographic-layer/artwork/';
const TYPES = /** @type {Record<string, string>} */ ({ '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' });
const PAGES = ['index.html', 'prototype.html', 'app.js', 'app.css'];

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
function send(res, status, type, body) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(body);
}
const json = (/** @type {http.ServerResponse} */ res, /** @type {unknown} */ v) => send(res, 200, TYPES['.json'], JSON.stringify(v));

/** Every product mark the catalogue names, resolved to its retained tile. @param {any} D */
function marksOf(D) {
  const F = figuresOf();
  /** @type {Record<string, string | null>} */
  const out = {};
  for (const p of Object.values(D.catalogue.products)) if (/** @type {any} */ (p).mark) out[/** @type {any} */ (p).mark] = F.markOf(/** @type {any} */ (p).mark);
  return out;
}

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function handle(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'GET only');
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  const p = decodeURIComponent(url.pathname);
  if (p === '/' || p === '/designs/gcp-latency') { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p === '/designs/templates/favicon.svg') return send(res, 200, TYPES['.svg'], fs.readFileSync(path.join(ROOT, 'designs/templates/favicon.svg')));
  if (p === '/designs/circuit-maintenance/js/splitter.js') return send(res, 200, TYPES['.js'], fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/js/splitter.js')));
  if (p.startsWith(ARTWORK)) {
    const name = p.slice(ARTWORK.length);
    if (!/^[0-9a-f]{64}\.png$/.test(name)) return send(res, 404, 'text/plain', 'not found');
    const file = path.join(ROOT, 'designs/infographic-layer/data/artwork', name);
    return fs.existsSync(file) ? send(res, 200, TYPES['.png'], fs.readFileSync(file)) : send(res, 404, 'text/plain', 'not found');
  }
  if (!p.startsWith(BASE)) return send(res, 404, 'text/plain', 'not found');
  const rest = p.slice(BASE.length) || 'index.html';
  if (PAGES.includes(rest)) return send(res, 200, TYPES[path.extname(rest)], fs.readFileSync(path.join(DESIGN, rest)));
  if (rest.startsWith('api/')) {
    const D = load();
    switch (rest) {
      case 'api/cases': return json(res, casesOf(D));
      case 'api/view': {
        const query = Object.fromEntries(url.searchParams);
        const id = query.case ?? '';
        delete query.case;
        const v = viewOf(D, id, query);
        return v ? json(res, v) : send(res, 404, 'text/plain', `no case ${id}`);
      }
      case 'api/catalogue': return json(res, { catalogue: D.catalogue, methods: D.methods, language: D.language });
      case 'api/probe': {
        // A probe as written: read, compiled and kept; run only when asked (in the build, a run is one estate run as the person).
        const q = Object.fromEntries(url.searchParams);
        const { case: id = '', text = '', run = '', at = '' } = q;
        if (!D.cases[id]) return send(res, 404, 'text/plain', `no case ${id}`);
        for (const k of ['case', 'text', 'run', 'at']) delete q[k];
        const r = runProbe(D, id, text, run === '1', q);
        return json(res, { ...r, suggest: suggest(text, Math.max(0, Math.min(text.length, Number(at) || text.length)), D.language, D.catalogue) });
      }
      case 'api/words': return json(res, D.panel.words);
      case 'api/sprite': return send(res, 200, TYPES['.svg'], String(iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
      case 'api/marks': return json(res, marksOf(D));
      default: return send(res, 404, 'text/plain', 'not found');
    }
  }
  if (/^(data|contracts)\/[a-z0-9/._-]+\.json$/.test(rest) && !rest.includes('..')) {
    const file = path.join(DESIGN, rest);
    return fs.existsSync(file) ? send(res, 200, TYPES['.json'], fs.readFileSync(file)) : send(res, 404, 'text/plain', 'not found');
  }
  return send(res, 404, 'text/plain', 'not found');
}

/** Start the server. @param {{ port?: number }} [o] */
export function start({ port = 4187 } = {}) {
  const server = http.createServer((req, res) => {
    try { handle(req, res); } catch (e) { send(res, 500, 'text/plain', String(/** @type {Error} */ (e).stack ?? e)); }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => {
    const a = /** @type {import('node:net').AddressInfo} */ (server.address());
    resolve({ url: `http://127.0.0.1:${a.port}${BASE}`, close: () => new Promise((r) => server.close(() => r(undefined))) });
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const i = process.argv.indexOf('--port');
  const { url } = /** @type {any} */ (await start({ port: i > 0 ? Number(process.argv[i + 1]) : 4187 }));
  console.log(`The GCP latency workbench (design), fixture data on this machine, no sign-in:\n  review     ${url}\n  prototype  ${url}prototype.html\nCtrl+C stops it.`);
}

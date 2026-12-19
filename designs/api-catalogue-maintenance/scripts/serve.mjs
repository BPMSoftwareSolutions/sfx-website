// @ts-check
/**
 * Serves the API catalogue maintenance design on this machine only (127.0.0.1), GET only: its pages, scripts, styles, data and contracts; bundle.json,
 * everything the pages read, put together from data/ on every request (scripts/bundle.mjs); icons.svg, the app's own icon sprite
 * (src/views/workbench/icons.js); the circuit maintenance design's engine and stylesheet, read where that design keeps them, so a circuit is
 * drawn here as it is drawn there; and the emblems a circuit names, from the infographic layer's artwork. The engineering areas add two:
 * source/<database>/<schema.name>, an object's whole source read when it is opened (a source the design keeps, else one SELECT through the
 * capability console's read-only window on the estate database, signed in as your Azure CLI sign-in, held in memory); and the circuit
 * maintenance workbench, whose server it starts beside itself and answers /designs/circuit-maintenance/ from, so the declarations area
 * frames the workbench on this page's own address. Code and JSON are drawn in colour by the coding agent's renderer of the app's editor
 * (designs/coding-agent/js/syntax.js), with the app's lexer it imports and the shared palette, each answered where the repository keeps it, and so is the app's markdown renderer (src/lib/markdown.js) circuit maintenance's lens imports.
 * The readiness view reads each tie off a run as frontend kernel does (designs/frontend-kernel/js/ties.js), answered where that design keeps it.
 * Nothing is written for a page. Ctrl+C stops both.
 *
 *   node designs/api-catalogue-maintenance/scripts/serve.mjs [--port <port>]    default 4193
 *
 *   Review page: http://127.0.0.1:4193/designs/api-catalogue-maintenance/
 *   Screens:     http://127.0.0.1:4193/designs/api-catalogue-maintenance/prototype.html
 *   A scene:     http://127.0.0.1:4193/designs/api-catalogue-maintenance/prototype.html?scene=catalogue
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, bundle } from './bundle.mjs';
import { read as readEstate } from '../../capability-maintenance/scripts/estate.mjs';
import { start as startWorkbench } from '../../circuit-maintenance/scripts/serve.mjs';

export { DESIGN };
const BASE = '/designs/api-catalogue-maintenance/';
/** The circuit engine, served read-only where its design keeps it. */
const ENGINE = '/designs/circuit-maintenance/';
const ENGINE_SERVED = ['js/', 'styles/circuit.css', 'data/glyphs.json'];
const ART = '/designs/infographic-layer/data/artwork/';
// Code in colour, as the app's one editor renderer draws it: the coding agent's renderer of it, the app's lexer it imports, and the shared palette.
const COLOUR = { '/designs/coding-agent/js/syntax.js': 'designs/coding-agent/js/syntax.js', '/src/lib/source-syntax.js': 'src/lib/source-syntax.js', '/css/workbench-learning.css': 'public/css/workbench-learning.css', '/src/lib/markdown.js': 'src/lib/markdown.js', '/src/lib/html.js': 'src/lib/html.js' };
// A tie read off a run, as frontend kernel reads it (the readiness view's board).
const TIES = { '/designs/frontend-kernel/js/ties.js': 'designs/frontend-kernel/js/ties.js' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const SERVED = ['index.html', 'prototype.html', 'js/', 'styles/', 'data/', 'contracts/'];
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
/** The circuit maintenance workbench's server, once it stands: the declarations area frames it. @type {{ url: string, close: () => Promise<void> } | null} */
let workbench = null;
/** Sources read when they were opened, by key. @type {Map<string, any>} */
const sources = new Map();
const lit = (/** @type {string} */ v) => `N'${v.replace(/'/g, "''")}'`;

/** An object's whole source, its digest and what it uses and is used by: kept with the design, else read from the estate once. @param {string} db @param {string} name */
async function sourceOf(db, name) {
  const key = `${db}:${name}`;
  if (sources.has(key)) return sources.get(key);
  const D = bundle();
  if (D.sources[key]) return { key, ...D.sources[key] };
  const known = D.engineering.databases.find((/** @type {any} */ d) => d.id === db)?.objects.some((/** @type {any[]} */ o) => `${o[0]}.${o[1]}` === name);
  if (db !== 'estate' || !known) return { key, error: `${db} holds no ${name} the design read` };
  const DIGEST = `LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', CAST(m.definition COLLATE Latin1_General_100_CI_AS_SC_UTF8 AS varchar(max))), 2))`;
  try {
    const [[m], uses, usedBy] = await readEstate(`SET NOCOUNT ON;
SELECT m.definition AS source, ${DIGEST} AS digest FROM sys.sql_modules m WHERE m.object_id = OBJECT_ID(${lit(name)});
SELECT DISTINCT OBJECT_SCHEMA_NAME(d.referenced_id) + '.' + OBJECT_NAME(d.referenced_id) AS name FROM sys.sql_expression_dependencies d WHERE d.referencing_id = OBJECT_ID(${lit(name)}) AND d.referenced_id IS NOT NULL ORDER BY 1;
SELECT DISTINCT OBJECT_SCHEMA_NAME(d.referencing_id) + '.' + OBJECT_NAME(d.referencing_id) AS name FROM sys.sql_expression_dependencies d WHERE d.referenced_id = OBJECT_ID(${lit(name)}) ORDER BY 1;`);
    const got = m ? { key, source: m.source, digest: m.digest, uses: uses.map((/** @type {any} */ x) => x.name).filter(Boolean), usedBy: usedBy.map((/** @type {any} */ x) => x.name).filter(Boolean) } : { key, error: `the estate holds no definition of ${name}` };
    sources.set(key, got);
    return got;
  } catch (e) { return { key, error: String(/** @type {Error} */ (e).message ?? e).slice(0, 200) }; }
}

/** Answer a request from the workbench's own server. @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} base */
function forward(req, res, base) {
  const to = new URL(req.url ?? '/', base);
  const up = http.request(to, { method: req.method, headers: { ...req.headers, host: to.host } }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
  up.on('error', (e) => send(res, 502, 'text/plain', String(e)));
  req.pipe(up);
}

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };

/**
 * The file a module's address is answered with from disk, or null when nothing here answers it: the pages' modules and their JSON, the
 * circuit engine's, and the shared ones answered where the repository keeps them. The design's check walks the pages' imports with it.
 * @param {string} p an address's path
 */
export function moduleFileOf(p) {
  if (Object.hasOwn(COLOUR, p)) return path.join(ROOT, COLOUR[/** @type {keyof COLOUR} */ (p)]);
  if (Object.hasOwn(TIES, p)) return path.join(ROOT, TIES[/** @type {keyof TIES} */ (p)]);
  const [base, dir, served] = p.startsWith(ENGINE) ? [ENGINE, path.join(ROOT, ENGINE), ENGINE_SERVED] : p.startsWith(BASE) ? [BASE, DESIGN, SERVED] : [null, '', []];
  if (!base) return null;
  const rel = p.slice(base.length), file = path.resolve(dir, rel);
  return served.some((s) => (s.endsWith('/') ? rel.startsWith(s) : rel === s)) && file.startsWith(path.resolve(dir) + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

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
  if (Object.hasOwn(COLOUR, p)) return send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(p))], fs.readFileSync(path.join(ROOT, COLOUR[/** @type {keyof COLOUR} */ (p)])));
  if (Object.hasOwn(TIES, p)) return send(res, 200, TYPES['.js'], fs.readFileSync(path.join(ROOT, TIES[/** @type {keyof TIES} */ (p)])));
  if (p.startsWith(ENGINE) && workbench) return forward(req, res, new URL(workbench.url).origin);
  if (p.startsWith(ENGINE)) {
    const rel = p.slice(ENGINE.length), dir = path.join(ROOT, ENGINE), file = path.resolve(dir, rel);
    if (!ENGINE_SERVED.some((s) => (s.endsWith('/') ? rel.startsWith(s) : rel === s)) || !file.startsWith(dir) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'text/plain', 'not found');
    return send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(file))] ?? 'application/octet-stream', fs.readFileSync(file));
  }
  if (!p.startsWith(BASE)) return send(res, 404, 'text/plain', 'not found');
  const rel = p.slice(BASE.length) || 'index.html';
  if (rel === 'bundle.json') return send(res, 200, TYPES['.json'], JSON.stringify(bundle()));
  const src = /^source\/(estate|identity)\/([A-Za-z_]\w*\.[A-Za-z_]\w*)$/.exec(rel);
  if (src) { sourceOf(src[1], src[2]).then((v) => send(res, 200, TYPES['.json'], JSON.stringify(v)), (e) => send(res, 500, 'text/plain', String(e))); return; }
  if (rel === 'icons.svg') return send(res, 200, TYPES['.svg'], String(iconSprite().value ?? iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const file = path.resolve(DESIGN, rel);
  if (!SERVED.some((s) => (s.endsWith('/') ? rel.startsWith(s) : rel === s)) || !file.startsWith(DESIGN + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'text/plain', 'not found');
  return send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(file))] ?? 'application/octet-stream', fs.readFileSync(file));
}

/** A server on this machine, on a port (0: any free one). @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>} */
export async function start(port) {
  // The workbench the declarations area frames: started beside this server; if it can't stand, its engine is served from disk as before.
  try { workbench = await startWorkbench(0); } catch (e) { workbench = null; console.log(`  workbench: not started (${/** @type {Error} */ (e).message})`); }
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { try { answer(req, res); } catch (e) { if (!res.headersSent) send(res, 500, 'text/plain', String(e)); } });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const a = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${a.port}${BASE}`, close: async () => { await workbench?.close(); await new Promise((done) => { server.closeAllConnections(); server.close(() => done(undefined)); }); } });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4193);
  console.log(`API catalogue maintenance design: ${s.url} (Ctrl+C stops it)`);
  console.log(`  screens:   ${s.url}prototype.html`);
  for (const id of bundle().story.scenes) console.log(`  scene:     ${s.url}prototype.html?scene=${id}`);
}

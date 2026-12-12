// @ts-check
/**
 * Serves the troubleshooting design on this machine only (127.0.0.1): its review page, its prototype (the one shell with the agent's dock
 * troubleshooting across places), bundle.json (scripts/bundle.mjs, put together and held to the contracts on every request), and its own
 * scripts, styles, data and contracts. Every held page is its design's own page, answered by that design's own server, started beside
 * this one and closed with it: API catalogue maintenance's (which answers circuit maintenance's too) and the coding agent's (which answers
 * Run Analysis's, the app's stylesheets, fonts and the modules the pages import). Nothing is copied and nothing is written. Ctrl+C stops it.
 *
 *   node designs/troubleshooting/scripts/serve.mjs [--port <port>]    default 4399
 *
 *   Review page: http://127.0.0.1:4399/designs/troubleshooting/
 *   A scene:     http://127.0.0.1:4399/designs/troubleshooting/prototype.html?scene=estate-empty
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start as catalogue } from '../../api-catalogue-maintenance/scripts/serve.mjs';
import { start as agent } from '../../coding-agent/scripts/serve.mjs';
import { bundle, DESIGN } from './bundle.mjs';

const base = '/designs/troubleshooting/';
/** @type {Record<string, string>} */
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', md: 'text/plain' };
/** Paths the coding agent's server answers; everything else outside this design is API catalogue maintenance's. */
const coding = ['/designs/coding-agent/', '/designs/run-analysis/', '/fonts/', '/css/', '/src/'];

/** @param {number} port */
export async function start(port = 0) {
  const cat = await catalogue(0), ca = await agent(0);
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost'), p = url.pathname;
      const send = (/** @type {string} */ type, /** @type {string | Buffer} */ body) => { res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }); res.end(body); };
      if (p === '/' || p === base.slice(0, -1)) { res.writeHead(302, { location: base + url.search }); return res.end(); }
      if (p === base || p === `${base}index.html`) return send('text/html', fs.readFileSync(path.join(DESIGN, 'index.html')));
      if (p === `${base}bundle.json`) return send('application/json', JSON.stringify(bundle()));
      if (p.startsWith(base)) {
        const file = p.slice(base.length), type = types[file.split('.').at(-1) ?? ''];
        if (req.method !== 'GET' || !type || !/^([a-z0-9-]+\/)*[a-z0-9.-]+$/.test(file)) { res.writeHead(404); return res.end(); }
        return send(type, fs.readFileSync(path.join(DESIGN, file)));
      }
      const up = new URL(coding.some((x) => p.startsWith(x)) ? ca.url : cat.url);
      const pass = http.request({ hostname: up.hostname, port: up.port, path: req.url, method: req.method, headers: { ...req.headers, host: up.host } }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
      pass.on('error', (e) => { res.statusCode = 502; res.end(e.message); });
      req.pipe(pass);
    } catch (e) {
      res.statusCode = /** @type {any} */ (e).code === 'ENOENT' ? 404 : 500;
      res.end(String(/** @type {any} */ (e).message));
    }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', () => ok(undefined)));
  const origin = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
  return {
    origin,
    url: origin + base,
    close: async () => { server.closeAllConnections(); server.close(); await Promise.all([cat.close(), ca.close()]); },
  };
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--port');
  const s = await start(i < 0 ? 4399 : Number(process.argv[i + 1]));
  console.log(`Troubleshooting from every angle: ${s.url} (Ctrl+C stops it)`);
}

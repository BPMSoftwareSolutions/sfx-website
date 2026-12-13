// @ts-check
/**
 * Serves the language foundry on this machine only (127.0.0.1): its review page, its prototype, bundle.json (scripts/bundle.mjs, put
 * together and held to the contracts on every request), the designs, the app's fonts, stylesheets and modules the pages import, and the
 * app's icon sprite where the shared shell reads it. The client a scene holds is the design that draws the screen, served as it is, with
 * one difference: its bundle.json carries the revision the frame asks for (words=<n> on the page's address, read from the request's
 * Referer), each passage's wording put at its pointer (bundle.mjs overlay), as the client draws it once the manifest selects that revision.
 * Nothing is written. Ctrl+C stops it.
 *
 *   node designs/language-foundry/scripts/serve.mjs [--port <port>]    default 4415
 *
 *   Review page: http://127.0.0.1:4415/designs/language-foundry/
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bundle, overlay, DESIGN, DESIGNS } from './bundle.mjs';

const ROOT = path.resolve(DESIGNS, '..');
const base = '/designs/language-foundry/';
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
/** @type {Record<string, string>} */
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', md: 'text/plain', png: 'image/png', woff2: 'font/woff2', webp: 'image/webp' };
/** What the pages may read: the designs, and the app's own fonts, stylesheets and modules the shared shell links. */
const served = [['/designs/', DESIGNS], ['/fonts/', path.join(ROOT, 'public/fonts')], ['/css/', path.join(ROOT, 'public/css')], ['/src/', path.join(ROOT, 'src')]];
/** Each client design's own bundle, put together once. @type {Map<string, any>} */
const clients = new Map();

/** @param {number} port */
export async function start(port = 0) {
  const designs = new Set(Object.values(bundle().inventories).map((/** @type {any} */ i) => i.design));
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost'), p = decodeURIComponent(url.pathname);
      const send = (/** @type {string} */ type, /** @type {string | Buffer} */ body) => { res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }); res.end(body); };
      if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
      if (p === '/' || p === base.slice(0, -1)) { res.writeHead(302, { location: base + url.search }); return res.end(); }
      if (p === base) return send('text/html', fs.readFileSync(path.join(DESIGN, 'index.html')));
      if (p === '/designs/circuit-maintenance/icons.svg') return send('image/svg+xml', String(iconSprite().value ?? iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
      if (p === `${base}bundle.json`) return send('application/json', JSON.stringify(bundle()));
      // A client's bundle, with the revision its frame reads.
      const client = p.match(/^\/designs\/([a-z0-9-]+)\/bundle\.json$/)?.[1];
      if (client && designs.has(client)) {
        if (!clients.has(client)) clients.set(client, (await import(pathToFileURL(path.join(DESIGNS, client, 'scripts/bundle.mjs')).href)).bundle());
        const words = Number(new URL(req.headers.referer ?? 'http://localhost/').searchParams.get('words') ?? 0) || 0;
        return send('application/json', JSON.stringify(words ? overlay(clients.get(client), client, words) : clients.get(client)));
      }
      const hit = served.find(([prefix]) => p.startsWith(prefix));
      const type = types[p.split('.').at(-1) ?? ''];
      if (!hit || !type || p.includes('..')) { res.writeHead(404); return res.end(); }
      return send(type, fs.readFileSync(path.join(hit[1], p.slice(hit[0].length))));
    } catch (e) {
      res.statusCode = /** @type {any} */ (e).code === 'ENOENT' ? 404 : 500;
      res.end(String(/** @type {any} */ (e).message));
    }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', () => ok(undefined)));
  const origin = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
  return { origin, url: origin + base, close: async () => { server.closeAllConnections(); server.close(); } };
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--port');
  const s = await start(i < 0 ? 4415 : Number(process.argv[i + 1]));
  console.log(`Language foundry: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(bundle().scenes)) console.log(`  scene:     ${s.url}prototype.html?scene=${id}`);
}

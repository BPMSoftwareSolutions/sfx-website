// @ts-check
/**
 * Serves the frontend kernel design on this machine only (127.0.0.1): its review page, its prototype, its parity bench, bundle.json
 * (scripts/bundle.mjs, put together and held to the contracts on every request), and the sibling designs' files its pages import, read
 * where they are kept (circuit maintenance's engine, the coding agent's copy of the console's files and its operators, the shared player's
 * styles), and the app's icon sprite where the shared shell reads it. GET only, files under designs/ (and the app's fonts and stylesheets the shell reads); nothing is written. Ctrl+C stops it.
 *
 *   node designs/frontend-kernel/scripts/serve.mjs [--port <port>]    default 4412
 *
 *   Review page: http://127.0.0.1:4412/designs/frontend-kernel/
 *   A scene:     http://127.0.0.1:4412/designs/frontend-kernel/prototype.html?scene=navigation
 *   (every scene's address is printed when it starts: navigation, playback-clock, load)
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { DESIGN, DESIGNS } from './compose.mjs';

const ROOT = path.resolve(DESIGNS, '..');
const base = '/designs/frontend-kernel/';
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
/** @type {Record<string, string>} */
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', md: 'text/plain', png: 'image/png', woff2: 'font/woff2', webp: 'image/webp' };
/** What the pages may read: the designs, and the app's own fonts and stylesheets the shared shell links. */
const served = [['/designs/', DESIGNS], ['/fonts/', path.join(ROOT, 'public/fonts')], ['/css/', path.join(ROOT, 'public/css')], ['/src/', path.join(ROOT, 'src')]];

/**
 * The bundle as the scripts and the data are now: put together in a worker of its own each time, so a server left running never serves what an
 * earlier version of the scripts would have built. @returns {Promise<string>}
 */
const built = () => new Promise((ok, no) => {
  const w = new Worker(`import(${JSON.stringify(new URL('./bundle.mjs', import.meta.url).href)}).then(({ bundle }) => require('node:worker_threads').parentPort.postMessage(JSON.stringify(bundle())))`, { eval: true });
  w.once('message', ok).once('error', no);
});

/** @param {number} port */
export async function start(port = 0) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost'), p = decodeURIComponent(url.pathname);
      const send = (/** @type {string} */ type, /** @type {string | Buffer} */ body) => { res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }); res.end(body); };
      if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
      if (p === '/' || p === base.slice(0, -1)) { res.writeHead(302, { location: base + url.search }); return res.end(); }
      if (p === base) return send('text/html', fs.readFileSync(path.join(DESIGN, 'index.html')));
      // The app's own icon sprite, where the shared shell reads it (src/views/workbench/icons.js).
      if (p === '/designs/circuit-maintenance/icons.svg') return send('image/svg+xml', String(iconSprite().value ?? iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
      if (p === `${base}bundle.json`) return send('application/json', await built());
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
  const s = await start(i < 0 ? 4412 : Number(process.argv[i + 1]));
  console.log(`The frontend kernel: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(JSON.parse(await built()).scenes)) console.log(`  scene:     ${s.url}prototype.html?scene=${id}`);
}

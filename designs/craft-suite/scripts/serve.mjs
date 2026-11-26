// @ts-check
/**
 * Serves the craft suite's review page on this machine only (127.0.0.1), built when it is asked for from the design's data (scripts/pages.mjs), so a
 * new recipe or a new make shows on the next request with no restart. It serves as they are: the app's stylesheets and fonts (public/css,
 * public/fonts), the design's stylesheet, each app's icon and each kept output only by a digest that holds (data/marks, data/made), and an output
 * made again from the data (made/<recipe>/<file>) only when the catalog names it and it is still that digest. Video is served in byte ranges so it
 * can seek. Ctrl+C stops it.
 *
 *   node designs/craft-suite/scripts/serve.mjs [--port 4190]     then open the address it prints
 *
 *   import { start } from './serve.mjs';                          a server on a port of its own (0: any free one)
 *   const s = await start(0); s.url; await s.close();
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BASE, digestOf, loadModel, reviewOf } from './pages.mjs';
import { DESIGN, ROOT } from './suite.mjs';

/** @type {Record<string, string>} */
const TYPES = {
  '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.wav': 'audio/wav', '.pdf': 'application/pdf',
  '.srt': 'text/plain; charset=utf-8', '.vtt': 'text/vtt; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary',
};

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} file */
function send(req, res, file) {
  const size = fs.statSync(file).size, type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2])), end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }); res.end(); return; }
    res.writeHead(206, { 'content-type': type, 'content-length': end - start + 1, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'cache-control': 'no-store' });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

/** @param {http.ServerResponse} res @param {number} code @param {string} text */
const say = (res, code, text) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(text); };

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1'), p = decodeURIComponent(url.pathname);
  if (p === '/' || p === '/designs/craft-suite') { res.writeHead(302, { location: BASE }); res.end(); return; }
  if (p === BASE || p === `${BASE}index.html`) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'self'; style-src 'self'; script-src 'none'; img-src 'self'; media-src 'self'" });
    res.end(reviewOf(loadModel(), { theme: url.searchParams.get('theme') ?? undefined }));
    return;
  }
  if (p === `${BASE}styles/suite.css`) return send(req, res, path.join(DESIGN, 'styles/suite.css'));
  const pub = /^\/public\/(css|fonts)\/([A-Za-z0-9._-]+)$/.exec(p);
  if (pub) { const f = path.join(ROOT, 'public', pub[1], pub[2]); return fs.existsSync(f) ? send(req, res, f) : say(res, 404, 'not found'); }
  const kept = /^\/designs\/craft-suite\/data\/(marks|made)\/([a-f0-9]{64})\.([a-z0-9]{2,8})$/.exec(p);
  if (kept) {
    const f = path.join(DESIGN, 'data', kept[1], `${kept[2]}.${kept[3]}`);
    return fs.existsSync(f) && digestOf(f) === kept[2] ? send(req, res, f) : say(res, 404, 'no file holds that digest');
  }
  const remade = /^\/designs\/craft-suite\/made\/([a-z][a-z0-9-]{1,47})\/([A-Za-z0-9._-]+)$/.exec(p);
  if (remade) {
    const out = Object.values(loadModel().made.recipes[remade[1]]?.outputs ?? {}).find((o) => /** @type {any} */ (o).file === remade[2]);
    const f = path.join(DESIGN, 'made', remade[1], remade[2]);
    return out && fs.existsSync(f) && digestOf(f) === /** @type {any} */ (out).sha256 ? send(req, res, f) : say(res, 404, 'not made here, or not the digest the catalog has');
  }
  say(res, 404, 'not found');
}

/** A server on 127.0.0.1 at this port (0: any free one). @param {number} port */
export function start(port) {
  return new Promise((resolve) => {
    const server = http.createServer(answer);
    server.listen(port, '127.0.0.1', () => {
      const at = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${at.port}${BASE}`, close: () => new Promise((done) => server.close(() => done(undefined))) });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf('--port'), port = at >= 0 ? Number(process.argv[at + 1]) : 4190;
  const s = /** @type {any} */ (await start(port));
  console.log(`craft suite: ${s.url}  (Ctrl+C stops it)`);
}

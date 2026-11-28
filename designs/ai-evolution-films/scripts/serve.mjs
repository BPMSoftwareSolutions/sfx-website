// @ts-check
/**
 * Serves the AI films design on this machine only (127.0.0.1), each page built when it is asked for from the design's data (scripts/pages.mjs), so a
 * change to a treatment, the language or a still shows on the next reload with no restart. It serves the design's stylesheet, the app's fonts, and a
 * still only by a digest data/made.json names. Ctrl+C stops it.
 *
 *   node designs/ai-evolution-films/scripts/serve.mjs [--port 4195]     then open the address it prints
 *
 *   import { start } from './serve.mjs';                                 a server on a port of its own (0: any free one)
 *   const s = await start(0); s.url; await s.close();
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BASE, DESIGN, filmPage, indexPage, loadModel } from './pages.mjs';

const ROOT = path.resolve(DESIGN, '../..');
const CSP = "default-src 'self'; style-src 'self'; script-src 'none'; img-src 'self'; font-src 'self'";
/** @param {http.ServerResponse} res @param {number} code @param {string} type @param {string | Buffer} body */
const send = (res, code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'content-security-policy': CSP }); res.end(body); };

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  const p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
  try {
    if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); res.end(); return; }
    if (p === BASE || p === `${BASE}index.html`) return send(res, 200, 'text/html; charset=utf-8', indexPage(loadModel()));
    const film = new RegExp(`^${BASE}films/([0-9]{2}-[a-z-]+)$`).exec(p);
    if (film) { const html = filmPage(loadModel(), film[1]); return html ? send(res, 200, 'text/html; charset=utf-8', html) : send(res, 404, 'text/plain', 'no such film'); }
    if (p === `${BASE}styles/films.css`) return send(res, 200, 'text/css; charset=utf-8', fs.readFileSync(path.join(DESIGN, 'styles/films.css')));
    const font = /^\/public\/fonts\/(inter-latin(?:-italic)?\.woff2)$/.exec(p);
    if (font) return send(res, 200, 'font/woff2', fs.readFileSync(path.join(ROOT, 'public/fonts', font[1])));
    const img = new RegExp(`^${BASE}stills/([a-f0-9]{64})\\.jpg$`).exec(p);
    if (img) {
      const made = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/made.json'), 'utf8'));
      const known = Object.values(made.stills).some((/** @type {any} */ s) => s.sha256 === img[1]), f = path.join(DESIGN, 'stills', `${img[1]}.jpg`);
      if (known && fs.existsSync(f)) return send(res, 200, 'image/jpeg', fs.readFileSync(f));
    }
    send(res, 404, 'text/plain', 'not found');
  } catch (err) {
    send(res, 500, 'text/plain; charset=utf-8', `The design's data could not be drawn:\n${/** @type {Error} */ (err).stack}`);
  }
}

/** @param {number} [port] */
export function start(port = 4195) {
  return new Promise((resolve) => {
    const server = http.createServer(answer).listen(port, '127.0.0.1', () => {
      const a = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${a.port}${BASE}`, close: () => new Promise((r) => server.close(r)) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const i = process.argv.indexOf('--port');
  const s = /** @type {any} */ (await start(i > 0 ? Number(process.argv[i + 1]) : 4195));
  console.log(s.url);
}

// @ts-check
/**
 * Serves the scene cues design on this machine only (127.0.0.1): the review page, each scene's cue sheet page, the effects gallery, and the files they
 * play from, every page built when it is asked for (scripts/pages.mjs) from data that holds its contracts. Nothing is written for a scene or a page. A
 * scene or a change that breaks a check is answered with what was found, not drawn. It serves the app's public folder, the scene layer's runtime, time,
 * solid engine and stylesheet, its retained clips, artwork and solid models by digest (read through its own modules, never copied), its spoken lines,
 * and this design's cue layer, sheet script, stylesheet and clips by digest. Nothing needs a restart: the data, the scripts and the stylesheet are read on
 * every request. Ctrl+C stops it.
 *
 *   node designs/scene-cues/scripts/serve.mjs [--port <port>]     default 4190; then open the address it prints
 *
 *   import { start } from './serve.mjs';                          a server on a port of its own (0: any free one), as look.mjs uses it
 *   const s = await start(0); s.url; await s.close();
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, SCENE_LAYER } from './design.mjs';
import { artworkBytes, loadArtwork, loadSound, soundBytes as layerSoundBytes } from '../../scene-layer/scripts/layer.mjs';
import { modelBytes } from '../../scene-layer/scripts/solids.mjs';
import { BASE, changePage, filmPage, galleryPage, inspectorPage, reviewPage, scenePage, soundBytes } from './pages.mjs';

const LAYER = '/designs/scene-layer/';
/** @type {Record<string, string>} */
const TYPES = { '.glb': 'model/gltf-binary', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.wav': 'audio/wav' };
const HTML = 'text/html; charset=utf-8', TEXT = 'text/plain; charset=utf-8';

/** The files served as they are: the app's public folder, the scene layer's runtime, time, solid engine and stylesheet and its spoken lines, and this
 * design's cue layer, sheet script and stylesheet; nothing else. @param {string} voice */
const STATIC = (voice) => [
  { prefix: '/public/', dir: path.join(ROOT, 'public'), only: null, ext: null },
  { prefix: `${LAYER}scripts/`, dir: path.join(SCENE_LAYER, 'scripts'), only: ['scene.js', 'timeline.js', 'solid-engine.js'], ext: null },
  { prefix: `${LAYER}styles/`, dir: path.join(SCENE_LAYER, 'styles'), only: ['scene.css'], ext: null },
  { prefix: `${LAYER}${voice}/`, dir: path.join(SCENE_LAYER, voice), only: null, ext: '.wav' },
  { prefix: `${BASE}scripts/`, dir: path.join(DESIGN, 'scripts'), only: ['cues.js', 'sheet.js'], ext: null },
  { prefix: `${BASE}styles/`, dir: path.join(DESIGN, 'styles'), only: ['cues.css'], ext: null },
];

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body @param {Record<string, string>} [more] */
const send = (res, status, type, body, more = {}) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...more }); res.end(body); };
/** Retained media: by digest, so it never changes. @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} type @param {Buffer | null} bytes */
const sendRetained = (req, res, type, bytes) => {
  if (!bytes) return send(res, 422, TEXT, 'retained media failed its integrity check');
  res.writeHead(200, { 'content-type': type, 'content-length': bytes.length, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable' });
  return res.end(req.method === 'HEAD' ? undefined : bytes);
};
/** A file as it is: whole, or the bytes a Range asks for, as a player asks when it starts a clip partway in. @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} file */
const sendFile = (req, res, file) => {
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream', bytes = fs.readFileSync(file), size = bytes.length;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end || start >= size) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1, 'accept-ranges': 'bytes', 'cache-control': 'no-store' });
    return res.end(req.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1));
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes', 'cache-control': 'no-store' });
  return res.end(req.method === 'HEAD' ? undefined : bytes);
};

/** @param {http.ServerResponse} res @param {{ status: number, html?: string, location?: string }} r */
const answerWith = (res, r) => (r.location ? send(res, r.status, TEXT, '', { location: r.location }) : send(res, r.status, HTML, r.html ?? ''));

/** The theme the person chose: the cookie. @param {http.IncomingMessage} req */
const themeOf = (req) => /(?:^|;\s*)sc-theme=(dark|light)/.exec(req.headers.cookie ?? '')?.[1];

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {{ L: any, plan: any } | null} film */
async function answer(req, res, film) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, TEXT, 'GET only');
  let url, p;
  try { url = new URL(req.url ?? '/', 'http://127.0.0.1'); p = decodeURIComponent(url.pathname); } catch { return send(res, 400, TEXT, 'bad address'); }
  const q = url.searchParams;
  if (p === '/' || p === BASE.slice(0, -1)) return send(res, 302, TEXT, '', { location: BASE });
  // The theme asked for is kept in a cookie, and the person is sent on to the same page without it.
  const asked = q.get('theme');
  if (asked === 'dark' || asked === 'light') {
    q.delete('theme');
    return send(res, 303, TEXT, '', { location: `${url.pathname}${q.size ? `?${q}` : ''}`, 'set-cookie': `sc-theme=${asked}; Path=/; SameSite=Lax; Max-Age=31536000` });
  }
  const theme = themeOf(req), view = { theme, path: url.pathname, search: q };
  if (p === BASE) return answerWith(res, await reviewPage(view));
  if (p === `${BASE}effects`) return answerWith(res, await galleryPage({ ...view, t: q.get('t') ?? undefined, fire: q.get('fire') ?? undefined }));
  if (p.startsWith(`${BASE}scenes/`)) {
    const [id, tail] = p.slice(`${BASE}scenes/`.length).split('/');
    const given = { edit: q.get('edit'), choose: q.get('choose') ?? undefined, t: q.get('t') ?? undefined, cue: q.get('cue') ?? undefined, fire: q.get('fire') ?? undefined, theme };
    if (film && tail === undefined && id === film.plan.scene) return send(res, 200, HTML, filmPage(film, id));
    if (tail === undefined) return answerWith(res, await scenePage(id, { ...given, path: url.pathname, search: q }));
    if (tail === 'inspector') return answerWith(res, await inspectorPage(id, given));
    if (tail === 'change') return answerWith(res, await changePage(id, { ...Object.fromEntries(q), ...(theme ? { theme } : {}) }));
    return send(res, 404, TEXT, 'not found');
  }
  // This design's clips, by digest; the scene layer's clips, artwork and solid models, by digest, through its own modules.
  if (p.startsWith(`${BASE}sound/`)) {
    const [, digest] = /^([a-f0-9]{64})\.wav$/.exec(p.slice(`${BASE}sound/`.length)) ?? [];
    return digest ? sendRetained(req, res, TYPES['.wav'], soundBytes(digest)) : send(res, 404, TEXT, 'not found');
  }
  if (p.startsWith(`${LAYER}sound/`)) {
    const [, digest] = /^([a-f0-9]{64})\.wav$/.exec(p.slice(`${LAYER}sound/`.length)) ?? [];
    const clip = digest && Object.values(loadSound().clips).find((c) => c.sha256 === digest);
    return clip ? sendRetained(req, res, TYPES['.wav'], layerSoundBytes(clip)) : send(res, 404, TEXT, 'not found');
  }
  if (p.startsWith(`${LAYER}artwork/`)) {
    const [, digest] = /^([a-f0-9]{64})\.png$/.exec(p.slice(`${LAYER}artwork/`.length)) ?? [];
    if (!digest || !Object.values(loadArtwork().assets).some((a) => a.sha256 === digest)) return send(res, 404, TEXT, 'not found');
    return sendRetained(req, res, TYPES['.png'], artworkBytes(digest));
  }
  const settings = JSON.parse(fs.readFileSync(path.join(SCENE_LAYER, 'data/layer.json'), 'utf8'));
  const solid = settings.solid;
  if (solid && p.startsWith(solid.models.path)) {
    const [, digest] = /^([a-f0-9]{64})\.glb$/.exec(p.slice(solid.models.path.length)) ?? [];
    return digest ? sendRetained(req, res, TYPES['.glb'], modelBytes(solid, digest)) : send(res, 404, TEXT, 'not found');
  }
  for (const s of STATIC(settings.voice?.dir ?? 'voice')) {
    if (!p.startsWith(s.prefix)) continue;
    const rel = p.slice(s.prefix.length), file = path.resolve(s.dir, rel);
    if ((s.only && !s.only.includes(rel)) || (s.ext && path.extname(file) !== s.ext) || !file.startsWith(s.dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) break;
    return sendFile(req, res, file);
  }
  return send(res, 404, TEXT, 'not found');
}

/** A server on this machine, on a port (0: any free one). @param {number} port @param {{ L: any, plan: any } | null} [film] @returns {Promise<{url: string, close: () => Promise<void>}>} */
export function start(port, film = null) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      answer(req, res, film).catch((e) => { console.error(e); if (!res.headersSent) send(res, 500, TEXT, String(/** @type {any} */ (e)?.stack ?? e)); else res.end(); });
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${address.port}${BASE}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4190);
  console.log(`Scene cues: ${s.url} (Ctrl+C stops it)`);
  console.log(`  ${s.url}effects`);
}

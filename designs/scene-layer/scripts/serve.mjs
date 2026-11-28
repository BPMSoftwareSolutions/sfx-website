// @ts-check
/**
 * Serves the scene layer's design on this machine only (127.0.0.1): the review page, and any scene's page, built when asked for (scripts/pages.mjs) from
 * the scene's data and the object types where they live, held to every check first (scripts/layer.mjs). Nothing is written for a scene: a scene is its
 * data, and a new one is a new data/scenes/<id>.json, seen on the next request. A scene that breaks a check is answered with what was found, not drawn.
 * The files it serves as they are: the app's public folder, the layer's runtime, its time and its stylesheet, and the clips its lines are spoken in
 * (scripts/voice.mjs); nothing else. Ctrl+C stops it.
 * Nothing needs a restart: the data, the runtime and the stylesheet are read on every request, the contracts again whenever one changes on disk
 * (layer.mjs), and under --watch Node restarts the server itself when the layer's own code changes (this file, layer.mjs, pages.mjs, timeline.js).
 *
 *   node --watch designs/scene-layer/scripts/serve.mjs [--port <port>]  then open the address it prints
 *
 *   import { start } from './serve.mjs';                                 a server on a port of its own (0: any free one), as look.mjs uses it
 *   const s = await start(0); s.url; await s.close();
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, artworkBytes, loadArtwork, loadLayer, loadSound, problems, soundBytes } from './layer.mjs';
import { ARTWORK_PATH, BASE, FIGURES_PATH, SOUND_PATH, collectionOf, figuresOf, pageOf, refusedOf, reviewOf } from './pages.mjs';
import { modelBytes } from './solids.mjs';
import { galleryId, galleryOf, kindsOf } from './gallery.mjs';

/** @type {Record<string, string>} */
const TYPES = { '.glb': 'model/gltf-binary', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.wav': 'audio/wav' };
/** The files served as they are: the app's public folder, the layer's runtime and its time, its stylesheet, and the spoken clips (only the clips, never
 * their list), from the folder the layer's data names. */
/** @param {string} voice */
const STATIC = (voice) => {
  return [
    { prefix: '/public/', dir: path.join(ROOT, 'public'), only: null, ext: null },
    { prefix: `${BASE}scripts/`, dir: path.join(DESIGN, 'scripts'), only: ['scene.js', 'timeline.js', 'solid-engine.js'], ext: null },
    { prefix: `${BASE}styles/`, dir: path.join(DESIGN, 'styles'), only: null, ext: null },
    { prefix: `${BASE}${voice}/`, dir: path.join(DESIGN, voice), only: null, ext: '.wav' },
  ];
};
const HTML = 'text/html; charset=utf-8';

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
/** @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} type @param {Buffer | null} bytes */
const sendRetained = (req, res, type, bytes) => {
  if (!bytes) return send(res, 422, 'text/plain; charset=utf-8', 'retained media failed its integrity check');
  res.writeHead(200, { 'content-type': type, 'content-length': bytes.length, 'cache-control': 'public, max-age=31536000, immutable' });
  return res.end(req.method === 'HEAD' ? undefined : bytes);
};
/** A file as it is: whole, or the bytes a Range asks for, as a player asks when it starts a clip partway in.
 * @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} file */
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

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res, productionScene) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain; charset=utf-8', 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, 'text/plain; charset=utf-8', 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p === BASE) return send(res, 200, HTML, reviewOf(loadLayer()));
  if (p.startsWith(`${BASE}collections/`)) {
    const id = p.slice(`${BASE}collections/`.length), L = loadLayer();
    const collection = L.collections.find((/** @type {any} */ c) => c.id === id);
    return collection ? send(res, 200, HTML, collectionOf(L, collection)) : send(res, 404, 'text/plain; charset=utf-8', 'no such collection');
  }
  if (p.startsWith(ARTWORK_PATH)) {
    const [, digest] = /^([a-f0-9]{64})\.png$/.exec(p.slice(ARTWORK_PATH.length)) ?? [];
    if (!digest || !Object.values(loadArtwork().assets).some((a) => a.sha256 === digest)) return send(res, 404, 'text/plain; charset=utf-8', 'not found');
    return sendRetained(req, res, TYPES['.png'], artworkBytes(digest));
  }
  if (p.startsWith(SOUND_PATH)) {
    const [, digest] = /^([a-f0-9]{64})\.wav$/.exec(p.slice(SOUND_PATH.length)) ?? [];
    const clip = digest && Object.values(loadSound().clips).find((a) => a.sha256 === digest);
    if (!clip) return send(res, 404, 'text/plain; charset=utf-8', 'not found');
    return sendRetained(req, res, TYPES['.wav'], soundBytes(clip));
  }
  // A solid's model, by digest, as the Craft suite retains it (data/layer.json solid.models): only a model its catalog lists, only bytes that are
  // binary glTF and what their digest says.
  // Static assets need the live path settings only. Standing every scene model here repeats the page build for each mesh, font and script.
  const settings = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/layer.json'), 'utf8'));
  const solid = settings.solid;
  if (solid && p.startsWith(solid.models.path)) {
    const [, digest] = /^([a-f0-9]{64})\.glb$/.exec(p.slice(solid.models.path.length)) ?? [];
    return digest ? sendRetained(req, res, TYPES['.glb'], modelBytes(solid, digest)) : send(res, 404, 'text/plain; charset=utf-8', 'not found');
  }
  if (p === FIGURES_PATH) return send(res, 200, HTML, figuresOf(loadLayer()));
  if (p.startsWith(`${BASE}scenes/`)) {
    const id = p.slice(`${BASE}scenes/`.length), L = loadLayer();
    if (productionScene?.id === id) L.scenes[id] = productionScene;
    // A kind's gallery of figures is a scene built when it is asked for (scripts/gallery.mjs), held to every check a scene is.
    const gallery = kindsOf(L).find((k) => galleryId(k.kit) === id);
    if (gallery && !Object.hasOwn(L.scenes, id)) L.scenes[id] = galleryOf(L, gallery.kit);
    if (!Object.hasOwn(L.scenes, id)) return send(res, 404, 'text/plain; charset=utf-8', `no scene ${id}`);
    const found = problems(L, id);
    return found.length ? send(res, 422, HTML, refusedOf(L, id, found)) : send(res, 200, HTML, pageOf(L, id));
  }
  for (const s of STATIC(settings.voice?.dir ?? 'voice')) {
    if (!p.startsWith(s.prefix)) continue;
    const rel = p.slice(s.prefix.length), file = path.resolve(s.dir, rel);
    if ((s.only && !s.only.includes(rel)) || (s.ext && path.extname(file) !== s.ext) || !file.startsWith(s.dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) break;
    return sendFile(req, res, file);
  }
  return send(res, 404, 'text/plain; charset=utf-8', 'not found');
}

/** A server on this machine, on a port (0: any free one). @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>} */
export function start(port, productionScene = null) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => answer(req, res, productionScene));
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${address.port}${BASE}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4180);
  console.log(`The scene layer: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(loadLayer().scenes)) console.log(`  ${s.url}scenes/${id}`);
}

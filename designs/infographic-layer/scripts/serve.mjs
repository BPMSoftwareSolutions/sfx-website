// @ts-check
/**
 * Serves the infographic layer's design on this machine only (127.0.0.1): the review page, and any infographic's or sheet's page, built when asked for
 * (scripts/pages.mjs) from its data and what it names where it lives, held to every check first (scripts/layer.mjs, scripts/sheet.mjs). Nothing is written for an
 * infographic: it is its data, and a new one is a new data/infographics/<id>.json, seen on the next request. One that breaks a check is answered with
 * what was found, not drawn. Its page holds both its views: its Spatial view is the same infographic stood up as a scene of the scene layer
 * (scripts/spatial.mjs), held to the scene layer's own checks and drawn by the scene layer's own runtime, in the same figure. It serves as they are: the app's public folder, the layer's runtime and
 * stylesheet, the scene layer's clock, runtime and stylesheet (for the Spatial view), and retained artwork and sound only by a digest that checks.
 * Nothing needs a restart: data, the runtime and the stylesheet are read on every request, the contracts again when one changes, and --watch restarts
 * the server when the layer's own code changes. Ctrl+C stops it.
 *
 *   node --watch designs/infographic-layer/scripts/serve.mjs [--port <port>]   then open the address it prints
 *
 *   import { start } from './serve.mjs';          a server on a port of its own (0: any free one), as look.mjs uses it
 *   const s = await start(0); s.url; await s.close();
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, BASE, ARTWORK_PATH, loadLayer, problems, themeOf, expand } from './layer.mjs';
import { drawingOf } from './relief.mjs';
import { pageOf, standing, sheetPageOf, flowPageOf, studioOf, refusedOf, reviewOf, galleryOf, stillOf, sheetStillOf, todayOf } from './pages.mjs';
import { sheetProblems } from './sheet.mjs';
import { withLayouts } from './layouts.mjs';
import { modelBytes } from '../../scene-layer/scripts/solids.mjs';

/** @type {Record<string, string>} */
const TYPES = { '.glb': 'model/gltf-binary', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png', '.ico': 'image/x-icon', '.wav': 'audio/wav' };
const SCENE = path.join(ROOT, 'designs/scene-layer');
/** The files served as they are: the app's public folder; the layer's runtime and stylesheet; the scene layer's clock, runtime and stylesheet. */
const STATIC = [
  { prefix: '/public/', dir: path.join(ROOT, 'public'), only: null },
  { prefix: `${BASE}scripts/`, dir: path.join(DESIGN, 'scripts'), only: ['play.js', 'relief-pick.js'] },
  { prefix: `${BASE}styles/`, dir: path.join(DESIGN, 'styles'), only: ['infographic.css'] },
  { prefix: `${BASE}fonts/`, dir: path.join(DESIGN, 'fonts'), only: null },
  { prefix: '/designs/scene-layer/scripts/', dir: path.join(SCENE, 'scripts'), only: ['timeline.js', 'scene.js', 'solid-engine.js'] },
  { prefix: '/designs/scene-layer/styles/', dir: path.join(SCENE, 'styles'), only: ['scene.css'] },
];
const HTML = 'text/html; charset=utf-8', TEXT = 'text/plain; charset=utf-8';

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body @param {Record<string, string>} [more] */
const send = (res, status, type, body, more = {}) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...more }); res.end(body); };
/**
 * The theme a request is drawn in: the one its address asks for (?theme=, which the answer remembers in a cookie for every page after), else the one
 * remembered, else, until the viewer picks, the theme its own look is drawn for (a ledger page opens on its paper), else the layer's default.
 * @param {any} L @param {URL} url @param {http.IncomingMessage} req @param {string} [look] the look the page is drawn in
 */
const themeFor = (L, url, req, look) => {
  const asked = url.searchParams.get('theme'), kept = /(?:^|;\s*)ig-theme=([a-z]+)/.exec(req.headers.cookie ?? '')?.[1];
  const theme = themeOf(L, asked ?? kept ?? (look ? L.looks[look]?.theme ?? 'dark' : undefined));
  return { theme, remember: asked === theme ? { 'set-cookie': `ig-theme=${theme}; Path=/; SameSite=Lax; Max-Age=31536000` } : {} };
};
/** Retained bytes, only when they are what their digest says (and, for a PNG or a WAV, what their first bytes say). @param {string} file @param {string} digest */
const retained = (file, digest) => {
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  const png = file.endsWith('.png') && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', wav = file.endsWith('.wav') && bytes.subarray(0, 4).toString() === 'RIFF';
  return (png || wav) && createHash('sha256').update(bytes).digest('hex') === digest ? bytes : null;
};
/** @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} type @param {Buffer | null} bytes */
const sendRetained = (req, res, type, bytes) => {
  if (!bytes) return send(res, 422, TEXT, 'retained media failed its integrity check');
  res.writeHead(200, { 'content-type': type, 'content-length': bytes.length, 'cache-control': 'public, max-age=31536000, immutable' });
  return res.end(req.method === 'HEAD' ? undefined : bytes);
};
/** A file as it is: whole, or the bytes a Range asks for. @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} file */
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
async function answer(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, TEXT, 'GET only');
  let url;
  try { url = new URL(req.url ?? '/', 'http://127.0.0.1'); } catch { return send(res, 400, TEXT, 'bad address'); }
  const p = decodeURIComponent(url.pathname);
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p === BASE) { const L = loadLayer(), { theme, remember } = themeFor(L, url, req); return send(res, 200, HTML, reviewOf(L, { theme }), remember); }
  // An infographic's page (both its views), and its drawing at rest (and today's, from the studio's renderer) as images.
  for (const [prefix, kind] of [[`${BASE}infographics/`, 'page'], [`${BASE}stills/`, 'still'], [`${BASE}today/`, 'today']]) {
    if (!p.startsWith(prefix)) continue;
    const L = loadLayer(), id = p.slice(prefix.length).replace(/\.svg$/, ''), { theme, remember } = themeFor(L, url, req, L.infographics[id]?.look);
    if (!Object.hasOwn(L.infographics, id)) return send(res, 404, TEXT, `no infographic ${id}`);
    const found = problems(L, id);
    if (kind === 'page') return found.length ? send(res, 422, HTML, refusedOf(L, id, found, undefined, theme), remember) : send(res, 200, HTML, pageOf(L, id, { trace: url.searchParams.get('trace') ?? undefined, stand: url.searchParams.get('stand') ?? undefined, theme, together: ({ all: true, one: false })[url.searchParams.get('flows') ?? ''], embed: url.searchParams.has('embed') }), remember);
    if (found.length) return send(res, 422, TEXT, found.join('\n'));
    if (kind === 'still') return send(res, 200, TYPES['.svg'], stillOf(L, id, { theme }));
    const today = todayOf(L, id);
    return today ? send(res, 200, TYPES['.svg'], today) : send(res, 404, TEXT, `${id} reads no diagram`);
  }
  // An infographic's drawing in relief: each piece of its Flat drawing alone, as its Spatial view stands it (scripts/relief.mjs), after every check.
  if (p.startsWith(`${BASE}reliefs/`) && p.endsWith('.json')) {
    const L = loadLayer(), id = p.slice(`${BASE}reliefs/`.length, -'.json'.length), { theme } = themeFor(L, url, req, L.infographics[id]?.look);
    if (!Object.hasOwn(L.infographics, id)) return send(res, 404, TEXT, `no infographic ${id}`);
    const found = problems(L, id);
    if (found.length) return send(res, 422, TEXT, found.join('\n'));
    return send(res, 200, 'application/json; charset=utf-8', JSON.stringify(drawingOf(L, standing(L, expand(L, id, { theme }), url.searchParams.get('stand') ?? undefined))));
  }
  // A sheet's page (both its views) and its drawing at rest as an image, after every check its panels and it are held to.
  if (p.startsWith(`${BASE}sheets/`)) {
    const L = loadLayer(), rest = p.slice(`${BASE}sheets/`.length), still = rest.endsWith('.svg'), id = rest.replace(/\.svg$/, ''), { theme, remember } = themeFor(L, url, req, L.sheets[id]?.look);
    if (!Object.hasOwn(L.sheets, id)) return send(res, 404, TEXT, `no sheet ${id}`);
    const found = sheetProblems(L, id);
    if (still) return found.length ? send(res, 422, TEXT, found.join('\n')) : send(res, 200, TYPES['.svg'], sheetStillOf(L, id, { theme }));
    return found.length ? send(res, 422, HTML, refusedOf(L, id, found, undefined, theme), remember) : send(res, 200, HTML, sheetPageOf(L, id, { theme, embed: url.searchParams.has('embed') }), remember);
  }
  // A Reveal flow in one of its layouts (?layout=, ?embed for its figure alone, as the Learning Studio holds it), and the Learning Studio's Reveal
  // flows with their Layout drop-downs; each layout held to every check first.
  if (p === `${BASE}studio`) { const L = withLayouts(loadLayer()), { theme, remember } = themeFor(L, url, req); return send(res, 200, HTML, studioOf(L, { theme }), remember); }
  if (p.startsWith(`${BASE}flows/`)) {
    const L = withLayouts(loadLayer()), diagram = p.slice(`${BASE}flows/`.length), list = L.flowLayouts.get(diagram);
    if (!list) return send(res, 404, TEXT, `no Reveal flow ${diagram} offers layouts`);
    const y = list.find((x) => x.layout === url.searchParams.get('layout')) ?? list.find((x) => x.layout === L.layer.layouts.default) ?? list[0];
    const doc = y.kind === 'sheet' ? L.sheets[y.id] : L.infographics[y.id], { theme, remember } = themeFor(L, url, req, doc.look);
    const found = y.kind === 'sheet' ? sheetProblems(L, y.id) : problems(L, y.id);
    if (found.length) return send(res, 422, HTML, refusedOf(L, y.id, found, undefined, theme), remember);
    return send(res, 200, HTML, flowPageOf(L, diagram, y.layout, { trace: url.searchParams.get('trace') ?? undefined, theme, embed: url.searchParams.has('embed') }), remember);
  }
  // A recipe set's own page (data/layer.json photocraft sets, its gallery): every piece of its catalog, built when asked for.
  if (/^[a-z][a-z0-9-]*$/.test(p.slice(BASE.length)) && p.startsWith(BASE)) {
    const L = loadLayer(), gallery = p.slice(BASE.length);
    if ((L.layer.photocraft.sets ?? []).some((/** @type {any} */ s) => s.gallery === gallery)) { const { theme, remember } = themeFor(L, url, req); return send(res, 200, HTML, galleryOf(L, gallery, { theme }), remember); }
  }
  // Retained artwork, by digest, from this layer's catalog and the scene layer's: only an asset a catalog lists, only bytes that are what it says.
  for (const [prefix, ext] of [[ARTWORK_PATH, '.png'], ['/designs/scene-layer/artwork/', '.png'], ['/designs/scene-layer/sound/', '.wav']]) {
    if (!p.startsWith(prefix)) continue;
    const name = p.slice(prefix.length), [, digest] = new RegExp(`^([a-f0-9]{64})\\${ext}$`).exec(name) ?? [];
    if (!digest) return send(res, 404, TEXT, 'not found');
    if (ext === '.png') {
      const asset = Object.values(loadLayer().artwork).find((a) => a.sha256 === digest);
      if (!asset) return send(res, 404, TEXT, 'not found');
      return sendRetained(req, res, TYPES[ext], retained(path.join(asset.dir, `${digest}.png`), digest));
    }
    const clips = JSON.parse(fs.readFileSync(path.join(SCENE, 'data/sound.json'), 'utf8')).clips;
    if (!Object.values(clips).some((/** @type {any} */ c) => c.sha256 === digest)) return send(res, 404, TEXT, 'not found');
    return sendRetained(req, res, TYPES[ext], retained(path.join(SCENE, 'data/sound', `${digest}.wav`), digest));
  }
  // A solid's model, by digest, as the Craft suite retains it (the scene layer's data/layer.json solid.models): only a model its catalog lists, only
  // bytes that are binary glTF and what their digest says.
  const solid = JSON.parse(fs.readFileSync(path.join(SCENE, 'data/layer.json'), 'utf8')).solid;
  if (solid && p.startsWith(solid.models.path)) {
    const [, digest] = /^([a-f0-9]{64})\.glb$/.exec(p.slice(solid.models.path.length)) ?? [];
    return digest ? sendRetained(req, res, TYPES['.glb'], modelBytes(solid, digest)) : send(res, 404, TEXT, 'not found');
  }
  for (const s of STATIC) {
    if (!p.startsWith(s.prefix)) continue;
    const rel = p.slice(s.prefix.length), file = path.resolve(s.dir, rel);
    if ((s.only && !s.only.includes(rel)) || !file.startsWith(s.dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) break;
    return sendFile(req, res, file);
  }
  return send(res, 404, TEXT, 'not found');
}

/** A server on this machine, on a port (0: any free one). @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>} */
export function start(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { answer(req, res).catch((e) => { console.error(e); if (!res.headersSent) send(res, 500, TEXT, String(e?.stack ?? e)); }); });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${address.port}${BASE}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4181);
  console.log(`The infographic layer: ${s.url} (Ctrl+C stops it)`);
  const L = loadLayer();
  for (const id of Object.keys(L.infographics)) console.log(`  ${s.url}infographics/${id}`);
  for (const id of Object.keys(L.sheets)) console.log(`  ${s.url}sheets/${id}`);
  console.log(`  ${s.url}studio  (the Learning Studio's Reveal flows, with a Layout)`);
}

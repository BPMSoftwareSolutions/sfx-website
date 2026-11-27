// @ts-check
/**
 * Serves the design on this machine only (127.0.0.1): the review page, and each picture's 3D main image (the scene layer's own page of the scene
 * scripts/picture.mjs makes from the picture's data), built when asked for after every check. A picture that breaks a check is answered with what was
 * found, not drawn. It serves the app's public folder, the scene layer's runtime, clock, solid engine and stylesheet, this design's stylesheet, and
 * a SolidCraft model only by a digest the Craft suite retains. Ctrl+C stops it.
 *
 *   node designs/main-image-3d/scripts/serve.mjs [--port <port>]    default 4192
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, pictures, layerWith } from './picture.mjs';
import { pageOf } from '../../scene-layer/scripts/pages.mjs';
import { modelBytes, modelOf } from '../../scene-layer/scripts/solids.mjs';

const ROOT = path.resolve(DESIGN, '../..'), SCENE = path.join(ROOT, 'designs/scene-layer'), BASE = '/designs/main-image-3d/';
const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const STATIC = [
  { prefix: '/public/', dir: path.join(ROOT, 'public'), only: null },
  { prefix: '/designs/scene-layer/scripts/', dir: path.join(SCENE, 'scripts'), only: ['scene.js', 'timeline.js', 'solid-engine.js'] },
  { prefix: '/designs/scene-layer/styles/', dir: path.join(SCENE, 'styles'), only: ['scene.css'] },
  { prefix: `${BASE}styles/`, dir: path.join(DESIGN, 'styles'), only: ['review.css'] },
];
const HTML = 'text/html; charset=utf-8', TEXT = 'text/plain; charset=utf-8';
const esc = (/** @type {any} */ s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
const send = (/** @type {http.ServerResponse} */ res, /** @type {number} */ status, /** @type {string} */ type, /** @type {string | Buffer} */ body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
const page = (/** @type {string} */ title, /** @type {string} */ body) => `<!doctype html>
<!-- built by designs/main-image-3d/scripts/serve.mjs when asked for; a design never ships -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/public/css/site.css">
<link rel="stylesheet" href="${BASE}styles/review.css">
</head>
<body class="mi-page">
<main class="mi-main">
${body}
</main>
</body>
</html>
`;

/** The review page: what the experiment is, and each picture with its beats, its model and what moves, linked to its 3D main image and its card. */
function reviewOf() {
  // Pictures that hold every check first, then those still being made.
  const made = Object.values(pictures()).map((P) => ({ P, r: layerWith(P.id) })).sort((x, y) => x.r.found.length - y.r.found.length);
  const cards = made.map(({ P, r }) => {
    const type = r.L.catalog[P.object.id];
    const solids = [...new Set([...type.parts, ...type.rig.joints.flatMap((/** @type {any} */ j) => j.parts)].filter((/** @type {any} */ p) => p.mesh === 'solid').map((/** @type {any} */ p) => p.solid))];
    const models = solids.map((s) => { const m = /** @type {any} */ (modelOf(r.L.layer.solid, s)); return m.found ? `<li>${esc(s)}: ${esc(m.found.join('; '))}</li>` : `<li><code>${esc(s)}</code>: ${m.bodies.size} bodies, ${Math.round(m.bytes / 1024)} KB, digest <code>${esc(m.sha256.slice(0, 12))}</code></li>`; }).join('');
    const moves = type.rig.joints.map((/** @type {any} */ j) => `<li>${esc(j.label)} <span class="mi-quiet">(${esc(j.type === 'revolute' ? 'turns' : 'slides')})</span></li>`).join('');
    const beats = r.beats.map((b) => `<tr><td>${esc(b.words)}</td><td>${b.start.toFixed(2)} s</td><td>${b.seconds.toFixed(2)} s</td></tr>`).join('');
    return `  <section class="mi-card">
    <h2>${esc(P.title)}</h2>
    <p>${esc(P.about)}</p>
    <p class="mi-links"><a class="wb-btn wb-btn-primary" href="${BASE}pictures/${encodeURIComponent(P.id)}">Open the 3D main image</a> <a class="wb-btn wb-btn-ghost" href="http://127.0.0.1:4181/designs/infographic-layer/infographics/${encodeURIComponent(P.card)}">The card in 2D</a></p>
    ${r.found.length ? `<p class="mi-found">${r.found.length} found:</p><ul>${r.found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    <div class="mi-cols">
      <div><h3>The beats, from the card's flow</h3><table><thead><tr><th>Step</th><th>Starts</th><th>Lasts</th></tr></thead><tbody>${beats}</tbody></table><p class="mi-quiet">Its run: ${r.run.seconds} s from ${r.run.start} s, ${r.run.keys} keys.</p></div>
      <div><h3>What moves</h3><ul>${moves}</ul><h3>Made in SolidCraft</h3><ul>${models}</ul></div>
    </div>
  </section>`;
  }).join('\n');
  return page('A card’s main image in 3D', `  <header class="mi-head">
    <p class="mi-badge">Design · never ships</p>
    <h1>A card’s main image in 3D</h1>
    <p>A KPI card’s main image stood up as real solids modelled in SolidCraft, lit by the Spatial engine’s solid light (soft shadows, physical finishes, glass), acting out the same steps as the card’s How it’s Measured, beat for beat, on the card’s own clock. Each step’s words are the caption of its beat.</p>
  </header>
${cards}`);
}

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, TEXT, 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, TEXT, 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p === BASE) return send(res, 200, HTML, reviewOf());
  if (p.startsWith(`${BASE}pictures/`)) {
    const id = p.slice(`${BASE}pictures/`.length);
    if (!pictures()[id]) return send(res, 404, TEXT, `no picture ${id}`);
    const r = layerWith(id);
    if (r.found.length) return send(res, 422, HTML, page(id, `<h1>${esc(id)}</h1><p>${r.found.length} found:</p><ul>${r.found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`));
    return send(res, 200, HTML, pageOf(r.L, r.sceneId));
  }
  const solid = JSON.parse(fs.readFileSync(path.join(SCENE, 'data/layer.json'), 'utf8')).solid;
  if (solid && p.startsWith(solid.models.path)) {
    const [, digest] = /^([a-f0-9]{64})\.glb$/.exec(p.slice(solid.models.path.length)) ?? [];
    const bytes = digest ? modelBytes(solid, digest) : null;
    return bytes ? send(res, 200, TYPES['.glb'], bytes) : send(res, 404, TEXT, 'not found');
  }
  for (const s of STATIC) {
    if (!p.startsWith(s.prefix)) continue;
    const rel = p.slice(s.prefix.length), file = path.resolve(s.dir, rel);
    if ((s.only && !s.only.includes(rel)) || !file.startsWith(s.dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) break;
    return send(res, 200, TYPES[/** @type {keyof TYPES} */ (path.extname(file))] ?? 'application/octet-stream', fs.readFileSync(file));
  }
  return send(res, 404, TEXT, 'not found');
}

/** A server on this machine, on a port (0: any free one). @param {number} port @returns {Promise<{url: string, close: () => Promise<void>}>} */
export function start(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { try { answer(req, res); } catch (e) { console.error(e); if (!res.headersSent) send(res, 500, TEXT, String(/** @type {any} */ (e)?.stack ?? e)); } });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${address.port}${BASE}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }) });
    });
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4192);
  console.log(`A card's main image in 3D: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(pictures())) console.log(`  ${s.url}pictures/${id}`);
}

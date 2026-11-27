// @ts-check
/**
 * Serves the design on this machine only (127.0.0.1): the review page, each inventory's scene (every icon object it needs, standing on the studio
 * floor) and each object's own scene, the scene layer's own pages (pageOf) of scenes scripts/inventory.mjs builds when asked for, after every check.
 * A scene that breaks a check is answered with what was found, not drawn. It serves the app's public folder, the scene layer's runtime, clock, solid
 * engine and stylesheet, this design's stylesheet, and a SolidCraft model only by a digest the Craft suite retains. Ctrl+C stops it.
 *
 *   node designs/icon-3d/scripts/serve.mjs [--port <port>]    default 4193
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './icon.mjs';
import { inventories, layerWith } from './inventory.mjs';
import { styleOf, toneOf } from './solidify.mjs';
import { iconOf, svgOf } from './icon.mjs';
import { pageOf } from '../../scene-layer/scripts/pages.mjs';
import { modelBytes } from '../../scene-layer/scripts/solids.mjs';

const SCENE = path.join(ROOT, 'designs/scene-layer'), BASE = '/designs/icon-3d/';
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
<!-- built by designs/icon-3d/scripts/serve.mjs when asked for; a design never ships -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/public/css/site.css">
<link rel="stylesheet" href="${BASE}styles/review.css">
</head>
<body class="i3-page">
<main class="i3-main">
${body}
</main>
</body>
</html>
`;

/** The review page: how an icon becomes an object, and each inventory with every item's icon in 2D beside what its 3D object is made of. */
function reviewOf() {
  const S = styleOf();
  const sections = Object.values(inventories()).map((inv) => {
    const r = layerWith(inv.id);
    const tiles = r.items.map((i) => {
      const icon = iconOf(i.icon, S.trace.step), T = toneOf(S, i.tone), type = r.L.catalog[i.type];
      const acts = (type?.rig?.joints ?? []).filter((/** @type {any} */ j) => j.id.startsWith('act-')).map((/** @type {any} */ j) => j.label);
      const model = i.model ? `${i.model.bodies.size} bodies · ${Math.round(i.model.bytes / 1024)} KB` : 'not made yet';
      return `      <li class="i3-tile">
        <a class="i3-open" href="${BASE}objects/${encodeURIComponent(inv.id)}/${encodeURIComponent(i.id)}" aria-label="${esc(i.label)} in 3D">
          <span class="i3-icon" style="--i3-halo: ${esc(T.panel)}">${svgOf(icon, T.strokes)}</span>
          <span class="i3-name">${esc(i.label)}</span>
        </a>
        <span class="i3-quiet"><code>${esc(i.icon)}</code> · ${esc(i.tone)}</span>
        <span class="i3-quiet">${esc(model)}${acts.length ? ` · ${esc(acts.join('; '))}` : ''}</span>
      </li>`;
    }).join('\n');
    return `  <section class="i3-card">
    <h2>${esc(inv.title)}</h2>
    <p>${esc(inv.about)}</p>
    <p class="i3-links"><a class="wb-btn wb-btn-primary" href="${BASE}inventories/${encodeURIComponent(inv.id)}">Open all ${r.items.length} in 3D</a>${inv.from ? ` <a class="wb-btn wb-btn-ghost" href="http://127.0.0.1:4181/designs/infographic-layer/infographics/${encodeURIComponent(inv.from.infographic)}">The infographic in 2D</a>` : ''}</p>
    ${r.found.length ? `<p class="i3-found">${r.found.length} found:</p><ul>${r.found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    <ul class="i3-grid">
${tiles}
    </ul>
  </section>`;
  }).join('\n');
  return page('Icons in 3D', `  <header class="i3-head">
    <p class="i3-badge">Design · never ships</p>
    <h1>Icons in 3D</h1>
    <p>Any icon we draw in 2D, stood up as a real 3D object with no hand modelling. Each stroke is raised as a wall with bevelled edges. Whatever the strokes enclose is filled as a panel (a store’s wall, a document’s page, a clock’s face). It stands on a plinth in its card’s colours, made in SolidCraft and lit by the Spatial engine. Every object turns to show its depth and acts out its parts: each shape steps forward in the order it is drawn, and hands, arrows and globes turn.</p>
    <ol class="i3-steps">
      <li><strong>Name the icon.</strong> A glyph of a look (<code>glyph:stack-poster/database</code>) or a vector artwork (<code>art:situation-icon-stores</code>), read where the 2D view reads it.</li>
      <li><strong>Trace its outlines.</strong> Every point within half a stroke’s width of its line, so caps and joins come out round, as the icon draws them.</li>
      <li><strong>Make it in SolidCraft.</strong> A recipe of the app’s own commands, made by the Craft suite’s one runner and kept by its digest.</li>
      <li><strong>Stand it in a scene.</strong> An object type in the scene layer’s one part and rig grammar, held to every check a scene is.</li>
    </ol>
  </header>
${sections}`);
}

/** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
function answer(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, TEXT, 'GET only');
  let p;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname); } catch { return send(res, 400, TEXT, 'bad address'); }
  if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (p === BASE) return send(res, 200, HTML, reviewOf());
  const m = /^\/designs\/icon-3d\/(?:inventories\/([a-z0-9-]+)|objects\/([a-z0-9-]+)\/([a-z0-9-]+))$/.exec(p);
  if (m) {
    const invId = m[1] ?? m[2], item = m[3];
    if (!inventories()[invId]) return send(res, 404, TEXT, `no inventory ${invId}`);
    let r;
    try { r = layerWith(invId, item); } catch (e) { return send(res, 404, TEXT, String(/** @type {any} */ (e).message)); }
    if (r.found.length) return send(res, 422, HTML, page(invId, `<h1>${esc(r.sceneId)}</h1><p>${r.found.length} found:</p><ul>${r.found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`));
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
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4193);
  console.log(`Icons in 3D: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(inventories())) console.log(`  ${s.url}inventories/${id}`);
}

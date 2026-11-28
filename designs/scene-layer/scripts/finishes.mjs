// @ts-check
/**
 * The grains a part's finish lays on its surface (DRAFT, the solid layer): tileable maps made from seeded noise, the way the orbital hardware's castings
 * were made (directional machining for brushed metal: noise blurred far along one way and barely across it). Each grain is two PNGs, kept once by
 * digest in data/artwork and named in the scene layer's artwork catalog (data/artwork.json): its normal map (tangent space, red across, green along,
 * blue out) and its finish map (glTF's packed channels: green a share of its finish's roughness, blue a share of its metal). data/layer.json
 * solid.finishes names a grain by these two assets, and every finish that uses it lays it at its own scale; the grains are drawn once here and nowhere
 * else, so a new finish is data. The same seed gives the same bytes.
 *
 *   node designs/scene-layer/scripts/finishes.mjs            make every grain's maps and retain them (data/artwork, data/artwork.json)
 *   node designs/scene-layer/scripts/finishes.mjs --check    make them again and compare with what is retained, writing nothing
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(DESIGN, 'data/artwork.json'), DIR = path.join(DESIGN, 'data/artwork');
const PRODUCER = 'scripts/finishes.mjs';

/**
 * Each grain: its tile's side in pixels, its seed, its blur across and along (pixels: a long blur along makes lines), how strongly its relief tilts the
 * surface, and its roughness as a share of the finish's (around a middle, by as much as its relief moves it).
 * @type {Record<string, { about: string, size: number, seed: number, blur: [number, number], strength: number, rough: [number, number], fine?: [number, number] }>}
 */
const GRAINS = {
  brushed: { about: 'directional machining, fine lines running one way, as on brushed or machined aluminium', size: 128, seed: 413, blur: [0.45, 6], strength: 0.16, rough: [0.86, 0.12] },
  cast: { about: 'a fine even speckle, as on bead-blasted or cast alloy', size: 128, seed: 414, blur: [1.1, 1.1], strength: 0.45, rough: [0.9, 0.08] },
  paint: { about: 'a soft orange peel under a fine tooth, as on enamel or powder coat', size: 256, seed: 415, blur: [5, 5], strength: 3.2, rough: [0.94, 0.05], fine: [0.7, 0.05] },
  rubber: { about: 'a tight matte tooth, as on a moulded gasket or rubber', size: 128, seed: 416, blur: [0.8, 0.8], strength: 0.15, rough: [0.97, 0.04] },
  timber: { about: 'coarse fibres running one way with open checks between them, as on rough-sawn crate timber', size: 256, seed: 417, blur: [1.3, 24], strength: 1.4, rough: [0.9, 0.07], fine: [0.6, 0.04] },
};

/** A seeded generator (mulberry32) and normal samples from it (Box-Muller). @param {number} seed */
const gaussian = (seed) => {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
};
/** A square field blurred along one axis, wrapping round (a tile), its kernel cut at four deviations. @param {Float64Array} f @param {number} n @param {number} sigma @param {boolean} rows */
const blur = (f, n, sigma, rows) => {
  const r = Math.max(1, Math.ceil(sigma * 4)), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), sum = k.reduce((s, v) => s + v, 0);
  const out = new Float64Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * (rows ? f[((y + i + n) % n) * n + x] : f[y * n + ((x + i + n) % n)]);
    out[y * n + x] = v / sum;
  }
  return out;
};
/** Noise blurred across (y) and along (x). @param {number} n @param {number} seed @param {[number, number]} b */
const relief = (n, seed, b) => { const g = gaussian(seed), f = Float64Array.from({ length: n * n }, g); return blur(blur(f, n, b[0], true), n, b[1], false); };

/** An RGB PNG, written the same way every time. @param {number} w @param {number} h @param {Uint8Array} rgb */
const png = (w, h, rgb) => {
  const chunk = (/** @type {string} */ type, /** @type {Buffer} */ data) => {
    const t = Buffer.from(type, 'ascii'), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(Buffer.concat([t, data])));
    return Buffer.concat([len, t, data, crc]);
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};
const byte = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/** A grain's two maps. @param {typeof GRAINS[string]} G */
const maps = (G) => {
  const n = G.size, h = relief(n, G.seed, G.blur), fine = G.fine ? relief(n, G.seed + 1000, [G.fine[0], G.fine[0]]) : null;
  const normal = new Uint8Array(n * n * 3), finish = new Uint8Array(n * n * 3);
  const at = (/** @type {number} */ x, /** @type {number} */ y) => h[((y + n) % n) * n + ((x + n) % n)] + (fine ? fine[((y + n) % n) * n + ((x + n) % n)] * (G.fine?.[1] ?? 0) / G.strength : 0);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    // Wrapped central differences, so the tile's normals meet across its edges.
    const dx = (at(x + 1, y) - at(x - 1, y)) / 2, dy = (at(x, y + 1) - at(x, y - 1)) / 2;
    const v = [-dx * G.strength, -dy * G.strength, 1], l = Math.hypot(v[0], v[1], v[2]), i = (y * n + x) * 3;
    normal[i] = byte(v[0] / l * 0.5 + 0.5); normal[i + 1] = byte(v[1] / l * 0.5 + 0.5); normal[i + 2] = byte(v[2] / l * 0.5 + 0.5);
    finish[i] = 255; finish[i + 1] = byte(G.rough[0] + h[y * n + x] * G.rough[1] * 4); finish[i + 2] = 255;
  }
  return { normal: png(n, n, normal), finish: png(n, n, finish) };
};

const check = process.argv.includes('--check');
const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
let differ = 0;
for (const [id, G] of Object.entries(GRAINS)) {
  const made = maps(G);
  for (const [which, bytes] of /** @type {[string, Buffer][]} */ (Object.entries(made))) {
    const asset = `grain-${id}-${which}`, sha256 = createHash('sha256').update(bytes).digest('hex'), was = catalog.assets[asset];
    const description = which === 'normal' ? `The ${id} grain's normal map, tileable: ${G.about}.` : `The ${id} grain's finish map (green roughness, blue metal, each a share of its finish's), tileable.`;
    if (check) { const same = was?.sha256 === sha256; if (!same) differ += 1; console.log(`${asset}: ${same ? 'the same bytes' : was ? `made ${sha256}, retained ${was.sha256}` : 'not retained yet'} (${bytes.length} bytes)`); continue; }
    fs.writeFileSync(path.join(DIR, `${sha256}.png`), bytes);
    if (was && was.sha256 !== sha256 && !Object.entries(catalog.assets).some(([k, a]) => k !== asset && /** @type {any} */ (a).sha256 === was.sha256)) fs.rmSync(path.join(DIR, `${was.sha256}.png`), { force: true });
    catalog.assets[asset] = { sha256, description, producer: PRODUCER };
    console.log(`${asset}: ${sha256} (${bytes.length} bytes)`);
  }
}
if (!check) fs.writeFileSync(CATALOG, `${JSON.stringify(catalog, null, 2)}\n`);
process.exit(differ ? 1 : 0);

// @ts-check
/**
 * An ecosystem's product marks made ready for PhotoCraft (data/marks/<id>.json, contracts/marks.draft.schema.json). Each mark's vector is fetched
 * from its pinned URL and sized so its longer side is the tile's mark (PhotoCraft centres it in the tile). A single-color one that names no color
 * is drawn in its brand color (fill), and "currentColor" becomes that color too. What is retained goes into data/originals under the SHA-256 of
 * its own bytes, and the mark's recipe is written into the set as mark-<id> (in the ids every set and catalog share): one transparent tile per mark. A mark with no public vector instead gets a
 * recipe that crops it from the ecosystem's example and scales it up to the tile. Recipes the marks no longer name are removed from the set,
 * with their catalog entries, and so is any vector no recipe names any more. Then scripts/art.mjs makes the tiles.
 *
 *   node designs/infographic-layer/scripts/marks.mjs <marks-id>
 *   node designs/infographic-layer/scripts/marks.mjs <marks-id> --export <dir>   each tile art.mjs made, as <dir>/<mark id>.png (nothing fetched)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { DESIGN, ROOT, loadLayer } from './layer.mjs';

const [id] = process.argv.slice(2);
if (!id) { console.error('usage: marks.mjs <marks-id>'); process.exit(2); }
const L = loadLayer();
const own = L.found.filter((/** @type {string} */ f) => f.includes(`data/marks/${id}.json`));
if (own.length) { console.error(own.join('\n')); process.exit(1); }
const M = L.marks[id];
if (!M) { console.error(`${id}: none of data/marks`); process.exit(2); }
const set = L.layer.photocraft.sets.find((/** @type {any} */ s) => s.recipes === M.set);
if (!set) { console.error(`${M.set}: none of data/layer.json photocraft sets`); process.exit(2); }

// The tiles as files named for their marks, for posting or placing elsewhere: what the catalog retains, copied.
const ex = process.argv.indexOf('--export');
if (ex > 0) {
  const dir = path.resolve(process.argv[ex + 1] ?? '.');
  fs.mkdirSync(dir, { recursive: true });
  const missing = [];
  for (const m of M.marks) {
    const a = L.artwork[`mark-${m.id}`];
    if (!a) { missing.push(m.id); continue; }
    fs.copyFileSync(path.join(a.dir, `${a.sha256}.png`), path.join(dir, `${m.id}.png`));
  }
  console.log(`${M.marks.length - missing.length} tiles in ${dir}${missing.length ? `; not made yet: ${missing.join(', ')}` : ''}`);
  process.exit(missing.length ? 1 : 0);
}

const originals = path.join(DESIGN, 'data/originals'), recipes = path.join(ROOT, M.set);
fs.mkdirSync(originals, { recursive: true });
fs.mkdirSync(recipes, { recursive: true });

/**
 * One file out of a zip (an owner's icon download): its central directory read for the entry, stored or deflated.
 * @param {Buffer} zip @param {string} entry @param {string} where
 */
function unzipped(zip, entry, where) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error(`${where}: not a zip`);
  let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0; n -= 1) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28);
    const rest = zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32), local = zip.readUInt32LE(at + 42);
    const name = zip.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    if (name === entry) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28), data = zip.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return inflateRawSync(data);
      throw new Error(`${where}: ${entry} is compressed by method ${method}`);
    }
    at += 46 + nameLength + rest;
  }
  throw new Error(`${where}: the zip holds no ${entry}`);
}

/**
 * A mark published only as a PNG, as a vector document that holds it: the image at its own pixel size, so it is placed and sized as every other.
 * @param {Buffer} png @param {string} where
 */
function wrapped(png, where) {
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`${where}: not a PNG`);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="data:image/png;base64,${png.toString('base64')}"/></svg>`;
}

/**
 * The vector as it is retained: its root sized to the mark (the longer side; the other kept in proportion by its viewBox), any width, height and
 * style on the root dropped. A single-color mark given its brand color (fill) is drawn in it throughout: on its root, in place of every color it
 * names, and of currentColor. Where the vector is a lockup, its viewBox is set to the part that is the mark (box), so the wordmark is left out.
 * @param {string} svg @param {string | undefined} fill @param {string} where @param {string} [box]
 */
function prepared(svg, fill, where, box) {
  const root = /<svg\b[^>]*>/.exec(svg);
  if (!root) throw new Error(`${where}: not an SVG document`);
  const tag = box ? root[0].replace(/\sviewBox="[^"]*"/, '').replace('<svg', `<svg viewBox="${box}"`) : root[0], number = (/** @type {string} */ name) => { const m = new RegExp(`\\s${name}="([\\d.]+)(px|pt)?"`).exec(tag); return m ? Number(m[1]) : undefined; };
  const vb = /\sviewBox="([^"]+)"/.exec(tag)?.[1].trim().split(/[\s,]+/).map(Number);
  const [w, h] = vb && vb.length === 4 ? [vb[2], vb[3]] : [number('width'), number('height')];
  if (!w || !h) throw new Error(`${where}: its size is neither a viewBox nor a width and height`);
  const k = M.tile.mark / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k);
  let next = tag.replace(/\s(width|height|style)="[^"]*"/g, '');
  if (!vb) next = next.replace(/>$/, ` viewBox="0 0 ${w} ${h}">`);
  if (!/\sxmlns="/.test(next)) next = next.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  next = next.replace('<svg', `<svg width="${W}" height="${H}"`);
  if (fill && !/\sfill="/.test(next)) next = next.replace(/>$/, ` fill="${fill}">`);
  let out = svg.slice(0, root.index) + next + svg.slice(root.index + root[0].length);
  if (fill) out = out.replace(/(fill="|fill:\s*)(#[0-9A-Fa-f]{3,8}|white|black|rgb\([^)]*\))/g, `$1${fill}`);
  return out.replace(/currentColor/g, fill ?? '#000000');
}

const named = new Set();
const host = (/** @type {string} */ u) => new URL(u).hostname.replace(/^cdn\.jsdelivr\.net$/, 'jsDelivr').replace(/^raw\.githubusercontent\.com$/, 'GitHub');
for (const m of M.marks) {
  /** @type {any} */
  const recipe = { $schema: '../../contracts/recipe.draft.schema.json', id: `mark-${m.id}` };
  const tiles = m.tiles.join(', ');
  if (m.from) {
    const res = await fetch(m.from.url);
    if (!res.ok) throw new Error(`${m.id}: ${m.from.url} answered ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer()), file = m.from.entry ? unzipped(bytes, m.from.entry, m.id) : bytes;
    const body = (m.from.entry ?? m.from.url).endsWith('.png') ? wrapped(file, m.id) : file.toString('utf8');
    const svg = prepared(body, m.fill, m.id, m.viewBox), sha = createHash('sha256').update(svg).digest('hex');
    fs.writeFileSync(path.join(originals, `${sha}.svg`), svg);
    named.add(`${sha}.svg`);
    recipe.description = `${m.title}: its mark, for ${tiles}, drawn from its vector (${host(m.from.url)}).`;
    recipe.original = `${sha}.svg`;
  } else {
    recipe.description = `${m.title}: its mark, for ${tiles}, cropped from the ecosystem's example and scaled up (no public vector).`;
    // The icon's box widened about its centre by the tile's size over the mark's, so scaled up to the tile the icon stands at the mark's size;
    // and cut to the icon's own shape within it (a circle: 48 sides a pixel inside the box, so no line that meets it comes along).
    const [w, h] = m.crop.size, side = Math.round(Math.max(w, h) * (M.tile.size / M.tile.mark));
    const x = Math.max(0, m.crop.at[0] - Math.round((side - w) / 2)), y = Math.max(0, m.crop.at[1] - Math.round((side - h) / 2));
    const ox = m.crop.at[0] - x, oy = m.crop.at[1] - y, r = Math.min(w, h) / 2 - 1, round = (/** @type {number} */ v) => Math.round(v * 100) / 100;
    const cut = m.crop.cut === 'circle'
      ? Array.from({ length: 48 }, (_, i) => [ox + w / 2 + r * Math.cos((i * Math.PI) / 24), oy + h / 2 + r * Math.sin((i * Math.PI) / 24)].map(round))
      : m.crop.cut?.map((/** @type {number[]} */ [px, py]) => [round(px + ox), round(py + oy)]);
    recipe.crop = { from: M.source.from, sha256: M.source.sha256, at: [x, y], size: [side, side], ...(cut ? { outline: cut } : {}) };
  }
  if (recipe.description.length > 240) recipe.description = `${m.title}: its mark, for ${m.tiles.length} of the ecosystem's tiles.`;
  recipe.document = { width: M.tile.size, height: M.tile.size, background: 'transparent' };
  recipe.ops ??= [];
  fs.writeFileSync(path.join(recipes, `${recipe.id}.json`), `${JSON.stringify(recipe, null, 2)}\n`);
  console.log(`${recipe.id}: ${recipe.original ? `vector ${recipe.original.slice(0, 12)}…` : 'cropped'}`);
}

// What the marks no longer name: their recipes and catalog entries, and any vector no recipe of any set names.
const ids = new Set(M.marks.map((/** @type {any} */ m) => `mark-${m.id}`));
const catalogFile = path.join(ROOT, set.catalog), catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
for (const name of fs.readdirSync(recipes)) {
  const rid = path.basename(name, '.json');
  if (ids.has(rid)) continue;
  fs.rmSync(path.join(recipes, name));
  delete catalog.assets[rid];
  console.log(`${rid}: removed`);
}
fs.writeFileSync(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`);
const inUse = new Set(L.layer.photocraft.sets.flatMap((/** @type {any} */ s) => fs.readdirSync(path.join(ROOT, s.recipes)).map((n) => JSON.parse(fs.readFileSync(path.join(ROOT, s.recipes, n), 'utf8')).original).filter(Boolean)));
for (const name of fs.readdirSync(originals)) if (name.endsWith('.svg') && !inUse.has(name) && !named.has(name)) { fs.rmSync(path.join(originals, name)); console.log(`data/originals/${name}: removed`); }
console.log(`${M.marks.length} marks: ${M.marks.filter((/** @type {any} */ m) => m.from).length} from vectors, ${M.marks.filter((/** @type {any} */ m) => m.crop).length} cropped. Next: node designs/infographic-layer/scripts/art.mjs ${[...ids].join(' ')}`);

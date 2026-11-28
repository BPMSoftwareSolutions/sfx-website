// @ts-check
/**
 * Solids (DRAFT, the solid layer): a part whose mesh is solid draws bodies of a model a Craft app made, read where the Craft suite retains it. The part
 * names the recipe that made the model and the bodies it draws (contracts/objects.draft.schema.json part); the recipe's model output is binary glTF,
 * kept once by its SHA-256 in that suite's catalog (data/layer.json solid.models). Nothing of a model is copied: each body's bounds are read from the
 * GLB's own accessors and node transforms when the layer loads.
 *
 * As written, a solid part says where its model's origin stands (at) and how much of the world a millimetre of the model is (size). As the layer loads,
 * standSolids() stands each one, in memory, as the box its bodies fill: at becomes the middle of that box and size its width, height and depth, so
 * every check and the runtime measure a solid as they measure a box, and the page tells the engine where its model is (src) and the millimetres the box
 * holds (model), so the engine fits the bodies into it. A turned solid turns about its model's origin.
 *
 *   import { modelOf, standSolids } from './solids.mjs';
 *   modelOf(settings, recipe)            { recipe, sha256, file, src, bodies: Map(name -> { lo, hi }) }, each body's bounds in millimetres, y up; or { found }
 *   standSolids(catalog, settings)       every solid part stood as its box, in place; returns what it found (a recipe never made, a body its model lacks)
 *   usesSolids(types)                    whether any of these types holds a solid or a drawing part, a part that wears a finish, or a joint that grows or lights (its page then
 *                                        loads the engine's next members)
 *
 *   node designs/scene-layer/scripts/solids.mjs [<recipe> ...]   print each model's bodies and their bounds (default every model a type names)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** A 4x4 column-major matrix product. @param {number[]} a @param {number[]} b */
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
/** A glTF node's own matrix: its matrix, else its translation, rotation (a quaternion) and scale. @param {any} n */
const local = (n) => {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
};
const apply = (/** @type {number[]} */ m, /** @type {number[]} */ p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);

/**
 * A GLB's bodies: each node that holds a mesh, by its name, with the bounds of its primitives in the model's millimetres (the glTF's metres times
 * 1000), y up, read from each POSITION accessor's min and max through the node's transforms. @param {Buffer} bytes
 */
export function bodiesOfGlb(bytes) {
  if (bytes.readUInt32LE(0) !== 0x46546c67) throw new Error('not binary glTF');
  const length = bytes.readUInt32LE(12), doc = JSON.parse(bytes.subarray(20, 20 + length).toString('utf8'));
  /** @type {Map<string, { lo: number[], hi: number[] }>} */
  const bodies = new Map();
  const visit = (/** @type {number} */ i, /** @type {number[]} */ parent) => {
    const n = doc.nodes[i], m = mul(parent, local(n));
    if (n.mesh !== undefined) {
      const name = n.name ?? `node-${i}`, b = bodies.get(name) ?? { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
      for (const prim of doc.meshes[n.mesh].primitives) {
        const a = doc.accessors[prim.attributes.POSITION];
        for (let k = 0; k < 8; k++) {
          const p = apply(m, [k & 1 ? a.max[0] : a.min[0], k & 2 ? a.max[1] : a.min[1], k & 4 ? a.max[2] : a.min[2]]).map((v) => v * 1000);
          for (let j = 0; j < 3; j++) { b.lo[j] = Math.min(b.lo[j], p[j]); b.hi[j] = Math.max(b.hi[j], p[j]); }
        }
      }
      bodies.set(name, b);
    }
    for (const c of n.children ?? []) visit(c, m);
  };
  const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const i of doc.scenes?.[doc.scene ?? 0]?.nodes ?? doc.nodes.map((/** @type {any} */ _, /** @type {number} */ k) => k)) visit(i, ident);
  for (const b of bodies.values()) { b.lo = b.lo.map((v) => Math.round(v * 1000) / 1000); b.hi = b.hi.map((v) => Math.round(v * 1000) / 1000); }
  return bodies;
}

/** @type {Map<string, any>} */
const cache = new Map();
/**
 * The model a recipe made, as the Craft suite's catalog retains it: its digest, its file, where a page asks for it, and its bodies; or what is wrong.
 * @param {any} settings data/layer.json solid @param {string} recipe
 */
export function modelOf(settings, recipe) {
  const modelCatalog = settings.models;
  const imported = settings.imports?.assets[recipe];
  const catalogFile = path.join(ROOT, modelCatalog.catalog);
  const made = fs.existsSync(catalogFile) ? JSON.parse(fs.readFileSync(catalogFile, 'utf8')).recipes?.[recipe]?.outputs?.model : null;
  if (made && imported) return { found: [`${recipe}: two catalogs declare this model`] };
  const out = imported ?? made;
  if (!out) return { found: [`${recipe}: no retained model in the scene or Craft catalog`] };
  const file = path.join(ROOT, imported ? settings.imports.dir : modelCatalog.dir, `${out.sha256}.glb`);
  const key = `${recipe}:${out.sha256}`;
  if (cache.has(key)) return cache.get(key);
  if (!fs.existsSync(file)) return { found: [`${recipe}: no retained model ${path.relative(ROOT, file)}`] };
  const bytes = fs.readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== out.sha256) return { found: [`${recipe}: ${path.relative(ROOT, file)} is not the model its digest names`] };
  const model = { recipe, sha256: out.sha256, file, src: `${settings.models.path}${out.sha256}.glb`, bytes: bytes.length, bodies: bodiesOfGlb(bytes) };
  cache.set(key, model);
  return model;
}

/**
 * A model's bytes for a page that asks for it by digest: only a model output the catalog retains, only bytes that are binary glTF and are what their
 * digest says; else null. @param {any} settings data/layer.json solid @param {string} digest
 */
export function modelBytes(settings, digest) {
  if (!settings || !/^[a-f0-9]{64}$/.test(digest)) return null;
  const catalogFile = path.join(ROOT, settings.models.catalog);
  const imported = Object.values(settings.imports?.assets ?? {}).some((/** @type {any} */ a) => a.sha256 === digest);
  if (!imported) {
    const recipes = fs.existsSync(catalogFile) ? JSON.parse(fs.readFileSync(catalogFile, 'utf8')).recipes ?? {} : {};
    if (!Object.values(recipes).some((/** @type {any} */ r) => r.outputs?.model?.sha256 === digest)) return null;
  }
  const file = path.join(ROOT, imported ? settings.imports.dir : settings.models.dir, `${digest}.glb`);
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  return bytes.readUInt32LE(0) === 0x46546c67 && createHash('sha256').update(bytes).digest('hex') === digest ? bytes : null;
}

/** A vector turned by a part's rotate ([x, y, z] in radians), as the engine's model() turns: about z first, then y, then x. @param {number[] | undefined} r @param {number[]} v */
const turn = (r, v) => {
  if (!r) return v;
  let [x, y, z] = v;
  [x, y] = [x * Math.cos(r[2]) - y * Math.sin(r[2]), x * Math.sin(r[2]) + y * Math.cos(r[2])];
  [x, z] = [x * Math.cos(r[1]) + z * Math.sin(r[1]), -x * Math.sin(r[1]) + z * Math.cos(r[1])];
  [y, z] = [y * Math.cos(r[0]) - z * Math.sin(r[0]), y * Math.sin(r[0]) + z * Math.cos(r[0])];
  return [x, y, z];
};

/** Whether a part is a solid. @param {any} p */
const isSolid = (p) => p.mesh === 'solid';
/** Every part of a type: its own and every joint's. @param {any} type */
const partsOf = (type) => [...(type.parts ?? []), ...(type.rig?.joints ?? []).flatMap((/** @type {any} */ j) => j.parts ?? [])];
/** Whether any of these types holds what only the solid layer's engine draws or moves: a solid, a drawing (a piece of a Flat drawing in relief), or
 * a joint that grows or lights. @param {Record<string, any>} types */
export const usesSolids = (types) => Object.values(types).some((t) => partsOf(t).some((p) => isSolid(p) || p.mesh === 'drawing' || p.finish) || (t.rig?.joints ?? []).some((/** @type {any} */ j) => j.type === 'scale' || j.type === 'light'));

/**
 * Stands every solid part of the catalog, in place, as the box its bodies fill (see the head of this file), and says what it found: a recipe whose model
 * is not made or not retained, a body its model lacks, a model with no bodies. A part already stood (it has its src) is left as it is.
 * @param {Record<string, any>} catalog @param {any} settings data/layer.json solid, or undefined when the layer declares none
 */
export function standSolids(catalog, settings) {
  const found = [];
  for (const [id, type] of Object.entries(catalog)) {
    for (const p of partsOf(type)) {
      if (!isSolid(p) || p.src) continue;
      if (!settings) { found.push(`${id}: holds a solid part, but data/layer.json declares no solid settings`); continue; }
      const m = modelOf(settings, p.solid);
      if (m.found) { found.push(...m.found.map((/** @type {string} */ f) => `${id}: ${f}`)); continue; }
      const names = p.bodies ?? [...m.bodies.keys()], missing = names.filter((/** @type {string} */ n) => !m.bodies.has(n));
      if (missing.length) { found.push(`${id}: ${p.solid}'s model has no body ${missing.join(', ')} (it has ${[...m.bodies.keys()].join(', ')})`); continue; }
      if (!names.length) { found.push(`${id}: ${p.solid}'s model has no bodies`); continue; }
      const lo = [0, 1, 2].map((i) => Math.min(...names.map((/** @type {string} */ n) => m.bodies.get(n).lo[i])));
      const hi = [0, 1, 2].map((i) => Math.max(...names.map((/** @type {string} */ n) => m.bodies.get(n).hi[i])));
      const s = p.size, round = (/** @type {number} */ v) => Math.round(v * 1e6) / 1e6;
      // The box's middle, turned about the model's origin as the part is turned (x, then y, then z, as the engine turns a part), so a turned
      // solid turns about its own origin, which stands where the part says.
      const c = turn(p.rotate, [0, 1, 2].map((i) => ((lo[i] + hi[i]) / 2) * s[i]));
      p.at = [0, 1, 2].map((i) => round(p.at[i] + c[i]));
      p.size = [0, 1, 2].map((i) => round(Math.max(1e-6, (hi[i] - lo[i]) * s[i])));
      p.bodies = names;
      p.src = m.src;
      p.model = { lo, hi };
    }
  }
  return found;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const settings = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/scene-layer/data/layer.json'), 'utf8')).solid;
  if (!settings) { console.error('data/layer.json declares no solid settings'); process.exit(2); }
  let wanted = process.argv.slice(2);
  if (!wanted.length) {
    const made = JSON.parse(fs.readFileSync(path.join(ROOT, settings.models.catalog), 'utf8')).recipes ?? {};
    wanted = Object.keys(made).filter((r) => made[r].outputs?.model?.file?.endsWith('.glb'));
  }
  let bad = 0;
  for (const r of wanted) {
    const m = modelOf(settings, r);
    if (m.found) { bad++; console.log(`${r}: ${m.found.join('; ')}`); continue; }
    console.log(`${r}  ${m.sha256.slice(0, 12)}  ${Math.round(m.bytes / 1024)} KB  ${m.src}`);
    for (const [name, b] of m.bodies) console.log(`  ${name.padEnd(18)} x ${b.lo[0]}..${b.hi[0]}  y ${b.lo[1]}..${b.hi[1]}  z ${b.lo[2]}..${b.hi[2]}  (mm, y up)`);
  }
  process.exit(bad ? 1 : 0);
}

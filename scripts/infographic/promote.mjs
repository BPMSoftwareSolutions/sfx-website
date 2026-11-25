// Promotes the infographic layer's data, and what of the scene layer an infographic's Spatial view stands on, from the design surfaces into the app
// (designs never ship: the app holds its own copy under src/ and public/, each file under its registered contract). It rewrites only what the app
// needs rewritten: where each file is read (the app's folders), the contract each names (its editor bundle under contracts/editor), and the artwork
// (each PNG under public/img/infographic/ by its sha256, served by the app's static assets). Run it again after the design's data changes; it writes
// only these files and prints each.
//
//   node scripts/infographic/promote.mjs
//
//   designs/infographic-layer/data/layer.json         -> src/policy/infographic.json
//   designs/infographic-layer/data/{types,looks}/*    -> src/content/infographic/{types,looks}/*
//   designs/infographic-layer/data/{infographics,sheets}/* -> src/content/infographic/{infographics,sheets}/*
//   designs/infographic-layer/data/{effects,artwork}.json  -> src/content/infographic/{effects,artwork}.json
//   designs/infographic-layer/data/artwork/<sha>.png  -> public/img/infographic/<sha>.png
//   designs/scene-layer/data/layer.json               -> src/policy/scene-figure.json
//   designs/scene-layer/data/objects/<the projection's objects>.json -> src/content/scene-objects.json (one file, their types)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const IG = path.join(ROOT, 'designs/infographic-layer/data'), SL = path.join(ROOT, 'designs/scene-layer/data');
const read = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(f, 'utf8'));
/** A document written with its contract named first, as the app's data files are. @param {string} rel @param {string} schema @param {any} doc */
const write = (rel, schema, doc) => {
  const { $schema, ...rest } = doc, file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ $schema: schema, ...rest }, null, 2)}\n`);
  console.log(rel);
};
/** The relative pointer from a data file to its contract's editor bundle. @param {string} rel @param {string} contract e.g. content/infographic-type */
const bundle = (rel, contract) => path.relative(path.dirname(path.join(ROOT, rel)), path.join(ROOT, 'contracts/editor', `${contract}.schema.json`)).replaceAll(path.sep, '/');

// The layer's settings, reading the app's folders.
const layer = read(path.join(IG, 'layer.json'));
const { photocraft, ...settings } = layer;
write('src/policy/infographic.json', bundle('src/policy/infographic.json', 'policy/infographic'), {
  ...settings,
  types: 'src/content/infographic/types', looks: 'src/content/infographic/looks', artwork: ['src/content/infographic/artwork.json'],
  sheet: { ...settings.sheet, folder: 'src/content/infographic/sheets' },
});
// Each folder of documents, one file each, under its contract.
for (const [dir, contract] of [['types', 'content/infographic-type'], ['looks', 'content/infographic-look'], ['infographics', 'content/infographic'], ['sheets', 'content/infographic-sheet']]) {
  const out = `src/content/infographic/${dir}`;
  // Nothing kept in the app that the design no longer has.
  if (fs.existsSync(path.join(ROOT, out))) for (const name of fs.readdirSync(path.join(ROOT, out))) if (!fs.existsSync(path.join(IG, dir, name))) { fs.rmSync(path.join(ROOT, out, name)); console.log(`removed ${out}/${name}`); }
  for (const name of fs.readdirSync(path.join(IG, dir)).filter((n) => n.endsWith('.json')).sort()) write(`${out}/${name}`, bundle(`${out}/${name}`, contract), read(path.join(IG, dir, name)));
}
write('src/content/infographic/effects.json', bundle('src/content/infographic/effects.json', 'content/infographic-effects'), read(path.join(IG, 'effects.json')));
const artwork = read(path.join(IG, 'artwork.json'));
write('src/content/infographic/artwork.json', bundle('src/content/infographic/artwork.json', 'content/infographic-artwork'), artwork);
fs.mkdirSync(path.join(ROOT, 'public/img/infographic'), { recursive: true });
for (const a of Object.values(artwork.assets)) {
  const sha = /** @type {any} */ (a).sha256, to = `public/img/infographic/${sha}.png`;
  fs.copyFileSync(path.join(IG, 'artwork', `${sha}.png`), path.join(ROOT, to));
  console.log(to);
}

// The scene layer's settings, reading the app's catalog and artwork, and the objects an infographic's Spatial view stands on.
const spatial = settings.spatial, used = new Set([spatial.floor, spatial.frame, spatial.note, spatial.art.backdrop.object, ...Object.values(spatial.art.faces).map((/** @type {any} */ f) => f.object)]);
for (const name of fs.readdirSync(path.join(IG, 'infographics')).filter((n) => n.endsWith('.json'))) {
  const doc = read(path.join(IG, 'infographics', name));
  for (const t of doc.things ?? []) if (t.spatial) used.add(t.spatial.object);
  // A world stands its populations and its piles as objects too (a storefront for every store, a token for every batch).
  // An object may name a word of the run ({unit-object}): the world's own word stands for it here.
  for (const p of [...(doc.world?.populations ?? []), ...(doc.world?.piles ?? [])]) used.add(String(p.object).replace(/\{([a-z0-9-]+)\}/g, (m, k) => doc.world.words?.[k] ?? m));
}
const types = {};
for (const name of fs.readdirSync(path.join(SL, 'objects')).filter((n) => n.endsWith('.json'))) for (const [id, type] of Object.entries(read(path.join(SL, 'objects', name)).types ?? {})) if (used.has(id)) types[id] = type;
write('src/content/scene-objects.json', bundle('src/content/scene-objects.json', 'content/scene-objects'), { types: Object.fromEntries(Object.keys(types).sort().map((k) => [k, types[k]])) });
const scene = read(path.join(SL, 'layer.json'));
write('src/policy/scene-figure.json', bundle('src/policy/scene-figure.json', 'policy/scene-figure'), {
  ...scene,
  catalog: [{ path: 'src/content/scene-objects.json', held: 'types' }, ...scene.catalog.filter((entry) => entry.path.startsWith('src/'))],
  artwork: ['src/content/infographic/artwork.json'],
});

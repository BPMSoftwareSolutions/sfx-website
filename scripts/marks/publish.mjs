// @ts-check
/**
 * Publishes product logos into the content store as marks (collection `marks`, contracts/cms/mark.schema.json; the approved design,
 * designs/marks), through the app's own module (src/server/cms/marks.js): each file stored once by its digest, each document written only
 * when something in it changed, so publishing again sends only what is new.
 *
 *   node scripts/marks/publish.mjs ai-ecosystem                 the AI ecosystem's marks, as the infographic layer made them
 *   node scripts/marks/publish.mjs cncf <export-dir>            the CNCF landscape's logos, as landscape.mjs exported them
 *     --production    into production's store, not the local proof's (data/proof): the owner's word first. Its Blob endpoint comes from
 *                     AZURE_STORAGE_BLOB_ENDPOINT (container CONTENT_CONTAINER, default content), signed in with your az login; without it
 *                     the tool stops rather than publish anywhere else
 *     --by <name>     who publishes (default: this machine's user)
 *
 * The local proof's store is where `node scripts/proof/local.mjs` reads, so what is published there shows in the proof at once.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT_DIR, loadConfig } from '../../src/config.js';
import { loadDotEnv } from '../../src/lib/dotenv.js';
import { createContentStore } from '../../src/store/content/index.js';
import { createMarks } from '../../src/server/cms/marks.js';
import { cmsPolicy } from '../../src/policy/cms.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { proofEnv } from '../proof/env.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag, /** @type {string} */ fallback) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const production = args.includes('--production');
const by = option('--by', os.userInfo().username);
const [set, from] = args.filter((a) => !a.startsWith('--'));
if (!set || (set === 'cncf' && !from) || !['ai-ecosystem', 'cncf'].includes(set)) {
  console.error('usage: publish.mjs ai-ecosystem | publish.mjs cncf <export-dir>  [--production] [--by <name>]');
  process.exit(2);
}

loadDotEnv(path.join(ROOT_DIR, '.env'));
const config = loadConfig(production ? process.env : proofEnv());
const store = createContentStore(config, { logger: { info() {}, warn() {}, error() {}, debug() {} } });
// Production is the Blob store and nothing else: a --production that found no Blob endpoint would publish into a local folder.
const where = String(/** @type {any} */ (store).describe ?? 'a local folder');
if (production && !where.startsWith('azure-blob')) {
  console.error("--production needs AZURE_STORAGE_BLOB_ENDPOINT, production's Blob endpoint: nothing was published.");
  process.exit(2);
}
await store.init();
const marks = createMarks({ store, extensions: cmsPolicy.media.extensions, path: endpoints.marks });
const IG = path.join(ROOT_DIR, 'designs/infographic-layer');
const json = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(f, 'utf8'));
// A vector over the contract's ceiling for one file is left out: the mark is published with its tile, which stands for it.
const MAX = json(path.join(ROOT_DIR, 'contracts/cms/mark.schema.json')).$defs.file.properties.bytes.maximum;
/** @type {string[]} */
const left = [];
const fits = (/** @type {string} */ id, /** @type {Record<string, Buffer>} */ files) => {
  for (const k of ['svg', 'svgWhite']) if (files[k] && files[k].length > MAX) { left.push(`${id} ${k} (${(files[k].length / 1048576).toFixed(1)} MB)`); delete files[k]; }
  return files;
};
const markId = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, 80);

/** @type {{ mark: any, files: Record<string, Buffer> }[]} */
const todo = [];
if (set === 'ai-ecosystem') {
  // The curated set: its marks file, the tiles its catalog retains, the vectors its recipes name.
  const M = json(path.join(IG, 'data/marks/modern-ai-ecosystem.json')), catalog = json(path.join(IG, 'data/ecosystem.json')).assets;
  const tile = (/** @type {string} */ asset) => catalog[asset] ? fs.readFileSync(path.join(IG, 'data/artwork', `${catalog[asset].sha256}.png`)) : null;
  const vector = (/** @type {string} */ asset) => {
    const f = path.join(IG, 'data/ecosystem', `${asset}.json`);
    const original = fs.existsSync(f) ? json(f).original : null;
    return original ? fs.readFileSync(path.join(IG, 'data/originals', original)) : null;
  };
  for (const m of M.marks) {
    const png = tile(`mark-${m.id}`);
    if (!png) throw new Error(`mark-${m.id}: not made yet (designs/infographic-layer/scripts/art.mjs)`);
    const white = tile(`mark-${m.id}-white`);
    /** @type {Record<string, Buffer>} */
    const files = { png };
    const svg = vector(`mark-${m.id}`), svgWhite = vector(`mark-${m.id}-white`);
    if (svg) files.svg = svg;
    if (white) files.pngWhite = white;
    if (svgWhite) files.svgWhite = svgWhite;
    todo.push({
      mark: {
        id: `ai-ecosystem.${m.id}`, set: 'ai-ecosystem', title: m.title, standsFor: m.tiles,
        categories: m.groups.map((/** @type {string} */ g) => ({ category: g })),
        source: m.from
          ? { kind: (m.from.entry ?? m.from.url).endsWith('.png') ? 'raster' : 'vector', url: m.from.url, ...(m.from.page ? { page: m.from.page } : {}), terms: m.from.terms }
          : { kind: 'crop', terms: 'Cropped from the example, where its owner publishes no file; the mark is its owner\'s trademark.' },
        ...(white ? { onDark: 'white' } : {}),
      },
      files,
    });
  }
} else {
  // A landscape, as landscape.mjs exported it: its index names every item, its logo and that logo's files.
  const index = json(path.join(from, 'index.json')), L = index.landscape;
  /** @type {Map<string, any[]>} */
  const byLogo = new Map();
  for (const i of index.items) byLogo.set(i.logo, [...(byLogo.get(i.logo) ?? []), i]);
  const taken = new Set();
  for (const [logo, items] of [...byLogo].sort(([a], [b]) => a.localeCompare(b))) {
    const t = index.tiles[logo];
    let name = markId(path.basename(t.tile, '.png'));
    while (taken.has(name)) name = `${name}-2`;
    taken.add(name);
    /** @type {Record<string, Buffer>} */
    const files = { png: fs.readFileSync(path.join(from, t.tile)) };
    if (t.vector) files.svg = fs.readFileSync(path.join(from, t.vector));
    if (t.white) { files.pngWhite = fs.readFileSync(path.join(from, t.white.tile)); files.svgWhite = fs.readFileSync(path.join(from, t.white.vector)); }
    const categories = [...new Map(items.map((i) => [`${i.category}\u0000${i.subcategory}`, { category: i.category, ...(i.subcategory ? { subcategory: i.subcategory } : {}) }])).values()].slice(0, 16);
    todo.push({
      mark: {
        id: `${L.id}.${name}`, set: L.id, title: items[0].name, standsFor: [...new Set(items.map((i) => i.name))].slice(0, 32), categories,
        source: { kind: logo.endsWith('.png') ? 'raster' : 'vector', url: `https://raw.githubusercontent.com/${L.repo}/${L.commit}/hosted_logos/${encodeURIComponent(logo)}`, page: L.page, terms: L.terms },
        ...(t.white ? { onDark: 'white' } : {}),
      },
      files,
    });
  }
}

console.log(`${todo.length} marks of ${set} into ${production ? `production's store, ${where}` : 'the local proof\'s store (data/proof)'}, published by ${by}`);
let written = 0, same = 0, done = 0;
/** @type {string[]} */
const failed = [];
let next = 0;
await Promise.all(Array.from({ length: production ? 8 : 4 }, async () => {
  while (next < todo.length) {
    const { mark, files } = todo[next++];
    try {
      const r = await marks.publish(mark, fits(mark.id, files), { actor: by, now: Date.now });
      if (r.written) written += 1; else same += 1;
    } catch (e) {
      failed.push(`${mark.id}: ${/** @type {Error} */ (e).message.slice(0, 200)}`);
    }
    done += 1;
    if (done % 250 === 0) console.log(`${done} of ${todo.length}`);
  }
}));
console.log(`${written} written, ${same} unchanged, ${failed.length} not published${failed.length ? `:\n  ${failed.join('\n  ')}` : ''}`);
if (left.length) console.log(`Vectors over ${MAX / 1048576} MB, left out (their tiles stand for them): ${left.join(', ')}`);
process.exit(failed.length ? 1 : 0);

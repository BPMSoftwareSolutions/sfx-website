// @ts-check
/**
 * The infographic layer as the Learning Studio holds it (designs/infographic-layer, approved by the owner 2026-11-22): every teaching figure
 * offers its diagram in several layouts (a Layout drop-down beside Flat | Spatial and Dark | Light), each an infographic or a sheet
 * drawn by the one 2D renderer and played on the scene layer's clock. Everything is data, each file loaded through the
 * contract-validating data loader at startup: the layer's settings and words (policy/infographic), its 2D types, looks, effects and
 * artwork (content/infographic-type, -look, -effects, -artwork), and the infographics and sheets a layout names
 * (content/infographic, content/infographic-sheet). The layouts of a diagram are laid out the first time it is asked for
 * (src/lib/infographic/layouts.js): the ones the data names, the others made from a layout's members by reference, never written.
 *
 * The engine (src/lib/infographic) reads the files the data names (a look's tokens and metrics, a Learning Studio diagram, a scene
 * map) through this layer's read(path), so each is read through its own contract; it serves the artwork from public/img/infographic,
 * each PNG named by its sha256.
 */
import fs from 'node:fs';
import { loadData, dataExists } from '../lib/data.js';
import { merge } from '../lib/infographic/engine.js';
import { layoutsFor } from '../lib/infographic/layouts.js';
import { learningDiagrams } from './learning-diagram.js';

/** The files of the infographic layer every page that shows one loads, under public/: the scene layer's clock, its runtime, then this one's. */
export const TIMELINE_SCRIPT = '/js/scene-timeline.js';
export const SCENE_SCRIPT = '/js/scene.js';
/** The simulation engine a scene that plays a run loads when its figure carries one (public/js/simulation-model.js): the runtime loads it then. */
export const MODEL_SCRIPT = '/js/simulation-model.js';
export const INFOGRAPHIC_SCRIPT = '/js/infographic.js';
export const INFOGRAPHIC_STYLES = '/css/workbench-infographic.css';
export const SCENE_STYLES = '/css/workbench-scene.css';
/** Where the layer's artwork is served, each PNG by its sha256 (scripts/infographic/promote.mjs copies it there). */
export const ARTWORK_PATH = '/img/infographic/';

/** A path the data names (under src/), as the data loader takes it. @param {string} p */
const underSrc = (p) => {
  if (!p.startsWith('src/')) throw new Error(`policy/infographic: ${p} is not a file the app ships (under src/)`);
  return p.slice('src/'.length);
};
/** Each file the data names, read once through its contract. @type {Map<string, any>} */
const read = new Map();
/** @param {string} p */
const readData = (p) => {
  if (!read.has(p)) read.set(p, loadData(underSrc(p)));
  return read.get(p);
};
/** A folder's JSON files under src/, by their names, each through its contract. @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(new URL(`../${underSrc(dir)}/`, import.meta.url)).filter((n) => n.endsWith('.json')).sort()
  .map((n) => [n.slice(0, -'.json'.length), loadData(`${underSrc(dir)}/${n}`)]));

const layer = loadData('policy/infographic.json');
/** The layer's words: the Learning Studio's own for its figure first, then the layer's over them. @type {any} */
let words = {};
for (const w of layer.words) {
  if (w.set) { words = merge(words, w.set); continue; }
  const at = /** @type {string} */ (w.at).split('/').filter(Boolean).reduce((/** @type {any} */ o, k) => o?.[k], readData(w.from));
  if (at === undefined) throw new Error(`policy/infographic words: ${w.from} has nothing at ${w.at}`);
  words = merge(words, at);
}
/** Every artwork asset, by id, across the catalogs the layer lists. @type {Record<string, any>} */
const artwork = {};
for (const file of layer.artwork) {
  for (const [id, asset] of Object.entries(readData(file).assets)) {
    if (artwork[id]) throw new Error(`${file}: artwork ${id} is already declared`);
    artwork[id] = asset;
  }
}
const types = folder(layer.types), looks = folder(layer.looks);
for (const [id, x] of [...Object.entries(types), ...Object.entries(looks)]) if (x.id !== id) throw new Error(`policy/infographic: ${id}.json says its id is ${x.id}`);

/**
 * The layer as the engine reads it. Its infographics and sheets also hold the layouts made from the layouts' members, each the first time a diagram
 * is asked for (src/lib/infographic/layouts.js).
 * @type {any}
 */
export const infographicLayer = Object.freeze(({
  layer, words, types, looks, artwork,
  effects: loadData('content/infographic/effects.json').effects ?? {},
  infographics: folder('src/content/infographic/infographics'),
  sheets: folder(layer.sheet.folder),
  read: readData,
  exists: (/** @type {string} */ p) => dataExists(underSrc(p)),
  artworkPath: ARTWORK_PATH,
}));

/**
 * The members of a teaching figure's own state its address carries: the layout, the trace and step, the moment, Flat or Spatial, the theme, playing,
 * the tour, expanded, and the figure's part (contracts/query/workbench-learning, contracts/query/scene-builder). Every route that draws a figure reads them.
 */
export const FIGURE_STATE = Object.freeze(['layout', 'trace', 'step', 't', 'view', 'theme', 'play', 'tour', 'expand', 'part']);

/** The layouts a teaching diagram offers, in order: every Learning Studio diagram has every layout (a sheet when it has two traces). @param {string} diagram */
export const layoutsOf = (diagram) => (learningDiagrams.has(diagram) ? layoutsFor(infographicLayer, diagram) : []);

// @ts-check
/**
 * The scene layer as an infographic's Spatial view stands on it (designs/scene-layer, designs/infographic-layer; approved by the owner
 * 2026-11-22): the scene layer's settings and words (policy/scene-figure), the object types a projected scene names (the ones it adds,
 * content/scene-objects, and the Learning Studio's own, content/workbench-learning-objects), the artwork it can show (the infographic
 * layer's catalog, content/infographic-artwork) and the Learning Studio's spatial system (policy/learning-spatial): its palette
 * resolved, its tints, lighting, camera, controls, edges and dot. Each file is loaded through the contract-validating data loader at
 * startup; a type declared twice stops the server.
 */
import { loadData } from '../lib/data.js';
import { spatialPolicy, resolvePalette } from './learning-spatial.js';

/** A path the data names (under src/), as the data loader takes it. @param {string} p */
const underSrc = (p) => {
  if (!p.startsWith('src/')) throw new Error(`policy/scene-figure: ${p} is not a file the app ships (under src/)`);
  return p.slice('src/'.length);
};

const layer = loadData('policy/scene-figure.json');
/** Every object type a scene can name, by id, across the catalogs the layer lists. @type {Record<string, any>} */
const catalog = {};
for (const source of layer.catalog) {
  for (const [id, type] of Object.entries(loadData(underSrc(source.path)).types)) {
    if (catalog[id]) throw new Error(`${source.path}: object type ${id} is already declared in another catalog`);
    catalog[id] = type;
  }
}
/** Every artwork asset a scene can bind, by id. @type {Record<string, any>} */
const artwork = {};
for (const file of layer.artwork) {
  for (const [id, asset] of Object.entries(loadData(underSrc(file)).assets)) {
    if (artwork[id]) throw new Error(`${file}: artwork ${id} is already declared`);
    artwork[id] = asset;
  }
}

/** The scene layer: its settings, its catalog, its artwork and the spatial system its scenes are drawn in. @type {any} */
export const sceneLayer = Object.freeze({
  layer, catalog, artwork,
  spatial: { palette: resolvePalette(spatialPolicy.palette), tints: spatialPolicy.tints, lighting: spatialPolicy.lighting, camera: { ...spatialPolicy.camera, limits: layer.camera?.limits }, controls: spatialPolicy.controls, edges: spatialPolicy.edges, dot: spatialPolicy.dot },
});

// @ts-check
/**
 * An infographic's Spatial view (designs/infographic-layer): the same infographic stood up as a scene of the scene layer and drawn by the scene layer's
 * own runtime, in the infographic's own figure beside its Flat view, held to the scene layer's own checks. One infographic, both views, one clock: the
 * scene plays the same time on the same clock values as the Flat view (scripts/layer.mjs timeOf): its flows, steps, captions, chapters, lights and trace
 * choice, less what only a flat drawing can show (its opening's tweens, which bring 2D parts in). How it stands is data (data/layer.json spatial): each
 * card as the object its diagram's own scene map names (src/content/workbench-learning-scenes, the Learning Studio's Spatial view reads the same), a
 * frame as a plate on the ground, a note as a sign printed with its words, a link label as the link's words, the backdrop and a bound face's artwork
 * where the profile stands them; positions are the flat layout's, unit canvas units to a world unit. The scene is built when it is asked for and never
 * written.
 *
 *   import { sceneOf, spatialView } from './spatial.mjs';
 *   sceneOf(L, X, time, catalog, artwork)   the scene an expanded infographic stands as
 *   spatialView(L, X, time)                  { figure, data, scripts, found, flatOnly }: the scene layer's figure of it, for the infographic's page,
 *                                            or what the scene layer finds in it
 */
import { sceneOf as standUp } from '../../../src/lib/infographic/spatial.js';
import * as scenes from '../../scene-layer/scripts/layer.mjs';
import { figureOf } from '../../scene-layer/scripts/pages.mjs';

/**
 * The scene an expanded infographic stands as (the app's sceneOf), with each card that wears an emblem stood as its provider's figure
 * (data/layer.json spatial figure).
 * @param {any} L @param {any} X @param {any} time @param {Record<string, any>} catalog @param {Record<string, any>} artwork
 */
export function sceneOf(L, X, time, catalog, artwork) {
  const scene = standUp(L, X, time, catalog, artwork), face = L.layer.spatial.figure, otherwise = L.layer.spatial.otherwise;
  // A state a 2D type plays (a finding's glow, a cell's regression, a chamber's verdict) that the object its part stands as has no action for plays
  // that object's own (data/layer.json spatial otherwise), so every change of state still shows in Spatial.
  if (otherwise) {
    const objectOf = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t.object]));
    for (const x of scene.tracks) if (x.act !== undefined && !catalog[objectOf.get(x.act)]?.rig?.actions?.[x.action]) x.action = otherwise;
  }
  if (!face) return scene;
  // A card that wears an artwork on the profile's face (a provider's emblem) stands as the type of the catalog that wears that same artwork: the
  // provider's own figure (the scene layer stands one up from each emblem's recipe). Else it stands as it did.
  /** @type {Map<string, string>} */
  const wearer = new Map();
  for (const [id, type] of Object.entries(catalog)) for (const f of type.faces ?? []) if (f.artwork) wearer.set(f.artwork, id);
  const cards = new Map(X.things.map((/** @type {any} */ t) => [t.id, t]));
  for (const t of scene.things) {
    const card = cards.get(t.id);
    const asset = card?.artwork?.[face]?.asset;
    if (!card?.spatial && asset && wearer.has(asset)) t.object = wearer.get(asset);
  }
  return { ...scene, objects: [...new Set(scene.things.map((/** @type {any} */ t) => t.object))] };
}

/**
 * The scene layer's own figure of an infographic's scene, after the scene layer's own checks, for the infographic's page to hold beside its Flat view;
 * or, where those checks find something, what they find.
 * @param {any} L @param {any} X @param {any} time
 */
export function spatialView(L, X, time) {
  const S = scenes.loadLayer(), { flatOnly, ...scene } = sceneOf(L, X, time, S.catalog, S.artwork);
  // The theme's colors laid over the scene layer's palette by name (its ground, floor, grid, rim ...), so both views stand on one ground.
  const T = L.layer.themes.list.find((/** @type {any} */ x) => x.id === (X.look.theme ?? 'dark')), rgb = (/** @type {string} */ hex) => [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 1000) / 1000);
  if (T.spatial.palette) S.spatial = { ...S.spatial, palette: { ...S.spatial.palette, ...Object.fromEntries(Object.entries(T.spatial.palette).map(([name, hex]) => [name, rgb(/** @type {string} */ (hex))])) } };
  S.scenes[scene.id] = scene;
  const found = scenes.problems(S, scene.id);
  return found.length ? { figure: '', data: '', scripts: [], found: [...found], flatOnly } : { ...figureOf(S, scene.id), found: [], flatOnly };
}

// @ts-check
/**
 * The Composer's Spatial view of a composition (designs/3d-estate-engineering, approved by the owner 2026-11-20): a composition
 * stands as an assembly, every card its capability's circuit drawn as the machines of the ports its operations run through. Three
 * pieces of data drive it, each loaded through the contract-validating data loader: the scene's settings (policy/workbench-estate,
 * on the Learning Studio's scene, policy/learning-spatial), every kind with its own object, ports and rig, family by family
 * (content/workbench-estate-kinds, src/content/workbench-estate-kinds/<family>.json) and the words (content/workbench-estate,
 * content/workbench.js estateCopy). A kind is a data edit under its contract and needs no code: nothing here decides anything by
 * what a kind is.
 *
 * The data is trusted: its contracts, with the names generated from the data (contracts/generated/estate-families,
 * estate-kind-ids) and the scene's palette (learning-spatial-colors), prove every name it uses resolves, and
 * test/contracts/workbench-estate.test.js proves what a contract cannot say (each family file named for its family, each kind
 * drawn as its own object, every rig attached and moving when triggered), so nothing here checks it again (docs/testing.md rule 8).
 *
 * pageCatalog is what a page that draws the scene carries once: the scene's system with its colors resolved, the settings the
 * script uses and only the kinds the page draws. Words are not in it: the server draws every word.
 */
import { loadData } from '../lib/data.js';
import { spatialPolicy, resolvePalette } from './learning-spatial.js';

/** The files of the layer a Spatial composition page loads, under public/: after the shared 3D engine (policy/learning-spatial SPATIAL_ENGINE). */
export const ESTATE_SCRIPT = '/js/workbench-estate.js';
export const ESTATE_STYLES = '/css/workbench-estate.css';

/** @param {any} data */
const withoutSchema = (data) => (({ $schema, ...rest }) => rest)(data);

/** The scene's settings. @type {any} */
export const estateSettings = Object.freeze(withoutSchema(loadData('policy/workbench-estate.json')));

/** @typedef {{id: string, family: string, tint: number, label: string, meaning: string, standing: 'declared' | 'proposed', source?: string, object: any, volumes?: any[], ports: any[], parameters: any, edits: string[]}} EstateKind */

/** Every family file, in the settings' order. */
const files = /** @type {string[]} */ (estateSettings.families).map((id) => withoutSchema(loadData(`content/workbench-estate-kinds/${id}.json`)));

/** The families in the settings' order, each with its kinds' ids in its file's order. @type {readonly {id: string, label: string, about: string, tint: number, kinds: readonly string[]}[]} */
export const estateFamilies = Object.freeze(files.map(({ family, label, about, kinds }, place) => Object.freeze({
  id: family, label, about, tint: place % spatialPolicy.tints.length, kinds: Object.freeze(Object.keys(kinds)),
})));

/** Every kind by id, each with its family and that family's tint (its place in the families, round the scene's tints). @type {Readonly<Record<string, EstateKind>>} */
export const estateKinds = Object.freeze(Object.fromEntries(files.flatMap(({ family, kinds }, place) => Object.entries(kinds).map(([id, kind]) => [id, Object.freeze({
  id, family, tint: place % spatialPolicy.tints.length, ...kind,
})]))));

/* ------------------------------------------------------------------ what a page carries */

/**
 * A part (a shape with its place, size and color) packed as [mesh, at, size, color, options?], a mix as its [a, b, amount]: the
 * same declaration in about half the bytes, wherever a kind holds one (its object, a joint, a pad, a join, a volume). Everything
 * else is carried as it is.
 * @param {any} value
 * @returns {any}
 */
function packed(value) {
  if (Array.isArray(value)) return value.map(packed);
  if (value === null || typeof value !== 'object') return value;
  if (typeof value.mesh === 'string' && 'at' in value && 'size' in value && 'color' in value) {
    const { mesh, at, size, color, ...more } = value;
    return [mesh, at, size, typeof color === 'string' ? color : color.mix, ...(Object.keys(more).length ? [more] : [])];
  }
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, packed(v)]));
}

/**
 * What the page draws and moves of a kind (a circuit rule's sample, what a sheet of kinds would draw, is not carried either): its tint, object (shapes, label height, circuit rule, rig, hold), volumes and where its
 * ports sit and what role each has. Its words (its name, its ports', joints' and actions' names), its meaning, standing, source,
 * parameters and edits are drawn or answered by the server, so they are not carried.
 * @param {EstateKind} kind
 */
function drawn({ tint, object, volumes, ports }) {
  const { rig, miniature, ...body } = object;
  return {
    tint,
    object: packed({
      ...body,
      ...(miniature ? { miniature: (({ sample: _sample, ...rule }) => rule)(miniature) } : {}),
      ...(rig ? { rig: { ...rig, joints: rig.joints.map((/** @type {any} */ { label: _label, ...joint }) => joint), actions: rig.actions && Object.fromEntries(Object.entries(rig.actions).map(([name, { label: _l, ...action }]) => [name, action])) } } : {}),
    }),
    ...(volumes ? { volumes: packed(volumes) } : {}),
    ports: ports.map(({ id, role, at, joint }) => ({ id, role, at, ...(joint ? { joint } : {}) })),
  };
}

/** The shared scene's members the estate scene draws on, whatever the page. */
const SHARED = /** @type {const} */ (['tints', 'base', 'selected', 'dim', 'lighting', 'plates', 'floor', 'edges', 'dot', 'controls']);
/** The scene's own members the script uses (the families and the layout are the server's; the camera joins the shared camera). */
const OWN = /** @type {const} */ (['nest', 'sockets', 'wires', 'links', 'lights', 'flow', 'pick', 'labels', 'tools', 'triggers', 'cascade', 'paths', 'stickers']);

/** The settings every page's catalog carries, the palette resolved. The camera is the Learning Studio's with the estate's own views and limits, as the scene draws it. */
const system = Object.freeze({
  palette: resolvePalette(spatialPolicy.palette),
  ...Object.fromEntries(SHARED.map((key) => [key, spatialPolicy[key]])),
  camera: {
    ...spatialPolicy.camera,
    fov: estateSettings.camera.fov,
    presets: { ...spatialPolicy.camera.presets, ...estateSettings.camera.presets },
    limits: estateSettings.camera.limits,
    start: estateSettings.camera.start,
    moveMs: estateSettings.camera.moveMs,
  },
  estate: Object.fromEntries(OWN.map((key) => [key, estateSettings[key]])),
});

/** The catalog of a set of kinds, by their ids sorted. @type {Map<string, any>} */
const catalogs = new Map();

/**
 * What a page that draws the scene carries (contracts/workbench/compose/spatial-catalog): the system with its colors resolved, the
 * settings the script uses, and only the kinds the page draws, by id. A port no kind names is not in it: the page draws that
 * operation as a machine not yet represented.
 * @param {readonly string[]} kindIds the kinds the page draws: each capability's own and its operations' ports
 */
export function pageCatalog(kindIds) {
  const wanted = [...new Set(kindIds)].filter((id) => id in estateKinds).sort();
  const key = wanted.join(' ');
  const known = catalogs.get(key);
  if (known) return known;
  const catalog = Object.freeze({ ...system, kinds: Object.fromEntries(wanted.map((id) => [id, drawn(estateKinds[id])])) });
  catalogs.set(key, catalog);
  return catalog;
}

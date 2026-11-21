// @ts-check
/**
 * The Learning Studio's Spatial view (designs/sidefx-learning-studio-spatial-v05, approved by the owner 2026-11-19): every teaching
 * figure can also be drawn as a scene of 3D objects, one for each node by its entity type, on a tinted plate for each group, with an
 * arc for each edge and the flow's dot; every object moves when the dot reaches it or it is picked. Three pieces of data drive it, each
 * loaded through the contract-validating data loader: the scene's system (policy/learning-spatial: colors, tints, plates, floor, arcs,
 * dot, camera, controls, triggers, budgets), every entity type with its own object and its rig (content/workbench-learning-objects) and
 * each diagram's scene, the type of each of its nodes
 * (content/workbench-learning-scene, src/content/workbench-learning-scenes/<diagram>.json).
 *
 * The data is trusted: its contracts, with the names generated from the data (contracts/generated/learning-object-types,
 * -object-families, -spatial-colors), prove every name it uses resolves, and test/contracts/learning-spatial.test.js proves what a
 * contract cannot say (each scene names its diagram's nodes, each type its own object, each color a hex, the budgets), so nothing
 * here checks it again (docs/testing.md rule 8).
 *
 * spatialView is what a figure's stage carries (contracts/workbench/learning-spatial-view) and pageCatalog what a page with figures
 * carries (contracts/workbench/learning-spatial-catalog), both pure and computed from the loaded data, drawn by
 * public/js/workbench-spatial.js; the renderer holds no geometry, color, size or setting of its own.
 */
import fs from 'node:fs';
import { loadData } from '../lib/data.js';
import { layoutDiagram } from '../lib/learning-diagram.js';
import { tokens } from '../generated/tokens.js';
import { diagramKit, learningDiagrams } from './learning-diagram.js';

/** The folder the scenes live in, under src/content. */
const FOLDER = 'content/workbench-learning-scenes';
/** The files of the spatial layer every figure page loads, under public/: the shared 3D engine first, then the Learning Studio's script. */
export const SPATIAL_ENGINE = '/js/spatial-engine.js';
export const SPATIAL_SCRIPT = '/js/workbench-spatial.js';
export const SPATIAL_STYLES = '/css/workbench-spatial.css';

/** @param {any} data */
const withoutSchema = (data) => (({ $schema, ...rest }) => rest)(data);

/** The scene's system. @type {any} */
export const spatialPolicy = Object.freeze(withoutSchema(loadData('policy/learning-spatial.json')));
/** Every entity type, by id, and the families: each type's parts that stay and its rig, how it moves. @type {{families: {id: string, label: string}[], types: Record<string, {family: string, label: string, meaning: string, labelHeight: number, parts: any[], rig: any}>}} */
export const spatialObjects = Object.freeze(withoutSchema(loadData('content/workbench-learning-objects.json')));

/** Every diagram's scene, by diagram id: the type of each of its nodes. @type {ReadonlyMap<string, Readonly<Record<string, string>>>} */
const scenes = new Map(fs.readdirSync(new URL(`../${FOLDER}/`, import.meta.url)).filter((name) => name.endsWith('.json')).sort()
  .map((file) => withoutSchema(loadData(`${FOLDER}/${file}`)))
  .map((scene) => [scene.diagram, Object.freeze({ ...scene.objects })]));

/** The scene of a diagram: the type of each of its nodes, by node id. @param {string} id */
export const sceneOf = (id) => /** @type {Readonly<Record<string, string>> | undefined} */ (scenes.get(id));

/* ------------------------------------------------------------------ the palette */

/** A design token's name as the generated module spells it: accent-2 is accent2. @param {string} name */
const tokenKey = (name) => name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const round = (/** @type {number} */ n) => Math.round(n * 1000) / 1000;
/** A six-digit hex color as [r, g, b] in 0 to 1. @param {string} hex */
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255);

/**
 * The value a palette entry reaches, as the design resolved it: a design token's or the diagram theme's hex color, or a mix of two
 * resolved entries, each rounded to thousandths.
 * @param {Record<string, any>} palette @returns {Readonly<Record<string, number[]>>}
 */
export function resolvePalette(palette) {
  /** @type {Map<string, number[]>} */
  const resolved = new Map();
  /** @param {string} name @returns {number[]} */
  const color = (name) => {
    const done = resolved.get(name);
    if (done) return done;
    const entry = palette[name];
    const value = entry.token ? rgb(/** @type {any} */ (tokens)[tokenKey(entry.token)])
      : entry.theme ? rgb(entry.theme.split('.').reduce((/** @type {any} */ o, /** @type {string} */ k) => o[k], diagramKit.theme))
        : ((a, b, t) => a.map((v, i) => v + (b[i] - v) * t))(color(entry.mix[0]), color(entry.mix[1]), entry.mix[2]);
    const out = value.map(round);
    resolved.set(name, out);
    return out;
  };
  return Object.freeze(Object.fromEntries(Object.keys(palette).map((name) => [name, color(name)])));
}

/* ------------------------------------------------------------------ what a figure carries */

/** A box, as the layout gives it, rounded outward to whole units: [x, y, w, h]. @param {any} b */
const whole = (b) => {
  const r = Array.isArray(b) ? { x: b[0], y: b[1], w: b[2], h: b[3] } : b;
  const x = Math.floor(r.x);
  const y = Math.floor(r.y);
  return [x, y, Math.ceil(r.x + r.w) - x, Math.ceil(r.y + r.h) - y];
};

/** A figure's id prefix for where it is placed, as the learning view names it. @param {string} section */
export const figurePrefix = (section) => `dg-${section.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;

/** The view data of a diagram by prefix and id, computed once: pure and deterministic. @type {Map<string, any>} */
const views = new Map();

/**
 * What a figure's stage carries for the Spatial view (contracts/workbench/learning-spatial-view): the content box, the groups, the
 * nodes with their entity type, the notes, the edges and each flow's edges and steps (a fork or a join a step of several), every value from the
 * diagram's layout and its scene.
 * @param {string} id the diagram @param {string} prefix the drawing's id prefix
 */
export function spatialView(id, prefix) {
  const key = `${prefix}|${id}`;
  const known = views.get(key);
  if (known) return known;
  const spec = /** @type {any} */ (learningDiagrams.get(id)).spec;
  const scene = /** @type {Readonly<Record<string, string>>} */ (scenes.get(id));
  const view = spatialViewOf(spec, scene, prefix);
  views.set(key, view);
  return view;
}

/**
 * Project a validated diagram and its object assignments into the Spatial view.
 * @param {import('../lib/learning-diagram.js').DiagramSpec} spec
 * @param {Readonly<Record<string, string>>} scene
 * @param {string} prefix @param {import('../lib/learning-diagram.js').DiagramKit} [kit]
 */
export function spatialViewOf(spec, scene, prefix, kit = diagramKit) {
  const L = /** @type {any} */ (layoutDiagram(spec, kit));
  const nodes = [...L.nodes.values()];
  // The content: every group's box and label box, every node, note and edge label. The header and the canvas are not content.
  const parts = [...L.groups.flatMap((/** @type {any} */ g) => [g.box, g.labelBox]), ...nodes.map((n) => n.box), ...L.notes.map((/** @type {any} */ n) => n.box), ...L.edges.filter((/** @type {any} */ e) => e.label).map((/** @type {any} */ e) => e.label.box)]
    .map((b) => (Array.isArray(b) ? { x: b[0], y: b[1], w: b[2], h: b[3] } : b));
  const x0 = Math.min(...parts.map((p) => p.x));
  const y0 = Math.min(...parts.map((p) => p.y));
  return Object.freeze({
    diagram: spec.id,
    prefix,
    viewBox: [L.W, L.H],
    content: whole({ x: x0, y: y0, w: Math.max(...parts.map((p) => p.x + p.w)) - x0, h: Math.max(...parts.map((p) => p.y + p.h)) - y0 }),
    scale: diagramKit.theme.page.scale,
    groups: L.groups.map((/** @type {any} */ g) => ({ id: g.id, label: g.detail ? `${g.label} ${g.detail}` : g.label, box: whole(g.box) })),
    nodes: nodes.map((n) => ({ id: n.id, label: n.label, group: n.group.id, object: scene[n.id], box: whole(n.box) })),
    notes: L.notes.map((/** @type {any} */ n) => ({ node: n.node, label: n.label, box: whole(n.box) })),
    edges: L.edges.map((/** @type {any} */ e) => (e.label ? { id: e.id, from: e.from, to: e.to, label: e.label.text } : { id: e.id, from: e.from, to: e.to })),
    flows: L.flows.map((/** @type {any} */ f, /** @type {number} */ i) => ({ n: i + 1, edges: f.edges, steps: f.steps })),
  });
}

/**
 * The view data as a figure's stage carries it (contracts/workbench/learning-spatial-view): a node names its group, a note its node,
 * an edge its ends and a flow its edges by their place in the view's own lists, and a flow carries steps only when one of them forks
 * or joins (one edge a step otherwise). The same view in a fraction of the bytes, so every figure stays within the policy's budget
 * however many paths its diagram draws (AGENTS.md rule 13). public/js/workbench-spatial.js unpacks it as it loads a figure.
 * @param {any} view a view spatialView drew
 */
export function packView(view) {
  /** @param {readonly {id: string}[]} xs */
  const places = (xs) => new Map(xs.map((x, i) => [x.id, i]));
  const group = places(view.groups);
  const node = places(view.nodes);
  const edge = places(view.edges);
  return {
    ...view,
    nodes: view.nodes.map((/** @type {any} */ n) => ({ ...n, group: group.get(n.group) })),
    notes: view.notes.map((/** @type {any} */ n) => ({ ...n, node: node.get(n.node) })),
    edges: view.edges.map((/** @type {any} */ e) => ({ ...e, from: node.get(e.from), to: node.get(e.to) })),
    flows: view.flows.map((/** @type {any} */ f) => (f.steps.some((/** @type {string[]} */ s) => s.length > 1)
      ? { n: f.n, steps: f.steps.map((/** @type {string[]} */ s) => s.map((id) => edge.get(id))) }
      : { n: f.n, edges: f.edges.map((/** @type {string} */ id) => edge.get(id)) })),
  };
}

/**
 * A packed view named by id again, every flow with its edges and its steps: what spatialView drew. The crawl reads a page's figures
 * through it; public/js/workbench-spatial.js does the same as it loads one.
 * @param {any} packed
 */
export function unpackView(packed) {
  const nodeAt = (/** @type {number} */ i) => packed.nodes[i].id;
  const edgeAt = (/** @type {number} */ i) => packed.edges[i].id;
  return {
    ...packed,
    nodes: packed.nodes.map((/** @type {any} */ n) => ({ ...n, group: packed.groups[n.group].id })),
    notes: packed.notes.map((/** @type {any} */ n) => ({ ...n, node: nodeAt(n.node) })),
    edges: packed.edges.map((/** @type {any} */ e) => ({ ...e, from: nodeAt(e.from), to: nodeAt(e.to) })),
    flows: packed.flows.map((/** @type {any} */ f) => {
      const steps = f.steps ? f.steps.map((/** @type {number[]} */ s) => s.map(edgeAt)) : f.edges.map((/** @type {number} */ i) => [edgeAt(i)]);
      return { n: f.n, edges: steps.flat(), steps };
    }),
  };
}

/* ------------------------------------------------------------------ what a page carries */

/** A part packed as [mesh, at, size, color, options?], a mix as its [a, b, amount]: the same declaration in about half the bytes. @param {any} part */
const pack = ({ mesh, at, size, color, ...more }) => [mesh, at, size, typeof color === 'string' ? color : color.mix, ...(Object.keys(more).length ? [more] : [])];
/** A rig as a page carries it: its joints' parts packed, and no word (a joint's or an action's label), which the scene never draws. @param {any} rig */
const packRig = ({ joints, actions, ...rest }) => ({
  ...rest,
  joints: joints.map((/** @type {any} */ { label: _label, parts, ...j }) => ({ ...j, parts: parts.map(pack) })),
  actions: Object.fromEntries(Object.entries(actions).map(([name, { label: _label, ...a }]) => [name, a])),
});
/** The system every page's catalog carries, its palette resolved. */
const system = Object.freeze({
  palette: resolvePalette(spatialPolicy.palette),
  ...Object.fromEntries(['tints', 'world', 'base', 'selected', 'current', 'dim', 'lighting', 'plates', 'floor', 'edges', 'dot', 'camera', 'controls', 'triggers'].map((k) => [k, spatialPolicy[k]])),
});
/** The catalog of a set of diagrams, by their ids sorted. @type {Map<string, any>} */
const catalogs = new Map();

/**
 * What a page with figures carries for the Spatial view (contracts/workbench/learning-spatial-catalog): the scene's system with its
 * colors resolved, and only the entity types the page's diagrams draw.
 * @param {readonly string[]} ids the diagrams the page draws
 */
export function pageCatalog(ids) {
  const key = [...new Set(ids)].sort().join(' ');
  const known = catalogs.get(key);
  if (known) return known;
  const used = new Set([...new Set(ids)].flatMap((id) => Object.values(/** @type {Readonly<Record<string, string>>} */ (scenes.get(id)))));
  const catalog = pageCatalogForTypes(used);
  catalogs.set(key, catalog);
  return catalog;
}

/** A page's Spatial catalog for the object types it draws. @param {Iterable<string>} objectTypes */
export function pageCatalogForTypes(objectTypes, additionalTypes = {}) {
  const used = new Set(objectTypes);
  const types = Object.fromEntries(Object.entries({ ...spatialObjects.types, ...additionalTypes }).filter(([id]) => used.has(id)).map(([id, { family: _family, rig, ...t }]) => [id, { ...t, parts: t.parts.map(pack), ...(rig ? { rig: packRig(rig) } : {}) }]));
  return Object.freeze({ ...system, types });
}

/**
 * A value as JSON for a single-quoted attribute: only an ampersand and an apostrophe need escaping there, so the JSON's quotes stay as
 * they are. @param {unknown} value
 */
export const jsonAttribute = (value) => JSON.stringify(value).replaceAll('&', '&amp;').replaceAll("'", '&#39;');

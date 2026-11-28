// @ts-check
/**
 * The infographic layer's loader and checks (designs/infographic-layer). Everything an infographic needs is read from data and held to the layer's
 * draft contracts, and no infographic, type or look is named here. check.mjs prints what it finds; serve.mjs refuses to draw an infographic it finds
 * anything in. These are the checks the consumer's agent loop would hold a model's infographic to, so an agent and the loop build one with the same
 * tools (docs/contract-driven-spatial.md, a scene is data).
 *
 *   import { loadLayer, problems, expand, timeOf } from './layer.mjs';
 *   const L = loadLayer();        // the layer's settings and words, the types, looks, effects, artwork catalogs, hooks, motifs, recipes and every infographic
 *   recipeOps(L, recipe)          // -> { ops, found }: the commands a recipe comes to, each motif it uses put in place with the values it gives
 *   problems(L, id)               // -> string[] (and .checked): every way the infographic breaks its contract, a reference it makes, a token it draws
 *                                 //    with, a rig rule of a type it uses, a rule of its time on any trace, or the geometry its structure is held to
 *   expand(L, id)                 // the infographic laid out: its things in their boxes, its links along their routes, its flows (a diagram read
 *                                 //    where it lives and laid out by the app's own layoutDiagram in its look), and the document as the contract has it
 *   timeOf(L, X)                  // its time as the scene layer's clock plays it: the flows' steps, lights and captions, the opening, its own tracks
 *
 * Its time is the scene layer's (designs/scene-layer/scripts/timeline.js): one clock plays a scene and an infographic alike. Its references are
 * resolved by the scene layer's one resolver (references(), x-ids, x-ref, x-ref-keys), so a new member that names something is checked by declaring it.
 */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { lintDiagram, textWidth } from '../../../src/lib/learning-diagram.js';
import { merge, omittedParts, fill, themeOf, lookOf, expand as expandIn, kitOf, stepWords, timeOf } from '../../../src/lib/infographic/engine.js';

/**
 * The engine's infographic laid out, and played as a sheet is where its flows play all at once: each flow from the end of the opening, no trace
 * to choose and no chapters, the time as long as the longest flow (the engine's timeOf, together). Its time says how it opens (time.together);
 * the viewer may ask for either (options.together: the page's One at a time | All at once switch). One flow plays the same either way.
 * @param {any} L @param {string} id @param {any} [options] @returns {any}
 */
const expand = (L, id, options) => {
  const X = expandIn(L, id, options);
  if (!(options?.together ?? L.infographics[id]?.time?.together) || X.flows.length < 2) return X;
  // Every flow moving at once needs a dot for each of their widest steps together, as a sheet's pool has (src/lib/infographic/sheet.js).
  const pool = X.flows.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + Math.max(1, ...f.steps.map((/** @type {string[]} */ s) => s.length)), 0);
  return Object.assign(X, { together: true, pool: Math.max(X.pool, pool) });
};
import { references } from '../../scene-layer/scripts/layer.mjs';
import { tokenAt, dimOf, drawSvg, wordsOn, drawn as partDrawn } from './draw.mjs';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
/** Where the pages, the runtime and the retained artwork are served. */
export const BASE = '/designs/infographic-layer/';
export const ARTWORK_PATH = `${BASE}artwork/`;
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
await import(pathToFileURL(path.join(ROOT, 'designs/scene-layer/scripts/timeline.js')).href);
/** @type {any} */
const TIMELINE = /** @type {any} */ (globalThis).SFXTimeline;

/** The contracts the layer holds its data to, as their files stand, compiled again whenever one changes. */
const DRAFTS = ['infographic', 'type', 'look', 'effects', 'layer', 'hooks', 'recipe', 'motif', 'artwork', 'sheet', 'flow-layouts', 'flow-layouts-observed', 'metrics', 'marks', 'landscape', 'crafted', 'storyboard', 'source'];
// An infographic's world (what its Spatial view stands of a run) is the application's own member, held to the application's contract (its editor
// bundle, every reference inlined), so the design and the app hold one shape.
const FILES = [...DRAFTS.map((n) => path.join(DESIGN, 'contracts', `${n}.draft.schema.json`)), path.join(ROOT, 'contracts/editor/ui/hooks.schema.json'), path.join(ROOT, 'designs/scene-layer/contracts/artwork.draft.schema.json'), path.join(ROOT, 'contracts/editor/content/infographic.schema.json')];
/** @type {{ stamp: string, SCHEMAS: Record<string, any>, validators: Record<string, import('ajv').ValidateFunction>, ajv: any }} */
let compiled = { stamp: '', SCHEMAS: {}, validators: {}, ajv: null };
export function contracts() {
  const stamp = FILES.map((f) => fs.statSync(f).mtimeMs).join(' ');
  if (stamp === compiled.stamp) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  for (const keyword of ['x-ids', 'x-ref', 'x-ref-keys']) ajv.addKeyword({ keyword });
  ajv.addSchema(json(FILES[DRAFTS.length]), 'hooks');
  /** @type {Record<string, any>} */
  const SCHEMAS = Object.fromEntries(DRAFTS.map((n, i) => [n, json(FILES[i])]));
  for (const n of DRAFTS) ajv.addSchema(SCHEMAS[n], `${n}.draft.schema.json`);
  ajv.addSchema(json(FILES[DRAFTS.length + 1]), 'scene-artwork');
  ajv.addSchema(json(FILES[DRAFTS.length + 2]), 'app-infographic');
  const validators = Object.fromEntries([...DRAFTS.map((n) => [n, ajv.getSchema(`${n}.draft.schema.json`)]), ['scene-artwork', ajv.getSchema('scene-artwork')]]);
  compiled = { stamp, SCHEMAS, validators, ajv };
  return compiled;
}

/** What a validator found, one line each. @param {string} subject @param {any} errors */
const said = (subject, errors) => (errors ?? []).map((/** @type {any} */ e) => `${subject} ${e.instancePath || '/'}: ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}`);

/** A folder's JSON files, by their names. @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => [path.basename(n, '.json'), json(path.join(dir, n))]));

/** The layer, read: its settings and words, every type, look, effect, artwork asset, recipe and infographic, and what was found reading them. */
export function loadLayer() {
  const found = [], { validators } = contracts();
  const layer = json(path.join(DESIGN, 'data/layer.json'));
  if (!validators.layer(layer)) found.push(...said('data/layer.json', validators.layer.errors));
  /** @type {any} */
  let words = {};
  for (const w of layer.words ?? []) {
    if (w.set) { words = merge(words, w.set); continue; }
    const at = /** @type {string} */ (w.at).split('/').filter(Boolean).reduce((/** @type {any} */ o, k) => o?.[k], json(path.join(ROOT, w.from)));
    if (at === undefined) found.push(`data/layer.json words: ${w.from} has nothing at ${w.at}`); else words = merge(words, at);
  }
  const types = folder(path.join(ROOT, layer.types));
  for (const [id, t] of Object.entries(types)) {
    if (!validators.type(t)) found.push(...said(`${layer.types}/${id}.json`, validators.type.errors));
    else if (t.id !== id) found.push(`${layer.types}/${id}.json: its id is ${t.id}, not its file's name`);
  }
  const looks = folder(path.join(ROOT, layer.looks));
  for (const [id, l] of Object.entries(looks)) {
    if (!validators.look(l)) found.push(...said(`${layer.looks}/${id}.json`, validators.look.errors));
    else if (l.id !== id) found.push(`${layer.looks}/${id}.json: its id is ${l.id}, not its file's name`);
  }
  const effects = json(path.join(DESIGN, 'data/effects.json'));
  if (!validators.effects(effects)) found.push(...said('data/effects.json', validators.effects.errors));
  const hooks = json(path.join(DESIGN, 'data/hooks.json'));
  if (!validators.hooks(hooks)) found.push(...said('data/hooks.json', validators.hooks.errors));
  // The artwork catalogs, each held to the contract its $schema names, every asset one id across them all.
  /** @type {Record<string, { sha256: string, description: string, producer: string, recipe?: string, size?: number[], dir: string, catalog: string }>} */
  const artwork = {};
  for (const file of layer.artwork ?? []) {
    const doc = json(path.join(ROOT, file)), contract = path.resolve(path.dirname(path.join(ROOT, file)), doc.$schema ?? '');
    const validator = contract === FILES[DRAFTS.indexOf('artwork')] ? validators.artwork : contract === FILES[DRAFTS.length + 1] ? validators['scene-artwork'] : null;
    if (!validator) { found.push(`${file}: its $schema is not an artwork contract the layer reads`); continue; }
    if (!validator(doc)) { found.push(...said(file, validator.errors)); continue; }
    for (const [id, asset] of Object.entries(doc.assets)) {
      if (artwork[id]) found.push(`${file}: artwork ${id} is already declared in ${artwork[id].catalog}`);
      artwork[id] = { ...asset, dir: path.join(path.dirname(path.join(ROOT, file)), 'artwork'), catalog: file };
    }
  }
  // The motifs, and every set's recipes, each id one across the sets (an asset's is one across the catalogs).
  const pc = layer.photocraft ?? {}, motifs = pc.motifs ? folder(path.join(ROOT, pc.motifs)) : {};
  for (const [id, m] of Object.entries(motifs)) {
    if (!validators.motif(m)) found.push(...said(`${pc.motifs}/${id}.json`, validators.motif.errors));
    else if (m.id !== id) found.push(`${pc.motifs}/${id}.json: its id is ${m.id}, not its file's name`);
  }
  /** @type {Record<string, any>} */
  const recipes = {};
  /** @type {Record<string, { recipes: string, catalog: string, gallery?: string }>} */
  const recipeSet = {};
  for (const set of pc.sets ?? []) {
    for (const [id, r] of Object.entries(folder(path.join(ROOT, set.recipes)))) {
      if (recipes[id]) { found.push(`${set.recipes}/${id}.json: recipe ${id} is already in ${recipeSet[id].recipes}`); continue; }
      if (!validators.recipe(r)) found.push(...said(`${set.recipes}/${id}.json`, validators.recipe.errors));
      else if (r.id !== id) found.push(`${set.recipes}/${id}.json: its id is ${r.id}, not its file's name`);
      recipes[id] = r;
      recipeSet[id] = set;
    }
    if (!(layer.artwork ?? []).includes(set.catalog)) found.push(`data/layer.json photocraft sets: ${set.catalog} is none of the layer's artwork catalogs`);
  }
  // The VectorCraft recipes (scripts/crafted.mjs makes them): each a document whose named layers are the assets it makes, one id across the catalogs.
  const vc = layer.vectorcraft, crafted = vc ? folder(path.join(ROOT, vc.recipes)) : {};
  for (const [id, r] of Object.entries(crafted)) {
    if (!validators.crafted(r)) found.push(...said(`${vc.recipes}/${id}.json`, validators.crafted.errors));
    else if (r.id !== id) found.push(`${vc.recipes}/${id}.json: its id is ${r.id}, not its file's name`);
    else if (recipes[id]) found.push(`${vc.recipes}/${id}.json: recipe ${id} is already in ${recipeSet[id].recipes}`);
    else for (const [asset, l] of Object.entries(r.layers)) if (!r.steps.some((/** @type {any} */ s) => s.command === 'layer.new' && s.params?.name === l.layer)) found.push(`${vc.recipes}/${id}.json: ${asset} names layer ${l.layer}, which no layer.new step makes`);
  }
  if (vc && !(layer.artwork ?? []).includes(vc.catalog)) found.push(`data/layer.json vectorcraft: ${vc.catalog} is none of the layer's artwork catalogs`);
  // What a picture is drawn after is artwork the catalogs keep (a cut-out it redraws with moving parts).
  for (const [id, r] of Object.entries(crafted)) for (const a of /** @type {any} */ (r).after ?? []) if (!Object.hasOwn(artwork, a)) found.push(`${vc.recipes}/${id}.json: drawn after ${a}, which no catalog keeps`);
  // The faces' recorded metrics a look may name, each held to its contract.
  const metricsDir = path.join(DESIGN, 'data/metrics');
  if (fs.existsSync(metricsDir)) for (const [id, m] of Object.entries(folder(metricsDir))) if (!validators.metrics(m)) found.push(...said(`data/metrics/${id}.json`, validators.metrics.errors));
  // An ecosystem's product marks (scripts/marks.mjs makes their recipes), each held to its contract.
  const marksDir = path.join(DESIGN, 'data/marks'), marks = fs.existsSync(marksDir) ? folder(marksDir) : {};
  for (const [id, m] of Object.entries(marks)) {
    if (!validators.marks(m)) found.push(...said(`data/marks/${id}.json`, validators.marks.errors));
    else if (m.id !== id) found.push(`data/marks/${id}.json: its id is ${m.id}, not its file's name`);
  }
  // A landscape read by reference (scripts/landscape.mjs makes its tiles outside the repository), each held to its contract.
  const landscapesDir = path.join(DESIGN, 'data/landscapes'), landscapes = fs.existsSync(landscapesDir) ? folder(landscapesDir) : {};
  for (const [id, l] of Object.entries(landscapes)) {
    if (!validators.landscape(l)) found.push(...said(`data/landscapes/${id}.json`, validators.landscape.errors));
    else if (l.id !== id) found.push(`data/landscapes/${id}.json: its id is ${l.id}, not its file's name`);
  }
  const infographics = placedIn(folder(path.join(DESIGN, 'data/infographics')), found, validators.infographic);
  // The sheets, each held to its contract when it is checked (scripts/sheet.mjs sheetProblems), as an infographic is.
  const sheets = layer.sheet ? folder(path.join(ROOT, layer.sheet.folder)) : {};
  const diagrams = new Set(fs.readdirSync(path.join(ROOT, layer.diagrams)).filter((n) => n.endsWith('.json')).map((n) => path.basename(n, '.json')));
  // The engine reads the files the data names through the layer (src/lib/infographic/engine.js), and serves its artwork from here.
  const read = (/** @type {string} */ p) => json(path.join(ROOT, p)), exists = (/** @type {string} */ p) => fs.existsSync(path.join(ROOT, p));
  return { layer, words, types, looks, effects: effects.effects ?? {}, hooks, artwork, motifs, recipes, recipeSet, crafted, marks, landscapes, infographics, sheets, diagrams, found, read, exists, artworkPath: ARTWORK_PATH };
}
/** @typedef {ReturnType<typeof loadLayer>} Layer */

/** The thing at the far end of a trace’s last link is its button in both views. @param {any} X @param {any} flow */
export function traceButton(X, flow) {
  const last = flow.steps.flat().at(-1);
  return X.links.find((/** @type {any} */ link) => link.id === last)?.to;
}

/** A thing translated from its infographic’s coordinates into the containing page.
 * @param {any} t @param {string} id @param {string} prefix @param {number[]} at */
function placeThing(t, id, prefix, [dx, dy]) {
  const point = (/** @type {number[]} */ q) => [q[0] + dx, q[1] + dy];
  const box = (/** @type {number[]} */ b) => [...point(b), b[2], b[3]];
  const each = (/** @type {Record<string, number[]>} */ entries, /** @type {(v: number[]) => number[]} */ move) => Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, move(v)]));
  return { ...t, id, ...(t.spatial?.on ? { spatial: { ...t.spatial, on: prefix + t.spatial.on } } : {}),
    ...(t.box ? { box: box(t.box) } : {}), ...(t.boxes ? { boxes: each(t.boxes, box) } : {}), ...(t.points ? { points: each(t.points, point) } : {}) };
}

/**
 * The infographics as everything else reads them: one that places others (its placed) has their things, links and flows put in before its own,
 * read where they live, their ids prefixed and every box, point and route moved by where each stands. One that breaks its contract stays as it is,
 * so its own check says why; a placement that cannot be made is found.
 *
 * A placement may leave things out (without): the things and links it names, every link from or to a thing left out, every flow that plays a link
 * left out, and every track on a thing or a trace left out. And it may swap infographics placed beneath it for others (swap: a card for another
 * version of it): each is drawn in the other's place, at its spot and with its prefix, and the one swapped in is read without that swap, so it
 * may place the one it stands in for.
 * @param {Record<string, any>} raw @param {string[]} found @param {import('ajv').ValidateFunction} valid @returns {Record<string, any>}
 */
function placedIn(raw, found, valid) {
  /** @type {Record<string, any>} */
  const out = {};
  const active = new Set();
  /** @param {string} id @param {Map<string, { to: string, used: boolean }>} [swaps] the swaps an edition above makes @returns {any} */
  function resolve(id, swaps = new Map()) {
    const plain = !swaps.size;
    if (plain && Object.hasOwn(out, id)) return out[id];
    const doc = raw[id];
    if (!doc?.placed || !valid(doc)) return plain ? (out[id] = doc) : doc;
    active.add(id);
    /** @type {any[]} */ const things = [], links = [], flows = [], tracks = [];
    for (const p of doc.placed) {
      const swapped = swaps.get(p.infographic), name = swapped ? swapped.to : p.infographic;
      if (swapped) swapped.used = true;
      const below = new Map([...swaps].filter(([k]) => k !== p.infographic));
      /** @type {[string, { to: string, used: boolean }][]} */ const declared = [];
      for (const [from, to] of Object.entries(p.swap ?? {})) {
        if (!Object.hasOwn(raw, to)) { found.push(`data/infographics/${id}.json placed ${p.infographic}: swaps in ${to}, which is none of the layer's infographics`); continue; }
        if (below.has(from)) continue;
        const s = { to: /** @type {string} */ (to), used: false };
        below.set(from, s);
        declared.push([from, s]);
      }
      if (!Object.hasOwn(raw, name)) { found.push(`data/infographics/${id}.json placed: ${name} is none of the layer's infographics`); continue; }
      if (active.has(name)) { found.push(`data/infographics/${id}.json: placement cycle through ${name}`); continue; }
      const src = resolve(name, below), pre = p.as === '' ? '' : `${p.as ?? p.infographic}-`, [dx, dy] = p.at;
      for (const [from] of declared.filter(([, s]) => !s.used)) found.push(`data/infographics/${id}.json placed ${p.infographic}: swaps ${from}, which nothing it places places`);
      if (src.structure) { found.push(`data/infographics/${id}.json placed: ${name} reads a structure, and only things, links and flows are placed`); continue; }
      const placedThings = [...(src.things ?? [])];
      if (p.onEachPlacement) {
        if (!valid(raw[name])) { found.push(...said(`data/infographics/${name}.json`, valid.errors)); continue; }
        const children = raw[name].placed ?? [];
        if (!children.length) found.push(`data/infographics/${id}.json: onEachPlacement names ${name}, which has no placements`);
        for (const child of children) {
          const alias = child.as ?? child.infographic;
          for (const t of p.onEachPlacement) placedThings.push(placeThing(t, alias ? `${t.id}-${alias}` : t.id, alias ? alias + '-' : '', child.at));
        }
      }
      // What it leaves out, and what goes with it.
      const { left, goneLinks, goneFlows, goneTrack } = omittedParts(placedThings, src.links ?? [], src.flows ?? [], p.without ?? []);
      for (const w of left) if (!placedThings.some((/** @type {any} */ t) => t.id === w) && !(src.links ?? []).some((/** @type {any} */ l) => l.id === w)) found.push(`data/infographics/${id}.json placed ${p.infographic}: leaves out ${w}, which is none of its things or links`);
      const point = (/** @type {number[]} */ q) => [q[0] + dx, q[1] + dy];
      for (const t of placedThings) if (!left.has(t.id)) things.push(placeThing(t, pre + t.id, pre, p.at));
      for (const l of src.links ?? []) if (!goneLinks.has(l.id)) links.push({ ...l, id: pre + l.id, from: pre + l.from, to: pre + l.to, ...(l.via ? { via: l.via.map(point) } : {}), ...(l.route ? { route: l.route.map(point) } : {}) });
      for (const f of src.flows ?? []) if (!goneFlows.has(f.id)) flows.push({ ...f, id: pre + f.id, steps: f.steps.map((/** @type {string[]} */ s) => s.map((x) => pre + x)), ...(f.said ? { said: { ...f.said, thing: pre + f.said.thing } } : {}) });
      // Its tracks, each thing, link and trace they name prefixed (a card's shot on itself, its panels' pops); a move along a path is not placed.
      for (const x of src.tracks ?? []) {
        if (goneTrack(x)) continue;
        if (x.path !== undefined) { found.push(`data/infographics/${id}.json placed: ${p.infographic} moves a thing along a path, and paths are not placed`); continue; }
        const y = { ...x };
        for (const k of ['act', 'print', 'who', 'move', 'tween', 'trace']) if (typeof y[k] === 'string') y[k] = pre + y[k];
        for (const k of ['shot', 'flow']) if (Array.isArray(y[k])) y[k] = y[k].map((/** @type {string} */ v) => pre + v);
        tracks.push(y);
      }
    }
    const { placed, ...own } = doc;
    active.delete(id);
    // A local thing may rebind a face of a placed thing. Its position and order in the drawing survive.
    const byId = new Map(things.map((t, i) => [t.id, i]));
    if (byId.size !== things.length) found.push(`data/infographics/${id}.json: placed things share an id; give their placements distinct prefixes`);
    const localIds = new Set();
    for (const t of doc.things ?? []) {
      if (localIds.has(t.id)) found.push(`data/infographics/${id}.json: duplicate local thing id ${t.id}`);
      localIds.add(t.id);
      const i = byId.get(t.id);
      if (i === undefined) things.push(t); else things[i] = merge(things[i], t);
    }
    const made = { ...own, things, links: [...links, ...(doc.links ?? [])], flows: [...flows, ...(doc.flows ?? [])], ...(tracks.length || doc.tracks ? { tracks: [...tracks, ...(doc.tracks ?? [])] } : {}) };
    return plain ? (out[id] = made) : made;
  }
  for (const id of Object.keys(raw)) resolve(id);
  return out;
}

/**
 * The commands a recipe comes to: each command as it is, and each motif it uses put in place, every "@name" in the motif's commands the value the
 * recipe gives for that parameter, else the parameter's default. What cannot be put in place is found: a motif there is not, a value for a parameter
 * the motif does not take, a parameter given no value and with no default. The commands are then held to the recipe contract, as one recipe.
 * @param {{ motifs: Record<string, any>, recipes?: any }} L @param {any} r
 * @returns {{ ops: any[], found: string[], original?: string }}
 */
export function recipeOps(L, r) {
  const found = [], ops = [];
  for (const [i, item] of (r.ops ?? []).entries()) {
    if (Array.isArray(item)) { ops.push(item); continue; }
    const m = L.motifs[item.motif], given = item.with ?? {};
    if (!m) { found.push(`ops/${i}: no motif ${item.motif}`); continue; }
    const params = m.params ?? {};
    for (const k of Object.keys(given)) if (!Object.hasOwn(params, k)) found.push(`ops/${i}: motif ${m.id} takes no ${k}`);
    for (const [k, p] of Object.entries(params)) if (!Object.hasOwn(given, k) && !Object.hasOwn(/** @type {any} */ (p), 'default')) found.push(`ops/${i}: motif ${m.id} needs ${k}`);
    /** @param {any} v @returns {any} */
    const bind = (v) => {
      if (typeof v === 'string' && v.startsWith('@')) {
        const k = v.slice(1);
        if (!Object.hasOwn(params, k)) { found.push(`ops/${i}: motif ${m.id} names ${v}, none of its parameters`); return v; }
        return Object.hasOwn(given, k) ? given[k] : params[k].default;
      }
      if (Array.isArray(v)) return v.map(bind);
      return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, bind(x)])) : v;
    };
    for (const op of m.ops) ops.push(bind(op));
  }
  const { validators } = contracts();
  if (!found.length && !validators.recipe({ ...r, ops })) found.push(...said(`${r.id}, its commands put in place,`, validators.recipe.errors));
  let original;
  if (!found.length && (r.original || r.crop)) {
    original = r.crop ? path.join(DESIGN, r.crop.from) : path.join(DESIGN, 'data/originals', r.original);
    const expected = r.crop?.sha256 ?? path.parse(original).name;
    if (!fs.existsSync(original) || createHash('sha256').update(fs.readFileSync(original)).digest('hex') !== expected) {
      found.push(`${r.id}: missing or mismatched original ${r.crop?.from ?? r.original}`);
    }
  }
  return { ops, found, original };
}

/** @typedef {import('../../../src/lib/infographic/engine.js').Expanded} Expanded */

/** Every choice a set of choices can make. @param {any[]} choices @returns {Record<string, string>[]} */
const everyPath = (choices) => choices.reduce((/** @type {Record<string, string>[]} */ paths, c) => paths.flatMap((p) => c.options.map((/** @type {any} */ o) => ({ ...p, [c.id]: o.id }))), [{}]);

/**
 * What a 2D rig breaks of the one rig grammar's rules (src/lib/spatial-rig.js holds them for every Spatial object): every action an arrival, a pick
 * and a light play declared; each joint after its parent, at home within its range, a slide along an axis, a turn or a growth about a pivot, a light
 * within 0 to 1; each action's keys from at 0 to at 1 in order, every value within its joint's range; every part a joint carries is that joint's.
 * @param {any} type @param {string[]} wanted
 */
export function rigProblems(type, wanted) {
  const name = `type ${type.id}`, rig = type.rig, out = [];
  if (!rig) return [`${name} has no rig: every mark moves`];
  const missing = wanted.filter((a) => !rig.actions?.[a]);
  if (missing.length) out.push(`${name} declares no ${missing.join(', ')} action`);
  /** @type {Map<string, any>} */
  const joints = new Map();
  for (const j of rig.joints) {
    if (joints.has(j.id)) out.push(`${name} ${j.id}: declared twice`);
    if (j.parent && !joints.has(j.parent)) out.push(`${name} ${j.id}: its parent ${j.parent} is not a joint before it`);
    if (!(j.min < j.max && j.home >= j.min && j.home <= j.max)) out.push(`${name} ${j.id}: home ${j.home} is outside ${j.min} to ${j.max}`);
    if (j.type === 'prismatic' && !j.axis) out.push(`${name} ${j.id}: a slide names its axis`);
    if ((j.type === 'revolute' || j.type === 'scale') && !j.at) out.push(`${name} ${j.id}: a turn or a growth names its pivot (at)`);
    if (j.type === 'light' && (j.min < 0 || j.max > 1)) out.push(`${name} ${j.id}: a light runs within 0 to 1`);
    if (j.type === 'scale' && j.min <= 0) out.push(`${name} ${j.id}: a growth stays above 0`);
    joints.set(j.id, j);
  }
  for (const p of type.parts) if (p.joint && !joints.has(p.joint)) out.push(`${name} part ${p.id ?? '?'}: it rides ${p.joint}, which is no joint of it`);
  for (const j of joints.values()) if (!type.parts.some((/** @type {any} */ p) => p.joint === j.id) && ![...joints.values()].some((k) => k.parent === j.id)) out.push(`${name} ${j.id}: it carries no part`);
  for (const [action, a] of Object.entries(rig.actions ?? {})) {
    const at = a.keys.map((/** @type {any} */ x) => x.at);
    if (!(at[0] === 0 && at.at(-1) === 1 && at.every((/** @type {number} */ v, /** @type {number} */ i) => !i || v >= at[i - 1]))) out.push(`${name} action ${action}: keys run from at 0 to at 1, in order`);
    for (const key of a.keys) for (const [id, v] of Object.entries(key.joints)) {
      const j = joints.get(id);
      if (!j) out.push(`${name} action ${action}: ${id} is no joint of it`);
      else if (!(/** @type {number} */ (v) >= j.min && /** @type {number} */ (v) <= j.max)) out.push(`${name} action ${action}: ${id} ${v} is outside ${j.min} to ${j.max}`);
    }
  }
  return out;
}

/** What a type breaks of the rest of its grammar: faces it names, its kind's parts. @param {any} type */
function typeProblems(type) {
  const name = `type ${type.id}`, out = [], faces = new Map((type.faces ?? []).map((/** @type {any} */ f) => [f.id, f.holds]));
  const needs = (/** @type {string | undefined} */ face, /** @type {string} */ holds, /** @type {string} */ part) => {
    if (face === undefined) return;
    if (!faces.has(face)) out.push(`${name} part ${part}: ${face} is no face of it`);
    else if (faces.get(face) !== holds) out.push(`${name} part ${part}: its face ${face} holds ${faces.get(face)}, not ${holds}`);
  };
  for (const p of type.parts) {
    const id = p.id ?? '?';
    if (p.when && !p.when.startsWith('@') && !faces.has(p.when)) out.push(`${name} part ${id}: ${p.when} is no face of it`);
    if (p.text) needs(p.text.face, 'words', id);
    if (p.row) { needs(p.row.glyph?.face, 'glyph', id); needs(p.row.words.face, 'words', id); if (p.row.detail) needs(p.row.detail.face, 'words', id); }
    if (p.glyph) needs(p.glyph.face, 'glyph', id);
    if (p.image) needs(p.image.face, 'artwork', id);
    const linkPart = Boolean(p.route || p.head);
    if (type.kind === 'link' && !linkPart) out.push(`${name} part ${id}: a link's parts are routes and heads`);
    if (type.kind !== 'link' && linkPart) out.push(`${name} part ${id}: only a link's parts follow a route`);
    if (type.kind === 'dot' && !p.circle) out.push(`${name} part ${id}: a dot is drawn in circles`);
  }
  if (type.kind === 'dot' && !type.trail) out.push(`${name}: a dot declares its trail`);
  return out;
}

/**
 * Every way an infographic breaks its contract, a name it uses, a token it draws with, a rule of a type it uses, a rule of its time on any trace, or
 * the geometry its structure is held to; [] when it holds.
 * @param {Layer} L @param {string} id @returns {string[] & { checked: number }}
 */
export function problems(L, id) {
  const file = `data/infographics/${id}.json`, ig = L.infographics[id], out = [...L.found], { validators, SCHEMAS } = contracts();
  const done = (/** @type {number} */ checked) => Object.assign(out, { checked });
  if (!ig) return Object.assign([`${file}: there is no such infographic`], { checked: 0 });
  if (!validators.infographic(ig)) return Object.assign([...out, ...said(file, validators.infographic.errors)], { checked: 0 });
  if (ig.id !== id) out.push(`${file}: its id is ${ig.id}, not its file's name`);
  if (!L.looks[ig.look]) return Object.assign([...out, `${file} /look: ${ig.look} is none of the looks (${Object.keys(L.looks).join(', ')})`], { checked: 0 });
  if (ig.structure && !L.diagrams.has(ig.structure.diagram)) return Object.assign([...out, `${file} /structure/diagram: ${ig.structure.diagram} is none of the Learning Studio's diagrams`], { checked: 0 });
  if (!ig.structure && (!ig.canvas || !ig.title)) out.push(`${file}: an infographic with no structure gives its canvas and its title`);
  /** @type {Expanded} */
  let X;
  try { X = expand(L, id); } catch (e) { return Object.assign([...out, `${file}: it cannot be laid out: ${/** @type {Error} */ (e).message}`], { checked: 0 }); }
  if (!validators.infographic(X.doc)) return Object.assign([...out, ...said(`${file} (as laid out)`, validators.infographic.errors)], { checked: 0 });
  for (const t of X.things) if (!t.object || !L.types[t.object]) out.push(`${file} thing ${t.id}: it has no type the layer declares`);
  for (const l of X.links) if (!l.route) out.push(`${file} link ${l.id}: it runs nowhere (its ends stand nowhere and it declares no route)`);
  if (out.length > L.found.length) return Object.assign(out, { checked: 0 });
  const glyphs = tokenAt(X.look.tokens, L.layer.glyphs.catalog);
  const given = {
    types: new Set(Object.keys(L.types)), looks: new Set(Object.keys(L.looks)), artwork: new Set(Object.keys(L.artwork)), glyphs: new Set(Object.keys(glyphs)),
    diagrams: L.diagrams, channels: new Set(Object.keys(L.layer.channels)), layers: new Set(L.layer.layers), effects: new Set(Object.keys(L.effects)),
  };
  const refs = references(SCHEMAS.infographic, X.doc, given, L.types);
  out.push(...refs.map((p) => `${file} ${p}`));
  if (refs.length) return done(refs.checked);
  const standing = standingProblems(L, file, X);
  out.push(...standing);
  return done(refs.checked + standing.checked);
}

/** How far a line of words may pass an edge and still sit on it, in pixels. */
const TOLERANCE = 0.5;
/** The part of a line's height below its baseline, as a share of its size, when it has a character that descends; capitals and most figures sit on it. */
const DESCENT = 0.25;
const descends = (/** @type {string} */ line) => /[gjpqy,;()[\]{}|_@$]/.test(line);

/**
 * The lines of words a thing draws, each as the renderer places it (src/lib/infographic/draw.js partSvg, its text and row branches): the line, its
 * left and right x and top and bottom y, the named box its part is drawn in (none: the thing's own), and whether its words are anchored inside that
 * box (a text part's point lies in it; a row is laid out in it, so it always is).
 * @param {any} X @param {any} glyphs @param {any} t @param {any} type
 */
function wordRuns(X, glyphs, t, type) {
  const M = X.look.metrics, runs = [];
  for (const p of type.parts) {
    if (!(p.text || p.row) || !partDrawn(p, t, X.look)) continue;
    const vars = { ...(type.defaults ?? {}), ...(t.vars ?? {}) }, B = p.in ? t.boxes[p.in] : t.box, box = p.in;
    const d = (/** @type {any} */ v) => dimOf(v, { w: B[2], h: B[3], tokens: X.look.tokens, vars });
    const cap = (/** @type {number} */ size, /** @type {number} */ weight) => (M.capHeight[String(weight)] * size) / 1000;
    if (p.text) {
      const W = p.text, words = wordsOn(t, W.face);
      if (!words) continue;
      const [x, y] = typeof W.at === 'string' ? t.points[W.at.slice(1)] : [B[0] + d(W.at[0]), B[1] + d(W.at[1])];
      const size = d(W.size), weight = d(W.weight), upper = (/** @type {string} */ s) => (W.upper ? s.toUpperCase() : s);
      const anchored = x >= B[0] - TOLERANCE && x <= B[0] + B[2] + TOLERANCE && y >= B[1] - TOLERANCE && y <= B[1] + B[3] + TOLERANCE;
      const put = (/** @type {string} */ line, /** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ base) => runs.push({ line, x0, x1, y0: base - cap(size, weight), y1: base + (descends(line) ? DESCENT : 0) * size, box, anchored });
      if (W.separator) {
        // Runs placed one after another, the separator between each; the last tracking is space, not ink.
        const track = W.tracking !== undefined ? d(W.tracking) : 0, gap = W.gap !== undefined ? d(W.gap) : 0;
        let cx = x;
        words.forEach((item, i) => {
          cx += textWidth(M, upper(item), size, weight, false, track) + track;
          if (i < words.length - 1) cx += gap + textWidth(M, W.separator, size, weight) + gap;
        });
        put(words.map(upper).join(` ${W.separator} `), x, cx - track, y);
      } else {
        const lines = W.lineHeight !== undefined ? words : [words.join(' ')], lh = W.lineHeight !== undefined ? d(W.lineHeight) : 0, first = y - ((lines.length - 1) * lh) / 2;
        lines.forEach((line, i) => {
          const w = textWidth(M, upper(line), size, weight, Boolean(W.italic));
          put(upper(line), W.anchor === 'middle' ? x - w / 2 : W.anchor === 'end' ? x - w : x, W.anchor === 'middle' ? x + w / 2 : W.anchor === 'end' ? x : x + w, first + i * lh);
        });
      }
      continue;
    }
    const R = p.row, G = R.glyph, Wd = R.words, name = G ? G.name ?? t.glyph : undefined, lines = wordsOn(t, Wd.face) ?? [], detail = R.detail ? wordsOn(t, R.detail.face) : null;
    const gsize = name ? d(G.size) : 0, [l, r] = name ? glyphs[name].ink : [0, 0], ink = ((r - l) * gsize) / 24, gap = name ? d(R.gap) : 0;
    const size = d(Wd.size), weight = d(Wd.weight), detailW = detail ? textWidth(M, ` ${detail.join(' ')}`, d(R.detail.size), d(R.detail.weight)) : 0;
    const widths = lines.map((/** @type {string} */ s) => textWidth(M, s, size, weight)), content = ink + gap + Math.max(0, ...widths) + detailW, [nx, ny] = t.nudge ?? [0, 0];
    const left = R.align === 'center' ? B[0] + B[2] / 2 - content / 2 + nx : B[0] + d(R.pad ?? 0) + nx, middle = B[1] + B[3] / 2 + ny;
    const lh = Wd.lineHeight !== undefined ? d(Wd.lineHeight) : 0, lift = Wd.lift !== undefined && lines.length > 1 ? d(Wd.lift) : 0;
    const first = middle - ((lines.length - 1) * lh) / 2 + cap(size, weight) / 2 - lift, tx = left + ink + gap;
    /** @param {string} line @param {number} w @param {number} base */
    const put = (line, w, base) => runs.push({ line, x0: tx, x1: tx + w, y0: base - cap(size, weight), y1: base + (descends(line) ? DESCENT : 0) * size, box, anchored: true });
    if (detail) put(`${lines.join(' ')} ${detail.join(' ')}`, textWidth(M, lines.join(' '), size, weight) + detailW, first);
    else lines.forEach((/** @type {string} */ line, /** @type {number} */ i) => put(line, widths[i], first + i * lh));
  }
  return runs;
}

/** The first edge a run of words passes in a box, and by how much: [side, pixels], or null when it stays inside. @param {any} r @param {number[]} b */
function passes(r, b) {
  if (r.x0 < b[0] - TOLERANCE) return ['left', b[0] - r.x0];
  if (r.x1 > b[0] + b[2] + TOLERANCE) return ['right', r.x1 - b[0] - b[2]];
  if (r.y0 < b[1] - TOLERANCE) return ['top', b[1] - r.y0];
  if (r.y1 > b[1] + b[3] + TOLERANCE) return ['bottom', r.y1 - b[1] - b[3]];
  return null;
}

/**
 * What a laid-out infographic, or a sheet laid out as one, breaks as it stands: each thing's and link's type the kind it is, each var a key of its
 * look's token, each type's rig rules and glyphs; every token, paint and effect it draws with (it is drawn once, here, as its page draws it); its time
 * on every path, every moment a number; a Learning Studio diagram's own gates; every thing inside the canvas, every line of words inside its box, its panels and the canvas. [] when it holds.
 * @param {Layer} L @param {string} file @param {any} X @returns {string[] & { checked: number }}
 */
export function standingProblems(L, file, X) {
  /** @type {string[]} */ const out = [];
  let checked = 0;
  const done = () => Object.assign(out, { checked });
  const glyphs = tokenAt(X.look.tokens, L.layer.glyphs.catalog);
  // Each thing's and link's type is the kind it is; each var a key of its look's token; each part a type uses names a layer, effect and glyph there is.
  const used = new Set([...X.things.map((t) => t.object), ...X.links.map((l) => l.object), X.dot]);
  for (const t of X.things) {
    const type = L.types[t.object];
    if (type.kind !== 'mark') out.push(`${file} thing ${t.id}: ${t.object} is a ${type.kind}, not a mark`);
    if (!t.box) out.push(`${file} thing ${t.id}: it stands nowhere (no box)`);
    for (const face of type.faces ?? []) {
      if (!face.required) continue;
      const content = face.holds === 'glyph' ? t.glyph : face.holds === 'artwork' ? t.artwork?.[face.id]?.asset
        : t.faces?.[face.id] ?? wordsOn(t, face.id);
      if (!content) out.push(`${file} thing ${t.id}: ${type.id} requires ${face.holds} on its ${face.id} face`);
    }
    const drawn = type.parts.filter((/** @type {any} */ p) => partDrawn(p, t, X.look));
    for (const p of drawn) if (p.in && !t.boxes?.[p.in]) out.push(`${file} thing ${t.id}: its type draws in its ${p.in} box, which it has not`);
    for (const p of drawn) for (const ref of [p.line?.from, p.line?.to, p.circle?.at, p.ellipse?.at, p.text?.at, p.glyph?.at].filter((v) => typeof v === 'string')) {
      if (!t.points?.[ref.slice(1)]) out.push(`${file} thing ${t.id}: its type reaches its point ${ref.slice(1)}, which it has not`);
    }
    for (const [v, tokenPath] of Object.entries(type.vars ?? {})) {
      const value = t.vars?.[v] ?? type.defaults?.[v];
      checked += 1;
      // A look that lacks the token a var names is found, not thrown: every other finding still stands.
      let values = null;
      try { values = tokenAt(X.look.tokens, /** @type {string} */ (tokenPath)); } catch { out.push(`${file} thing ${t.id}: ${t.object} takes its ${v} from ${tokenPath}, which the ${X.look.id} look has not`); continue; }
      if (value === undefined) out.push(`${file} thing ${t.id}: its ${v} is not given and ${t.object} has no default`);
      else if (!Object.hasOwn(values, value)) out.push(`${file} thing ${t.id}: ${v} ${value} is none of the look's ${tokenPath}`);
    }
    for (const v of Object.keys(t.vars ?? {})) if (!type.vars?.[v]) out.push(`${file} thing ${t.id}: ${t.object} has no var ${v}`);
  }
  for (const l of X.links) {
    const type = L.types[l.object];
    if (type.kind !== 'link') out.push(`${file} link ${l.id}: ${l.object} is a ${type.kind}, not a link`);
    if (l.means !== undefined && type.vars?.means) { checked += 1; const meanings = tokenAt(X.look.tokens, type.vars.means); if (!Object.hasOwn(meanings, l.means)) out.push(`${file} link ${l.id}: it means ${l.means}, which the look's meanings do not draw`); }
  }
  if (L.types[X.dot]?.kind !== 'dot') out.push(`${file}: ${X.dot} is no dot`);
  const wanted = [...new Set([L.layer.flow.arrive, L.layer.flow.pick, L.layer.flow.lights.action])];
  for (const tid of used) {
    const type = L.types[tid];
    out.push(...typeProblems(type).map((p) => `${file} ${p}`));
    if (type.kind === 'mark') out.push(...rigProblems(type, wanted).map((p) => `${file} ${p}`));
    for (const p of type.parts) {
      const name = p.glyph?.name ?? p.row?.glyph?.name;
      if (name && !Object.hasOwn(glyphs, name)) out.push(`${file} type ${tid}: its glyph ${name} is none of the look's`);
    }
  }
  if (out.length) return done();
  // Every token, paint and effect it draws with resolves in its look: it is drawn once, here, as the page will draw it.
  /** @type {string} */
  let drawing;
  try { drawing = drawSvg(X, { prefix: 'check' }); } catch (e) { out.push(`${file}: it cannot be drawn in the ${X.look.id} look: ${/** @type {Error} */ (e).message}`); return done(); }
  // Every number it draws is one: a size its look's metrics cannot measure would otherwise draw nowhere, silently.
  const lost = /\s([a-z-]+)="[^"]*\b(NaN|Infinity)\b/.exec(drawing);
  if (lost) out.push(`${file}: it draws ${lost[1]} as ${lost[2]} in the ${X.look.id} look (a size, weight or token its look's metrics cannot measure)`);
  // Its time, on every trace: every track and chapter within it, every tween within its channel's range, every moment of every path a number.
  /** @type {any} */
  let time;
  try { time = timeOf(L, X); } catch (e) { out.push(`${file}: its time cannot be laid out: ${/** @type {Error} */ (e).message}`); return done(); }
  const S = time.scene;
  for (const [i, x] of (X.tracks ?? []).entries()) {
    if (!x.trace && X.flows.length && x.start + (x.seconds ?? 0) > time.opened + 1e-9) out.push(`${file} /tracks/${i}: with no trace it plays before the traces, in the opening (${time.opened} seconds)`);
    if (x.tween !== undefined) {
      const C = L.layer.channels[x.channel];
      if (![x.from, x.to].every((v) => v >= C.min && v <= C.max)) out.push(`${file} /tracks/${i}: ${x.channel} runs ${C.min} to ${C.max}`);
      if (!X.things.some((t) => t.id === x.tween) && !X.links.some((l) => l.id === x.tween)) out.push(`${file} /tracks/${i}: ${x.tween} is no thing or link of it`);
    }
    if (x.trace) { const o = time.options.find((/** @type {any} */ p) => p.id === x.trace); if (o && o.from + x.start + (x.seconds ?? 0) > o.to + 1e-9) out.push(`${file} /tracks/${i}: it runs past its trace's end (${(o.to - o.from).toFixed(2)} seconds)`); }
  }
  const T = TIMELINE.make(S, time.settings), finite = (/** @type {any} */ v) => typeof v !== 'number' || Number.isFinite(v);
  for (const picked of everyPath(S.choices)) {
    const P = T.path(picked);
    if (!(P.seconds > 0 && Number.isFinite(P.seconds))) { out.push(`${file}: on ${JSON.stringify(picked)} it lasts ${P.seconds} seconds`); continue; }
    const moments = [0, P.seconds, ...S.tracks.flatMap((/** @type {any} */ x) => [x.start, x.start + (x.seconds ?? 0)]).flatMap((a) => [a - 1e-10, a, a + 1e-10]).map((a) => P.played(Math.max(0, Math.min(S.time.seconds, a))))];
    for (const a of moments) {
      const at = P.at(P.authored(a));
      const bad = at.dots.some((/** @type {any} */ d) => !Number.isFinite(d.u)) || Object.values(at.opacity).some((v) => !finite(v)) || Object.values(at.values).some((v) => !finite(v))
        || Object.values(at.place).some((/** @type {any} */ p) => !p.at.every(Number.isFinite));
      if (bad) { out.push(`${file}: on ${JSON.stringify(picked)} at ${a.toFixed(3)} seconds a moment is not a number`); break; }
    }
    checked += moments.length;
  }
  // The geometry it is held to: a Learning Studio diagram's own gates (the app's lint, in this look); every thing inside the canvas.
  if (X.spec) for (const p of lintDiagram(X.spec, { theme: X.look.tokens, metrics: X.look.metrics })) out.push(`${file}: the diagram in the ${X.look.id} look: ${p}`);
  for (const t of X.things) {
    const [x, y, w, h] = t.box;
    if (x < -1e-6 || y < -1e-6 || x + w > X.W + 1e-6 || y + h > X.H + 1e-6) out.push(`${file} thing ${t.id}: it stands outside the canvas`);
  }
  // Every line of words a thing draws stays inside the box it is drawn in, then the panels that hold the thing (innermost first), then the canvas: the first it runs out of is said.
  const spilled = new Set();
  for (const t of X.things) {
    const panels = X.things.filter((o) => o !== t && o.box[0] <= t.box[0] + TOLERANCE && o.box[1] <= t.box[1] + TOLERANCE && o.box[0] + o.box[2] >= t.box[0] + t.box[2] - TOLERANCE && o.box[1] + o.box[3] >= t.box[1] + t.box[3] - TOLERANCE)
      .sort((a, b) => a.box[2] * a.box[3] - b.box[2] * b.box[3]);
    for (const r of wordRuns(X, glyphs, t, L.types[t.object])) {
      const holders = [...(r.anchored ? [[r.box ? `its ${r.box} box` : 'its box', r.box ? t.boxes[r.box] : t.box]] : []), ...panels.map((o) => [o.id, o.box]), ['the canvas', [0, 0, X.W, X.H]]];
      for (const [where, b] of holders) {
        const hit = passes(r, b);
        if (!hit) continue;
        spilled.add(`${file} thing ${t.id}: its words "${r.line}" run ${Math.round(hit[1])} past the ${hit[0]} edge of ${where}`);
        break;
      }
    }
  }
  out.push(...spilled);
  return done();
}

/** The words a thing shows on a face, for the text version and the Spatial view's labels. */
export { wordsOn };
/** The engine, as the app ships it: the design lays out, times and words its infographics with it. */
export { fill, themeOf, lookOf, expand, kitOf, stepWords, timeOf };
/** What a contract's validator found, one line each (a sheet's checks say it as an infographic's do). */
export { said as findings };

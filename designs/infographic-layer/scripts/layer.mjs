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
import { lintDiagram } from '../../../src/lib/learning-diagram.js';
import { merge, fill, themeOf, lookOf, expand, kitOf, stepWords, timeOf } from '../../../src/lib/infographic/engine.js';
import { references } from '../../scene-layer/scripts/layer.mjs';
import { tokenAt, drawSvg, wordsOn, drawn as partDrawn } from './draw.mjs';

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
const DRAFTS = ['infographic', 'type', 'look', 'effects', 'layer', 'hooks', 'recipe', 'motif', 'artwork', 'sheet', 'flow-layouts', 'flow-layouts-observed'];
const FILES = [...DRAFTS.map((n) => path.join(DESIGN, 'contracts', `${n}.draft.schema.json`)), path.join(ROOT, 'contracts/editor/ui/hooks.schema.json'), path.join(ROOT, 'designs/scene-layer/contracts/artwork.draft.schema.json')];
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
  const infographics = folder(path.join(DESIGN, 'data/infographics'));
  // The sheets, each held to its contract when it is checked (scripts/sheet.mjs sheetProblems), as an infographic is.
  const sheets = layer.sheet ? folder(path.join(ROOT, layer.sheet.folder)) : {};
  const diagrams = new Set(fs.readdirSync(path.join(ROOT, layer.diagrams)).filter((n) => n.endsWith('.json')).map((n) => path.basename(n, '.json')));
  // The engine reads the files the data names through the layer (src/lib/infographic/engine.js), and serves its artwork from here.
  const read = (/** @type {string} */ p) => json(path.join(ROOT, p)), exists = (/** @type {string} */ p) => fs.existsSync(path.join(ROOT, p));
  return { layer, words, types, looks, effects: effects.effects ?? {}, hooks, artwork, motifs, recipes, recipeSet, infographics, sheets, diagrams, found, read, exists, artworkPath: ARTWORK_PATH };
}
/** @typedef {ReturnType<typeof loadLayer>} Layer */

/**
 * The commands a recipe comes to: each command as it is, and each motif it uses put in place, every "@name" in the motif's commands the value the
 * recipe gives for that parameter, else the parameter's default. What cannot be put in place is found: a motif there is not, a value for a parameter
 * the motif does not take, a parameter given no value and with no default. The commands are then held to the recipe contract, as one recipe.
 * @param {{ motifs: Record<string, any>, recipes?: any }} L @param {any} r
 * @returns {{ ops: any[], found: string[] }}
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
  if (!found.length && r.original) {
    original = path.join(DESIGN, 'data/originals', r.original);
    if (!fs.existsSync(original) || createHash('sha256').update(fs.readFileSync(original)).digest('hex') !== path.parse(original).name) {
      found.push(`${r.id}: missing or mismatched original ${r.original}`);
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

/**
 * What a laid-out infographic, or a sheet laid out as one, breaks as it stands: each thing's and link's type the kind it is, each var a key of its
 * look's token, each type's rig rules and glyphs; every token, paint and effect it draws with (it is drawn once, here, as its page draws it); its time
 * on every path, every moment a number; a Learning Studio diagram's own gates; every thing inside the canvas. [] when it holds.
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
      if (value === undefined) out.push(`${file} thing ${t.id}: its ${v} is not given and ${t.object} has no default`);
      else if (!Object.hasOwn(tokenAt(X.look.tokens, /** @type {string} */ (tokenPath)), value)) out.push(`${file} thing ${t.id}: ${v} ${value} is none of the look's ${tokenPath}`);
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
  return done();
}

/** The words a thing shows on a face, for the text version and the Spatial view's labels. */
export { wordsOn };
/** The engine, as the app ships it: the design lays out, times and words its infographics with it. */
export { fill, themeOf, lookOf, expand, kitOf, stepWords, timeOf };
/** What a contract's validator found, one line each (a sheet's checks say it as an infographic's do). */
export { said as findings };

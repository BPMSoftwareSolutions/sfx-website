// @ts-check
/**
 * The scene layer's loader and checks (designs/scene-layer). Everything a scene needs is read from data and held to the layer's draft contracts, and no
 * scene is named here. check.mjs prints what it finds; serve.mjs refuses to draw a scene it finds anything in. These are the checks the consumer's
 * agent loop will hold a model's scene to, so an agent and the loop build a scene with the same tools (docs/contract-driven-spatial.md, a scene is data).
 *
 *   import { loadLayer, problems } from './layer.mjs';
 *   const L = loadLayer();          // the layer's settings, the catalog of object types, the spatial settings and every scene, from disk
 *   problems(L, sceneId)            // -> string[] (and .checked): every way the scene breaks its contract, a reference it makes, a rule of its time
 *                                   //    or of its series, or a rig rule of a type it uses; [] when it holds
 *   linesOf(L, scene)               // each line with the voice it is spoken in and its clip, where scripts/voice.mjs has spoken it (L.clips)
 *   timeOf(L, scene)                // the scene's time as its page plays it (scripts/timeline.js), each spoken line given room for its voice
 *   clipFile(text, voice, pitch, pace), holdClips(list, file)   // a clip's name; what a list of clips breaks of contracts/voice.draft.schema.json
 *
 * References are the contract's: an array marked x-ids names a collection (its strings, or its items' ids, each once; added to a collection given
 * under the same name); a value marked x-ref names a member of one ("catalog", "views" and "units" are given: the catalog's types, the spatial
 * policy's camera presets and the layer's units; "glyphs" the app's icons, for the layer's own file), or, as { actionOfThing: <member> }, an action of
 * the type of the thing its sibling member names, or, as { idOf: <member> }, the id of an item of its sibling array; an object marked x-ref-keys takes
 * as keys the members of a collection (a string, its name) or, as { faceOfObject: <member> }, the faces of the type its sibling member names; as
 * { wayOfThing: <member> }, a value names a way of the type of the thing its sibling member names. A new member that names something is checked by
 * declaring it in the contract.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { standSolids, modelOf as solidModelOf } from './solids.mjs';
import { expandRecipes, RECIPE_SCHEMA } from './recipes.mjs';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
const app = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const { rigProblems: shippedRigProblems } = await app('src/lib/spatial-rig.js');
/**
 * The rig rules a type holds. A type every part of which is a drawing (a Flat drawing stood in relief: designs/infographic-layer/scripts/relief.mjs)
 * moves a picture on a page, not a mechanism: its joints are its 2D type's, held to that type's rules where the 2D type is checked, so the rules of
 * contact (a pivot touching what it turns, a slide staying on what it slides on) are not its own; it holds what makes a rig a rig: the actions a pick and
 * an arrival play, each joint after its parent with its home in its range, and every action's keys from at 0 to at 1 in order, each joint they name one
 * of its own and within its range. Every other type holds the shipped rules (src/lib/spatial-rig.js) as it always has. A light joint (a lamp that turns
 * on, a mark that pops in) moves nothing, so the shipped rules, which know only joints that turn or slide, hold it as a joint that stays where it is:
 * its parts touch what they ride on. Its own rules are a light's: its range within 0 to 1, its home and every key within its range.
 * @param {string} name @param {any[]} fixed @param {any} rig @param {{ wanted: string[] }} options
 */
const rigProblems = (name, fixed, rig, options) => {
  const parts = [...fixed, ...(rig?.joints ?? []).flatMap((/** @type {any} */ j) => j.parts)];
  if (!rig || !parts.length || parts.some((/** @type {any} */ p) => p.mesh !== 'drawing')) {
    const lights = new Map((rig?.joints ?? []).filter((/** @type {any} */ j) => j.type === 'light').map((/** @type {any} */ j) => [j.id, j]));
    if (!lights.size) return shippedRigProblems(name, fixed, rig, options);
    const still = {
      ...rig,
      joints: rig.joints.map((/** @type {any} */ j) => (lights.has(j.id) ? { ...j, type: 'prismatic', axis: 'y', min: 0, max: 1e-9, home: 0 } : j)),
      actions: Object.fromEntries(Object.entries(rig.actions ?? {}).map(([id, a]) => [id, { ...a, keys: /** @type {any[]} */ (a.keys).map((k) => ({ ...k, joints: Object.fromEntries(Object.entries(k.joints).filter(([j]) => !lights.has(j))) })) }])),
    };
    const out = shippedRigProblems(name, fixed, still, options);
    for (const j of lights.values()) if (!(j.min >= 0 && j.max <= 1 && j.min < j.max && j.home >= j.min && j.home <= j.max)) out.push(`${name} ${j.id}: a light runs within 0 to 1, its home in its range`);
    for (const [action, a] of Object.entries(rig.actions ?? {})) for (const key of a.keys) for (const [id, v] of Object.entries(key.joints)) {
      const j = lights.get(id);
      if (j && !(/** @type {number} */ (v) >= j.min && /** @type {number} */ (v) <= j.max)) out.push(`${name} action ${action}: ${id} ${v} is outside ${j.min} to ${j.max}`);
    }
    return out;
  }
  const out = [], missing = options.wanted.filter((a) => !rig.actions?.[a]), joints = new Map();
  if (missing.length) out.push(`${name} declares no ${missing.join(', ')} action`);
  for (const j of rig.joints) {
    if (j.parent && !joints.has(j.parent)) out.push(`${name} ${j.id}: its parent ${j.parent} is not a joint before it`);
    if (!(j.min < j.max && j.home >= j.min && j.home <= j.max)) out.push(`${name} ${j.id}: home ${j.home} is outside ${j.min} to ${j.max}`);
    joints.set(j.id, j);
  }
  for (const [action, a] of Object.entries(rig.actions ?? {})) {
    const at = /** @type {any[]} */ (a.keys).map((x) => x.at);
    if (!(at[0] === 0 && at.at(-1) === 1 && at.every((v, i) => !i || v >= at[i - 1]))) out.push(`${name} action ${action}: keys run from at 0 to at 1, in order`);
    for (const key of a.keys) for (const [id, v] of Object.entries(key.joints)) {
      const j = joints.get(id);
      if (!j) out.push(`${name} action ${action}: ${id} is no joint of it`);
      else if (!(/** @type {number} */ (v) >= j.min && /** @type {number} */ (v) <= j.max)) out.push(`${name} action ${action}: ${id} ${v} is outside ${j.min} to ${j.max}`);
    }
  }
  return out;
};
const { containmentProblems } = await app('src/lib/scene-containment.js');
const { spatialPolicy, resolvePalette } = await app('src/policy/learning-spatial.js');
const { iconNames } = await app('src/views/workbench/icons.js');
await import(pathToFileURL(path.join(DESIGN, 'scripts/timeline.js')).href);
/** @type {any} */
const TIMELINE = /** @type {any} */ (globalThis).SFXTimeline;
// A scene may play a run of a model (scene.model): the simulation layer's one engine runs it, in a page and here alike, its formulas read by the
// workspace layer's math.
await import(pathToFileURL(path.join(ROOT, 'public/js/simulation-model.js')).href);
const { evaluate: evaluateFormula } = await app('src/lib/workspace/math.js');
/** The model engine. @type {any} */
export const MODEL_ENGINE = /** @type {any} */ (globalThis).SFXModel;
/** The engine's own script, for a page that plays a scene with a model. */
export const MODEL_SCRIPT = '/public/js/simulation-model.js';
/**
 * The model a scene plays, read where it lives and resolved at the params given (its defaults, unless a host gives a situation's), or null when the
 * scene plays none. @param {any} scene @param {Record<string, unknown>} [given]
 */
export function modelOf(scene, given = {}) {
  if (!scene?.model) return null;
  return MODEL_ENGINE.resolve(json(path.join(ROOT, scene.model.file)), given, evaluateFormula);
}
/**
 * What a scene that plays a model names that the model does not have: a population or a stage its populations count, a state or a stage its piles
 * hold, a stage its flows follow; and what the model itself finds at its defaults. @param {any} scene @param {string} file
 */
function modelProblems(scene, file) {
  if (!scene.model) return [];
  if (!fs.existsSync(path.join(ROOT, scene.model.file))) return [`${file}: its model ${scene.model.file} is not there`];
  // A stage may stand only in some situations (a dispatch queue only with queued calls), so a scene may name any stage the model declares.
  const R = modelOf(scene), out = R.found.map((/** @type {string} */ f) => `${file}: model ${R.id}: ${f}`);
  const declared = new Map(json(path.join(ROOT, scene.model.file)).stages.map((/** @type {any} */ s) => [s.id, s]));
  for (const p of scene.populations ?? []) {
    if (p.count.population && !R.populations[p.count.population]) out.push(`${file} population ${p.id}: the model has no population ${p.count.population}`);
    if (p.count.units && !declared.get(p.count.units)?.units) out.push(`${file} population ${p.id}: the model has no stage with units named ${p.count.units}`);
  }
  for (const p of scene.piles ?? []) {
    for (const s of p.states) if (!R.states[s]) out.push(`${file} pile ${p.id}: the model has no state ${s}`);
    if (p.stage && !declared.has(p.stage)) out.push(`${file} pile ${p.id}: the model has no stage ${p.stage}`);
  }
  for (const f of scene.flows ?? []) if (!declared.has(f.stage)) out.push(`${file} flow ${f.id}: the model has no stage ${f.stage}`);
  // A population that holds what its members record names what the model's items carry; reads are the model's polls; attempts are a call stage's.
  const model = json(path.join(ROOT, scene.model.file));
  for (const p of scene.populations ?? []) if (p.holds && model.arrivals.carries?.id !== p.holds.carried) out.push(`${file} population ${p.id}: it holds ${p.holds.carried}, which the model's items do not carry`);
  if (scene.polls && !model.arrivals.polls) out.push(`${file} polls: the model's items are not asked after (arrivals.polls)`);
  if (scene.attempts && declared.get(scene.attempts.stage)?.kind !== 'call') out.push(`${file} attempts: ${scene.attempts.stage} is no call stage of the model`);
  return out;
}

/** The contracts the layer holds its data to: its drafts, then the shipped ones they name. */
const DRAFTS = ['scene', 'objects', 'layer', 'hooks', 'voice', 'loop', 'brief', 'artwork', 'sound', 'collections', 'kits', 'figures', 'recipes'];
const CONTRACT_FILES = [...DRAFTS.map((name) => path.join(DESIGN, 'contracts', `${name}.draft.schema.json`)),
  path.join(ROOT, 'contracts/editor/content/workbench-learning-objects.schema.json'), path.join(ROOT, 'contracts/editor/ui/hooks.schema.json')];
/** @type {{ stamp: string, SCHEMAS: Record<string, any>, validators: Record<string, import('ajv').ValidateFunction> }} */
let compiled = { stamp: '', SCHEMAS: {}, validators: {} };
/** The contracts compiled as their files stand, again whenever one changes, so a running server holds the data to the contracts on disk. */
const contracts = () => {
  const stamp = CONTRACT_FILES.map((f) => fs.statSync(f).mtimeMs).join(' ');
  if (stamp === compiled.stamp) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  for (const keyword of ['x-ids', 'x-ref', 'x-ref-keys', 'x-uniqueBy']) ajv.addKeyword({ keyword });
  ajv.addSchema(json(CONTRACT_FILES[DRAFTS.length]), 'objects');
  ajv.addSchema(json(CONTRACT_FILES[DRAFTS.length + 1]), 'hooks');
  /** @type {Record<string, any>} */
  const SCHEMAS = Object.fromEntries(DRAFTS.map((name, i) => [name, json(CONTRACT_FILES[i])]));
  ajv.addSchema(SCHEMAS.objects, 'objects-draft');
  ajv.addSchema(SCHEMAS.layer, 'layer-draft');
  const validators = {
    scene: ajv.compile(SCHEMAS.scene),
    layer: /** @type {import('ajv').ValidateFunction} */ (ajv.getSchema('layer-draft')),
    hooks: ajv.compile(SCHEMAS.hooks),
    voice: ajv.compile(SCHEMAS.voice),
    loop: ajv.compile(SCHEMAS.loop),
    brief: ajv.compile(SCHEMAS.brief),
    artwork: ajv.compile(SCHEMAS.artwork),
    sound: ajv.compile(SCHEMAS.sound),
    collections: ajv.compile(SCHEMAS.collections),
    objects: /** @type {import('ajv').ValidateFunction} */ (ajv.getSchema('objects-draft')),
    type: ajv.compile({ $ref: 'objects-draft#/$defs/type' }),
    kits: ajv.compile(SCHEMAS.kits),
    figures: ajv.compile(SCHEMAS.figures),
    recipes: ajv.compile(SCHEMAS.recipes),
  };
  compiled = { stamp, SCHEMAS, validators };
  return compiled;
};
/** What the layer's hooks file breaks of its contract; [] when it holds. @param {any} hooks @returns {string[]} */
export const holdHooks = (hooks) => { const { validators: v } = contracts(); return v.hooks(hooks) ? [] : said('data/hooks.json', v.hooks.errors); };
/** What a list of spoken clips breaks of its contract; [] when it holds. @param {any} list @param {string} file @returns {string[]} */
export const holdClips = (list, file) => { const { validators: v } = contracts(); return v.voice(list) ? [] : said(file, v.voice.errors); };
/** What the agent loop's settings break of their contract; [] when they hold. @param {any} loop @returns {string[]} */
export const holdLoop = (loop) => { const { validators: v } = contracts(); return v.loop(loop) ? [] : said('data/loop.json', v.loop.errors); };
/** What a scene's brief breaks of its contract; [] when it holds. @param {any} brief @returns {string[]} */
/** What the objects contract finds in a type made in memory (an infographic's relief, a picture's object), by where it is said. @param {any} type @param {string} where */
export const holdType = (type, where) => { const { validators: v } = contracts(); return v.type(type) ? [] : said(where, v.type.errors); };
/**
 * The bodies of a retained model, by the recipe that made it, in the model's own order (scripts/solids.mjs), for a recipe that names a solid part's
 * bodies by the words they begin with. @param {any} [layer] the layer's settings (data/layer.json), else read from disk
 */
export const bodiesOfModel = (layer = json(path.join(DESIGN, 'data/layer.json'))) => (/** @type {string} */ solid) => {
  const m = solidModelOf(layer.solid, solid);
  if (m.found) throw new Error(`the model ${solid}: ${[m.found].flat().join('; ')}`);
  return [...m.bodies.keys()];
};
/** What a file of object recipes breaks of its contract (contracts/recipes.draft.schema.json); [] when it holds. @param {any} doc @param {string} file */
export const holdRecipes = (doc, file) => { const { validators: v } = contracts(); return v.recipes(doc) ? [] : said(file, v.recipes.errors); };
export const holdBrief = (brief) => { const { validators: v } = contracts(); return v.brief(brief) ? [] : said('the brief', v.brief.errors); };
/** A draft contract as it is on disk, for a model to answer in. @param {string} name */
export const contractOf = (name) => contracts().SCHEMAS[name];

/** A spoken clip's name: its words, voice, pitch and pace, so a line said alike is one clip, and one said otherwise another.
 * @param {string} text @param {string} voice @param {string} pitch @param {number} pace */
export const clipFile = (text, voice, pitch, pace) => `${createHash('sha256').update(JSON.stringify([text, voice, pitch, pace])).digest('hex').slice(0, 20)}.wav`;
/**
 * Each line of a scene, with the voice it is spoken in (its own, else its speaker's: FilmCraft's natural and built-in voice, its pitch and pace) and the
 * clip spoken for it, when one is: the natural voice's, else the built-in one's. A line with no voice is a caption alone.
 * @param {Layer} L @param {any} scene
 * @returns {{ i: number, text: string, voice: { natural: string, basic: string, pitch: string, pace: number } | null, clip: { file: string, seconds: number, voice: string, open: number[] } | null }[]}
 */
export function linesOf(L, scene) {
  const voices = new Map((scene.voices ?? []).map((/** @type {any} */ v) => [v.id, v])), things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const clips = new Map(L.clips.map((c) => [c.file, c]));
  return scene.tracks.flatMap((/** @type {any} */ x, /** @type {number} */ i) => {
    if (x.say === undefined) return [];
    const v = voices.get(x.voice ?? things.get(x.who)?.voice);
    const voice = v ? { natural: v.natural, basic: v.basic, pitch: v.pitch ?? 'default', pace: v.pace ?? 1 } : null;
    const clip = voice ? (clips.get(clipFile(x.say, voice.natural, voice.pitch, voice.pace)) ?? clips.get(clipFile(x.say, voice.basic, voice.pitch, voice.pace)) ?? null) : null;
    return [{ i, text: x.say, voice, clip }];
  });
}
/** How far a box of these half sizes reaches along x, y and z once turned (rotate: x, then y, then z, in radians, as the engine turns a part). The
 * runtime measures a turned part the same way (scripts/scene.js halfOf). @param {number[] | undefined} r @param {number[]} h */
export const turnedHalf = (r, h) => {
  if (!r || !r.some(Boolean)) return h;
  const [cx, cy, cz] = r.map(Math.cos), [sx, sy, sz] = r.map(Math.sin);
  // Rx·Ry·Rz, row by row.
  const M = [[cy * cz, -cy * sz, sy], [sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy], [-cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy]];
  return M.map((row) => row.reduce((a, m, j) => a + Math.abs(m) * h[j], 0));
};
/** A type's box at scale 1, from the middle of its foot: its parts and its joints' parts at home, each copy of a repeat. @param {any} type */
export const boxOf = (type) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of [...type.parts, ...type.rig.joints.flatMap((/** @type {any} */ j) => j.parts)]) {
    const h0 = p.mesh === 'box' || p.mesh === 'wedge' || p.mesh === 'solid' || p.mesh === 'drawing' ? p.size.map((/** @type {number} */ v) => v / 2) : p.mesh === 'sphere' ? p.size : [p.size[0], p.size[1] / 2, p.size[2]];
    // A turned solid or drawing, as far as its box reaches once turned (the shapes of the grammar measure as they always have).
    const h = p.mesh === 'solid' || p.mesh === 'drawing' ? turnedHalf(p.rotate, h0) : h0;
    for (let k = 0; k < (p.repeat ? p.repeat.count : 1); k++) for (let i = 0; i < 3; i++) {
      const c = p.at[i] + (p.repeat ? p.repeat.step[i] * k : 0);
      lo[i] = Math.min(lo[i], c - h[i]); hi[i] = Math.max(hi[i], c + h[i]);
    }
  }
  return { lo, hi };
};
const scaleOf = (/** @type {any} */ t) => (Array.isArray(t.scale) ? t.scale : [t.scale ?? 1, t.scale ?? 1, t.scale ?? 1]);
/** A point in a thing's own units as a point of the world: sized, turned about y by its facing, moved to where it stands, and so on up through what it
 * stands on. @param {Map<string, any>} things @param {string} id @param {number[]} p @param {{at: number[], facing: number}} [placed] @returns {number[]} */
export const toWorld = (things, id, p, placed) => {
  const t = things.get(id), s = scaleOf(t), at = placed?.at ?? t.at, f = ((placed?.facing ?? t.facing ?? 0) * Math.PI) / 180;
  const x = p[0] * s[0], y = p[1] * s[1], z = p[2] * s[2];
  const q = [at[0] + x * Math.cos(f) + z * Math.sin(f), at[1] + y, at[2] - x * Math.sin(f) + z * Math.cos(f)];
  return t.on ? toWorld(things, t.on, q) : q;
};
/** Every way a scene's moves follow, as points of the world, by "<thing>/<way>": the way's line from its type, where the thing stands.
 * @param {Layer} L @param {any} scene @returns {Record<string, number[][]>} */
export const waysOf = (L, scene) => {
  const things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t])), out = /** @type {Record<string, number[][]>} */ ({});
  for (const x of scene.tracks) {
    if (!x.along) continue;
    const t = things.get(x.along.thing), way = (L.catalog[t?.object]?.ways ?? []).find((/** @type {any} */ w) => w.id === x.along.way);
    if (way) out[`${x.along.thing}/${x.along.way}`] = way.points.map((/** @type {number[]} */ p) => toWorld(things, t.id, p).map((v) => Math.round(v * 1000) / 1000));
  }
  return out;
};

/** Coordinate of each stationary sensing plane in world space, including its mounting transform.
 * @param {any} scene @returns {number[]} */
export function passagePlanes(scene) {
  const things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  return (scene.passages ?? []).map((/** @type {any} */ p) =>
    toWorld(things, p.station, [0, 0, 0])[['x', 'y', 'z'].indexOf(p.axis)]);
}

/** A scene's time, as its page plays it: the layer's motion, flow, line, direction and pacing, the ways its moves follow, the room each spoken line's
 * clip takes, and how open a mouth saying it is, moment by moment. @param {Layer} L @param {any} scene */
export const timeOf = (L, scene) => {
  const spoken = linesOf(L, scene).filter((l) => l.clip), clip = (/** @type {any} */ l) => l.clip;
  return TIMELINE.make(scene, {
    turnSeconds: L.layer.motion.turnSeconds, dwell: L.layer.flow.dwell, arrive: L.layer.flow.arrive, say: L.layer.say, direction: L.layer.direction, pacing: L.layer.pacing,
    ways: waysOf(L, scene), planes: passagePlanes(scene), types: L.catalog, effects: effectsOf(L, scene),
    voice: { gap: L.layer.voice.gap, rate: L.layer.voice.open.rate, seconds: Object.fromEntries(spoken.map((l) => [l.i, clip(l).seconds])), open: Object.fromEntries(spoken.map((l) => [l.i, clip(l).open])) },
  });
};

/**
 * The room each thing keeps (data/layer.json space), measured from the data before a scene is drawn: a thing on a holder stands within the holder's box,
 * and no two things standing on the ground stand in each other, at their homes or where the scene's own path leaves them (a surface, a road or a
 * floor, is stood on and not counted). Each finding says what would mend it: the holder's size and faces, the depth of the overlap.
 * @param {Layer} L @param {any} scene @param {Record<string, {at: number[], facing: number}>} left where the scene leaves the things it moves
 * @returns {string[]}
 */
export function spaceOf(L, scene, left) {
  const S = L.layer.space, out = [], things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const r2 = (/** @type {number[]} */ v) => `[${v.map((x) => Math.round(x * 100) / 100).join(', ')}]`;
  for (const t of scene.things) {
    if (!t.on) continue;
    // What it stands on sizes it too, a thing on a holder standing in the holder's units: grown evenly it is only bigger, but stretched more one way
    // than another it is out of shape.
    const by = [0, 1, 2].map((i) => { let k = 1; for (let h = things.get(t.on); h; h = things.get(h.on)) k *= scaleOf(h)[i]; return k; });
    if (Math.max(...by) / Math.min(...by) > S.held) out.push(`/things/${t.id}: it stands on ${t.on}, whose size stretches it ${by.map((k) => Math.round(k * 100) / 100).join(' by ')} times its own, out of shape: a thing on a holder stands in the holder's units, so stand it beside its holder instead, or size the holder evenly`);
    const h = things.get(t.on), type = L.catalog[h.object], b = boxOf(type);
    if (![0, 1, 2].some((i) => t.at[i] < b.lo[i] - S.margin || t.at[i] > b.hi[i] + S.margin)) continue;
    const faces = (type.faces ?? []).map((/** @type {any} */ f) => `${f.id} at ${r2(f.at)}, ${f.size.join(' by ')}`).join('; ');
    out.push(`/things/${t.id}: it stands on ${h.id} at ${r2(t.at)}, in ${h.id}'s own units from its foot, outside it: a ${h.object} spans ${r2(b.lo)} to ${r2(b.hi)}${faces ? ` (its faces: ${faces})` : ''}`);
  }
  // Every thing that takes room (not the ground, not a surface), on a holder or not, each against every other but what it stands on.
  const standing = scene.things.filter((/** @type {any} */ t) => !t.ground && !L.catalog[t.object].surface);
  const holdersOf = (/** @type {any} */ t) => { const out = new Set(); for (let h = things.get(t.on); h; h = things.get(h.on)) out.add(h.id); return out; };
  const holds = new Map(standing.map((/** @type {any} */ t) => [t.id, holdersOf(t)]));
  /** The footprint's corners on the floor. @param {any} t @param {{at: number[], facing: number}} [placed] */
  const foot = (t, placed) => { const b = boxOf(L.catalog[t.object]); return [[b.lo[0], b.lo[2]], [b.hi[0], b.lo[2]], [b.hi[0], b.hi[2]], [b.lo[0], b.hi[2]]].map(([x, z]) => { const w = toWorld(things, t.id, [x, 0, z], placed); return [w[0], w[2]]; }); };
  /** How deep two footprints run into each other: the least overlap along the sides of either (0 when a side parts them). @param {number[][]} A @param {number[][]} B */
  const depth = (A, B) => {
    let least = Infinity;
    for (const P of [A, B]) for (let i = 0; i < 4; i++) {
      const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % 4], n = Math.hypot(z2 - z1, x2 - x1) || 1, a = [-(z2 - z1) / n, (x2 - x1) / n];
      const pa = A.map((p) => p[0] * a[0] + p[1] * a[1]), pb = B.map((p) => p[0] * a[0] + p[1] * a[1]);
      const o = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
      if (o <= 0) return 0;
      least = Math.min(least, o);
    }
    return least;
  };
  /** How high a thing stands: from its box's foot to its top, where it stands. @param {any} t @param {{at: number[], facing: number}} [placed] */
  const heightOf = (t, placed) => { const b = boxOf(L.catalog[t.object]); return [toWorld(things, t.id, [0, b.lo[1], 0], placed)[1], toWorld(things, t.id, [0, b.hi[1], 0], placed)[1]]; };
  /** Whether two things share any height (they can stand in each other only where they do). @param {any} a @param {any} b @param {(t: any) => any} placedOf */
  const sharesHeight = (a, b, placedOf) => { const p = heightOf(a, placedOf(a)), q = heightOf(b, placedOf(b)); return Math.min(p[1], q[1]) - Math.max(p[0], q[0]) > S.overlap; };
  for (const [when, placedOf] of /** @type {[string, (t: any) => any][]} */ ([['at their homes', () => undefined], ['where the scene leaves them', (t) => left[t.id]]])) {
    const feet = standing.map((/** @type {any} */ t) => foot(t, placedOf(t)));
    for (let i = 0; i < standing.length; i++) for (let j = i + 1; j < standing.length; j++) {
      if (when !== 'at their homes' && !left[standing[i].id] && !left[standing[j].id]) continue;
      if (holds.get(standing[i].id)?.has(standing[j].id) || holds.get(standing[j].id)?.has(standing[i].id)) continue;
      if (!sharesHeight(standing[i], standing[j], placedOf)) continue;
      const d = depth(feet[i], feet[j]);
      if (d > S.overlap) out.push(`/things: ${standing[i].id} and ${standing[j].id} stand in each other ${when}, by ${Math.round(d * 100) / 100} (more than ${S.overlap}): move one of them apart`);
    }
  }
  return [...new Set(out)];
}

/** What a validator found, one sentence each, by where. @param {string} subject @param {any[] | null | undefined} errors */
const said = (subject, errors) => (errors ?? []).map((e) => {
  const p = e.params ?? {};
  const more = p.allowedValues ? ` (${p.allowedValues.join(', ')})` : p.additionalProperty ? ` (${p.additionalProperty})` : '';
  return `${subject} ${e.instancePath || '/'}: ${e.message}${more}`;
});
/** The spatial policy, as a page draws with it: the camera held to the layer's own limits, never the app diagrams' (AGENTS.md rule 13).
 * @param {any} layer */
const spatial = (layer) => ({ palette: resolvePalette(spatialPolicy.palette), tints: spatialPolicy.tints, lighting: spatialPolicy.lighting, camera: { ...spatialPolicy.camera, limits: layer.camera?.limits }, controls: spatialPolicy.controls, edges: spatialPolicy.edges, dot: spatialPolicy.dot });

/**
 * Every reference a document makes, resolved against the collections its contract declares (x-ids) and the ones given.
 * @param {any} root the contract @param {any} doc the document @param {Record<string, Set<string>>} given @param {Record<string, any>} catalog
 * @returns {string[] & {checked: number}} what was found, and how many references were resolved
 */
export function references(root, doc, given, catalog) {
  /** @type {string[]} */
  const out = [];
  let checked = 0;
  /** @type {Map<string, Map<string, any>>} */
  const sets = new Map(Object.entries(given).map(([k, v]) => [k, new Map([...v].map((id) => [id, id]))]));
  const pointer = (/** @type {string} */ ref) => ref.slice(2).split('/').map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => o?.[k], root);
  /** A schema with its $refs inside this contract followed, the annotations beside each $ref kept. @param {any} s */
  const resolve = (s) => {
    let x = s;
    const notes = {};
    for (let n = 0; x && typeof x === 'object' && typeof x.$ref === 'string' && n < 32; n++) {
      const { $ref, ...rest } = x;
      Object.assign(notes, Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith('x-'))));
      x = $ref.startsWith('#/') ? pointer($ref) : null;
    }
    return x ? { ...x, ...notes } : Object.keys(notes).length ? notes : null;
  };
  /** @param {any} s @param {any} value @param {string} at @param {any} owner @param {(s: any, value: any, at: string, owner: any) => void} visit */
  const walk = (s, value, at, owner, visit) => {
    const r = resolve(s);
    if (!r || value === undefined) return;
    visit(r, value, at, owner);
    for (const key of ['oneOf', 'anyOf']) {
      if (!Array.isArray(r[key])) continue;
      const fits = (/** @type {any} */ b) => b && (b.type === undefined || (b.type === 'array') === Array.isArray(value)) && (!b.required || (value && typeof value === 'object' && b.required.every((/** @type {string} */ k) => k in value)));
      const branch = r[key].map(resolve).find(fits);
      if (branch) walk(branch, value, at, owner, visit);
    }
    for (const b of r.allOf ?? []) walk(b, value, at, owner, visit);
    if (Array.isArray(value) && r.items && typeof r.items === 'object') value.forEach((v, i) => walk(r.items, v, `${at}/${i}`, owner, visit));
    else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) {
        const ps = r.properties?.[k] ?? (r.additionalProperties && typeof r.additionalProperties === 'object' ? r.additionalProperties : null);
        if (ps) walk(ps, v, `${at}/${k}`, value, visit);
      }
    }
  };
  // The collections the document declares.
  walk(root, doc, '', doc, (s, value, at) => {
    if (typeof s['x-ids'] !== 'string' || !Array.isArray(value)) return;
    const items = new Map(sets.get(s['x-ids']) ?? []);
    const own = new Set();
    for (const v of value) {
      const id = typeof v === 'string' ? v : v?.id;
      if (typeof id !== 'string') continue;
      if (own.has(id)) out.push(`${at}: ${id} is declared twice`);
      own.add(id);
      items.set(id, v);
    }
    sets.set(s['x-ids'], items);
  });
  const typeOfThing = (/** @type {string} */ id) => { const t = sets.get('things')?.get(id); return t && catalog[t.object] ? { thing: t, type: catalog[t.object] } : null; };
  // Every member that names one.
  walk(root, doc, '', doc, (s, value, at, owner) => {
    const ref = s['x-ref'];
    if (ref !== undefined && typeof value === 'string') {
      checked += 1;
      if (typeof ref === 'string') {
        const set = sets.get(ref);
        if (!set) out.push(`${at}: the contract names ${ref}, which nothing declares`);
        else if (!set.has(value)) out.push(`${at}: ${value} is none of the ${ref}${set.size <= 24 ? ` (${[...set.keys()].join(', ')})` : ''}`);
      } else if (ref.actionOfThing) {
        const found = typeOfThing(owner[ref.actionOfThing]);
        if (found && !found.type.rig.actions[value]) out.push(`${at}: ${value} is no action of ${found.thing.object} (${Object.keys(found.type.rig.actions).join(', ')})`);
      } else if (ref.actionOfObject) {
        const type = catalog[owner[ref.actionOfObject]];
        if (type && !Object.hasOwn(type.rig.actions, value)) out.push(`${at}: ${value} is no action of ${owner[ref.actionOfObject]}`);
      } else if (ref.wayOfThing) {
        const found = typeOfThing(owner[ref.wayOfThing]), ways = (found?.type.ways ?? []).map((/** @type {any} */ w) => w.id);
        if (found && !ways.includes(value)) out.push(`${at}: ${value} is no way of ${found.thing.object} (${ways.length ? ways.join(', ') : 'it has none'})`);
      } else if (ref.artworkFaceOfThing) {
        const found = typeOfThing(owner[ref.artworkFaceOfThing]);
        if (found && !Object.hasOwn(found.thing.artwork ?? {}, value)) out.push(`${at}: ${found.thing.id} has no artwork bound on ${value}`);
      } else if (ref.printableFaceOfThing) {
        const found = typeOfThing(owner[ref.printableFaceOfThing]);
        // A face of its type, or one whose words a drawing part of its type shows (a Flat drawing's face, printed by the drawing's own type).
        const drawn = [...(found?.type.parts ?? []), ...(found?.type.rig.joints ?? []).flatMap((/** @type {any} */ j) => j.parts)].some((/** @type {any} */ p) => p.words?.includes(value));
        if (found && !drawn && (!(found.type.faces ?? []).some((/** @type {any} */ f) => f.id === value) || Object.hasOwn(found.thing.artwork ?? {}, value))) {
          out.push(`${at}: ${found.thing.id} has no printable face ${value} available for a text track`);
        }
      } else if (ref.idOf) {
        const ids = (Array.isArray(owner[ref.idOf]) ? owner[ref.idOf] : []).map((/** @type {any} */ o) => o?.id);
        if (!ids.includes(value)) out.push(`${at}: ${value} is none of its ${ref.idOf} (${ids.join(', ')})`);
      }
    }
    const keys = s['x-ref-keys'];
    if (typeof keys === 'string' && value && typeof value === 'object') {
      const set = sets.get(keys);
      for (const k of Object.keys(value)) { checked += 1; if (!set) out.push(`${at}: the contract names ${keys}, which nothing declares`); else if (!set.has(k)) out.push(`${at}/${k}: ${k} is none of the ${keys}`); }
    } else if (keys?.faceOfObject && value && typeof value === 'object') {
      const type = catalog[owner[keys.faceOfObject]], faces = new Set((type?.faces ?? []).map((/** @type {any} */ f) => f.id));
      for (const k of Object.keys(value)) { checked += 1; if (!faces.has(k)) out.push(`${at}/${k}: ${owner[keys.faceOfObject]} has no face ${k}${faces.size ? ` (${[...faces].join(', ')})` : ''}`); }
    }
  });
  return Object.assign(out, { checked });
}

/** The files a catalog source names: a folder's JSON files in order, or the one file. @param {string} p */
const filesOf = (p) => {
  const full = path.join(ROOT, p);
  return fs.statSync(full).isDirectory() ? fs.readdirSync(full).filter((n) => n.endsWith('.json')).sort().map((n) => `${p}/${n}`) : [p];
};

export const ARTWORK_DIR = path.join(DESIGN, 'data/artwork');
const artworkCatalog = path.join(DESIGN, 'data/artwork.json');
/** Other layers' artwork contracts, compiled once each, by file. @type {Map<string, import('ajv').ValidateFunction>} */
const otherArtworkContracts = new Map();

/**
 * The artwork scenes can bind: every asset of the catalogs data/layer.json lists (artwork; absent, the layer's own alone), each held to the contract its
 * $schema names (this layer's, or another layer's: the infographic layer's catalog keeps the recipe each asset is made from), each asset's PNG in the
 * artwork folder beside its catalog, and each named once across them all. The catalogs are small metadata. Image bytes are read only for the integrity
 * check or an image request.
 */
export function loadArtwork() {
  const files = json(path.join(DESIGN, 'data/layer.json')).artwork ?? [path.relative(ROOT, artworkCatalog).replaceAll('\\', '/')];
  /** @type {string[]} */
  const found = [];
  /** @type {Record<string, {sha256: string, description: string, producer: string, dir: string}>} */
  const assets = {};
  for (const file of files) {
    const full = path.join(ROOT, file);
    if (!fs.existsSync(full)) { found.push(`data/layer.json artwork: ${file} is not there`); continue; }
    const doc = json(full), contract = path.resolve(path.dirname(full), doc.$schema ?? '');
    let validator = contract === path.join(DESIGN, 'contracts/artwork.draft.schema.json') ? contracts().validators.artwork : otherArtworkContracts.get(contract);
    if (!validator && fs.existsSync(contract)) {
      const ajv = new Ajv2020({ allErrors: true, strict: false });
      for (const keyword of ['x-ids', 'x-ref', 'x-ref-keys', 'x-uniqueBy']) ajv.addKeyword({ keyword });
      validator = ajv.compile(json(contract));
      otherArtworkContracts.set(contract, validator);
    }
    if (!validator) { found.push(`${file}: its $schema names no contract there is`); continue; }
    if (!validator(doc)) { found.push(...said(file, validator.errors)); continue; }
    for (const [id, asset] of Object.entries(doc.assets)) {
      if (assets[id]) { found.push(`${file}: artwork ${id} is already declared in another catalog`); continue; }
      assets[id] = { ...asset, dir: path.join(path.dirname(full), 'artwork') };
    }
  }
  return { assets, found };
}

/** A retained PNG's bytes, from the folder beside the catalog that lists it, only when they are what its digest says. @param {string} digest */
export function artworkBytes(digest) {
  const asset = Object.values(loadArtwork().assets).find((a) => a.sha256 === digest);
  const file = path.join(asset?.dir ?? ARTWORK_DIR, `${digest}.png`);
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  const signature = '89504e470d0a1a0a';
  return bytes.subarray(0, 8).toString('hex') === signature && createHash('sha256').update(bytes).digest('hex') === digest ? bytes : null;
}

/** @param {any} scene */
export const artworkUsed = (scene, catalog = {}) => new Set([...scene.things.flatMap((/** @type {any} */ t) =>
  Object.values(t.artwork ?? {}).map((/** @type {any} */ f) => f.asset)),
  ...scene.tracks.filter((/** @type {any} */ t) => t.insert).map((/** @type {any} */ t) => t.asset),
  ...(scene.passages ?? []).flatMap((/** @type {any} */ p) => p.responses.map((/** @type {any} */ r) => r.asset).filter(Boolean)),
  // and what the scene's types wear on their own faces (a provider's emblem on its figure)
  ...scene.objects.flatMap((/** @type {string} */ o) => (catalog[o]?.faces ?? []).filter((/** @type {any} */ f) => f.artwork).map((/** @type {any} */ f) => f.artwork))]);

export const SOUND_DIR = path.join(DESIGN, 'data/sound');

export function loadSound() {
  const doc = json(path.join(DESIGN, 'data/sound.json')), validator = contracts().validators.sound;
  const found = validator(doc) ? [] : said('data/sound.json', validator.errors);
  /** @type {Record<string, {sha256: string, seconds: number, description: string}>} */
  const clips = found.length ? {} : doc.clips;
  return { clips, found };
}

/** @param {{sha256: string, seconds: number}} clip */
export function soundBytes(clip) {
  const file = path.join(SOUND_DIR, `${clip.sha256}.wav`);
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return null;
  const bytes = fs.readFileSync(file);
  if (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' ||
      bytes.toString('ascii', 8, 16) !== 'WAVEfmt ' || bytes.toString('ascii', 36, 40) !== 'data' ||
      bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.readUInt32LE(16) !== 16 ||
      bytes.readUInt16LE(20) !== 1 || bytes.readUInt16LE(22) !== 1 || bytes.readUInt16LE(34) !== 16 ||
      bytes.readUInt32LE(40) !== bytes.length - 44 || (bytes.length - 44) / (2 * bytes.readUInt32LE(24)) !== clip.seconds) return null;
  return createHash('sha256').update(bytes).digest('hex') === clip.sha256 ? bytes : null;
}

/** Only the clip metadata this scene binds. @param {Layer} L @param {any} scene */
export const effectsOf = (L, scene) => Object.fromEntries(
  [...new Set((scene.effects ?? []).map((/** @type {any} */ fx) => fx.clip))].map((id) => [id, L.sound[id]]));

/**
 * The kits object types are put together from (data/layer.json kits: a folder of kit files, contracts/kits.draft.schema.json), each with its
 * parameters' defaults, its file's and its own; with what loading them found. @param {any} layer
 */
function loadKits(layer) {
  /** @type {Record<string, any>} */
  const kits = {};
  /** @type {string[]} */
  const found = [];
  if (!layer.kits) return { kits, found };
  const { validators } = contracts();
  for (const file of filesOf(layer.kits)) {
    const doc = json(path.join(ROOT, file));
    if (!validators.kits(doc)) { found.push(...said(file, validators.kits.errors)); continue; }
    for (const [id, kit] of Object.entries(doc.kits)) {
      if (kits[id]) { found.push(`${file}: kit ${id} is already declared`); continue; }
      kits[id] = { ...kit, params: { ...doc.params, ...kit.params }, file };
    }
  }
  return { kits, found };
}

const round = (/** @type {number} */ v) => Math.round(v * 10000) / 10000;
const plus = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.map((v, i) => round(v + b[i]));

/**
 * An object type put together from kits by reference, in order (contracts/kits.draft.schema.json): each kit's parts, joints, faces and mounts, at the
 * mount it is used on (of several, the first no earlier kit stands on) and riding that mount's joint, at the scale it is used at, its parameters given;
 * a later kit's action replaces an earlier one of the same name. The type is called by the labels of the kits it is named by, joined. What cannot be
 * put together is said, and the type is then held to the type contract and the rig rules like every type.
 * @param {Record<string, any>} kits @param {{kit: string, mount?: string | string[], scale?: number, named?: boolean, with?: Record<string, any>}[]} uses
 * @param {{ meaning: string, join: string }} given @returns {{ type: any, found: string[] }}
 */
export function assemble(kits, uses, { meaning, join }) {
  /** @type {string[]} */
  const found = [], labels = [];
  /** @type {any} */
  const type = { label: '', meaning, labelHeight: 0, parts: [], rig: { joints: [], actions: {} }, faces: [] };
  /** @type {Map<string, {at: number[], joint?: string}>} */
  const mounts = new Map();
  /** @type {Set<string>} */
  const taken = new Set();
  for (const use of uses) {
    const kit = kits[use.kit];
    if (!kit) { found.push(`kit ${use.kit}: there is no such kit`); continue; }
    const choices = use.mount === undefined ? [] : [use.mount].flat(), name = choices.find((m) => !taken.has(m)) ?? choices.at(-1);
    const mount = name ? mounts.get(name) : undefined;
    if (name && !mount) { found.push(`kit ${use.kit}: no kit before it declares the mount ${name}`); continue; }
    if (name && kit.parts) taken.add(name);
    const off = mount?.at ?? [0, 0, 0], on = mount?.joint, k = use.scale ?? 1;
    const at = (/** @type {number[]} */ p) => plus(p.map((v) => v * k), off), big = (/** @type {number[]} */ v) => v.map((x) => round(x * k));
    /** @type {Record<string, any>} */
    const values = { ...Object.fromEntries(Object.entries(kit.params ?? {}).map(([k, p]) => [k, /** @type {any} */ (p).color ?? /** @type {any} */ (p).count])), ...use.with };
    const value = (/** @type {any} */ v) => {
      if (typeof v !== 'string' || !v.startsWith('@')) return v;
      if (!Object.hasOwn(values, v.slice(1))) found.push(`kit ${use.kit}: its parameter ${v} has no value`);
      return values[v.slice(1)];
    };
    const part = (/** @type {any} */ p) => ({ ...p, at: at(p.at), size: big(p.size), color: value(p.color), ...(p.repeat ? { repeat: { count: value(p.repeat.count), step: big(p.repeat.step) } } : {}) });
    const jointOf = (/** @type {string} */ id) => type.rig.joints.find((/** @type {any} */ j) => j.id === id);
    if (kit.parts) {
      if (on && !jointOf(on)) found.push(`kit ${use.kit}: its mount rides ${on}, which is no joint before it`);
      else (on ? jointOf(on).parts : type.parts).push(...kit.parts.map(part));
    }
    for (const j of kit.joints ?? []) {
      const parent = j.parent ?? on;
      type.rig.joints.push({ ...j, at: at(j.at), ...(parent ? { parent } : {}), parts: j.parts.map(part) });
    }
    for (const f of kit.faces ?? []) { const joint = f.joint ?? on; type.faces.push({ ...f, at: at(f.at), size: big(f.size), ...(joint ? { joint } : {}) }); }
    for (const [id, m] of Object.entries(kit.mounts ?? {})) { const joint = /** @type {any} */ (m).joint ?? on; mounts.set(id, { at: at(/** @type {any} */ (m).at), ...(joint ? { joint } : {}) }); }
    Object.assign(type.rig.actions, kit.actions);
    if (kit.labelHeight) type.labelHeight = Math.max(type.labelHeight, round(kit.labelHeight * k + off[1]));
    if (use.named && kit.label) labels.push(kit.label);
  }
  type.label = labels.join(join);
  if (!type.faces.length) delete type.faces;
  return { type, found };
}

/**
 * The figures a figures file stands up (contracts/figures.draft.schema.json): one type for each recipe in its folder, of the recipe's id, put together
 * from the kit each of the recipe's motifs stands as, in the recipe's order, then the kits the file adds for that recipe; the values the file names
 * (a frame's rim and glow) given to every kit that takes them, a recipe's other values to its own motif's kit, each color as the palette's. The figure
 * wears the recipe's own artwork (its catalog keeps it under the recipe's id) on the file's face. It is called by its kits' labels, and what it is is
 * the recipe's subject and what the recipe's description says it is (after its colon).
 * @param {any} doc @param {string} file @param {Record<string, any>} kits
 * @returns {{ types: Record<string, any>, figures: Record<string, {subject: any, kits: string[]}>, found: string[] }}
 */
function standFigures(doc, file, kits) {
  const { validators } = contracts();
  /** @type {Record<string, any>} */
  const types = {}, figures = {};
  /** @type {string[]} */
  const found = [];
  const colorOf = (/** @type {string} */ id, /** @type {string} */ hex) => {
    const c = doc.colors[hex.toLowerCase()];
    if (c === undefined) found.push(`${file}: ${id} gives the color ${hex}, which its colors do not read`);
    return c;
  };
  for (const recipeFile of filesOf(doc.from)) {
    const recipe = json(path.join(ROOT, recipeFile)), id = recipe.id;
    /** @type {Record<string, any>} */
    const shared = {};
    for (const op of recipe.ops) for (const p of doc.params) if (typeof op.with?.[p] === 'string') shared[p] = colorOf(id, op.with[p]);
    const uses = [];
    for (const op of recipe.ops) {
      if (!Object.hasOwn(doc.motifs, op.motif)) { found.push(`${file}: ${id} composes ${op.motif}, which its motifs do not stand up`); continue; }
      for (const use of [doc.motifs[op.motif] ?? []].flat()) {
        const takes = kits[use.kit]?.params ?? {};
        const own = Object.fromEntries(Object.entries(op.with ?? {}).filter(([k, v]) => Object.hasOwn(takes, k) && !doc.params.includes(k) && typeof v === 'string').map(([k, v]) => [k, colorOf(id, /** @type {string} */ (v))]));
        uses.push({ ...use, with: { ...Object.fromEntries(Object.entries(shared).filter(([k]) => Object.hasOwn(takes, k))), ...own, ...use.with } });
      }
    }
    // A value the recipe gives may stand as a kit too (its frame's rim says its effect).
    for (const [name, byValue] of Object.entries(doc.values ?? {})) {
      const given = recipe.ops.map((/** @type {any} */ op) => op.with?.[name]).find((/** @type {any} */ v) => typeof v === 'string');
      const use = given && /** @type {any} */ (byValue)[given.toLowerCase()];
      if (use) uses.push({ ...use, with: { ...Object.fromEntries(Object.entries(shared).filter(([k]) => Object.hasOwn(kits[use.kit]?.params ?? {}, k))), ...use.with } });
    }
    for (const use of doc.adds?.[id] ?? []) {
      const takes = kits[use.kit]?.params ?? {};
      uses.push({ ...use, with: { ...Object.fromEntries(Object.entries(shared).filter(([k]) => Object.hasOwn(takes, k))), ...use.with } });
    }
    const said_ = String(recipe.description), is = said_.includes(': ') ? said_.slice(said_.indexOf(': ') + 2) : said_;
    const { type, found: put } = assemble(kits, uses, { meaning: `${recipe.subject?.id ?? id}: ${is}`, join: doc.join });
    found.push(...put.map((p) => `${file}: ${id}: ${p}`));
    const face = (type.faces ?? []).find((/** @type {any} */ f) => f.id === doc.wears);
    if (!face) { found.push(`${file}: ${id}: none of its kits declares the face ${doc.wears} it wears its artwork on`); continue; }
    face.artwork = id;
    if (!validators.type(type)) { found.push(...said(`${file} ${id}`, validators.type.errors)); continue; }
    types[id] = type;
    figures[id] = { subject: recipe.subject, kits: uses.map((u) => u.kit) };
  }
  return { types, figures, found };
}

/**
 * Every rule a figure breaks: the rig rules, with the action a pick plays, and the artwork it wears, which a catalog keeps with its PNG; [] when they
 * hold. A figure is checked whole here, though no scene uses it yet.
 * @param {Layer} L @returns {string[]}
 */
export function figureProblems(L) {
  const out = [], wanted = [...new Set([L.layer.pick.action, L.layer.flow.arrive])];
  // No two figures stand alike in shape: their parts, wherever they stand and whatever their colors (the owner, 2026-11-22: "they cannot all have
  // the same shape. They need to have distinction.").
  /** @type {Map<string, string>} */
  const shapes = new Map();
  const shapeOf = (/** @type {any} */ t) => JSON.stringify([t.parts, ...t.rig.joints.map((/** @type {any} */ j) => j.parts)].flat().map((/** @type {any} */ p) => [p.mesh, p.at, p.size, p.rotate, p.taper, p.apex, p.repeat, p.solid, p.bodies]));
  for (const id of Object.keys(L.figures)) {
    const type = L.catalog[id], where = L.sourceOf[id], shape = shapeOf(type);
    if (shapes.has(shape)) out.push(`${where}: ${id} stands in the same shape as ${shapes.get(shape)}; tell them apart by what each is`);
    else shapes.set(shape, id);
    out.push(...rigProblems(id, type.parts, type.rig, { wanted }).map((/** @type {string} */ p) => `${where}: ${p}`));
    for (const f of type.faces ?? []) {
      if (!f.artwork) continue;
      const a = L.artwork[f.artwork];
      if (!a) out.push(`${where}: ${id} wears ${f.artwork}, which no artwork catalog keeps`);
      else if (!fs.existsSync(path.join(a.dir ?? ARTWORK_DIR, `${a.sha256}.png`))) out.push(`${where}: no retained PNG for ${f.artwork} (${a.sha256})`);
    }
  }
  return out;
}

/** The layer's settings, its catalog, the spatial settings and every scene, as they stand on disk, with what loading them found. */
export function loadLayer() {
  const found = [], { validators, SCHEMAS } = contracts();
  const { assets: artwork, found: artworkFindings } = loadArtwork();
  const { clips: sound, found: soundFindings } = loadSound();
  found.push(...artworkFindings, ...soundFindings);
  const layer = json(path.join(DESIGN, 'data/layer.json'));
  if (!validators.layer(layer)) found.push(...said('data/layer.json', validators.layer.errors));
  else found.push(...references(SCHEMAS.layer, layer, { glyphs: new Set(iconNames), artwork: new Set(Object.keys(artwork)) }, {}).map((p) => `data/layer.json ${p}`));
  /** @type {Record<string, any>} */
  const catalog = {};
  /** @type {Record<string, string>} */
  const sourceOf = {};
  /** @type {Record<string, {subject: any, kits: string[]}>} */
  const figures = {};
  const { kits, found: kitFindings } = loadKits(layer);
  found.push(...kitFindings);
  for (const source of layer.catalog ?? []) {
    // A file of a folder of objects is held to the contract its $schema names: types as they are drawn, or their recipes, put together here
    // (scripts/recipes.mjs) and held to the type contract like every type; a piece or a dress of one recipe file serves them all.
    /** @type {{ doc: any, file: string }[]} */
    const recipes = [];
    for (const file of filesOf(source.path)) {
      const doc = json(path.join(ROOT, file));
      if (source.held === 'file' && doc.$schema === RECIPE_SCHEMA) {
        const held = holdRecipes(doc, file);
        if (held.length) found.push(...held); else recipes.push({ doc, file });
        continue;
      }
      if (source.held === 'file' && !validators.objects(doc)) { found.push(...said(file, validators.objects.errors)); continue; }
      if (source.held === 'figures') {
        if (!validators.figures(doc)) { found.push(...said(file, validators.figures.errors)); continue; }
        const stood = standFigures(doc, file, kits);
        found.push(...stood.found);
        for (const [id, type] of Object.entries(stood.types)) {
          if (catalog[id]) { found.push(`${file}: ${id} is already declared in ${sourceOf[id]}`); continue; }
          catalog[id] = type;
          sourceOf[id] = file;
          figures[id] = stood.figures[id];
        }
        continue;
      }
      for (const [id, type] of Object.entries(doc.types ?? {})) {
        if (source.held === 'types' && !validators.type(type)) { found.push(...said(`${file} /types/${id}`, validators.type.errors)); continue; }
        if (catalog[id]) found.push(`${file}: ${id} is already declared in ${sourceOf[id]}`);
        catalog[id] = type;
        sourceOf[id] = file;
      }
    }
    const put = expandRecipes(recipes, { bodiesOf: bodiesOfModel(layer) });
    found.push(...put.found);
    for (const [id, type] of Object.entries(put.types)) {
      const where = put.sourceOf[id];
      if (!validators.type(type)) { found.push(...said(`${where} ${id}`, validators.type.errors)); continue; }
      if (catalog[id]) { found.push(`${where}: ${id} is already declared in ${sourceOf[id]}`); continue; }
      catalog[id] = type;
      sourceOf[id] = where;
    }
  }
  // Every solid part stood as the box its bodies fill, from its model as the Craft suite retains it (scripts/solids.mjs).
  found.push(...standSolids(catalog, layer.solid));
  // Every finish a part wears is one of the layer's, on a shape of the grammar (a model's bodies and a drawing wear their own), and every grain a
  // finish lays is one of its grains (data/layer.json solid.finishes).
  const finishes = layer.solid?.finishes;
  for (const [name, f] of Object.entries(finishes?.list ?? {})) if (!finishes.grains[/** @type {any} */ (f).grain]) found.push(`data/layer.json solid.finishes ${name}: no grain ${/** @type {any} */ (f).grain}`);
  for (const [id, type] of Object.entries(catalog)) {
    for (const p of [...(type.parts ?? []), ...(type.rig?.joints ?? []).flatMap((/** @type {any} */ j) => j.parts ?? [])]) {
      if (!p.finish) continue;
      if (!finishes?.list?.[p.finish]) found.push(`${sourceOf[id]} ${id}: ${p.finish} is none of the finishes (data/layer.json solid.finishes)`);
      else if (p.mesh === 'solid' || p.mesh === 'drawing') found.push(`${sourceOf[id]} ${id}: a ${p.mesh} part wears its own finish, not ${p.finish}`);
    }
  }
  const dir = path.join(DESIGN, 'data/scenes');
  const scenes = Object.fromEntries(fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => [path.basename(n, '.json'), json(path.join(dir, n))]));
  const collectionData = json(path.join(DESIGN, 'data/collections.json'));
  const collectionFindings = validators.collections(collectionData)
    ? references(SCHEMAS.collections, collectionData, { scenes: new Set(Object.keys(scenes)) }, {})
    : said('data/collections.json', validators.collections.errors);
  found.push(...collectionFindings);
  const collections = collectionFindings.length ? [] : collectionData.collections;
  // The clips spoken for the scenes' lines, when any are (scripts/voice.mjs), as their list says.
  const listFile = path.join(DESIGN, layer.voice?.dir ?? 'voice', 'clips.json');
  /** @type {{ file: string, text: string, voice: string, pitch: string, pace: number, seconds: number, open: number[] }[]} */
  let clips = [];
  if (fs.existsSync(listFile)) {
    const list = json(listFile), held = holdClips(list, path.relative(DESIGN, listFile).replaceAll('\\', '/'));
    if (held.length) found.push(...held); else clips = list.clips;
  }
  return { layer, catalog, sourceOf, figures, kits, scenes, collections, clips, artwork, sound, spatial: spatial(layer), found };
}
/** @typedef {ReturnType<typeof loadLayer>} Layer */

/** Every set of choices a scene's choices can make. @param {any[]} choices @returns {Record<string, string>[]} */
const everyPath = (choices) => choices.reduce((/** @type {Record<string, string>[]} */ paths, c) => paths.flatMap((p) => c.options.map((/** @type {any} */ o) => ({ ...p, [c.id]: o.id }))), [{}]);

/**
 * Every way a scene breaks its contract, a reference it makes, a rule of its time or its series, or a rule of a type it uses; [] when it holds.
 * @param {ReturnType<typeof loadLayer>} L @param {string} id @returns {string[] & {checked: number}} what was found, and how many references resolved
 */
export function problems(L, id) {
  const scene = L.scenes[id], file = `data/scenes/${id}.json`;
  if (!scene) return Object.assign([`${file}: there is no such scene`], { checked: 0 });
  const out = [...L.found], { validators, SCHEMAS } = contracts();
  if (!validators.scene(scene)) return Object.assign([...out, ...said(file, validators.scene.errors)], { checked: 0 });
  if (scene.id !== id) out.push(`${file}: its id is ${scene.id}, not its file's name`);
  const given = { catalog: new Set(Object.keys(L.catalog)), views: new Set(Object.keys(L.spatial.camera.presets)), units: new Set(Object.keys(L.layer.words.units)), speech: new Set(L.layer.voice.speech), artwork: new Set(Object.keys(L.artwork)), effectClips: new Set(Object.keys(L.sound)) };
  const refs = references(SCHEMAS.scene, scene, given, L.catalog);
  out.push(...refs.map((p) => `${file} ${p}`));
  if (refs.length) return Object.assign(out, { checked: refs.checked });
  out.push(...modelProblems(scene, file));
  const containment = containmentProblems(scene.things);
  if (containment.length) return Object.assign([...out, ...containment.map((p) => `${file} ${p}`)], { checked: refs.checked });
  for (const asset of artworkUsed(scene, L.catalog)) {
    if (!L.artwork[asset]) { out.push(`${file}: a type it uses wears ${asset}, which no artwork catalog keeps`); continue; }
    const digest = L.artwork[asset].sha256;
    if (!fs.existsSync(path.join(L.artwork[asset].dir ?? ARTWORK_DIR, `${digest}.png`))) out.push(`${file}: no retained PNG for ${asset} (${digest})`);
  }
  const T = scene.time.seconds;
  for (const [id, clip] of Object.entries(effectsOf(L, scene))) {
    if (!fs.existsSync(path.join(SOUND_DIR, `${clip.sha256}.wav`))) out.push(`${file}: no retained WAV for ${id} (${clip.sha256})`);
  }
  // What a thing stands on never leads back to it, and a thing that moves on the scene's own points (a path, a go) stands on nothing.
  const things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const moving = new Set(scene.tracks.flatMap((/** @type {any} */ x) => [x.move, x.go]).filter(Boolean));
  for (const p of scene.passages ?? []) {
    for (let t = things.get(p.station); t; t = things.get(t.on)) {
      if (moving.has(t.id)) out.push(`${file}: passage station ${p.station} moves with ${t.id}; a sensing plane must be stationary`);
    }
  }
  for (const t of scene.things) {
    for (const face of Object.keys(t.artwork ?? {})) {
      if (Object.hasOwn(t.faces ?? {}, face)) out.push(`${file} /things/${t.id}: ${face} has both text and artwork`);
    }
    if (t.on && moving.has(t.id)) out.push(`${file} /things/${t.id}: it moves on the scene's own points, so it stands on nothing`);
    // What it wears here is one of the layer's finishes, by a colour its type paints a part (data/layer.json solid.finishes).
    if (t.wears) {
      const type = L.catalog[t.object], painted = new Set([...(type?.parts ?? []), ...(type?.rig?.joints ?? []).flatMap((/** @type {any} */ j) => j.parts ?? [])].map((/** @type {any} */ p) => p.color).filter((c) => typeof c === 'string'));
      for (const [colour, finish] of Object.entries(t.wears)) {
        if (!L.layer.solid?.finishes?.list?.[finish]) out.push(`${file} /things/${t.id}: it wears ${finish}, none of the finishes (data/layer.json solid.finishes)`);
        if (!painted.has(colour)) out.push(`${file} /things/${t.id}: it wears ${finish} on ${colour}, a colour ${t.object} paints no part`);
      }
    }
  }
  // Every track, chapter and value is on the scene's time; every option's span is, and no two spans overlap.
  scene.tracks.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
    if (x.on && (!(scene.passages ?? []).some((/** @type {any} */ p) => p.station === x.on.cross) || !moving.has(x.on.mover)))
      out.push(`${file} /tracks/${i}: the track needs a passage station and a moving thing`);
    if (x.start > T) out.push(`${file} /tracks/${i}: it starts at ${x.start}, after the scene's ${T} seconds`);
    if (x.fade && x.start + x.seconds > T) out.push(`${file} /tracks/${i}: the artwork fade ends after the scene's ${T} seconds`);
    if (x.tween && x.start + x.seconds > T) out.push(`${file} /tracks/${i}: the tween of ${x.tween}'s ${x.channel} ends after the scene's ${T} seconds`);
  });
  for (const c of scene.chapters ?? []) if (c.start > T) out.push(`${file} chapter ${c.id}: it starts at ${c.start}, after the scene's ${T} seconds`);
  const spans = (scene.choices ?? []).flatMap((/** @type {any} */ c) => c.options.map((/** @type {any} */ o) => ({ id: `${c.id}/${o.id}`, from: o.from, to: o.to }))).sort((a, b) => a.from - b.from);
  spans.forEach((s, i) => {
    if (!(s.from < s.to && s.to <= T)) out.push(`${file} option ${s.id}: its span ${s.from} to ${s.to} is not a span of the scene's ${T} seconds`);
    if (i && s.from < spans[i - 1].to - 1e-9) out.push(`${file} option ${s.id}: its span starts before ${spans[i - 1].id}'s ends`);
  });
  for (const s of scene.series ?? []) s.values.forEach((/** @type {number[]} */ v, /** @type {number} */ i) => { if (i && v[0] < s.values[i - 1][0]) out.push(`${file} series ${s.id}: its values are not in time order at ${i}`); });
  // A scene with voices has every line spoken: each names a voice, or is said by a thing that speaks in one.
  if (scene.voices) for (const l of linesOf(L, scene)) if (!l.voice) out.push(`${file} /tracks/${l.i}: a line of a scene with voices, and neither it nor ${scene.tracks[l.i].who ? `its speaker ${scene.tracks[l.i].who}` : 'a speaker'} names a voice`);
  // Every moment of every path the choices can take is a number: where each thing stands, how it is posed and where each dot is, at every track's
  // start and end and a hair either side of them, where time sums of a played clock land.
  const timeline = timeOf(L, scene);
  if (!out.length) {
    const finite = (/** @type {any} */ v) => (Array.isArray(v) ? v.every(finite) : typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(finite) : true);
    const edges = [...new Set(scene.tracks.filter((/** @type {any} */ x) => x.start !== undefined).flatMap((/** @type {any} */ x) => [x.start, x.start + (x.seconds ?? 0)]).concat([0, T]))];
    for (const picked of everyPath(scene.choices ?? [])) {
      const P = timeline.path(picked), name = Object.values(picked).join(', ') || 'its one path', wrong = [];
      const boundaries = edges.concat(P.passages.map((p) => p.start), P.narration.flatMap((line) => [line.start, line.start + line.seconds]));
      const moments = [...new Set(boundaries.flatMap((m) => [m - 1e-10, m, m + 1e-10]).filter((m) => m >= 0 && m <= T))].sort((a, b) => a - b);
      for (const m of moments) {
        const st = P.at(m);
        for (const [thing, v] of [...Object.entries(st.place), ...Object.entries(st.pose), ...Object.entries(st.over)]) if (!finite(v)) wrong.push(`${thing} at ${m} s`);
        for (const d of st.dots) if (!finite(d.u)) wrong.push(`a dot on ${d.link} at ${m} s`);
        if (st.focus && !finite([st.focus.zoom, st.focus.orbit, st.focus.glide, st.focus.since])) wrong.push(`the camera's focus at ${m} s`);
        if (st.voice && !finite([st.voice.at, st.voice.seconds])) wrong.push(`the voice of the line at ${scene.tracks[st.voice.line].start} s, at ${m} s`);
        if (!finite(st.opacity)) wrong.push(`the artwork opacity at ${m} s`);
        if (!finite(st.effects)) wrong.push(`sound effects at ${m} s`);
        if (!finite(st.now)) wrong.push(`the time as played at ${m} s`);
      }
      if (wrong.length) out.push(`${file} on ${name}: ${wrong.length} moments are not numbers, the first ${[...new Set(wrong)].slice(0, 3).join('; ')}`);
      // Every voice is heard whole: no two spoken lines start at once, and no chapter's limit is shorter than its lines need to be heard.
      for (const [a, b] of P.clashes) out.push(`${file} on ${name}: the lines at ${a.start} s and ${b.start} s start together, so their voices would be said at once`);
      for (const o of P.overruns) out.push(`${file} on ${name}: chapter ${o.chapter} plays ${o.seconds.toFixed(1)} s, past its limit of ${o.limit} s, so that its lines are heard whole`);
    }
  }
  // The series' rules hold on every path the choices can take, at every moment a value changes.
  if ((scene.rules ?? []).length && !out.length) {
    const moments = [...new Set((scene.series ?? []).flatMap((/** @type {any} */ s) => s.values.map((/** @type {number[]} */ v) => v[0])))].sort((a, b) => a - b);
    for (const picked of everyPath(scene.choices ?? [])) {
      const P = timeline.path(picked), name = Object.values(picked).join(', ') || 'its one path';
      /** @type {Record<string, number>} */
      const last = {};
      for (const m of moments) {
        const v = P.at(m).values;
        for (const r of scene.rules) {
          if (r.atMost && v[r.atMost[0]] !== undefined && v[r.atMost[1]] !== undefined && v[r.atMost[0]] > v[r.atMost[1]]) out.push(`${file} on ${name} at ${m} s: ${r.atMost[0]} is ${v[r.atMost[0]]}, more than ${r.atMost[1]}'s ${v[r.atMost[1]]}`);
          if (r.rising && v[r.rising] !== undefined && last[r.rising] !== undefined && v[r.rising] < last[r.rising]) out.push(`${file} on ${name} at ${m} s: ${r.rising} falls from ${last[r.rising]} to ${v[r.rising]}`);
        }
        Object.assign(last, v);
      }
    }
  }
  // The room each thing keeps, at its home and where the scene's own path leaves it.
  out.push(...spaceOf(L, scene, timeline.path({}).at(T).place).map((p) => `${file} ${p}`));
  // Every type the scene uses holds the rig rules, with the actions a pick and an arrival play, and a type that says a line without naming its own
  // action the one a line plays.
  const wanted = [...new Set([L.layer.pick.action, L.layer.flow.arrive])];
  const speakers = new Set(scene.tracks.filter((/** @type {any} */ x) => x.say !== undefined && x.who && !x.action).map((/** @type {any} */ x) => things.get(x.who).object));
  for (const objectId of scene.objects) {
    const type = L.catalog[objectId];
    const its = speakers.has(objectId) ? [...new Set([...wanted, L.layer.say.action])] : wanted;
    if (type) {
      const where = L.sourceOf[objectId];
      out.push(...rigProblems(objectId, type.parts, type.rig, { wanted: its }).map((/** @type {string} */ p) => `${where}: ${p}`));
      const joints = new Set(type.rig.joints.map((/** @type {any} */ j) => j.id)), faces = new Set();
      for (const face of type.faces ?? []) {
        if (faces.has(face.id)) out.push(`${where}: ${objectId} declares face ${face.id} twice`);
        faces.add(face.id);
        if (face.joint && !joints.has(face.joint)) out.push(`${where}: ${objectId}'s ${face.id} face names missing joint ${face.joint}`);
      }
    }
  }
  return Object.assign(out, { checked: refs.checked });
}

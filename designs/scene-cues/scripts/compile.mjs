// @ts-check
/**
 * The compiler of the scene cues design (designs/scene-cues): a scene's cue sheet, the cues its object types play everywhere and the director's changes,
 * held to their contracts and to the scene they play on, and made into the two things the prototype plays: the compiled scene (the scene's own data with
 * one effect thing standing for each place an effect stands) and the plan (every cue with its references resolved). It writes no file: a page is built
 * from what it returns when it is asked for.
 *
 *   import { withCues, firingsOf, pathsOf, clipsOf, effectTypesOf, encodeEdits, decodeEdits } from './compile.mjs';
 *   const { L, scene, plan, sheet, found } = withCues(sceneId, edits, { L, D });
 *       L      the scene layer (loadLayer()) with its catalog given each effect's type as fx-<effect> and scenes[sceneId] the compiled scene
 *       scene  the compiled scene: its own things, objects and everything else untouched, and an effect thing for each place an effect stands
 *       plan   { scene, cues: [{ key, source, object?, label, meaning, muted, wait, on, play }], clips, effects, fxThings, idle, mix }, as scripts/cues.js reads it
 *       sheet  the cue sheet as played (the changes made in it), a document of the cues contract to copy into the data file; a scene cue the director
 *              silenced is silenced in the plan only, since a sheet has nowhere to say it, and a change of the trigger of a cue a type plays is the plan's only
 *       found  every finding: the contracts of the sheet, the types, the effects and the changes; references that do not resolve; the scene layer's own
 *              checks (problems) of the compiled scene. [] when it all holds.
 *   firingsOf(L, sceneId, plan, chosen = {})   every firing on the path those choices take (scripts/cues.js firings on the scene layer's time)
 *   pathsOf(scene)                             every combination of the scene's choices' options ([{}] when it has none)
 *   clipsOf(L, D)                              both catalogs' clips with where each is served; effectTypesOf(D) the effects as the catalog's types
 *   encodeEdits(edits), decodeEdits(text)      the changes as base64url JSON (the page's ?edit=), and back (null when text is not one)
 *
 * L and D are read as given (loadLayer(), load() of design.mjs) so a caller may hand in a scene or data of its own; neither is changed.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, load, hold } from './design.mjs';
import { loadLayer, problems, boxOf, timeOf } from '../../scene-layer/scripts/layer.mjs';

await import(pathToFileURL(path.join(DESIGN, 'scripts/cues.js')).href);
/** @type {any} */
const CUES = /** @type {any} */ (globalThis).SFXCues;

/** The ids a thing may have (the scene contract's pattern): its limit is why a long effect thing's id is shortened. */
const ID_LIMIT = 64;
const SCENE_LAYER_SOUND = '/designs/scene-layer/sound/', CUES_SOUND = '/designs/scene-cues/sound/';
const round = (/** @type {number} */ v) => Math.round(v * 10000) / 10000;
const turned = (/** @type {number} */ degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;
const rel = (/** @type {string | undefined} */ file, /** @type {string} */ fallback) => (file ? path.relative(ROOT, file) : fallback);
const clone = (/** @type {any} */ v) => JSON.parse(JSON.stringify(v));

/** @param {any} edits */
export const encodeEdits = (edits) => Buffer.from(JSON.stringify(edits)).toString('base64url');
/** @param {unknown} text @returns {any} the changes the address carries, or null when it carries none */
export function decodeEdits(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]+$/.test(text)) return null;
  try {
    const v = JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch { return null; }
}

/** Every set of choices a scene's choices can make. @param {any} scene @returns {Record<string, string>[]} */
export const pathsOf = (scene) => (scene.choices ?? []).reduce((/** @type {Record<string, string>[]} */ paths, /** @type {any} */ c) =>
  paths.flatMap((p) => c.options.map((/** @type {any} */ o) => ({ ...p, [c.id]: o.id }))), [{}]);

/**
 * Both catalogs' clips: the scene layer's (designs/scene-layer/data/sound.json) and this design's (data/sound.json), each with its seconds, digest,
 * description, the address it is served at and, for this design's, the recipe it is made from.
 * @param {any} L @param {any} D
 * @returns {Record<string, { seconds: number, description: string, sha256: string, file: string, from: 'scene-layer' | 'scene-cues', recipe?: any }>}
 */
export function clipsOf(L, D) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const [id, c] of Object.entries(L.sound ?? {})) out[id] = { seconds: c.seconds, description: c.description, sha256: c.sha256, file: `${SCENE_LAYER_SOUND}${c.sha256}.wav`, from: 'scene-layer' };
  for (const [id, c] of Object.entries(D?.sound?.clips ?? {})) {
    if (out[id]) continue;
    out[id] = { seconds: c.seconds, description: c.description, sha256: c.sha256, file: `${CUES_SOUND}${c.sha256}.wav`, from: 'scene-cues', ...(c.recipe ? { recipe: c.recipe } : {}) };
  }
  return out;
}

/** The effects as object types of the scene layer's catalog, each as fx-<effect>. @param {any} D @returns {Record<string, any>} */
export const effectTypesOf = (D) => Object.fromEntries(Object.entries(D?.vfx?.effects ?? {}).map(([id, e]) => [`fx-${id}`, /** @type {any} */ (e).type]));

/** The share of an action's cycle a mark names: a share, or the key the action's own keys put a joint furthest toward an end of its range (the first on a tie). */
function markShare(/** @type {any} */ spec, /** @type {any} */ type, /** @type {string} */ action) {
  if (typeof spec === 'number') return spec;
  const keys = type.rig.actions[action].keys.filter((/** @type {any} */ k) => spec.joint in k.joints);
  if (!keys.length) return null;
  let best = keys[0];
  for (const k of keys) if (spec.reaches === 'min' ? k.joints[spec.joint] < best.joints[spec.joint] : k.joints[spec.joint] > best.joints[spec.joint]) best = k;
  return best.at;
}

/**
 * A scene played with its cues.
 * @param {string} sceneId @param {any} [edits] the director's changes (contracts/edits.draft.schema.json) @param {{ L?: any, D?: any }} [given]
 */
export function withCues(sceneId, edits = null, { L: givenL, D: givenD } = {}) {
  const L0 = givenL ?? loadLayer(), D = givenD ?? load();
  /** @type {string[]} */
  const found = [];
  const emptyPlan = { scene: sceneId, cues: [], clips: {}, effects: {}, fxThings: [], idle: 0, mix: null };
  const scene0 = L0.scenes[sceneId], sheet0 = D.cues[sceneId];
  if (!scene0) return { L: L0, scene: null, plan: emptyPlan, sheet: sheet0 ?? null, found: [`${sceneId}: there is no such scene in the scene layer`] };
  if (!sheet0) return { L: L0, scene: scene0, plan: emptyPlan, sheet: null, found: [`data/cues/${sceneId}.json: there is no cue sheet for this scene`] };

  // ----- the contracts: the sheet, the types of the scene's objects, the effects, the mix and the changes
  found.push(...hold('cues', sheet0, rel(D.files[`cues:${sceneId}`], `data/cues/${sceneId}.json`)));
  if (sheet0.scene !== sceneId) found.push(`data/cues/${sceneId}.json: plays on ${sheet0.scene}, not ${sceneId}`);
  for (const object of scene0.objects) {
    const file = D.types[object];
    if (!file) continue;
    found.push(...hold('types', file, rel(D.files[`types:${object}`], `data/types/${object}.json`)));
    if (file.object !== object) found.push(`data/types/${object}.json: says it is for ${file.object}`);
  }
  if (D.vfx) found.push(...hold('vfx', D.vfx, 'data/vfx.json')); else found.push('data/vfx.json: missing');
  if (D.mix) found.push(...hold('mix', D.mix, 'data/mix.json')); else found.push('data/mix.json: missing');
  if (edits) found.push(...hold('edits', edits, 'the edits'));
  const changes = (edits && typeof edits === 'object' ? edits : {}), added = Array.isArray(changes.add) ? changes.add : [];

  // ----- the layer with the effects' types in its catalog
  const fxTypes = effectTypesOf(D), effects = D.vfx?.effects ?? {};
  /** @type {any} */
  const L = {
    ...L0,
    // An effect takes no room of its own: it is a surface in the scene layer's check of what stands in what.
    catalog: { ...L0.catalog, ...Object.fromEntries(Object.entries(fxTypes).map(([id, type]) => [id, { ...type, surface: true }])) },
    sourceOf: { ...L0.sourceOf, ...Object.fromEntries(Object.keys(fxTypes).map((id) => [id, 'designs/scene-cues/data/vfx.json'])) },
    scenes: { ...L0.scenes },
  };
  /** @type {Record<string, number>} */
  const runSeconds = {};
  for (const [id, e] of Object.entries(effects)) {
    const type = /** @type {any} */ (e).type, run = type?.rig?.actions?.run;
    if (!run) { found.push(`data/vfx.json ${id}: its type has no run action to play it by`); continue; }
    runSeconds[id] = run.seconds;
    for (const j of type.rig.joints) if (j.type === 'light' && j.home !== 0) found.push(`data/vfx.json ${id}: its light joint ${j.id} stands at ${j.home} at home, so the effect would show before it plays (every light joint is 0 at home)`);
  }
  const clips = clipsOf(L0, D);
  for (const id of Object.keys(D.sound?.clips ?? {})) if (L0.sound?.[id]) found.push(`data/sound.json: clip ${id} is also a clip of the scene layer (no two share an id)`);

  const things = new Map(scene0.things.map((/** @type {any} */ t) => [t.id, t]));
  const typeOf = (/** @type {string} */ id) => L.catalog[things.get(id)?.object];

  // ----- the cues: the sheet's, the director's additions, the cues the scene's object types play; then the sheet's overrides and the director's changes
  /** @type {Map<string, any>} */
  const records = new Map();
  /** @param {string} key @param {'scene'|'added'|'type'} source @param {any} def @param {string} [object] */
  const record = (key, source, def, object) => {
    if (records.has(key)) { found.push(`cue ${key}: its id is already a cue of this scene`); return; }
    records.set(key, { key, source, ...(object ? { object } : {}), label: def.label, meaning: def.meaning, muted: false, wait: def.wait ?? 0, on: clone(def.on), play: clone(def.play), def, change: null });
  };
  for (const c of sheet0.cues) record(c.id, 'scene', c);
  for (const c of added) record(c.id, 'added', c);
  for (const object of scene0.objects) {
    if (!things.size || ![...things.values()].some((t) => t.object === object)) continue;
    for (const c of D.types[object]?.cues ?? []) record(`${object}/${c.id}`, 'type', c, object);
  }
  /** @param {any} rec @param {any} change */
  const change = (rec, change) => {
    rec.change = { ...rec.change, ...change };
    if (change.mute) rec.muted = true;
    if (change.wait !== undefined) rec.wait = change.wait;
    if (change.on) rec.on = clone(change.on);
    for (const r of rec.play) {
      if ('sound' in r) { if (change.gain !== undefined) r.gain = change.gain; if (change.sound !== undefined) r.sound = clone(change.sound); }
      else if (change.vfx !== undefined) r.vfx = change.vfx;
    }
  };
  for (const [key, c] of Object.entries(sheet0.overrides ?? {})) {
    const rec = records.get(key);
    if (!rec || rec.source !== 'type') found.push(`overrides ${key}: no object type of the scene plays such a cue`); else change(rec, c);
  }
  for (const [key, c] of Object.entries(changes.change ?? {})) {
    const rec = records.get(key);
    if (!rec) found.push(`edit ${key}: there is no such cue`); else change(rec, c);
  }

  // ----- every trigger's references resolved
  const sayTracks = scene0.tracks.map((/** @type {any} */ x, /** @type {number} */ i) => ({ x, i })).filter((/** @type {any} */ t) => t.x.say !== undefined);
  if (sayTracks.every((/** @type {any} */ t) => t.x.start !== undefined)) sayTracks.sort((/** @type {any} */ u, /** @type {any} */ v) => u.x.start - v.x.start || u.i - v.i);
  const sets = {
    stations: new Set((scene0.passages ?? []).map((/** @type {any} */ p) => p.station)),
    links: new Map((scene0.links ?? []).map((/** @type {any} */ l) => [l.id, l])),
    chapters: new Set((scene0.chapters ?? []).map((/** @type {any} */ c) => c.id)),
    choices: new Map((scene0.choices ?? []).map((/** @type {any} */ c) => [c.id, c])),
    series: new Set((scene0.series ?? []).map((/** @type {any} */ s) => s.id)),
  };
  /** @param {any} rec @returns {any} */
  function resolveTrigger(rec) {
    const at = `cue ${rec.key}`;
    /** @type {any} */
    let t = rec.on;
    if (rec.source === 'type' && ('mark' in t || 'while' in t) && !('thing' in t) && !('object' in t)) t = { ...t, object: rec.object };
    if ('mark' in t || 'while' in t) {
      const action = t.action ?? t.while, ids = t.thing ? [t.thing] : [...things.values()].filter((x) => x.object === t.object).map((x) => x.id);
      let object = t.object;
      if (t.thing) {
        if (!things.has(t.thing)) { found.push(`${at}: it is on ${t.thing}, which the scene does not have`); return null; }
        object = things.get(t.thing).object;
      } else if (!scene0.objects.includes(object)) { found.push(`${at}: it is on ${object}, which the scene does not use`); return null; }
      else if (!ids.length) { found.push(`${at}: no ${object} stands in the scene to play it`); return null; }
      const type = L.catalog[object];
      if (!type?.rig.actions[action]) { found.push(`${at}: ${object} has no action ${action} (${Object.keys(type?.rig.actions ?? {}).join(', ')})`); return null; }
      if (!('mark' in t)) return { kind: 'while', things: ids, action };
      const spec = t.mark === 'start' ? 0 : t.mark === 'end' ? 1 : D.types[object]?.marks?.[action]?.[t.mark];
      if (spec === undefined) { found.push(`${at}: ${object}'s ${action} has no mark ${t.mark} (data/types/${object}.json marks)`); return null; }
      const share = markShare(spec, type, action);
      if (share === null) { found.push(`${at}: mark ${t.mark} of ${object}'s ${action} names joint ${spec.joint}, which no key of the action moves`); return null; }
      return { kind: 'mark', things: ids, action, mark: t.mark, share };
    }
    if ('cross' in t) {
      if (!sets.stations.has(t.cross)) { found.push(`${at}: ${t.cross} is no station of the scene's passages`); return null; }
      if (t.mover && !things.has(t.mover)) { found.push(`${at}: the mover ${t.mover} is no thing of the scene`); return null; }
      return { kind: 'cross', station: t.cross, ...(t.mover ? { mover: t.mover } : {}) };
    }
    if ('arrive' in t) {
      const link = sets.links.get(t.arrive);
      if (!link) { found.push(`${at}: ${t.arrive} is no link of the scene`); return null; }
      return { kind: 'arrive', link: t.arrive, to: link.to };
    }
    if ('line' in t) {
      const hit = sayTracks[t.line - 1];
      if (!hit) { found.push(`${at}: the scene says ${sayTracks.length} lines, not ${t.line}`); return null; }
      return { kind: 'line', line: t.line, track: hit.i, who: hit.x.who ?? null };
    }
    if ('chapter' in t) {
      if (!sets.chapters.has(t.chapter)) { found.push(`${at}: ${t.chapter} is no chapter of the scene`); return null; }
      return { kind: 'chapter', chapter: t.chapter };
    }
    if ('choice' in t) {
      const choice = sets.choices.get(t.choice);
      if (!choice) { found.push(`${at}: ${t.choice} is no choice of the scene`); return null; }
      if (!choice.options.some((/** @type {any} */ o) => o.id === t.option)) { found.push(`${at}: ${t.option} is no option of the choice ${t.choice}`); return null; }
      return { kind: 'option', choice: t.choice, option: t.option };
    }
    if ('series' in t) {
      if (!sets.series.has(t.series)) { found.push(`${at}: ${t.series} is no series of the scene`); return null; }
      return { kind: 'series', series: t.series, ...(t.reaches !== undefined ? { reaches: t.reaches } : { falls: t.falls }) };
    }
    if ('after' in t) {
      if (!records.has(t.after)) { found.push(`${at}: it follows ${t.after}, which is no cue of this scene`); return null; }
      return { kind: 'after', parent: t.after };
    }
    if ('at' in t) {
      if (t.at > scene0.time.seconds) { found.push(`${at}: ${t.at} s is past the scene's ${scene0.time.seconds} seconds`); return null; }
      return { kind: 'at', at: t.at };
    }
    found.push(`${at}: its trigger is none the cue layer knows`);
    return null;
  }
  /** @type {Map<string, any>} */
  const triggers = new Map();
  for (const rec of records.values()) { const t = resolveTrigger(rec); if (t) triggers.set(rec.key, t); }

  // Chains never come back to themselves.
  const reported = new Set();
  for (const start of triggers.keys()) {
    const chain = [], index = new Map();
    let key = start;
    while (key && triggers.get(key)?.kind === 'after') {
      if (index.has(key)) {
        const circle = chain.slice(index.get(key));
        if (!circle.some((k) => reported.has(k))) found.push(`cues follow one another in a circle: ${[...circle, key].join(' > ')}`);
        for (const k of circle) { reported.add(k); triggers.get(k).parent = null; }
        break;
      }
      index.set(key, chain.length);
      chain.push(key);
      key = triggers.get(key).parent;
    }
  }
  /** The things a trigger can name: where a response stands unless it names another. @param {any} t @param {Set<string>} [seen] @returns {string[]} */
  const thingsOf = (t, seen = new Set()) => {
    if (!t) return [];
    if (t.kind === 'mark' || t.kind === 'while') return t.things;
    if (t.kind === 'cross') return [t.station];
    if (t.kind === 'arrive') return [t.to];
    if (t.kind === 'line') return t.who ? [t.who] : [];
    if (t.kind === 'after' && t.parent && !seen.has(t.parent)) return thingsOf(triggers.get(t.parent), seen.add(t.parent));
    return [];
  };

  // ----- the responses, and the effect things each effect response stands
  /** @type {Map<string, { thing: any, sig: string }>} */
  const standing = new Map();
  const usedClips = new Set(), usedEffects = new Set();
  /** The effect thing an effect stands as at a place, made once for the cues that play it there. */
  function standEffect(/** @type {string} */ effect, /** @type {string} */ host, /** @type {string | undefined} */ face, /** @type {number} */ lift, /** @type {number} */ size, /** @type {number} */ turn) {
    const sig = JSON.stringify([effect, host, face ?? null, lift, size, turn]);
    const named = `fx-${effect}-${host}${face ? `-${face}` : ''}`;
    for (let n = 1; ; n++) {
      const suffix = n === 1 ? '' : `-${n}`;
      const id = named.length + suffix.length <= ID_LIMIT ? named + suffix : `${named.slice(0, ID_LIMIT - suffix.length - 8)}-${CUES.hash(named).toString(36).padStart(7, '0')}${suffix}`;
      const have = standing.get(id);
      if (have) { if (have.sig === sig) return id; continue; }
      const type = typeOf(host), box = boxOf(type), e = effects[effect], onFace = face ? (type.faces ?? []).find((/** @type {any} */ f) => f.id === face) : null;
      let at, facing = turn, scale;
      if (onFace) {
        at = [...onFace.at];
        facing += ((onFace.rotate?.[1] ?? 0) * 180) / Math.PI;
        scale = e.fits === 'face' ? [onFace.size[0] * size, onFace.size[1] * size, size] : size;
      } else {
        at = [(box.lo[0] + box.hi[0]) / 2, e.stands === 'top' ? box.hi[1] : Math.min(box.hi[1], Math.max(box.lo[1], 0)), (box.lo[2] + box.hi[2]) / 2];
        scale = size;
      }
      at[1] += lift;
      facing = turned(facing);
      const thing = { id, object: `fx-${effect}`, at: at.map(round), ...(Math.abs(facing) > 1e-9 ? { facing: round(facing) } : {}), ...(scale === 1 ? {} : { scale: Array.isArray(scale) ? scale.map(round) : round(scale) }), on: host };
      standing.set(id, { thing, sig });
      return id;
    }
  }
  /** @param {any} rec @param {any} trigger @returns {any[]} */
  function resolveResponses(rec, trigger) {
    const at = `cue ${rec.key}`, here = thingsOf(trigger);
    return rec.play.flatMap((/** @type {any} */ r, /** @type {number} */ i) => {
      if ('sound' in r) {
        const ids = Array.isArray(r.sound) ? r.sound : [r.sound];
        for (const id of ids) { if (clips[id]) usedClips.add(id); else found.push(`${at} play ${i}: ${id} is no clip of either catalog`); }
        if (r.from && !things.has(r.from)) found.push(`${at} play ${i}: it is heard from ${r.from}, which the scene does not have`);
        else if (!r.from && !here.length) found.push(`${at} play ${i}: it needs "from": its trigger names no thing to hear it from`);
        if ((r.loop || r.fit) && trigger.kind !== 'while') found.push(`${at} play ${i}: only a cue that fires for an action's span can loop a sound or fit it to the cycles`);
        return [{ kind: 'sound', clips: ids, gain: r.gain, from: r.from ?? null, loop: !!r.loop, fit: r.fit ?? null, vary: r.vary !== false }];
      }
      const effect = effects[r.vfx];
      if (!effect) { found.push(`${at} play ${i}: ${r.vfx} is no visual effect (data/vfx.json)`); return []; }
      usedEffects.add(r.vfx);
      const hosts = r.on ? [r.on] : here;
      if (r.on && !things.has(r.on)) { found.push(`${at} play ${i}: it stands on ${r.on}, which the scene does not have`); return []; }
      if (!hosts.length) { found.push(`${at} play ${i}: it needs "on": its trigger names no thing to stand it on`); return []; }
      /** @type {Record<string, string>} */
      const standsAt = {};
      for (const host of hosts) {
        if (r.face && !(typeOf(host).faces ?? []).some((/** @type {any} */ f) => f.id === r.face)) { found.push(`${at} play ${i}: ${host} (a ${things.get(host).object}) has no face ${r.face}`); continue; }
        standsAt[host] = standEffect(r.vfx, host, r.face, r.lift ?? 0, r.size ?? 1, r.turn ?? 0);
      }
      return [{ kind: 'vfx', effect: r.vfx, ...(r.on ? { on: r.on } : {}), ...(r.face ? { face: r.face } : {}), at: standsAt }];
    });
  }
  /** @type {any[]} */
  const cues = [];
  for (const rec of records.values()) {
    const trigger = triggers.get(rec.key);
    if (!trigger) continue;
    cues.push({ key: rec.key, source: rec.source, ...(rec.object ? { object: rec.object } : {}), label: rec.label, meaning: rec.meaning, muted: rec.muted, wait: rec.wait, on: trigger, play: resolveResponses(rec, trigger) });
  }
  const order = { scene: 0, added: 1, type: 2 };
  cues.sort((u, v) => order[/** @type {'scene'|'added'|'type'} */ (u.source)] - order[/** @type {'scene'|'added'|'type'} */ (v.source)]);

  // ----- the compiled scene, the plan, and the sheet as played
  const fxThings = [...standing.values()].map((s) => s.thing);
  const scene = { ...scene0, objects: [...scene0.objects, ...[...usedEffects].map((id) => `fx-${id}`)], things: [...scene0.things, ...fxThings] };
  L.scenes[sceneId] = scene;
  const plan = {
    scene: sceneId,
    cues,
    clips: Object.fromEntries([...usedClips].map((id) => [id, { seconds: clips[id].seconds, file: clips[id].file }])),
    effects: Object.fromEntries([...usedEffects].map((id) => [id, { seconds: runSeconds[id] }])),
    fxThings: fxThings.map((t) => t.id),
    idle: D.vfx?.idle?.below ?? 0,
    mix: D.mix ? { rolloff: D.mix.rolloff, limit: D.mix.limit, vary: D.mix.vary } : null,
  };
  /** @type {Record<string, any>} */
  const overrides = {};
  for (const rec of records.values()) {
    if (rec.source !== 'type' || !rec.change) continue;
    const { on, ...rest } = rec.change;
    if (Object.keys(rest).length) overrides[rec.key] = rest;
  }
  const sheet = {
    $schema: sheet0.$schema, scene: sheet0.scene, about: sheet0.about,
    ...(Object.keys(overrides).length ? { overrides } : {}),
    cues: [...records.values()].filter((r) => r.source !== 'type').map((rec) => ({
      id: rec.key, label: rec.label, meaning: rec.meaning, on: rec.on, ...(rec.wait ? { wait: rec.wait } : {}), play: rec.play,
    })),
  };
  if (edits) found.push(...hold('cues', sheet, 'the cue sheet as played').map((f) => f.replace(/^the cue sheet as played/, 'the cue sheet with the changes made')));

  // ----- the scene layer's own checks of the compiled scene
  if (!plan.mix) found.push('data/mix.json: missing, so a cue cannot be mixed');
  try { found.push(...problems(L, sceneId)); } catch (e) { found.push(`the scene layer could not check the compiled scene: ${/** @type {Error} */ (e).message}`); }
  return { L, scene, plan, sheet, found: [...new Set(found)] };
}

/**
 * Every firing on the path the choices take, on the scene layer's own time of the compiled scene.
 * @param {any} L the layer withCues gave @param {string} sceneId @param {any} plan @param {Record<string, string>} [chosen]
 */
export function firingsOf(L, sceneId, plan, chosen = {}) {
  const scene = L.scenes[sceneId], P = timeOf(L, scene).path(chosen);
  return CUES.firings(P, scene, L.catalog, plan);
}

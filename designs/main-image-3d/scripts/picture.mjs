// @ts-check
/**
 * A card's main image in 3D (designs/main-image-3d): its data (data/pictures/<id>.json, held to contracts/picture.draft.schema.json) made into the scene
 * that plays it, in memory, never written. Every time is the card's own: the infographic layer's storyboard beats (beatsOf) say when the card's dot
 * reaches each step, so a key [t, v] in beat k stands at (beat k's start + t × its length − the run's start) ÷ the run's length of the object's run,
 * exactly as the 2D picture's run is written from its storyboard. The scene stands the object on the studio floor, plays its run as the card plays
 * its picture's, and captions each beat with the step's own words from the card. It is held to the scene layer's own checks, with the object's solid
 * parts stood from their SolidCraft model as the Craft suite retains it.
 *
 *   import { pictures, layerWith } from './picture.mjs';
 *   pictures()            every picture's data, by id
 *   layerWith(id)         { L, sceneId, found }: the scene layer, loaded, with this picture's object type and scene in it and what its checks find
 *
 *   node designs/main-image-3d/scripts/picture.mjs [<id> ...]   print each picture's beats, its run and what the checks find; exit 1 when they find
 *                                                                anything
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import * as scenes from '../../scene-layer/scripts/layer.mjs';
import { standSolids } from '../../scene-layer/scripts/solids.mjs';
import { loadLayer as loadInfographics } from '../../infographic-layer/scripts/layer.mjs';
import { beatsOf } from '../../infographic-layer/scripts/storyboard.mjs';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const round = (/** @type {number} */ v, /** @type {number} */ d) => { const f = 10 ** d; return Math.round(v * f) / f + 0; };

/** Every picture's data, by id. @returns {Record<string, any>} */
export function pictures() {
  const dir = path.join(DESIGN, 'data/pictures');
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => { const p = json(path.join(dir, f)); return [p.id, p]; }));
}

/**
 * The object's run from the beats, and the scene that plays it, with what is wrong. @param {any} P a picture's data @param {any} IG the infographic layer
 */
function compile(P, IG) {
  /** @type {string[]} */
  const found = [];
  const { card, steps, a } = beatsOf(IG, P.card, P.picture);
  if (P.beats.length !== steps.length || P.beats.some((/** @type {any} */ b, /** @type {number} */ i) => b.step !== steps[i])) found.push(`${P.id}: its beats are ${P.beats.map((/** @type {any} */ b) => b.step).join(', ')}; the card's flow is ${steps.join(', ')}`);
  const start = a[0], seconds = round(a[a.length - 1] - a[0], 4), type = structuredClone(P.object.type);
  const joints = /** @type {any[]} */ (type.rig.joints), J = new Map(joints.map((j) => [j.id, j]));
  /** @type {Map<number, Map<string, number>>} */
  const at = new Map();
  P.beats.forEach((/** @type {any} */ b, /** @type {number} */ k) => {
    for (const [id, pairs] of Object.entries(b.keys ?? {})) {
      const j = J.get(id);
      if (!j) { found.push(`${P.id} beat ${b.step}: ${id} is no joint of ${P.object.id}`); continue; }
      let last = -1;
      for (const [t, v] of /** @type {number[][]} */ (pairs)) {
        if (t < last) found.push(`${P.id} beat ${b.step}: ${id}'s keys run out of order at ${t}`);
        last = t;
        if (v < j.min || v > j.max) found.push(`${P.id} beat ${b.step}: ${id} ${v} is outside ${j.min} to ${j.max}`);
        const f = round((a[k] + t * (a[k + 1] - a[k]) - start) / seconds, 6), here = at.get(f) ?? new Map();
        here.set(id, v);
        at.set(f, here);
      }
    }
  });
  // Every key states every joint (the runtime takes a joint no key names back home): each joint's value there, read along its own keys, home
  // before its first and held after its last.
  const times = [...new Set([0, ...at.keys(), 1])].sort((p, q) => p - q);
  const own = new Map(joints.map((j) => [j.id, times.filter((f) => at.get(f)?.has(j.id)).map((f) => [f, /** @type {number} */ (at.get(f)?.get(j.id))])]));
  const valueAt = (/** @type {any} */ j, /** @type {number} */ f) => {
    const list = /** @type {number[][]} */ (own.get(j.id));
    if (!list.length || f <= list[0][0]) return list.length && f === list[0][0] ? list[0][1] : j.home;
    for (let i = 1; i < list.length; i++) if (f <= list[i][0]) { const [f0, v0] = list[i - 1], [f1, v1] = list[i]; return round(v0 + ((v1 - v0) * (f - f0)) / (f1 - f0), 4); }
    return list[list.length - 1][1];
  };
  const keys = times.map((f) => ({ at: f, joints: Object.fromEntries(joints.map((j) => [j.id, valueAt(j, f)])) }));
  type.rig.actions = { ...(type.rig.actions ?? {}), run: { label: 'The picture acts out its steps', seconds, keys } };
  // The scene: the floor, the picture, its run where the card plays its picture's, and each step's words as the beat's caption.
  const words = (/** @type {string} */ step) => card.things.find((/** @type {any} */ t) => t.id === step)?.label ?? step;
  const pic = card.things.find((/** @type {any} */ t) => t.id === P.picture);
  const scene = {
    $schema: '../../contracts/scene.draft.schema.json',
    id: `main-image-${P.id}`, title: P.title, about: P.about,
    source: { description: `The main image of ${card.title}, stood up in 3D from a SolidCraft model (designs/main-image-3d/data/pictures/${P.id}.json).` },
    objects: ['studio-floor', P.object.id],
    things: [{ id: 'floor', object: 'studio-floor', at: [0, 0, 0], ground: true }, { id: 'picture', object: P.object.id, at: [0, 0, 0], label: pic?.label ?? card.title }],
    time: { seconds: round(a[a.length - 1] + P.rest, 3), loop: true, autoplay: true },
    tracks: [
      { act: 'picture', action: 'run', start: start, repeat: 'once' },
      ...steps.map((s, k) => ({ say: words(s), by: card.title, start: a[k] < 0 ? 0 : a[k], seconds: round(a[k + 1] - Math.max(0, a[k]), 3) })),
    ],
    camera: { view: P.camera.view, frame: ['picture'] },
  };
  return { found, type, scene, beats: steps.map((s, k) => ({ step: s, words: words(s), start: a[k], seconds: round(a[k + 1] - a[k], 3) })), run: { start, seconds, keys: keys.length } };
}

/** The scene layer, loaded, with a picture's object type and scene in it, and what every check finds. @param {string} id */
export function layerWith(id) {
  const P = pictures()[id];
  if (!P) throw new Error(`no picture ${id} (data/pictures)`);
  const ajv = new Ajv2020({ allErrors: true, strict: false }), valid = ajv.compile(json(path.join(DESIGN, 'contracts/picture.draft.schema.json')));
  const found = valid(P) ? [] : [`data/pictures/${id}.json: ${ajv.errorsText(valid.errors, { separator: '; ' })}`];
  const made = compile(P, loadInfographics());
  found.push(...made.found);
  const L = scenes.loadLayer();
  if (L.catalog[P.object.id]) found.push(`${P.object.id} is already a type of the scene layer's catalog`);
  L.catalog[P.object.id] = made.type;
  found.push(...standSolids({ [P.object.id]: made.type }, L.layer.solid));
  L.scenes[made.scene.id] = made.scene;
  found.push(...scenes.problems(L, made.scene.id));
  return { L, sceneId: made.scene.id, found: [...new Set(found)], picture: P, beats: made.beats, run: made.run };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const wanted = process.argv.slice(2), ids = wanted.length ? wanted : Object.keys(pictures());
  let bad = 0;
  for (const id of ids) {
    const r = layerWith(id);
    console.log(`${id}: ${r.picture.card}'s ${r.picture.picture}, run ${r.run.seconds} s from ${r.run.start} s, ${r.run.keys} keys`);
    for (const b of r.beats) console.log(`  ${String(b.start).padStart(6)} s  ${b.step.padEnd(10)} ${b.words}`);
    if (r.found.length) { bad++; console.log(`  ${r.found.length} found:\n    ${r.found.join('\n    ')}`); } else console.log('  holds every check');
  }
  process.exit(bad ? 1 : 0);
}

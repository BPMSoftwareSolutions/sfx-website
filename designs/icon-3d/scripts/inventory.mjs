// @ts-check
/**
 * An inventory of icon objects (designs/icon-3d): the objects a scene needs, each an icon stood up in solids. Its items are read from an infographic
 * (every card that draws an icon: a glyph, or a logo whose artwork is a vector, in its card's tone, under its card's label) or listed
 * (data/inventories/<id>.json, held to contracts/inventory.draft.schema.json). Each icon and tone is one SolidCraft model (scripts/solidify.mjs), kept
 * by the Craft suite; each item is an object type of the scene layer's one part and rig grammar, made here in memory:
 *
 *   - a plinth (a primitive cylinder, fixed) and, on a joint that sways the icon either way so its depth shows, a post behind it up to its middle and
 *     its panel (the model's Panel bodies);
 *   - each shape of the icon on a joint of its own, stepping toward the viewer in the order the icon draws it, unless the inventory gives it an act
 *     (a turn in the icon's plane, or about its upright), which it plays instead;
 *   - its run: the sway, the steps and the acts, timed by the style (data/style.json motion).
 *
 * The inventory's scene stands every item in rows on the studio floor, each playing its run in a wave, and each item has a scene of its own. Both
 * are built when asked for, held to every check a scene of the scene layer is, and never written.
 *
 *   import { inventories, itemsOf, layerWith } from './inventory.mjs';
 *   inventories()                    every inventory, by id
 *   itemsOf(inv)                     [{ id, icon, tone, label, card, recipe, type }]: its items, and the model and type each stands as
 *   layerWith(invId, item?)          { L, sceneId, found, items }: the scene layer with the inventory's types and its scene (or one item's) in it
 *
 *   node designs/icon-3d/scripts/inventory.mjs <inventory>            each item, its model and what the checks find; exit 1 when they find anything
 *   node designs/icon-3d/scripts/inventory.mjs <inventory> --make     write and make every model the inventory needs that is not made yet
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import * as scenes from '../../scene-layer/scripts/layer.mjs';
import { standSolids, modelOf } from '../../scene-layer/scripts/solids.mjs';
import { expand } from '../../infographic-layer/scripts/layer.mjs';
import { DESIGN, ROOT, iconOf, infographics } from './icon.mjs';
import { styleOf, layoutOf, recipeIdOf, recipeText, solidOf, make } from './solidify.mjs';

const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const r4 = (/** @type {number} */ v) => Math.round(v * 10000) / 10000 + 0;

/** Every inventory, by id, each held to its contract. @returns {Record<string, any>} */
export function inventories() {
  const dir = path.join(DESIGN, 'data/inventories'), ajv = new Ajv2020({ allErrors: true, strict: false });
  const valid = ajv.compile(json(path.join(DESIGN, 'contracts/inventory.draft.schema.json')));
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const I = json(path.join(dir, f));
    if (!valid(I)) throw new Error(`data/inventories/${f}: ${ajv.errorsText(valid.errors, { separator: '; ' })}`);
    if (`${I.id}.json` !== f) throw new Error(`data/inventories/${f}: its id is ${I.id}`);
    return [I.id, I];
  }));
}

/** @type {Map<string, any>} */
const icons = new Map();
/** An icon, read once. @param {string} ref */
const iconAt = (ref) => { if (!icons.has(ref)) icons.set(ref, iconOf(ref, styleOf().trace.step)); return icons.get(ref); };

/** The items an infographic's cards give: each card that draws a glyph, or a logo whose artwork is a vector. @param {string} id */
function fromInfographic(id) {
  const IG = infographics(), X = expand(IG, id), items = [];
  for (const t of X.things) {
    const type = IG.types[t.object], tone = t.vars?.tone ?? type?.defaults?.tone;
    /** @type {string | null} */
    let ref = t.glyph ? `glyph:${X.look.id}/${t.glyph}` : null;
    if (!ref) for (const a of Object.values(t.artwork ?? {})) {
      const asset = /** @type {any} */ (a)?.asset, recipe = asset && IG.artwork[asset]?.recipe, file = recipe && path.join(ROOT, 'designs/infographic-layer/data/recipes', `${recipe}.json`);
      if (file && fs.existsSync(file) && json(file).ops?.some((/** @type {any[]} */ o) => o[0] === 'shape.create')) { ref = `art:${asset}`; break; }
    }
    if (ref && tone) items.push({ id: t.id, icon: ref, tone, label: t.label ?? t.id, card: t.id });
  }
  return items;
}

/** An inventory's items, and the model and object type each stands as. @param {any} inv */
export function itemsOf(inv) {
  const listed = inv.from ? fromInfographic(inv.from.infographic) : inv.items.map((/** @type {any} */ i) => ({ ...i, card: null }));
  return listed.map((/** @type {any} */ i) => {
    const icon = iconAt(i.icon);
    return { ...i, recipe: recipeIdOf(icon, i.tone), type: `icon-${icon.id}-${i.tone}`.slice(0, 60) };
  });
}

/** The shapes an act names, as indexes of the icon's shapes. @param {any} icon @param {any} act */
const shapesOf = (icon, act) => act.shapes.map((/** @type {number|string} */ s) => (typeof s === 'number' ? s - 1 : icon.shapes.findIndex((/** @type {any} */ x) => x.name === s)));

/**
 * The object type an item stands as: its model's bodies on the rig the style and the inventory's acts say. @param {any} item @param {any} inv @param {any} S
 * @param {any} settings the scene layer's solid settings
 */
function typeOf(item, inv, S, settings) {
  /** @type {string[]} */
  const found = [];
  const icon = iconAt(item.icon), Lay = layoutOf(icon, S), k = S.scale, M = /** @type {any} */ (modelOf(settings, item.recipe));
  if (M.found) return { found: M.found.map((/** @type {string} */ f) => `${item.id}: ${f} (make it: node designs/icon-3d/scripts/inventory.mjs ${inv.id} --make)`) };
  const names = [...M.bodies.keys()];
  const solid = (/** @type {string[]} */ bodies) => ({ mesh: 'solid', solid: item.recipe, bodies, at: [0, 0, 0], size: [k, k, k] });
  const world = (/** @type {number[]} */ p) => { const [u, v] = Lay.at(p); return [r4(u * k), r4(v * k), 0]; };
  const bodiesOf = (/** @type {number} */ s) => names.filter((n) => new RegExp(`^S${s + 1}(p\\d+)?(-[fb])?$`).test(n));
  const R = S.plinth.radius * S.size * k, H = S.plinth.height * S.size * k, pr = S.post.radius * S.size * k;
  const pz = (Lay.deep / 2 + S.post.radius * S.size * 0.6 + S.post.gap * S.size) * k, mid = Math.max(Lay.mid * k, 2 * pr);
  const panel = names.filter((n) => /^Panel/.test(n));
  const joints = [{
    id: 'sway', label: 'It turns to show its depth', type: 'revolute', axis: 'y', at: [0, 0, 0], min: -S.motion.sway, max: S.motion.sway, home: 0,
    parts: [{ mesh: 'cylinder', at: [0, r4(mid / 2), r4(-pz)], size: [r4(2 * pr), r4(mid), r4(2 * pr)], color: S.post.color }, ...(panel.length ? [solid(panel)] : [])],
  }];
  /** @type {Map<string, number[][]>} */
  const keys = new Map([['sway', [[0, 0], [0.25, S.motion.sway], [0.75, -S.motion.sway], [1, 0]]]]);
  const acting = new Set();
  for (const [n, act] of (inv.acts?.[item.icon] ?? []).entries()) {
    const which = shapesOf(icon, act);
    if (which.some((/** @type {number} */ s) => s < 0 || s >= icon.shapes.length)) { found.push(`${item.id}: act "${act.label}" names a shape ${item.icon} does not draw (${icon.shapes.map((/** @type {any} */ s) => s.name).join(', ')})`); continue; }
    const id = `act-${n + 1}`, bodies = which.flatMap(bodiesOf);
    which.forEach((/** @type {number} */ s) => acting.add(s));
    joints.push({ id, label: act.label, type: 'revolute', axis: act.axis, at: world(act.about), min: Math.min(0, act.turn), max: Math.max(0, act.turn), home: 0, parent: 'sway', parts: [solid(bodies)] });
    keys.set(id, [[S.motion.act[0], 0], [S.motion.act[1], act.turn]]);
  }
  const stepping = icon.shapes.map((/** @type {any} */ _, /** @type {number} */ s) => s).filter((/** @type {number} */ s) => !acting.has(s) && !icon.shapes[s].cut && bodiesOf(s).length);
  stepping.forEach((/** @type {number} */ s, /** @type {number} */ n) => {
    const P = icon.shapes[s].lines.flatMap((/** @type {any} */ l) => l.points), c = [(Math.min(...P.map((p) => p[0])) + Math.max(...P.map((p) => p[0]))) / 2, (Math.min(...P.map((p) => p[1])) + Math.max(...P.map((p) => p[1]))) / 2];
    const id = `step-${s + 1}`, span = S.motion.popShare, from = 0.05 + (stepping.length > 1 ? (n * (0.9 - span)) / (stepping.length - 1) : (0.9 - span) / 2);
    joints.push({ id, label: `${icon.shapes[s].name} steps forward`.slice(0, 40), type: 'prismatic', axis: 'z', at: world(c), min: 0, max: S.motion.pop, home: 0, parent: 'sway', parts: [solid(bodiesOf(s))] });
    keys.set(id, [[r4(from), 0], [r4(from + span / 2), S.motion.pop], [r4(from + span), 0]]);
  });
  // Every key states every joint: each joint's value there, read along its own keys, home before its first and held after its last.
  const times = [...new Set([0, 1, ...[...keys.values()].flatMap((v) => v.map((x) => x[0]))])].sort((p, q) => p - q);
  const valueAt = (/** @type {number[][]} */ list, /** @type {number} */ t) => {
    if (t <= list[0][0]) return t === list[0][0] ? list[0][1] : 0;
    for (let i = 1; i < list.length; i++) if (t <= list[i][0]) { const [t0, v0] = list[i - 1], [t1, v1] = list[i]; return r4(v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)); }
    return list[list.length - 1][1];
  };
  const run = { label: 'It turns and shows its parts', seconds: S.motion.seconds, keys: times.map((t) => ({ at: t, joints: Object.fromEntries([...keys].map(([j, list]) => [j, valueAt(list, t)])) })) };
  const type = {
    label: item.label.slice(0, 40),
    meaning: `The ${icon.name} icon (${item.icon}) stood up in SolidCraft solids, in its card's ${item.tone} tone: ${item.recipe}.`.slice(0, 200),
    labelHeight: r4(Lay.top * k + 0.18),
    parts: [{ mesh: 'cylinder', at: [0, r4(-H / 2), 0], size: [r4(2 * R), r4(H), r4(2 * R)], color: S.plinth.color }],
    rig: { joints, actions: { run } },
  };
  return { found, type, model: M };
}

/**
 * The scene layer with an inventory's object types and its scene in it, or one item's scene, and what every check finds.
 * @param {string} invId @param {string} [itemId]
 */
export function layerWith(invId, itemId) {
  const inv = inventories()[invId];
  if (!inv) throw new Error(`no inventory ${invId} (data/inventories)`);
  const S = styleOf(), L = scenes.loadLayer(), all = itemsOf(inv), items = itemId ? all.filter((i) => i.id === itemId) : all;
  if (!items.length) throw new Error(`${invId} has no item ${itemId}`);
  /** @type {string[]} */
  const found = [];
  /** @type {Record<string, any>} */
  const types = {};
  const models = new Map();
  for (const i of items) {
    if (types[i.type] || L.catalog[i.type]) continue;
    const t = typeOf(i, inv, S, L.layer.solid);
    found.push(...t.found);
    if (t.type) { types[i.type] = t.type; models.set(i.type, t.model); }
  }
  Object.assign(L.catalog, types);
  found.push(...standSolids(types, L.layer.solid));
  const placed = items.filter((i) => types[i.type]), G = S.scene, n = placed.length, cols = Math.min(G.row, n), rows = Math.ceil(n / G.row);
  const things = placed.map((i, k) => ({ id: i.id, object: i.type, at: [r4(((k % G.row) - (cols - 1) / 2) * G.spacing[0]), 0, r4((Math.floor(k / G.row) - (rows - 1) / 2) * G.spacing[1])], label: i.label }));
  const sceneId = itemId ? `icon-3d-${invId}-${itemId}` : `icon-3d-${invId}`;
  if (things.length) {
    L.scenes[sceneId] = {
      $schema: '../../contracts/scene.draft.schema.json',
      id: sceneId,
      title: itemId ? `${placed[0].label}: its icon in solids` : inv.title,
      about: itemId ? `The icon of the ${placed[0].label} card (${placed[0].icon}), stood up in SolidCraft solids, turning on its plinth and showing its parts.` : inv.about,
      source: { description: `designs/icon-3d/data/inventories/${invId}.json: each icon read where it is drawn and stood up by designs/icon-3d/scripts/solidify.mjs; built when asked for, never written.` },
      objects: [G.floor, ...new Set(things.map((t) => t.object))],
      things: [{ id: 'floor', object: G.floor, at: [0, 0, 0], ground: true }, ...things],
      time: { seconds: r4(S.motion.seconds * 2 + (n - 1) * G.wave + G.rest), loop: true, autoplay: true },
      tracks: things.map((t, k) => ({ act: t.id, action: 'run', start: r4(k * G.wave), repeat: 'loop' })),
      camera: { view: G.view, frame: things.map((t) => t.id) },
    };
    found.push(...scenes.problems(L, sceneId));
  }
  return { L, sceneId, found: [...new Set(found)], items: items.map((i) => ({ ...i, model: models.get(i.type) })), inv };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), id = args.find((a) => !a.startsWith('--'));
  if (!id) { console.error('usage: inventory.mjs <inventory> [--make]'); process.exit(2); }
  const inv = inventories()[id];
  if (!inv) { console.error(`no inventory ${id}`); process.exit(2); }
  if (args.includes('--make')) {
    const catalog = json(path.join(ROOT, 'designs/craft-suite/data/made.json')).recipes ?? {}, done = new Set();
    for (const i of itemsOf(inv)) {
      if (done.has(i.recipe)) continue;
      done.add(i.recipe);
      const r = solidOf(i.icon, i.tone, { write: false, probe: false }), file = path.join(ROOT, 'designs/craft-suite/data/recipes', `${i.recipe}.json`);
      const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === recipeText(r.recipe);
      if (same && catalog[i.recipe]?.outputs?.model) { console.log(`${i.recipe}: made`); continue; }
      try {
        fs.writeFileSync(file, recipeText(r.recipe));
        make([i.recipe]);
      } catch {
        // The app refused it: probe it, so a bevel it cannot build is made straight, and make what holds.
        const p = solidOf(i.icon, i.tone, { write: true });
        for (const d of p.dropped) console.log(`  bevel made straight: ${d}`);
        make([i.recipe]);
      }
    }
  }
  const r = layerWith(id);
  for (const i of r.items) console.log(`${i.id.padEnd(14)} ${i.label.padEnd(24)} ${i.icon.padEnd(34)} ${i.tone.padEnd(7)} ${i.model ? `${Math.round(i.model.bytes / 1024)} KB` : 'not made'}`);
  if (r.found.length) { console.log(`${r.found.length} found:\n  ${r.found.join('\n  ')}`); process.exit(1); }
  console.log(`${r.items.length} items hold every check (scene ${r.sceneId})`);
}

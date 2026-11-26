// @ts-check
/**
 * A prop lifted out of a picture: some of a VectorCraft recipe's layers moved onto a document of their own, so any card's picture can stand them as a
 * thing of the prop library (their recipes data/crafted/prop-*.json, their types data/types/prop-*.json; a storyboard places them and
 * scripts/storyboard.mjs makes them so). The recipe's steps for each layer, from its layer.new to the next layer's, are copied with every point moved
 * by the box's corner: a rectangle's and an ellipse's x and y, every coordinate of a path's absolute commands (M L T H V C S Q A), a gradient's start
 * and end, and each step a selection or a layer names numbered again. Effects carry no points, so a 3D object turns and lights as it did and the layer
 * makes the same pixels in its own box. The prop's document is the box's size, at the recipe's scale; its assets are named <prop>-<layer>.
 *
 *   node designs/infographic-layer/scripts/props.mjs <recipe> <prop> --layers <layer>[,<layer>...] --box <x>,<y>,<width>,<height> --description "<what>" [--move]
 *
 *   --move   take the layers out of the recipe too: their steps and their assets go, and the steps after them are numbered again
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './layer.mjs';
import { compact } from './storyboard.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const move = args.includes('--move');
const layersArg = option('--layers'), boxArg = option('--box'), description = option('--description');
const [recipeId, prop] = args.filter((a) => !a.startsWith('--'));
if (!recipeId || !prop || !layersArg || !boxArg || !description) { console.error('usage: props.mjs <recipe> <prop> --layers <a,b> --box <x,y,w,h> --description "<what>" [--move]'); process.exit(2); }
if (!/^prop-[a-z0-9][a-z0-9-]*$/.test(prop)) { console.error(`${prop}: a prop is named prop-<name>`); process.exit(2); }
const [bx, by, bw, bh] = boxArg.split(',').map(Number);
const names = layersArg.split(',');
const dir = path.join(DESIGN, 'data/crafted'), file = path.join(dir, `${recipeId}.json`);
const recipe = JSON.parse(fs.readFileSync(file, 'utf8'));
const steps = /** @type {any[]} */ (recipe.steps);

// Each layer's steps: from its layer.new to the next layer.new.
const starts = steps.map((s, i) => (s.command === 'layer.new' ? i : -1)).filter((i) => i >= 0);
const span = (/** @type {string} */ name) => {
  const at = starts.find((i) => steps[i].params.name === name);
  if (at === undefined) { console.error(`${recipeId}: no layer ${name}`); process.exit(2); }
  const next = starts.find((i) => i > at);
  return [at, next ?? steps.length];
};
const spans = names.map(span);
const taken = new Set(spans.flatMap(([a, b]) => Array.from({ length: b - a }, (_, k) => a + k)));

const fmt = (/** @type {number} */ v) => String(Math.round(v * 1000) / 1000 + 0);
/** A path's absolute points moved by (dx, dy); relative commands stand as they are. @param {string} d @param {number} dx @param {number} dy */
export function movePath(d, dx, dy) {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const out = [];
  let cmd = '', n = 0;
  for (const t of tokens) {
    if (/[A-Za-z]/.test(t)) { cmd = t; n = 0; out.push(t); continue; }
    let v = Number(t);
    if (cmd === 'H') v -= dx;
    else if (cmd === 'V') v -= dy;
    else if (cmd === 'A') { const k = n % 7; if (k === 5) v -= dx; else if (k === 6) v -= dy; }
    else if ('MLTCSQ'.includes(cmd)) v -= n % 2 === 0 ? dx : dy;
    n += 1;
    out.push(fmt(v));
  }
  return out.join(' ').replace(/([A-Za-z]) /g, '$1');
}
/** A step with its points moved and the steps it names numbered by map. @param {any} s @param {Map<number, number>} map @param {number} dx @param {number} dy */
function moved(s, map, dx, dy) {
  const c = structuredClone(s), p = c.params ?? {};
  const renumber = (/** @type {string} */ ref) => {
    const n = Number(/^\$(\d+)\.id$/.exec(ref)?.[1]);
    if (!map.has(n)) throw new Error(`step names $${n}, which is not moved with it`);
    return `$${map.get(n)}.id`;
  };
  if ((c.command === 'shape.rectangle' || c.command === 'shape.ellipse') && (dx || dy)) { p.x = Number(fmt(p.x - dx)); p.y = Number(fmt(p.y - dy)); }
  if (c.command === 'path.create') p.d = movePath(p.d, dx, dy);
  for (const g of [p.gradient]) if (g) for (const k of ['start', 'end']) if (Array.isArray(g[k])) g[k] = [Number(fmt(g[k][0] - dx)), Number(fmt(g[k][1] - dy))];
  if (c.command === 'select.set') p.ids = p.ids.map(renumber);
  if (typeof p.id === 'string' && /^\$\d+\.id$/.test(p.id)) p.id = renumber(p.id);
  return c;
}

/** A recipe as its files are written: its steps one to a line. @param {any} r */
const recipeText = (r) => {
  const head = Object.entries(r).filter(([k]) => k !== 'steps' && k !== 'layers').map(([k, v]) => `  ${JSON.stringify(k)}: ${compact(v)},`);
  const body = r.steps.map((/** @type {any} */ s, /** @type {number} */ i) => `    ${compact(s)}${i < r.steps.length - 1 ? ',' : ''}`);
  const layers = Object.entries(r.layers).map(([k, v], i, all) => `    ${JSON.stringify(k)}: ${compact(v)}${i < all.length - 1 ? ',' : ''}`);
  return `{\n${head.join('\n')}\n  "steps": [\n${body.join('\n')}\n  ],\n  "layers": {\n${layers.join('\n')}\n  }\n}\n`;
};

// The prop: a document of the box's size, then each layer's steps moved.
const first = steps[0];
/** @type {any[]} */
const out = [{ command: 'file.new', params: { ...first.params, name: prop, width: bw, height: bh } }];
const map = new Map();
let offset = out.length;
for (const [a, b] of spans) { for (let i = a; i < b; i += 1) map.set(i, offset + (i - a)); offset += b - a; }
for (const [a, b] of spans) for (let i = a; i < b; i += 1) out.push(moved(steps[i], map, bx, by));
/** @type {Record<string, any>} */
const layers = {};
for (const name of names) {
  const was = Object.entries(recipe.layers).find(([, l]) => /** @type {any} */ (l).layer === name);
  layers[`${prop}-${name}`] = { layer: name, description: /** @type {any} */ (was?.[1])?.description ?? `${prop}'s ${name}.` };
}
const made = { $schema: recipe.$schema, id: prop, description, scale: recipe.scale, steps: out, layers };
fs.writeFileSync(path.join(dir, `${prop}.json`), recipeText(made));
console.log(`data/crafted/${prop}.json: ${out.length} steps, layers ${names.join(', ')} from ${recipeId}, a ${bw} × ${bh} document`);

if (move) {
  // The recipe without them: the steps after them numbered again, their assets out of its layers.
  const keep = steps.map((_, i) => i).filter((i) => !taken.has(i)), again = new Map(keep.map((i, k) => [i, k]));
  const left = keep.map((i) => moved(steps[i], again, 0, 0));
  const rest = Object.fromEntries(Object.entries(recipe.layers).filter(([, l]) => !names.includes(/** @type {any} */ (l).layer)));
  fs.writeFileSync(file, recipeText({ ...recipe, steps: left, layers: rest }));
  console.log(`data/crafted/${recipeId}.json: ${left.length} steps, without ${names.join(', ')}`);
}

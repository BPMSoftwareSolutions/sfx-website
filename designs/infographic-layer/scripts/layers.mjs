// @ts-check
/**
 * A VectorCraft recipe's layers worked on as data (data/crafted/<recipe>.json): listed, measured, split and dropped, every step a later step names
 * numbered again. So a picture's art can be taken apart into pieces a rig moves one by one, or lifted into props (scripts/props.mjs), without writing
 * a step by hand or a script anywhere else.
 *
 *   node designs/infographic-layer/scripts/layers.mjs list <recipe> <layer>                 the layer's steps, each with its number in the recipe
 *   node designs/infographic-layer/scripts/layers.mjs measure <recipe> <layer> [...]        where each layer's ink stands, in the recipe's units
 *                                                                                          (its retained PNG, read by ffmpeg)
 *   node designs/infographic-layer/scripts/layers.mjs split <recipe> <layer> --at <step> --as <name> [--description "<what>"]
 *                                                                                          the layer's steps from <step> to its end become a layer
 *                                                                                          of their own, an asset of the recipe
 *   node designs/infographic-layer/scripts/layers.mjs drop <recipe> <layer>                 the layer's steps and its asset out of the recipe
 *   node designs/infographic-layer/scripts/layers.mjs join <prop> --box <x,y,w,h> --from <recipe>@<x>,<y>[;<recipe>@<x>,<y>...] --description "<what>"
 *                                                                                          one prop of several as they were placed (each recipe's
 *                                                                                          document at that corner of the picture), every point moved
 *                                                                                          into the new box, its layers named <prop>-<layer>
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DESIGN } from './layer.mjs';
import { compact } from './storyboard.mjs';

const REF = /^\$(\d+)\.id$/;

/** Each step with every step it names numbered by map(n); a name map does not give is an error. @param {any[]} steps @param {(n: number) => number | undefined} map */
export function renumber(steps, map) {
  return steps.map((s, i) => {
    const c = structuredClone(s), p = c.params ?? {};
    const again = (/** @type {string} */ ref) => {
      const n = Number(REF.exec(ref)?.[1]), m = map(n);
      if (m === undefined) throw new Error(`step ${i} names $${n}, which does not stay`);
      return `$${m}.id`;
    };
    if (Array.isArray(p.ids)) p.ids = p.ids.map((/** @type {string} */ r) => (REF.test(r) ? again(r) : r));
    if (typeof p.id === 'string' && REF.test(p.id)) p.id = again(p.id);
    return c;
  });
}

/** Where a layer's steps are: its layer.new and the step before the next layer's. @param {any[]} steps @param {string} name */
export function spanOf(steps, name) {
  const at = steps.findIndex((s) => s.command === 'layer.new' && s.params?.name === name);
  if (at < 0) throw new Error(`no layer ${name}`);
  let end = steps.findIndex((s, i) => i > at && s.command === 'layer.new');
  if (end < 0) end = steps.length;
  return [at, end];
}

const fmt = (/** @type {number} */ v) => String(Math.round(v * 1000) / 1000 + 0);
/** A path's absolute points moved by (-dx, -dy); relative commands stand as they are. @param {string} d @param {number} dx @param {number} dy */
export function movePath(d, dx, dy) {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const out = [];
  let cmd = '', n = 0;
  for (const tk of tokens) {
    if (/[A-Za-z]/.test(tk)) { cmd = tk; n = 0; out.push(tk); continue; }
    let v = Number(tk);
    if (cmd === 'H') v -= dx;
    else if (cmd === 'V') v -= dy;
    else if (cmd === 'A') { const k = n % 7; if (k === 5) v -= dx; else if (k === 6) v -= dy; }
    else if ('MLTCSQ'.includes(cmd)) v -= n % 2 === 0 ? dx : dy;
    n += 1;
    out.push(fmt(v));
  }
  return out.join(' ').replace(/([A-Za-z]) /g, '$1');
}
/** A step with its points moved by (-dx, -dy): a rectangle's and an ellipse's corner, a path, a gradient's ends. @param {any} s @param {number} dx @param {number} dy */
export function moveStep(s, dx, dy) {
  const c = structuredClone(s), p = c.params ?? {};
  if (!dx && !dy) return c;
  if (c.command === 'shape.rectangle' || c.command === 'shape.ellipse') { p.x = Number(fmt(p.x - dx)); p.y = Number(fmt(p.y - dy)); }
  if (c.command === 'path.create') p.d = movePath(p.d, dx, dy);
  if (p.gradient) for (const k of ['start', 'end']) if (Array.isArray(p.gradient[k])) p.gradient[k] = [Number(fmt(p.gradient[k][0] - dx)), Number(fmt(p.gradient[k][1] - dy))];
  return c;
}

/** A recipe as its files are written: its steps and its layers one to a line. @param {any} r */
export function recipeText(r) {
  const head = Object.entries(r).filter(([k]) => k !== 'steps' && k !== 'layers').map(([k, v]) => `  ${JSON.stringify(k)}: ${compact(v)},`);
  const body = r.steps.map((/** @type {any} */ s, /** @type {number} */ i) => `    ${compact(s)}${i < r.steps.length - 1 ? ',' : ''}`);
  const layers = Object.entries(r.layers).map(([k, v], i, all) => `    ${JSON.stringify(k)}: ${compact(v)}${i < all.length - 1 ? ',' : ''}`);
  return `{\n${head.join('\n')}\n  "steps": [\n${body.join('\n')}\n  ],\n  "layers": {\n${layers.join('\n')}\n  }\n}\n`;
}

/** The asset a recipe's layer makes. @param {any} r @param {string} layer */
const assetOf = (r, layer) => Object.entries(r.layers).find(([, l]) => /** @type {any} */ (l).layer === layer)?.[0];

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const option = (/** @type {string} */ f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
  const atArg = option('--at'), as = option('--as'), description = option('--description');
  const [op, recipeId, ...names] = args;
  const file = path.join(DESIGN, 'data/crafted', `${recipeId}.json`);
  if (op === 'join') {
    // One prop of several as they were placed: each source's steps after its file.new, moved from its corner into the new box.
    const boxArg = option('--box'), fromArg = option('--from'), what = description;
    if (!boxArg || !fromArg || !what || !/^prop-[a-z0-9][a-z0-9-]*$/.test(recipeId)) { console.error('usage: layers.mjs join <prop> --box <x,y,w,h> --from <recipe>@<x>,<y>[;...] --description "<what>"'); process.exit(2); }
    const [X, Y, W, H] = boxArg.split(',').map(Number);
    /** @type {any[]} */
    const steps = [];
    /** @type {Record<string, any>} */
    const layers = {};
    let first = null, scale = 1;
    for (const part of fromArg.split(';')) {
      const [id, at] = part.split('@'), [x, y] = at.split(',').map(Number);
      const src = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/crafted', `${id}.json`), 'utf8'));
      first ??= src.steps[0]; scale = Math.max(scale, src.scale);
      const base = steps.length - 1;
      const body = renumber(src.steps.slice(1).map((/** @type {any} */ s) => moveStep(s, X - x, Y - y)), (n) => (n >= 1 && n < src.steps.length ? base + n + 1 : undefined));
      steps.push(...body);
      for (const l of Object.values(src.layers)) {
        if (Object.values(layers).some((/** @type {any} */ m) => m.layer === /** @type {any} */ (l).layer)) { console.error(`${id}: its layer ${/** @type {any} */ (l).layer} is already another's`); process.exit(2); }
        layers[`${recipeId}-${/** @type {any} */ (l).layer}`] = l;
      }
    }
    const made = { $schema: '../../contracts/crafted.draft.schema.json', id: recipeId, description: what, scale, steps: [{ command: 'file.new', params: { ...first.params, name: recipeId, width: W, height: H } }, ...steps], layers };
    fs.writeFileSync(file, recipeText(made));
    console.log(`data/crafted/${recipeId}.json: ${made.steps.length} steps, layers ${Object.values(layers).map((l) => l.layer).join(', ')}, a ${W} × ${H} document`);
    process.exit(0);
  }
  if (!op || !recipeId || !fs.existsSync(file)) { console.error('usage: layers.mjs list|measure|split|drop <recipe> <layer> ... (see its head)'); process.exit(2); }
  const r = JSON.parse(fs.readFileSync(file, 'utf8')), steps = /** @type {any[]} */ (r.steps);
  try {
    if (op === 'list') {
      const [a, b] = spanOf(steps, names[0]);
      for (let i = a; i < b; i += 1) console.log(`${String(i).padStart(4)}  ${compact(steps[i]).slice(0, 200)}`);
    } else if (op === 'measure') {
      const catalog = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/artwork.json'), 'utf8')).assets;
      for (const name of names) {
        const asset = assetOf(r, name), a = asset && catalog[asset];
        if (!a) { console.log(`${name}: no retained asset (make the recipe first)`); continue; }
        const run = spawnSync(process.env.FFMPEG ?? 'ffmpeg', ['-hide_banner', '-i', path.join(DESIGN, 'data/artwork', `${a.sha256}.png`), '-vf', 'alphaextract,bbox=min_val=6', '-f', 'null', '-'], { encoding: 'utf8' });
        const m = [...String(run.stderr).matchAll(/x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+)/g)].pop();
        if (!m) { console.log(`${name}: no ink`); continue; }
        const [x1, x2, y1, y2] = m.slice(1).map((v) => Number(v) / r.scale);
        console.log(`${name}: box ${x1}, ${y1}, ${x2 - x1 + 1 / r.scale}, ${y2 - y1 + 1 / r.scale} (left, top, width, height in ${recipeId}'s units)`);
      }
    } else if (op === 'split') {
      const [a, b] = spanOf(steps, names[0]), at = Number(atArg);
      if (!as || !(at > a && at < b)) throw new Error(`--at must be a step of ${names[0]} after its layer.new (${a + 1} to ${b - 1}), and --as a name`);
      for (let i = at; i < b; i += 1) for (const ref of JSON.stringify(steps[i]).match(/\$\d+\.id/g) ?? []) { const n = Number(ref.slice(1, -3)); if (n > a && n < at) throw new Error(`step ${i} names $${n}, which would stay in ${names[0]}`); }
      const moved = [...steps.slice(0, at), { command: 'layer.new', params: { name: as, top: true } }, ...steps.slice(at)];
      r.steps = renumber(moved, (n) => (n >= at ? n + 1 : n));
      const old = assetOf(r, names[0]) ?? `${recipeId}-${names[0]}`, prefix = old.endsWith(names[0]) ? old.slice(0, -names[0].length) : `${recipeId}-`;
      r.layers[`${prefix}${as}`] = { layer: as, description: description ?? `${names[0]}'s part from its step ${at}.` };
      fs.writeFileSync(file, recipeText(r));
      console.log(`data/crafted/${recipeId}.json: steps ${at} to ${b - 1} of ${names[0]} are the layer ${as} (asset ${prefix}${as}), its steps from ${at + 1}`);
    } else if (op === 'drop') {
      for (const name of names) {
        const [a, b] = spanOf(r.steps, name), len = b - a;
        r.steps = renumber([...r.steps.slice(0, a), ...r.steps.slice(b)], (n) => (n < a ? n : n >= b ? n - len : undefined));
        const asset = assetOf(r, name);
        if (asset) delete r.layers[asset];
        console.log(`data/crafted/${recipeId}.json: ${name} dropped (${len} steps${asset ? `, asset ${asset}` : ''})`);
      }
      fs.writeFileSync(file, recipeText(r));
    } else throw new Error(`${op}: list, measure, split, drop or join`);
  } catch (e) { console.error(`${recipeId}: ${/** @type {Error} */ (e).message}`); process.exit(1); }
}

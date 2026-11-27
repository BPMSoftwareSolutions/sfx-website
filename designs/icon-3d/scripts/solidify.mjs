// @ts-check
/**
 * An icon made into a SolidCraft model (designs/icon-3d): its outlines (outline.mjs) written as a Craft suite recipe, its steps the app's own
 * commands, and made by that suite's one runner (designs/craft-suite/scripts/craft.mjs), which keeps the model by its SHA-256 in the suite's catalog.
 * How an icon stands is data (data/style.json, contracts/style.draft.schema.json): each stroke a wall as deep as its width says, bevelled at its
 * front and back; each filled shape a slab; the region the strokes enclose a panel inside them; every color its card's tone,
 * read from the look that draws the card, unless the icon's own drawing gives it one. Nothing is drawn for one icon: every icon goes through the same
 * steps.
 *
 * Before a recipe is written, it is run once in a scratch folder with the app's step results: a bevel the app refuses where an outline is too fine
 * for it is made straight, and said, so the recipe that is kept always makes.
 *
 *   import { styleOf, toneOf, layoutOf, recipeIdOf, recipeText, solidOf, make } from './solidify.mjs';
 *   styleOf()                       the style, held to its contract
 *   toneOf(style, tone)             { strokes, panel }: the tone's colors, read from the look
 *   layoutOf(icon, style)           where the icon stands in its model, in millimetres
 *   recipeIdOf(icon, tone)          the recipe's id: solidcraft-<icon id>-<tone>
 *   recipeText(recipe)              the recipe as its file holds it (each list of numbers or points on one line)
 *   solidOf(ref, tone, { write, probe })   { id, recipe, plan, dropped, seconds }: the recipe, probed (unless probe is false); written into the
 *                                   suite's recipes when write
 *   make(ids)                       the suite's runner makes those recipes (their models kept by digest)
 *
 *   node designs/icon-3d/scripts/solidify.mjs <ref>[@<tone>] ... [--make]   write each icon's recipe (and make it), saying what it holds
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, iconOf, infographics } from './icon.mjs';
import { outlinesOf, boundsOf } from './outline.mjs';
import { loadSuite, cliOf } from '../../craft-suite/scripts/suite.mjs';
import { lookOf } from '../../infographic-layer/scripts/layer.mjs';
import { tokenAt } from '../../infographic-layer/scripts/draw.mjs';

const CRAFT = path.join(ROOT, 'designs/craft-suite');
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000 + 0;

/** The style, held to its contract. */
export function styleOf() {
  const S = json(path.join(DESIGN, 'data/style.json')), ajv = new Ajv2020({ allErrors: true, strict: false });
  const valid = ajv.compile(json(path.join(DESIGN, 'contracts/style.draft.schema.json')));
  if (!valid(S)) throw new Error(`data/style.json: ${ajv.errorsText(valid.errors, { separator: '; ' })}`);
  return S;
}

/** A tone's colors, read from the look that draws the cards. @param {any} S @param {string} tone */
export function toneOf(S, tone) {
  const tones = tokenAt(lookOf(infographics(), S.colors.look).tokens, S.colors.tones), t = tones[tone];
  if (!t) throw new Error(`the ${S.colors.look} look has no tone ${tone} (${Object.keys(tones).join(', ')})`);
  return { strokes: t[S.colors.strokes], panel: t[S.colors.panel] };
}

/**
 * A recipe as its file holds it: laid out as the Craft suite's recipes are, each list of numbers or of points on one line, so an outline's points
 * cost their digits and not a line each. @param {any} recipe
 */
export function recipeText(recipe) {
  const flat = (/** @type {any} */ v) => Array.isArray(v) && v.every((x) => typeof x === 'number' || (Array.isArray(x) && x.every((y) => typeof y === 'number')));
  /** @param {any} v @param {string} pad @returns {string} */
  const out = (v, pad) => {
    if (flat(v) || v === null || typeof v !== 'object') return JSON.stringify(v);
    const inner = `${pad} `;
    if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => inner + out(x, inner)).join(',\n')}\n${pad}]` : '[]';
    const keys = Object.keys(v);
    return keys.length ? `{\n${keys.map((k) => `${inner}${JSON.stringify(k)}: ${out(v[k], inner)}`).join(',\n')}\n${pad}}` : '{}';
  };
  return `${out(recipe, '')}\n`;
}

/** The recipe's id. @param {any} icon @param {string} tone */
export const recipeIdOf = (icon, tone) => `solidcraft-${icon.id}-${tone}`;

/**
 * Where an icon stands in its model, in millimetres, from its ink alone: s millimetres to a unit of its grid, its middle at x 0, its lowest point
 * sink below z 0 (the plinth's top); its pen, depth and the height of its middle. @param {any} icon @param {any} S
 */
export function layoutOf(icon, S) {
  const [b0, b1, b2, b3] = boundsOf(icon), s = S.size / Math.max(b2 - b0, b3 - b1), cx = (b0 + b2) / 2, sink = S.plinth.sink * S.size;
  const widest = Math.max(0, ...icon.shapes.filter((/** @type {any} */ x) => !x.fill && !x.cut).map((/** @type {any} */ x) => x.width)) * s, pen = widest || 0.065 * S.size;
  const at = (/** @type {number[]} */ p) => [r3((p[0] - cx) * s), r3((b3 - p[1]) * s - sink)];
  return { s, cx, sink, bounds: [b0, b1, b2, b3], at, pen, deep: S.strokes.depth * pen, top: r3((b3 - b1) * s - sink), mid: r3((b3 - (b1 + b3) / 2) * s - sink) };
}

/**
 * The recipe's steps, and where everything stands, in the model's millimetres (SolidCraft's z up; the icon's plane faces -y, the viewer's side).
 * @param {any} icon @param {string} tone @param {any} S
 */
function stepsOf(icon, tone, S) {
  const O = outlinesOf(icon, { cells: S.trace.cells, tolerance: S.trace.tolerance * icon.grid[0], corner: S.trace.corner, spacing: S.trace.spacing, panel: S.panel.inset });
  const Lay = layoutOf(icon, S), [b0, b1, b2, b3] = Lay.bounds, uv = Lay.at, pen = Lay.pen, T = toneOf(S, tone), plane = { origin: [0, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] };
  const finish = (/** @type {string} */ k) => ({ metallic: S.finish[k].metallic, roughness: S.finish[k].roughness, dielectric_ior: 1.5 });
  /** @type {any[]} */
  const steps = [];
  /** @type {any[]} */
  const bodies = [];
  // The panel: what the strokes enclose, inside them, thinner than they are deep.
  if (O.panel.pieces.length) {
    const least = S.panel.least * (b2 - b0) * (b3 - b1), kept = O.panel.pieces.filter((/** @type {any} */ p) => p.loops[0].area >= least);
    if (kept.length) {
      steps.push({ command: 'sketch.create', params: { plane, name: 'panel' } });
      for (const p of kept) for (const l of p.loops) steps.push({ command: 'sketch.line', params: { points: l.points.map(uv), closed: true } });
      steps.push({ command: 'sketch.finish', params: {} });
      steps.push({ command: 'solid.extrude', params: { sketch: 'panel', distance: r3(S.panel.depth * pen), direction: 'symmetric', operation: 'new', body_name: 'Panel' } });
      steps.push({ command: 'appearance.assign', params: { bodies: ['Panel'], color: T.panel, pbr: finish('panel') } });
      bodies.push({ name: 'Panel', role: 'panel' });
    }
  }
  // Each shape: each piece of it (an outer loop and its holes) three bodies from one sketch: its core, straight through its middle, and its bevels,
  // tapered toward its front face (the sketch's normal, -y) and its back face.
  icon.shapes.forEach((/** @type {any} */ shape, /** @type {number} */ k) => {
    if (shape.cut) return;
    const P = shape.fill ? S.fills : S.strokes, d = P.depth * pen, b = Math.min(P.bevel * pen, d * 0.45);
    O.shapes[k].pieces.forEach((/** @type {any} */ piece, /** @type {number} */ m) => {
      const name = m ? `S${k + 1}p${m + 1}` : `S${k + 1}`, sk = name.toLowerCase();
      steps.push({ command: 'sketch.create', params: { plane, name: sk } });
      for (const loop of piece.loops) for (const run of loop.runs) {
        const pts = run.points.map(uv);
        if (run.closed) steps.push({ command: 'sketch.spline.fit_tolerance', params: { points: pts, periodic: true, tolerance: S.spline } });
        else if (pts.length === 2) steps.push({ command: 'sketch.line', params: { points: pts } });
        else steps.push({ command: 'sketch.spline.fit_tolerance', params: { points: pts, tolerance: S.spline } });
      }
      steps.push({ command: 'sketch.finish', params: {} });
      const core = r3(d - 2 * b), from = r3(core / 2);
      steps.push({ command: 'solid.extrude', params: { sketch: sk, distance: core, direction: 'symmetric', operation: 'new', body_name: name } });
      steps.push({ command: 'solid.extrude', params: { sketch: sk, distance: r3(b), direction: 'positive', start_offset: from, taper: -P.taper, corner: 'round', operation: 'new', body_name: `${name}-f` } });
      steps.push({ command: 'solid.extrude', params: { sketch: sk, distance: r3(b), direction: 'negative', start_offset: -from, taper: -P.taper, corner: 'round', operation: 'new', body_name: `${name}-b` } });
      steps.push({ command: 'appearance.assign', params: { bodies: [name, `${name}-f`, `${name}-b`], color: shape.color ?? T.strokes, pbr: finish('strokes') } });
      bodies.push({ name, role: 'shape', shape: k, bodies: [name, `${name}-f`, `${name}-b`] });
    });
  });
  return { steps, bodies, layout: Lay };
}

/**
 * Runs steps once in a scratch folder with the app's step results; a bevel the app refuses is made straight (its taper left out) and the steps run
 * again, until they make.
 * @param {any[]} steps @returns {{ steps: any[], dropped: string[], seconds: number }}
 */
function probe(steps) {
  const cli = cliOf(loadSuite(), 'solidcraft'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-3d-')), dropped = [], started = Date.now();
  try {
    for (;;) {
      fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify(steps));
      const res = spawnSync(cli, ['run', 'steps.json', '--out', 'model.glb', '--quiet', '--results', '--json-out', 'results.json'], { cwd: dir, encoding: 'utf8', timeout: 600000 });
      const out = fs.existsSync(path.join(dir, 'results.json')) ? json(path.join(dir, 'results.json')) : null;
      if (res.status === 0 && fs.existsSync(path.join(dir, 'model.glb'))) return { steps, dropped, seconds: (Date.now() - started) / 1000 };
      const e = out?.error;
      if (!e || typeof e.step !== 'number') throw new Error(`solidcraft failed with no step named: ${(res.stderr || res.stdout || '').slice(-800)}`);
      // The app counts its steps from 1.
      const s = steps[e.step - 1];
      if (s?.command !== 'solid.extrude' || s.params.taper === undefined) throw new Error(`solidcraft refused step ${e.step} (${s?.command}): ${JSON.stringify(e.error).slice(0, 600)}`);
      dropped.push(`${s.params.body_name}: ${String(e.error?.message ?? JSON.stringify(e.error)).slice(0, 160)}`);
      const { taper, ...straight } = s.params;
      const { corner, ...plain } = straight;
      steps = steps.map((x, i) => (i === e.step - 1 ? { command: x.command, params: plain } : x));
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/**
 * An icon's recipe, probed unless asked not to be; written into the Craft suite's recipes when asked.
 * @param {string} ref @param {string} tone @param {{ write?: boolean, probe?: boolean }} [o]
 */
export function solidOf(ref, tone, o = {}) {
  const S = styleOf(), icon = iconOf(ref, S.trace.step), plan = stepsOf(icon, tone, S), id = recipeIdOf(icon, tone);
  const { steps, dropped, seconds } = o.probe === false ? { steps: plan.steps, dropped: [], seconds: 0 } : probe(plan.steps);
  const recipe = {
    $schema: '../../contracts/recipe.draft.schema.json',
    app: 'solidcraft',
    title: `${icon.name} icon in solids (${tone})`.slice(0, 60),
    about: `The ${icon.name} icon (${ref}) stood up by designs/icon-3d: its ${icon.shapes.length} shapes raised from their own outlines, what they enclose filled, in the ${tone} tone. Written by designs/icon-3d/scripts/solidify.mjs from ${icon.source}; never edited by hand.`.slice(0, 400),
    shows: `Traced outlines drawn as fit splines, extruded straight through the middle and tapered into a bevel at the front and back${dropped.length ? ` (${dropped.length} bevel the app refused made straight)` : ''}; a filled panel.`.slice(0, 400),
    feeds: ['scene'],
    steps,
    outputs: { model: 'model.glb' },
  };
  if (o.write) fs.writeFileSync(path.join(CRAFT, 'data/recipes', `${id}.json`), recipeText(recipe));
  return { id, icon, recipe, plan, dropped, seconds };
}

/** The Craft suite's runner makes these recipes; their models are kept by digest in its catalog. @param {string[]} ids */
export function make(ids) {
  if (!ids.length) return;
  const res = spawnSync(process.execPath, [path.join(CRAFT, 'scripts/craft.mjs'), ...ids], { cwd: ROOT, encoding: 'utf8', stdio: 'inherit' });
  if (res.status !== 0) throw new Error(`craft.mjs ${ids.join(' ')} failed (exit ${res.status})`);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), doMake = args.includes('--make'), S = styleOf();
  const made = [];
  for (const a of args.filter((x) => !x.startsWith('--'))) {
    const [ref, tone = S.colors.tone] = a.split('@');
    const r = solidOf(ref, tone, { write: true });
    console.log(`${r.id}: ${r.recipe.steps.length} steps, ${Math.round(JSON.stringify(r.recipe).length / 1024)} KB, probed in ${r.seconds.toFixed(1)} s; bodies ${r.plan.bodies.map((/** @type {any} */ b) => b.name).join(', ')}`);
    for (const d of r.dropped) console.log(`  bevel made straight: ${d}`);
    made.push(r.id);
  }
  if (doMake) make(made);
}

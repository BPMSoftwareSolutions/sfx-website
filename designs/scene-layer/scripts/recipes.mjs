// @ts-check
/**
 * Object types written as their recipes (contracts/recipes.draft.schema.json): a file of data/objects whose $schema names the recipes contract says
 * what a maker's generator used to compute (fins all round a frame, ribs on a shield, a row of bolts, a chain's links, a leaf turned on its hinge, a
 * belt laid along a curve, the finish each part wears by its colour), and the layer puts each type together from it when it loads (scripts/layer.mjs),
 * so a new object, however many parts it computes, is a file of data and no code. The type put together is held to the type contract and the rig rules
 * like every type, and nothing is written for it.
 *
 * A recipe says, in data:
 *   - values: a number; "=<formula>", the workspace layer's arithmetic over names in braces ({r} + 0.025; src/lib/workspace/math.js, with {pi}); "@name",
 *     a value named in scope; "~text {name}", words with values set in. A member of a named value is named after it: {run-top}, {ball-y} (x, y and z
 *     for a list's first three), {rows-2}. A member whose value is null is left out.
 *   - let: named values, in order, each able to name those before it (a file's, a type's, a piece's, a copy's).
 *   - in any list: { each, let?, when?, do } a copy of `do` for each value (a list, { in, index }, { count }, { from, to, step }, or { random, skip?,
 *     count, draws }: for each of count copies, draws numbers from 0 up to 1 of the seeded sequence random, after skip draws; several names: every
 *     combination, the first outermost; a list of objects: one copy each); { when, do, else? }; { piece, with? } a piece's parts, its parameters given;
 *     { expand?, swap?, offset?, turn?, orient?, do } the parts of `do` moved: each repeat laid out as parts, two axes swapped, written from a point,
 *     turned about an axis (about a point it names, else about the point they are written from; a list of turns, in order), turning with it unless
 *     orient is false (bolts set round a flange keep their own turn); { rod, ... } a bar from one
 *     point to another; { rods, ... } bars through points in turn; { arc } points along an arc; { along, skip?, do } parts laid along each stretch of
 *     a path, written in the stretch's own frame (x along it, z across).
 *   - in a value's place: { piece, with? }; { point, offset?, turn?, round? } a point written from another and turned; { way, id, label } a way along a
 *     path; { joints, rows } an action's keys as a table, one row per moment.
 *   - pieces: parts, joints or a whole type written once with parameters (takes), used by name from any recipe file.
 *   - dresses: rules that give parts the finish of their colour, used by name; a type's own rules first, then the set's; the parts of a light joint,
 *     and of the joints the type names lit, keep their light.
 *   - precision: the places each kind of number a part is written with keeps (at, size, rotate, the step of a repeat); absent: as computed. A part
 *     may keep its own (`"precision": { "rotate": "exact" }`), through every move.
 *   - an each may carry running totals ({ running: { x: { from, add } } }): each copy sees the total before it, then adds its own.
 *   - a solid part may name its bodies by the words they begin with ({ "bodies": { "named": ["Torso-"] } }): those of its retained model that do, in
 *     the model's order, read where the layer reads models (scripts/solids.mjs); no part when none do.
 * An object is a node only when every member it has is one of that node's, so data whose names match a node's (an action called point) stays data.
 * A turn adds its angle to a part's own turn about that axis, which is exact for a turn about z, for one about y where the part has no turn about z,
 * and for one about x where it turns about nothing else.
 *
 *   import { expandRecipes, RECIPE_SCHEMA } from './recipes.mjs';
 *   expandRecipes([{ doc, file }, ...])   -> { types, sourceOf, found }: every recipe's types, put together, and what could not be
 *
 *   node designs/scene-layer/scripts/recipes.mjs [--dir <folder>] [--only <id,...>] [--file <name.json,...>] [--against <types.json> ...]
 *     put together every recipe in data/objects (or the folder named), say what each type is and what was found; with --against, compare each type
 *     with the same type as a file of types has it (moving a generator's output onto a recipe: every part in its place and order, each number to a
 *     billionth; a ball's turn, which shows nothing, is not compared); exits 1 when anything is found or differs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RECIPE_SCHEMA = '../../contracts/recipes.draft.schema.json';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const { evaluate, truthy } = await import(pathToFileURL(path.join(ROOT, 'src/lib/workspace/math.js')).href);

/** @typedef {Record<string, any>} Scope */
/** @typedef {{ precision: Record<string, number>, pieces: Record<string, any>, dresses: Record<string, any>, paths: Record<string, any[]>, bodiesOf?: (solid: string) => string[] }} Context */

/** The names every recipe can use. */
const BUILT_IN = /** @type {Scope} */ (Object.assign(Object.create(null), { pi: Math.PI }));
const child = (/** @type {Scope} */ scope, /** @type {Record<string, any>} */ vars = {}) => Object.assign(Object.create(scope), vars);
const AXIS = /** @type {Record<string, number>} */ ({ x: 0, y: 1, z: 2 });
const clone = (/** @type {any} */ v) => (v && typeof v === 'object' ? structuredClone(v) : v);

/** A named value, or a member of one named after it ({run-top}, {ball-y}, {rows-2}). @param {Scope} scope @param {string} name */
function lookup(scope, name) {
  if (name in scope) return scope[name];
  const bits = name.split('-');
  for (let k = bits.length - 1; k >= 1; k--) {
    const head = bits.slice(0, k).join('-');
    if (!(head in scope)) continue;
    let v = scope[head];
    for (const b of bits.slice(k)) {
      if (Array.isArray(v)) v = v[AXIS[b] ?? (/^\d+$/.test(b) ? Number(b) : -1)];
      else v = v && typeof v === 'object' && Object.hasOwn(v, b) ? v[b] : undefined;
      if (v === undefined) break;
    }
    if (v !== undefined) return v;
  }
  return undefined;
}

/** A formula's value over the scope's names. @param {string} formula @param {Scope} S @param {string} where */
function formula(formula, S, where) {
  try {
    return evaluate(formula, (/** @type {string} */ n) => lookup(S, n));
  } catch (e) {
    throw new Error(`${where}: =${formula}: ${/** @type {Error} */ (e).message}`);
  }
}

/** A string's value: a formula, a named value, words with values set in, or the string itself. @param {string} v @param {Scope} S @param {string} where */
function text(v, S, where) {
  if (v.startsWith('=')) return formula(v.slice(1), S, where);
  if (v.startsWith('@')) {
    const x = lookup(S, v.slice(1));
    if (x === undefined) throw new Error(`${where}: nothing is named ${v.slice(1)}`);
    return clone(x);
  }
  if (v.startsWith('~')) {
    return v.slice(1).replace(/\{([a-z][a-z0-9-]*)\}/g, (_, n) => {
      const x = lookup(S, n);
      if (x === undefined || (x && typeof x === 'object')) throw new Error(`${where}: {${n}} names no number or words`);
      return String(x);
    });
  }
  return v;
}

/**
 * The nodes a recipe writes, each known by the member that names it and the members it may have: an object is a node only when every member is one
 * of that node's, so data whose names happen to match (an action called point, a bar's mesh) stays data.
 */
const PART_MEMBERS = ['color', 'finish', 'glow', 'taper', 'apex', 'repeat', 'solid', 'bodies', 'precision'];
/** @type {Record<string, { has: (v: any) => boolean, may: string[] }>} */
const NODES = {
  each: { has: (v) => Array.isArray(v.do), may: ['each', 'let', 'when', 'running', 'do'] },
  piece: { has: (v) => typeof v.piece === 'string', may: ['piece', 'with'] },
  rod: { has: (v) => v.rod && typeof v.rod === 'object' && !Array.isArray(v.rod), may: ['rod', ...PART_MEMBERS] },
  rods: { has: (v) => v.rods && typeof v.rods === 'object' && !Array.isArray(v.rods), may: ['rods', ...PART_MEMBERS] },
  arc: { has: (v) => v.arc && typeof v.arc === 'object' && !Array.isArray(v.arc), may: ['arc'] },
  along: { has: (v) => typeof v.along === 'string' && Array.isArray(v.do), may: ['along', 'skip', 'do'] },
  when: { has: (v) => typeof v.when === 'string' && Array.isArray(v.do), may: ['when', 'do', 'else'] },
  move: { has: (v) => v.do !== undefined && ['expand', 'swap', 'offset', 'turn'].some((k) => k in v), may: ['expand', 'swap', 'offset', 'turn', 'orient', 'do'] },
  point: { has: (v) => Array.isArray(v.point) || typeof v.point === 'string', may: ['point', 'offset', 'turn', 'round'] },
  way: { has: (v) => v.way && typeof v.way === 'object' && !Array.isArray(v.way), may: ['way', 'id', 'label'] },
  table: { has: (v) => (Array.isArray(v.joints) || typeof v.joints === 'string') && (Array.isArray(v.rows) || typeof v.rows === 'string'), may: ['joints', 'rows'] },
};
/** The node an object is, by the member that names it (each first, then a move's members), or null for data. @param {any} v @returns {string | null} */
function kindOf(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const keys = Object.keys(v);
  for (const [kind, n] of Object.entries(NODES)) {
    const named = kind === 'move' ? n.has(v) : kind in v || (kind === 'table' && 'joints' in v && 'rows' in v);
    if (named && n.has(v) && keys.every((k) => n.may.includes(k))) return kind;
  }
  return null;
}
const LISTED = new Set(['each', 'rod', 'rods', 'arc', 'along', 'when', 'move']);

/** Each member of an object worked out, as data, never as a part (the size of a bar, the members of a node). @param {any} v @param {Scope} S @param {Context} C @param {string} where */
function members(v, S, C, where) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    const r = resolve(x, S, C, `${where}/${k}`);
    if (r !== null && r !== undefined) out[k] = r;
  }
  return out;
}

/** A value, every formula, name and node in it worked out. @param {any} v @param {Scope} S @param {Context} C @param {string} where @returns {any} */
function resolve(v, S, C, where) {
  if (typeof v === 'string') return text(v, S, where);
  if (Array.isArray(v)) return list(v, S, C, where);
  if (!v || typeof v !== 'object') return v;
  const kind = kindOf(v);
  if (kind === 'piece') return piece(v, S, C, where);
  if (kind === 'point') return point(v, S, C, where);
  if (kind === 'way') return way(v, S, C, where);
  if (kind === 'table') return table(v, S, C, where);
  if (kind) throw new Error(`${where}: ${kind} stands in a list`);
  const out = members(v, S, C, where);
  return 'mesh' in out ? held(out, C, where) : out;
}

/** A list, each item that stands for items of its own laid out in its place. @param {any[]} arr @param {Scope} S @param {Context} C @param {string} where */
function list(arr, S, C, where) {
  /** @type {any[]} */
  const out = [];
  arr.forEach((item, i) => {
    const at = `${where}/${i}`;
    if (typeof item === 'string' && item.startsWith('@')) { const v = resolve(item, S, C, at); if (Array.isArray(v)) out.push(...v); else out.push(v); return; }
    if (item && item.mesh === 'solid' && item.bodies && typeof item.bodies === 'object' && !Array.isArray(item.bodies)) { out.push(...namedBodies(item, S, C, at)); return; }
    const kind = kindOf(item);
    if (kind === 'piece') { const r = piece(item, S, C, at); if (Array.isArray(r)) out.push(...r); else out.push(r); return; }
    if (!kind || !LISTED.has(kind)) { out.push(resolve(item, S, C, at)); return; }
    if (kind === 'each') out.push(...each(item, S, C, at));
    else if (kind === 'rod') out.push(rod(item, S, C, at));
    else if (kind === 'rods') out.push(...rods(item, S, C, at));
    else if (kind === 'arc') out.push(...arc(item.arc, S, C, at));
    else if (kind === 'along') out.push(...along(item, S, C, at));
    else if (kind === 'when') out.push(...list(truthy(resolve(item.when, S, C, `${at}/when`)) ? item.do : item.else ?? [], S, C, at));
    else out.push(...move(item, S, C, at));
  });
  return out;
}

/**
 * A solid part that draws those of its model's bodies whose names begin with any of the words it names (`"bodies": { "named": ["Torso-"] }`), in the
 * model's own order, as the layer reads them from the retained model; nothing when none do (a joint that carries no body of a person's model).
 * @param {any} item @param {Scope} S @param {Context} C @param {string} where
 */
function namedBodies(item, S, C, where) {
  const { bodies, ...rest } = item;
  const part = members(rest, S, C, where), named = resolve(bodies.named, S, C, `${where}/bodies/named`);
  if (!C.bodiesOf) throw new Error(`${where}: no models are read here, so bodies cannot be named by their words`);
  if (!Array.isArray(named) || named.some((w) => typeof w !== 'string')) throw new Error(`${where}: bodies are named by a list of words`);
  const chosen = C.bodiesOf(String(part.solid)).filter((b) => named.some((w) => b.startsWith(w)));
  return chosen.length ? [held({ ...part, bodies: chosen }, C, where)] : [];
}

/** Named values, in order, each able to name those before it. @param {Record<string, any>} lets @param {Scope} S @param {Context} C @param {string} where */
function named(lets, S, C, where) {
  const T = child(S);
  for (const [k, v] of Object.entries(lets)) T[k] = resolve(v, T, C, `${where}/let/${k}`);
  return T;
}

/** The scopes `each` makes, one a copy. @param {any} spec @param {Scope} S @param {Context} C @param {string} where @returns {Record<string, any>[]} */
function copies(spec, S, C, where) {
  if (Array.isArray(spec)) return spec.map((item, i) => resolve(item, S, C, `${where}/each/${i}`));
  /** @type {Record<string, any>[]} */
  let rows = [{}];
  for (const [name, def] of Object.entries(spec)) {
    const d = resolve(def, S, C, `${where}/each/${name}`);
    /** @type {any[]} */
    let values;
    let index = null;
    if (Array.isArray(d)) values = d;
    else if (d && Array.isArray(d.in)) { values = d.in; index = d.index ?? null; }
    else if (d && typeof d.random === 'number') {
      // A seeded sequence, the same on every run: `draws` numbers from 0 up to 1 for each of `count` copies, after `skip` draws.
      let seed = d.random;
      const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
      for (let k = 0; k < (d.skip ?? 0); k++) next();
      values = Array.from({ length: d.count }, () => Array.from({ length: d.draws }, next));
    } else if (d && typeof d.count === 'number') values = Array.from({ length: d.count }, (_, i) => i);
    else if (d && typeof d.from === 'number' && typeof d.to === 'number') {
      const step = d.step ?? 1;
      if (!(step !== 0)) throw new Error(`${where}: each ${name} steps by nothing`);
      values = [];
      for (let x = d.from; step > 0 ? x <= d.to : x >= d.to; x += step) values.push(x);
    } else throw new Error(`${where}: each ${name} names no values`);
    rows = rows.flatMap((r) => values.map((x, i) => ({ ...r, [name]: x, ...(index ? { [index]: i } : {}) })));
  }
  return rows;
}

/** A copy of `do` for each value. @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function each(node, S, C, where) {
  /** @type {any[]} */
  const out = [];
  // Running values: each copy sees the total so far, then adds its own to it, whether or not it is kept (bars laid side by side).
  const running = Object.entries(node.running ?? {});
  /** @type {Record<string, any>} */
  const sums = Object.fromEntries(running.map(([k, r]) => [k, resolve(/** @type {any} */ (r).from, S, C, `${where}/running/${k}/from`)]));
  for (const vars of copies(node.each, S, C, where)) {
    let T = child(S, { ...vars, ...sums });
    if (node.let) T = named(node.let, T, C, where);
    const kept = node.when === undefined || truthy(resolve(node.when, T, C, `${where}/when`));
    if (kept) out.push(...list(node.do, T, C, `${where}/do`));
    for (const [k, r] of running) sums[k] = sums[k] + resolve(/** @type {any} */ (r).add, T, C, `${where}/running/${k}/add`);
  }
  return out;
}

/** A piece's scope, its parameters given (each one it takes, else its default), and its own values. @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function pieceOf(node, S, C, where) {
  const p = C.pieces[node.piece];
  if (!p) throw new Error(`${where}: there is no piece ${node.piece}`);
  const takes = p.takes ?? {};
  const T = child(BUILT_IN);
  for (const [k, v] of Object.entries(node.with ?? {})) {
    if (!Object.hasOwn(takes, k)) throw new Error(`${where}: the piece ${node.piece} takes no ${k}`);
    T[k] = resolve(v, S, C, `${where}/with/${k}`);
  }
  for (const [k, v] of Object.entries(takes)) if (!(k in T)) T[k] = resolve(v, T, C, `piece ${node.piece} takes/${k}`);
  return { T: p.let ? named(p.let, T, C, `piece ${node.piece}`) : T, is: p.is };
}
/** @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function piece(node, S, C, where) {
  const { T, is } = pieceOf(node, S, C, where);
  return resolve(is, T, C, `piece ${node.piece}`);
}

const fix = (/** @type {number} */ n, /** @type {number | undefined} */ d) => (d === undefined ? n : Number(n.toFixed(d)));
const vec = (/** @type {any} */ v, /** @type {string} */ where, n = 3) => {
  if (!Array.isArray(v) || v.length !== n || v.some((x) => typeof x !== 'number' || !Number.isFinite(x))) throw new Error(`${where}: ${JSON.stringify(v)} is not ${n} numbers`);
  return /** @type {number[]} */ (v);
};
/**
 * A part, each number it is written with kept to the file's places, or to its own (a part's `precision`, "exact" for every place it computes), which
 * it keeps through every move until the type is put together. @param {any} p @param {Context} C @param {string} where
 */
function held(p, C, where) {
  const own = p.precision && typeof p.precision === 'object' ? Object.fromEntries(Object.entries(p.precision).map(([k, v]) => [k, v === 'exact' ? undefined : v])) : {};
  const P = { ...C.precision, ...own };
  p.at = vec(p.at, `${where}/at`).map((v) => fix(v, P.at));
  p.size = vec(p.size, `${where}/size`).map((v) => fix(v, P.size));
  if (p.rotate) p.rotate = vec(p.rotate, `${where}/rotate`).map((v) => fix(v, P.rotate));
  if (p.repeat) p.repeat = { ...p.repeat, step: vec(p.repeat.step, `${where}/repeat/step`).map((v) => fix(v, P.step)) };
  return p;
}

/** A turn's axis and its cosine and sine. @param {any} t @param {string} where */
function turnOf(t, where) {
  if (!t || !(t.axis in AXIS)) throw new Error(`${where}: a turn names its axis, x, y or z`);
  const a = typeof t.rad === 'number' ? t.rad : typeof t.deg === 'number' ? (t.deg * Math.PI) / 180 : NaN;
  if (!Number.isFinite(a)) throw new Error(`${where}: a turn says how far, in deg or rad`);
  return { axis: AXIS[t.axis], a, c: Math.cos(a), s: Math.sin(a), about: t.about === undefined ? null : vec(t.about, `${where}/about`) };
}
/** A point turned about an axis through the origin. @param {number[]} v @param {{axis: number, c: number, s: number}} t */
function turned(v, { axis, c, s }) {
  const [x, y, z] = v;
  if (axis === 0) return [x, y * c - z * s, y * s + z * c];
  if (axis === 1) return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}
/** A point written from another, turned about it: `from` plus each turn of `at` in order, the turns' own axes kept as written. @param {number[]} at @param {number[]} from @param {any[]} turns */
const framed = (at, from, turns) => {
  let v = at;
  for (const t of turns) v = turned(v, t);
  return v.map((x, i) => from[i] + x);
};

/** A point written from another and turned (where a tilted thing's hinge or tip is). @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function point(node, S, C, where) {
  const at = vec(resolve(node.point, S, C, `${where}/point`), `${where}/point`);
  const from = node.offset === undefined ? [0, 0, 0] : vec(resolve(node.offset, S, C, `${where}/offset`), `${where}/offset`);
  const turns = node.turn === undefined ? [] : [resolve(node.turn, S, C, `${where}/turn`)].flat().map((t, i) => turnOf(t, `${where}/turn/${i}`));
  const p = framed(at, from, turns);
  return node.round === undefined ? p : p.map((v) => fix(v, node.round));
}

/** The parts of `do`, moved: each repeat laid out, two axes swapped, written from a point, turned. @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function move(node, S, C, where) {
  let parts = list(node.do, S, C, `${where}/do`);
  for (const p of parts) if (!p || typeof p !== 'object' || !('mesh' in p)) throw new Error(`${where}: a move moves parts, and ${JSON.stringify(p)?.slice(0, 60)} is none`);
  if (node.expand) {
    parts = parts.flatMap((p) => {
      if (!p.repeat) return [p];
      const { repeat, ...q } = p;
      return Array.from({ length: repeat.count }, (_, i) => ({ ...q, at: q.at.map((/** @type {number} */ v, /** @type {number} */ k) => fix(v + repeat.step[k] * i, C.precision.at)) }));
    });
  }
  if (node.swap) {
    const [i, j] = [...String(node.swap)].map((a) => AXIS[a]);
    if (i === undefined || j === undefined || i === j) throw new Error(`${where}: swap names two axes, as xz`);
    const sw = (/** @type {number[]} */ v) => { const w = v.slice(); [w[i], w[j]] = [v[j], v[i]]; return w; };
    parts = parts.map((p) => ({ ...p, at: sw(p.at), size: sw(p.size), ...(p.rotate ? { rotate: sw(p.rotate) } : {}), ...(p.repeat ? { repeat: { ...p.repeat, step: sw(p.repeat.step) } } : {}) }));
  }
  const offset = node.offset === undefined ? null : vec(resolve(node.offset, S, C, `${where}/offset`), `${where}/offset`);
  const turns = node.turn === undefined ? [] : [resolve(node.turn, S, C, `${where}/turn`)].flat().map((t, i) => turnOf(t, `${where}/turn/${i}`));
  const local = turns.length > 0 && turns.every((t) => !t.about);
  if (turns.some((t) => !t.about) && !local) throw new Error(`${where}: turns either all name the point they turn about or none do`);
  return parts.map((p) => {
    let at = p.at;
    if (local) at = framed(at, offset ?? [0, 0, 0], turns);
    else {
      if (offset) at = at.map((/** @type {number} */ v, /** @type {number} */ i) => v + offset[i]);
      for (const t of turns) {
        const d = turned(at.map((/** @type {number} */ v, /** @type {number} */ i) => v - /** @type {number[]} */ (t.about)[i]), t);
        at = at.map((/** @type {number} */ v, /** @type {number} */ i) => (i === t.axis ? v : /** @type {number[]} */ (t.about)[i] + d[i]));
      }
    }
    const q = { ...p, at };
    if (turns.length && node.orient !== false) {
      const r = (p.rotate ?? [0, 0, 0]).slice();
      for (const t of turns) r[t.axis] += t.a;
      q.rotate = r;
      if (p.repeat) { let st = p.repeat.step; for (const t of turns) st = turned(st, t); q.repeat = { ...p.repeat, step: st }; }
    }
    return held(q, C, where);
  });
}

/** A part's members other than those a node of bars works out. @param {any} node @param {string[]} own @param {Scope} S @param {Context} C @param {string} where */
const dressOf = (node, own, S, C, where) => Object.fromEntries(Object.entries(node).filter(([k]) => !own.includes(k)).map(([k, v]) => [k, resolve(v, S, C, `${where}/${k}`)]).filter(([, v]) => v !== null && v !== undefined));
/**
 * A bar from one point to another: a cylinder of its radius (or a box of its width and depth) as long as the run, turned so its axis runs along it:
 * about x by asin of the run's z, then about z so its y and x follow.
 * @param {number[]} a @param {number[]} b @param {{ radius?: number, width?: number, depth?: number, mesh?: string }} bar @param {Record<string, any>} rest @param {Context} C @param {string} where
 */
function bar(a, b, bar, rest, C, where) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(d[0], d[1], d[2]);
  if (!(len > 0)) throw new Error(`${where}: a bar runs between two points apart`);
  const [dx, dy, dz] = d.map((v) => v / len), ax = Math.asin(Math.max(-1, Math.min(1, dz))), c = Math.cos(ax), az = c < 1e-6 ? 0 : Math.atan2(-dx / c, dy / c);
  const mesh = bar.mesh ?? 'cylinder';
  const size = mesh === 'box' ? [Number(bar.width), len, Number(bar.depth)] : [Number(bar.radius), len, Number(bar.radius)];
  return held({ mesh, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], size, ...rest, rotate: [ax, 0, az] }, C, where);
}
/** @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function rod(node, S, C, where) {
  const r = members(node.rod, S, C, `${where}/rod`);
  return bar(vec(r.from, `${where}/rod/from`), vec(r.to, `${where}/rod/to`), r, dressOf(node, ['rod'], S, C, where), C, where);
}
/** Bars through points in turn, back to the first when closed. @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function rods(node, S, C, where) {
  const r = members(node.rods, S, C, `${where}/rods`), pts = /** @type {any[]} */ (r.through).map((p, i) => vec(p, `${where}/rods/through/${i}`));
  const rest = dressOf(node, ['rods'], S, C, where), n = r.closed ? pts.length : pts.length - 1;
  return Array.from({ length: n }, (_, i) => bar(pts[i], pts[(i + 1) % pts.length], r, rest, C, `${where}/${i}`));
}
/** Points along an arc in a plane (its first axis the cosine's, its second the sine's), from one angle to another in degrees. @param {any} spec @param {Scope} S @param {Context} C @param {string} where */
function arc(spec, S, C, where) {
  const a = members(spec, S, C, `${where}/arc`), at = vec(a.at, `${where}/arc/at`), [u, v] = [...String(a.plane)].map((k) => AXIS[k]);
  if (u === undefined || v === undefined || u === v) throw new Error(`${where}: an arc's plane names two axes, as xy`);
  return Array.from({ length: a.segments + 1 }, (_, i) => {
    const t = ((a.from + ((a.to - a.from) * i) / a.segments) * Math.PI) / 180, p = at.slice();
    p[u] += a.radius * Math.cos(t);
    p[v] += a.radius * Math.sin(t);
    return p;
  });
}

/**
 * A path's line: a Catmull-Rom curve through its points (x across, z toward the viewer), sampled `samples` times a stretch, then resampled every
 * `step` along its length, each sample keeping the point it passes (its knot: the point's index, else -1). @param {any} spec @param {string} where
 */
function line(spec, where) {
  const P = /** @type {number[][]} */ (spec.through), samples = spec.samples ?? 40, fine = [];
  if (spec.curve !== 'catmull-rom') throw new Error(`${where}: a path is a catmull-rom curve`);
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < samples; k++) {
      const t = k / samples, t2 = t * t, t3 = t2 * t;
      const c = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ cc, /** @type {number} */ d) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
      fine.push({ x: c(p0[0], p1[0], p2[0], p3[0]), z: c(p0[1], p1[1], p2[1], p3[1]), knot: k === 0 ? i : -1 });
    }
  }
  fine.push({ x: P[P.length - 1][0], z: P[P.length - 1][1], knot: P.length - 1 });
  const out = [{ ...fine[0], s: 0 }];
  let s = 0, next = spec.step;
  for (let i = 1; i < fine.length; i++) {
    const a = fine[i - 1], b = fine[i], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (b.knot >= 0) out.push({ x: b.x, z: b.z, s: s + d, knot: b.knot });
    s += d;
    while (s >= next) { const f = 1 - (s - next) / d; out.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, s: next, knot: -1 }); next += spec.step; }
  }
  return out.sort((a, b) => a.s - b.s);
}

/** Parts laid along each stretch of a path, in its frame: x along it, z across, turned to run with it. @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function along(node, S, C, where) {
  const L = C.paths[node.along];
  if (!L) throw new Error(`${where}: the type has no path ${node.along}`);
  /** @type {any[]} */
  const out = [];
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i], b = L[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    const T = child(S, { i, len });
    if (node.skip !== undefined && truthy(resolve(node.skip, T, C, `${where}/skip`))) continue;
    const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, turn = Math.atan2(-tz, tx);
    for (const p of list(node.do, T, C, `${where}/do`)) {
      if (!p || !('mesh' in p)) throw new Error(`${where}: parts are laid along a path, and ${JSON.stringify(p)?.slice(0, 60)} is none`);
      const [u, y, v] = p.at, r = (p.rotate ?? [0, 0, 0]).slice();
      r[1] += turn;
      const q = { ...p, at: [mx + tx * u - tz * v, y, mz + tz * u + tx * v], rotate: r };
      if (p.repeat) { const [su, sy, sv] = p.repeat.step; q.repeat = { ...p.repeat, step: [tx * su - tz * sv, sy, tz * su + tx * sv] }; }
      out.push(held(q, C, where));
    }
  }
  return out;
}

/** A way along a path, between two of its points (`start`, `end`, or the index of a point it passes), a sample of every `every`. @param {any} node @param {Scope} S @param {Context} C @param {string} where */
function way(node, S, C, where) {
  const w = resolve(node.way, S, C, `${where}/way`), L = C.paths[w.path];
  if (!L) throw new Error(`${where}: the type has no path ${w.path}`);
  const index = (/** @type {any} */ k) => (k === 'start' ? 0 : k === 'end' ? L.length - 1 : L.findIndex((p) => p.knot === k));
  const from = index(w.from), to = index(w.to), every = w.every ?? 1;
  if (from < 0 || to < 0 || to <= from) throw new Error(`${where}: the way runs from one of the path's points to a later one`);
  const points = L.slice(from, to + 1).filter((_, i, all) => i === 0 || i === all.length - 1 || i % every === 0).map((p) => [fix(p.x, C.precision.at), w.y, fix(p.z, C.precision.at)]);
  return { ...dressOf(node, ['way'], S, C, where), points };
}

/** An action's keys from a table: one row a moment, its at and then a value for each joint named. @param {any} t @param {Scope} S @param {Context} C @param {string} where */
function table(t, S, C, where) {
  const joints = resolve(t.joints, S, C, `${where}/joints`), rows = resolve(t.rows, S, C, `${where}/rows`);
  return rows.map((/** @type {any[]} */ row, /** @type {number} */ i) => {
    if (row.length !== joints.length + 1) throw new Error(`${where}/rows/${i}: a row is its at and one value for each of ${joints.length} joints`);
    return { at: row[0], joints: Object.fromEntries(joints.map((/** @type {string} */ j, /** @type {number} */ k) => [j, row[k + 1]])) };
  });
}

/**
 * The finish each part of a type wears by its dress: a part that names its own finish (or is a solid or a drawing) keeps it, and so does every part
 * of a light joint or of a joint named lit; any other part takes the first rule it meets: kept as it is, or given its finish (a name, or a table by its
 * colour: a tone's own, "mix" for a mix, "else"), which leaves no glow. A rule's `when` reads the part: {mesh}, {color} (its tone, or mix), {glow} (0
 * when it has none), {size-x}, {size-y}, {size-z} and {size-max}. @param {any} type @param {any} spec @param {Context} C @param {string} where
 */
function dress(type, spec, C, where) {
  const set = typeof spec === 'string' ? { as: spec } : spec;
  const base = set.as === undefined ? { rules: [] } : C.dresses[set.as];
  if (!base) throw new Error(`${where}: there is no dress ${set.as}`);
  const rules = [...(set.rules ?? []), ...base.rules];
  const joints = type.rig?.joints ?? [];
  const lit = new Set([...joints.filter((/** @type {any} */ j) => j.type === 'light').map((/** @type {any} */ j) => j.id), ...(set.lit ?? [])]);
  const one = (/** @type {any} */ p) => {
    if (p.finish || p.mesh === 'solid' || p.mesh === 'drawing') return p;
    const reads = child(BUILT_IN, { mesh: p.mesh, color: typeof p.color === 'string' ? p.color : 'mix', glow: p.glow ?? 0, size: p.size, 'size-max': Math.max(...p.size) });
    for (const [i, r] of rules.entries()) {
      if (r.when !== undefined && !truthy(resolve(r.when, reads, C, `${where}/dress/${i}`))) continue;
      if (r.keep) return p;
      const tone = typeof p.color === 'string' ? p.color : null, f = r.finish;
      const finish = typeof f === 'string' ? f : tone ? f[tone] ?? f.else : f.mix ?? f.else;
      if (!finish) throw new Error(`${where}: dress rule ${i} gives ${tone ?? 'a mix'} no finish`);
      const { glow, ...q } = p;
      return { ...q, finish };
    }
    return p;
  };
  type.parts = (type.parts ?? []).map(one);
  for (const j of joints) if (!lit.has(j.id)) j.parts = j.parts.map(one);
}

/** A type, put together: its values, its paths, its members, then its dress. @param {any} t @param {Scope} S @param {Context} C @param {string} where */
function typeOf(t, S, C, where) {
  if ('piece' in t) { const { T, is } = pieceOf(t, S, C, where); return typeOf(is, T, C, `${where} (piece ${t.piece})`); }
  const T = t.let ? named(t.let, S, C, where) : S;
  /** @type {Context} */
  const K = { ...C, paths: { ...C.paths } };
  for (const [id, spec] of Object.entries(t.paths ?? {})) K.paths[id] = line(resolve(spec, T, K, `${where}/paths/${id}`), `${where}/paths/${id}`);
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, v] of Object.entries(t)) {
    if (k === 'let' || k === 'paths' || k === 'dress') continue;
    const r = resolve(v, T, K, `${where}/${k}`);
    if (r !== null && r !== undefined) out[k] = r;
  }
  // A dress's rules read each part, so they are worked out part by part, never here.
  if (t.dress !== undefined) dress(out, t.dress, K, where);
  // A part's own precision served its putting together; the type is the objects contract's, which has none.
  for (const p of [...(out.parts ?? []), ...(out.rig?.joints ?? []).flatMap((/** @type {any} */ j) => j.parts ?? [])]) delete p.precision;
  return out;
}

/**
 * Every type the recipes write, put together, with the file each is in and what could not be: a piece or a dress is named once across the files, a
 * type once, and a type that cannot be put together is said with where in it and left out.
 * @param {{ doc: any, file: string }[]} docs @param {{ bodiesOf?: (solid: string) => string[] }} [given] the bodies of a retained model, in its order (scripts/solids.mjs modelOf)
 * @returns {{ types: Record<string, any>, sourceOf: Record<string, string>, found: string[] }}
 */
export function expandRecipes(docs, given = {}) {
  /** @type {string[]} */
  const found = [];
  /** @type {Record<string, any>} */
  const pieces = {}, dresses = {}, types = {};
  /** @type {Record<string, string>} */
  const sourceOf = {};
  for (const { doc, file } of docs) {
    for (const [kind, into] of /** @type {[string, Record<string, any>][]} */ ([['pieces', pieces], ['dresses', dresses]])) {
      for (const [id, x] of Object.entries(doc[kind] ?? {})) {
        if (into[id]) found.push(`${file}: ${kind === 'pieces' ? 'piece' : 'dress'} ${id} is already declared in ${into[id].file}`);
        else into[id] = { ...x, file };
      }
    }
  }
  for (const { doc, file } of docs) {
    /** @type {Context} */
    const C = { precision: doc.precision ?? {}, pieces, dresses, paths: {}, bodiesOf: given.bodiesOf };
    let S;
    try {
      S = doc.let ? named(doc.let, child(BUILT_IN), C, file) : child(BUILT_IN);
    } catch (e) {
      found.push(`${file}: ${/** @type {Error} */ (e).message}`);
      continue;
    }
    for (const [id, t] of Object.entries(doc.types ?? {})) {
      if (types[id]) { found.push(`${file}: ${id} is already declared in ${sourceOf[id]}`); continue; }
      try {
        types[id] = typeOf(t, S, C, id);
        sourceOf[id] = file;
      } catch (e) {
        found.push(`${file}: ${/** @type {Error} */ (e).message}`);
      }
    }
  }
  return { types, sourceOf, found };
}

// ------------------------------------------------------------------------------------------------------------------------------------------------
// Run as a tool: put the recipes together, say what each type is, and, moving a generator's output onto recipes, compare them with it.

/** Two values as alike as the layer can draw them: the same members, every list in its order, every number to a billionth; a ball's turn shows nothing. */
function differences(/** @type {any} */ a, /** @type {any} */ b, where = '', /** @type {string[]} */ out = []) {
  if (out.length >= 12) return out;
  const ball = (/** @type {any} */ p) => p && p.mesh === 'sphere' && Array.isArray(p.size) && p.size[0] === p.size[1] && p.size[1] === p.size[2];
  if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > 1e-9) out.push(`${where}: ${a} where it was ${b}`); return out; }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) out.push(`${where}: ${a.length} items where it had ${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) differences(a[i], b[i], `${where}/${i}`, out);
    return out;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      if (k === 'rotate' && ball(a) && ball(b)) continue;
      if (!(k in a)) out.push(`${where}/${k}: missing (it was ${JSON.stringify(b[k]).slice(0, 80)})`);
      else if (!(k in b)) out.push(`${where}/${k}: ${JSON.stringify(a[k]).slice(0, 80)} where it had none`);
      else differences(a[k], b[k], `${where}/${k}`, out);
    }
    return out;
  }
  if (a !== b) out.push(`${where}: ${JSON.stringify(a)} where it was ${JSON.stringify(b)}`);
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const take = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; };
  const dir = path.resolve(take('--dir') ?? path.join(HERE, '../data/objects'));
  const only = take('--only')?.split(',');
  const mine = take('--file')?.split(',');
  /** @type {string[]} */
  const against = [];
  for (let f = take('--against'); f; f = take('--against')) against.push(path.resolve(f));
  const { holdRecipes, holdType, bodiesOfModel } = await import('./layer.mjs');
  /** @type {string[]} */
  let found = [];
  /** @type {{ doc: any, file: string }[]} */
  const docs = [];
  for (const n of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const file = path.relative(ROOT, path.join(dir, n));
    try {
      const doc = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'));
      if (doc.$schema !== RECIPE_SCHEMA) continue;
      const held = holdRecipes(doc, file);
      found.push(...held);
      if (!held.length) docs.push({ doc, file });
    } catch (e) {
      found.push(`${file}: not JSON: ${/** @type {Error} */ (e).message}`);
    }
  }
  const { types, sourceOf, found: put } = expandRecipes(docs, { bodiesOf: bodiesOfModel() });
  found.push(...put);
  for (const [id, t] of Object.entries(types)) found.push(...holdType(t, `${sourceOf[id]} ${id}`));
  // With --file, only what is found in the files named (by name) is said, so makers writing other files at once do not hear each other's.
  if (mine) found = found.filter((f) => mine.some((m) => f.includes(`/${m}`) || f.startsWith(m)));
  /** @type {Record<string, any>} */
  const was = {};
  for (const f of against) Object.assign(was, JSON.parse(fs.readFileSync(f, 'utf8')).types);
  const ids = only ?? (against.length ? Object.keys(was) : Object.keys(types));
  let differing = 0;
  for (const id of ids) {
    const t = types[id];
    if (!t) { console.log(`${id}: no recipe puts it together`); differing++; continue; }
    const n = (t.parts ?? []).length + (t.rig?.joints ?? []).reduce((/** @type {number} */ k, /** @type {any} */ j) => k + j.parts.length, 0);
    if (!against.length) { console.log(`${id}: ${n} parts, ${(t.rig?.joints ?? []).length} joints (${sourceOf[id]})`); continue; }
    if (!was[id]) { console.log(`${id}: no file given has it`); differing++; continue; }
    const d = differences(t, was[id]);
    if (d.length) differing++;
    console.log(d.length ? `${id}: differs\n  ${d.join('\n  ')}` : `${id}: the same (${n} parts)`);
  }
  if (found.length) console.log(`found ${found.length}\n  ${found.join('\n  ')}`);
  process.exitCode = found.length || differing ? 1 : 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exitCode = 1; });

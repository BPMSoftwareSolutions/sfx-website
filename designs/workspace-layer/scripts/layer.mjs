// @ts-check
/**
 * The workspace layer's loader (designs/workspace-layer). Everything a workspace needs is read from data and held to the layer's draft contracts:
 * the layer's settings and words, every block type and every workspace; and what a workspace reads is read where it lives (a content file, a folder of
 * them, or an index built over one). No workspace, block type or source is named here. check.mjs prints what it finds; serve.mjs refuses to draw a
 * workspace it finds anything in.
 *
 *   import { loadLayer, readsOf } from './layer.mjs';
 *   const L = loadLayer();     // the layer's settings and words, the block types, the workspaces, the diagrams a figure may name, and what was found
 *   readsOf(L, workspace)      // -> { sources, found }: each read by name, a file or folder as it is, an index as the object it comes to
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
/** Where the pages and the stylesheet are served. */
export const BASE = '/designs/workspace-layer/';
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));

/** The contracts the layer holds its data to, as their files stand, compiled again whenever one changes; the hooks draft reuses the app's own hooks definitions. */
const DRAFTS = ['workspace', 'block', 'layer', 'choices', 'hooks'];
const APP_HOOKS = path.join(ROOT, 'contracts/editor/ui/hooks.schema.json');
/** @type {{ stamp: string, validators: Record<string, import('ajv').ValidateFunction> }} */
let compiled = { stamp: '', validators: {} };
export function contracts() {
  const files = DRAFTS.map((n) => path.join(DESIGN, 'contracts', `${n}.draft.schema.json`));
  const stamp = [...files, APP_HOOKS].map((f) => fs.statSync(f).mtimeMs).join(' ');
  if (stamp === compiled.stamp) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addSchema(json(APP_HOOKS), 'hooks');
  const validators = Object.fromEntries(DRAFTS.map((n, i) => [n, ajv.compile(json(files[i]))]));
  compiled = { stamp, validators };
  return compiled;
}

/** What a validator found, one line each. @param {string} subject @param {any} errors */
export const said = (subject, errors) => (errors ?? []).map((/** @type {any} */ e) => `${subject} ${e.instancePath || '/'}: ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}`);

/** A folder's JSON documents, by their names. @param {string} dir @returns {Record<string, any>} */
export const folder = (dir) => Object.fromEntries(fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => [path.basename(n, '.json'), json(path.join(dir, n))]));

/** b laid over a: objects member by member, anything else replaced. @param {any} a @param {any} b */
export function merge(a, b) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !b || typeof b !== 'object' || Array.isArray(b)) return b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = merge(a[k], v);
  return out;
}

/** The words as `{name}` templates are filled, as the app fills its own. @param {string} template @param {Record<string, unknown>} values */
export const fill = (template, values) => template.replace(/\{([a-z][a-zA-Z0-9-]*)\}/g, (m, k) => (values[k] === undefined ? m : String(values[k])));

/**
 * @typedef {{ root: string, base: string, layer: any, words: any, blocks: Record<string, any>, workspaces: Record<string, any>, choices: Record<string, any>, hooks: any, diagrams: Set<string>, found: string[] }} Layer
 */

/**
 * A layer, read: its settings and words, every block type (from each folder the layer names, in order), catalog of choices and workspace held to its
 * contract, the engine's hooks, the diagrams a figure may name, and what was found. Another design holds a layer of its own (its data/layer.json and
 * folders) and is served, checked and looked at by this engine with its root; the contracts and the runtime stay this design's.
 * @param {string} [root] the design's folder (default: this one) @returns {Layer}
 */
export function loadLayer(root = DESIGN) {
  /** @type {string[]} */
  const found = [];
  const { validators } = contracts();
  const own = json(path.join(root, 'data/layer.json'));
  // A layer that extends another lays its members over that one's: objects member by member, arrays and words whole; the result is held to the contract.
  /** @param {any} base @param {any} over @returns {any} */
  const layOver = (base, over) => { if (!base || !over || typeof base !== 'object' || typeof over !== 'object' || Array.isArray(base) || Array.isArray(over)) return over; const out = { ...base }; for (const [k, v] of Object.entries(over)) out[k] = k in base ? layOver(base[k], v) : v; return out; };
  const layer = own.extends ? layOver(json(path.join(ROOT, own.extends)), own) : own;
  if (own.extends && !fs.existsSync(path.join(ROOT, own.extends))) found.push(`data/layer.json extends ${own.extends}, which is not there`);
  if (!validators.layer(layer)) found.push(...said('data/layer.json', validators.layer.errors));
  /** @type {any} */
  let words = {};
  for (const w of layer.words ?? []) {
    if (w.set) { words = merge(words, w.set); continue; }
    const at = /** @type {string} */ (w.at).split('/').filter(Boolean).reduce((/** @type {any} */ o, k) => o?.[k], json(path.join(ROOT, w.from)));
    if (at === undefined) found.push(`data/layer.json words: ${w.from} has nothing at ${w.at}`); else words = merge(words, at);
  }
  /** @type {Record<string, any>} */
  const blocks = {};
  for (const dir of /** @type {string[]} */ ([].concat(layer.blocks ?? []))) {
    if (!fs.existsSync(path.join(ROOT, dir))) { found.push(`data/layer.json blocks: there is no folder ${dir}`); continue; }
    for (const [id, b] of Object.entries(folder(path.join(ROOT, dir)))) {
      if (!validators.block(b)) found.push(...said(`${dir}/${id}.json`, validators.block.errors));
      else if (b.id !== id) found.push(`${dir}/${id}.json: its id is ${b.id}, not its file's name`);
      if (blocks[id]) found.push(`${dir}/${id}.json: a block type is already named ${id}`);
      blocks[id] = b;
    }
  }
  const workspaces = folder(path.join(ROOT, layer.workspaces));
  for (const [id, w] of Object.entries(workspaces)) {
    if (!validators.workspace(w)) found.push(...said(`${layer.workspaces}/${id}.json`, validators.workspace.errors));
    else if (w.id !== id) found.push(`${layer.workspaces}/${id}.json: its id is ${w.id}, not its file's name`);
  }
  /** @type {Record<string, any>} */
  const choices = {};
  for (const dir of /** @type {string[]} */ ([].concat(layer.choices ?? []))) {
    if (!fs.existsSync(path.join(ROOT, dir))) continue;
    for (const [id, c] of Object.entries(folder(path.join(ROOT, dir)))) {
      if (!validators.choices(c)) found.push(...said(`${dir}/${id}.json`, validators.choices.errors));
      else if (c.id !== id) found.push(`${dir}/${id}.json: its id is ${c.id}, not its file's name`);
      choices[id] = c;
    }
  }
  const hooks = json(path.join(DESIGN, 'data/hooks.json'));
  if (!validators.hooks(hooks)) found.push(...said('data/hooks.json', validators.hooks.errors));
  const diagrams = new Set(fs.readdirSync(path.join(ROOT, layer.diagrams)).filter((n) => n.endsWith('.json')).map((n) => path.basename(n, '.json')));
  return { root, base: layer.served ?? BASE, layer, words, blocks, workspaces, choices, hooks, diagrams, found };
}

/**
 * What a workspace reads, read where it lives: a file as it is, a folder as one object by file name, and an index built over another read (every value
 * at a path with * for each member, keyed by one of its members, carrying the holders on its path it asks for).
 * @param {Layer} L @param {any} ws @returns {{ sources: Record<string, any>, found: string[] }}
 */
export function readsOf(L, ws) {
  /** @type {string[]} */
  const found = [];
  /** @type {Record<string, any>} */
  const sources = {};
  for (const [name, r] of Object.entries(/** @type {Record<string, any>} */ (ws.reads))) {
    if (r.file) {
      const p = path.join(ROOT, r.file);
      if (!fs.existsSync(p)) { found.push(`reads ${name}: there is no file ${r.file}`); continue; }
      sources[name] = json(p);
    } else if (r.folder) {
      const p = path.join(ROOT, r.folder);
      if (!fs.existsSync(p) || !fs.statSync(p).isDirectory()) { found.push(`reads ${name}: there is no folder ${r.folder}`); continue; }
      sources[name] = folder(p);
    }
  }
  for (const [name, r] of Object.entries(/** @type {Record<string, any>} */ (ws.reads))) {
    if (!r.index) continue;
    const built = indexOf(sources, name, r, found);
    if (built) sources[name] = built;
  }
  return { sources, found };
}

/**
 * An index: every value at the read's path (a * for each member of a list or object), keyed by one of its members, each entry {item, ...carried}.
 * @param {Record<string, any>} sources @param {string} name @param {any} r @param {string[]} found
 */
function indexOf(sources, name, r, found) {
  const [src, ...segs] = /** @type {string} */ (r.index).slice(1).split('/');
  const root = sources[src];
  if (root === undefined) { found.push(`reads ${name}: its index reads @${src}, which is no file or folder the workspace reads`); return null; }
  /** @type {[string, number][]} */
  const carries = [];
  for (const [k, v] of Object.entries(/** @type {Record<string, string>} */ (r.carry ?? {}))) {
    const [csrc, ...csegs] = v.slice(1).split('/');
    if (csrc !== src || csegs.length >= segs.length || csegs.some((s, i) => s !== segs[i])) { found.push(`reads ${name}: carry ${k} (${v}) is no shorter path of its index ${r.index}`); continue; }
    carries.push([k, csegs.length]);
  }
  /** @type {Record<string, any>} */
  const out = {};
  /** @param {any} value @param {number} i @param {any[]} holders */
  const walk = (value, i, holders) => {
    if (value === undefined || value === null) return;
    if (i === segs.length) {
      const key = typeof value === 'object' ? value[r.key] : undefined;
      if (key === undefined) { found.push(`reads ${name}: a value at ${r.index} has no ${r.key}`); return; }
      if (Object.hasOwn(out, key)) { found.push(`reads ${name}: ${r.key} ${key} is found twice at ${r.index}`); return; }
      /** @type {Record<string, any>} */
      const entry = { item: value };
      for (const [k, depth] of carries) entry[k] = holders[depth];
      out[key] = entry;
      return;
    }
    const seg = segs[i];
    if (seg === '*') {
      const members = Array.isArray(value) ? value : typeof value === 'object' ? Object.values(value) : [];
      for (const m of members) walk(m, i + 1, [...holders, m]);
    } else if (typeof value === 'object') {
      walk(value[seg], i + 1, [...holders, value[seg]]);
    }
  };
  walk(root, 0, [root]);
  return out;
}

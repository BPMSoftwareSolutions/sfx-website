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
 *   held.set(file, document)   // a design's server holds what it read for a live read (data/layer.json live); never written
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { icon, iconNames } from '../../../src/views/workbench/icons.js';
import { languageById } from '../../../src/policy/learning-source.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
/** Where the pages and the stylesheet are served. */
export const BASE = '/designs/workspace-layer/';
/**
 * What a design's server holds in memory for its layer's live reads (data/layer.json live), by the name its workspaces read: set by the design's
 * own server once it has read it, never written. A read of a live name answers what is held here, else its absent document.
 * @type {Map<string, any>}
 */
export const held = new Map();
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
export { fill, readsOf } from '../../../src/lib/workspace/bindings.js';

/**
 * @typedef {import('../../../src/lib/workspace/bindings.js').Layer & { root: string, base: string, layer: any, words: any, blocks: Record<string, any>, workspaces: Record<string, any>, choices: Record<string, any>, hooks: any, diagrams: Set<string>, found: string[] }} Layer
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
  // The documents a design keeps for its workspaces to read (layer documents): every JSON document in each folder held to the draft contract it names.
  for (const d of /** @type {{ folder: string, contract: string }[]} */ (layer.documents ?? [])) {
    if (!fs.existsSync(path.join(ROOT, d.folder))) { found.push(`data/layer.json documents: there is no folder ${d.folder}`); continue; }
    if (!fs.existsSync(path.join(ROOT, d.contract))) { found.push(`data/layer.json documents: there is no contract ${d.contract}`); continue; }
    const validate = new Ajv2020({ allErrors: true, strict: false }).compile(json(path.join(ROOT, d.contract)));
    for (const [id, doc] of Object.entries(folder(path.join(ROOT, d.folder)))) if (!validate(doc)) found.push(...said(`${d.folder}/${id}.json`, validate.errors));
  }
  // The documents a design's server reads while it runs and never writes (layer live): what is held, else the absent document, held to its contract.
  for (const d of /** @type {{ file: string, contract: string, absent: any }[]} */ (layer.live ?? [])) {
    if (!fs.existsSync(path.join(ROOT, d.contract))) { found.push(`data/layer.json live: there is no contract ${d.contract}`); continue; }
    if (fs.existsSync(path.join(ROOT, d.file))) found.push(`data/layer.json live: ${d.file} is a file; a live read is never written`);
    const validate = new Ajv2020({ allErrors: true, strict: false }).compile(json(path.join(ROOT, d.contract)));
    if (!validate(held.get(d.file) ?? d.absent)) found.push(...said(`${d.file} (${held.has(d.file) ? 'held' : 'absent'})`, validate.errors));
  }
  const hooks = json(path.join(DESIGN, 'data/hooks.json'));
  if (!validators.hooks(hooks)) found.push(...said('data/hooks.json', validators.hooks.errors));
  const diagrams = new Set(fs.readdirSync(path.join(ROOT, layer.diagrams)).filter((n) => n.endsWith('.json')).map((n) => path.basename(n, '.json')));
  return {
    root, base: layer.served ?? BASE, layer, words, blocks, workspaces, choices, hooks, diagrams, found,
    read: (file) => { const live = (layer.live ?? []).find((/** @type {any} */ d) => d.file === file); return live ? held.get(file) ?? live.absent : json(path.join(ROOT, file)); },
    readFolder: (dir) => folder(path.join(ROOT, dir)),
    checkWorkspace: (ws, file) => validators.workspace(ws) ? [] : said(file, validators.workspace.errors),
    icon, iconNames, languageById,
    reportStyle: () => fs.readFileSync(path.join(ROOT, layer.report.style), 'utf8'),
  };
}

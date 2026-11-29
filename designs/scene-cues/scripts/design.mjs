// @ts-check
/**
 * The scene cues design's data and contracts (designs/scene-cues), read where they are on every call, so a running server and a check hold the data
 * on disk to the contracts on disk. The scene layer is read by reference, never copied: its scenes, its catalog of object types, its clips
 * (designs/scene-layer/scripts/layer.mjs), and its objects contract, which this design's contracts refer to by the ids the scene layer registers it
 * under (objects-draft, objects).
 *
 *   import { DESIGN, ROOT, SCENE_LAYER, load, hold, contractOf } from './design.mjs';
 *   const D = load();          { cues: { <scene>: sheet }, types: { <object type>: file }, vfx, mix, sound, recipes, page, files: { <key>: path } }
 *   hold(name, doc, where)     what doc breaks of this design's contract <name> (cues, types, vfx, mix, edits, sound, sound-recipes, page): [] when it holds
 *   holdAll(D)                 what every data file breaks of its contract: [] when all hold
 *   contractOf(name)           the contract's schema, as it stands on disk
 *
 * A data file names its contract in $schema; the files and their contracts:
 *   data/cues/<scene>.json        contracts/cues.draft.schema.json            a scene's cue sheet
 *   data/types/<object>.json      contracts/types.draft.schema.json           an object type's marks and the cues it plays everywhere
 *   data/vfx.json                 contracts/vfx.draft.schema.json             the visual effects
 *   data/mix.json                 contracts/mix.draft.schema.json             how cues are heard
 *   data/sound.json               contracts/sound.draft.schema.json           this design's retained clips (when made)
 *   data/sound-recipes.json       contracts/sound-recipes.draft.schema.json   what each of those clips is made from (when written)
 *   data/page.json                contracts/page.draft.schema.json            the pages' words and glyphs (when written)
 *   (the address)                 contracts/edits.draft.schema.json           the director's changes, ?edit=
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
export const SCENE_LAYER = path.join(ROOT, 'designs/scene-layer');

/** @param {string} file */
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
/** This design's contracts, by name; a contract not yet written is left out until it is. */
const OWN = ['cues', 'types', 'vfx', 'mix', 'edits', 'sound', 'sound-recipes', 'page'];
const ownFile = (/** @type {string} */ name) => path.join(DESIGN, 'contracts', `${name}.draft.schema.json`);
/** The scene layer's contracts this design's refer to: its draft objects contract, which refers in turn to the app's objects contract. */
const SHARED = [
  { id: 'objects', file: path.join(ROOT, 'contracts/editor/content/workbench-learning-objects.schema.json') },
  { id: 'objects-draft', file: path.join(SCENE_LAYER, 'contracts/objects.draft.schema.json') },
];

/** @type {{ stamp: string, validators: Record<string, import('ajv').ValidateFunction>, schemas: Record<string, any> }} */
let compiled = { stamp: '', validators: {}, schemas: {} };
/** The contracts compiled as their files stand, again whenever one changes or appears. */
function contracts() {
  const own = OWN.filter((n) => fs.existsSync(ownFile(n)));
  const files = [...own.map(ownFile), ...SHARED.map((s) => s.file)];
  const stamp = files.map((f) => `${f}:${fs.statSync(f).mtimeMs}`).join(' ');
  if (stamp === compiled.stamp) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  for (const keyword of ['x-ids', 'x-ref', 'x-ref-keys', 'x-uniqueBy']) ajv.addKeyword({ keyword });
  for (const s of SHARED) ajv.addSchema(json(s.file), s.id);
  /** @type {Record<string, any>} */
  const schemas = Object.fromEntries(own.map((n) => [n, json(ownFile(n))]));
  for (const n of own) ajv.addSchema(schemas[n], n);
  /** @type {Record<string, import('ajv').ValidateFunction>} */
  const validators = Object.fromEntries(own.map((n) => [n, /** @type {import('ajv').ValidateFunction} */ (ajv.getSchema(n))]));
  compiled = { stamp, validators, schemas };
  return compiled;
}

/** What a validator found, one line each, said of where it was found. @param {string} where @param {any[] | null | undefined} errors */
const said = (where, errors) => (errors ?? []).map((e) => {
  const p = e.params ?? {};
  const more = p.allowedValues ? ` (${p.allowedValues.join(', ')})` : p.additionalProperty ? ` (${p.additionalProperty})` : '';
  return `${where} ${e.instancePath || '/'}: ${e.message}${more}`;
});

/** What doc breaks of this design's contract name; [] when it holds. @param {string} name @param {any} doc @param {string} where */
export function hold(name, doc, where) {
  const v = contracts().validators[name];
  if (!v) return [`${where}: no contract ${name} (contracts/${name}.draft.schema.json)`];
  return v(doc) ? [] : said(where, v.errors);
}

/** A contract's schema as it stands on disk. @param {string} name */
export const contractOf = (name) => contracts().schemas[name];

/** The contract a data file names in its $schema: contracts/<name>.draft.schema.json. @param {any} doc */
const namedContract = (doc) => /([a-z-]+)\.draft\.schema\.json$/.exec(String(doc?.$schema ?? ''))?.[1] ?? null;

/**
 * Every data file of the design, read as it stands: the cue sheets by scene, the types by object type, and the catalogs and settings that exist.
 * @returns {{ cues: Record<string, any>, types: Record<string, any>, vfx: any, mix: any, sound: any, recipes: any, page: any, files: Record<string, string> }}
 */
export function load() {
  /** @type {Record<string, string>} */
  const files = {};
  /** @param {string} dir @param {string} prefix */
  const folder = (dir, prefix) => {
    const at = path.join(DESIGN, 'data', dir);
    if (!fs.existsSync(at)) return {};
    return Object.fromEntries(fs.readdirSync(at).filter((f) => f.endsWith('.json')).sort().map((f) => {
      const key = f.slice(0, -5);
      files[`${prefix}:${key}`] = path.join(at, f);
      return [key, json(path.join(at, f))];
    }));
  };
  /** @param {string} name */
  const one = (name) => {
    const at = path.join(DESIGN, 'data', `${name}.json`);
    if (!fs.existsSync(at)) return null;
    files[name] = at;
    return json(at);
  };
  return { cues: folder('cues', 'cues'), types: folder('types', 'types'), vfx: one('vfx'), mix: one('mix'), sound: one('sound'), recipes: one('sound-recipes'), page: one('page'), files };
}

/** What every data file breaks of the contract it names, and a file named otherwise than its contract says. @param {ReturnType<typeof load>} D */
export function holdAll(D) {
  const found = [];
  const rel = (/** @type {string} */ f) => path.relative(DESIGN, f);
  /** @param {string} key @param {any} doc @param {string} expected */
  const check = (key, doc, expected) => {
    const where = rel(D.files[key]), name = namedContract(doc);
    if (name !== expected) { found.push(`${where}: names ${doc?.$schema ?? 'no $schema'}, not contracts/${expected}.draft.schema.json`); return; }
    found.push(...hold(expected, doc, where));
  };
  for (const [scene, sheet] of Object.entries(D.cues)) {
    check(`cues:${scene}`, sheet, 'cues');
    if (sheet?.scene !== scene) found.push(`${rel(D.files[`cues:${scene}`])}: is named for ${scene} but plays on ${sheet?.scene}`);
  }
  for (const [object, file] of Object.entries(D.types)) {
    check(`types:${object}`, file, 'types');
    if (file?.object !== object) found.push(`${rel(D.files[`types:${object}`])}: is named for ${object} but says ${file?.object}`);
  }
  if (D.vfx) check('vfx', D.vfx, 'vfx'); else found.push('data/vfx.json: missing');
  if (D.mix) check('mix', D.mix, 'mix'); else found.push('data/mix.json: missing');
  if (D.sound) check('sound', D.sound, 'sound');
  if (D.recipes) check('sound-recipes', D.recipes, 'sound-recipes');
  if (D.page) check('page', D.page, 'page');
  return found;
}

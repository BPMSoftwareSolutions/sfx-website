// @ts-check
/**
 * The language foundry's data, put together on every request and held to its contracts: the words, the look, the use cases, the needs, the
 * screens' inventories, their catalogues of reviewed wording, the rules, the three capabilities (SEJ sources under circuit maintenance's
 * contract) and their profiles, the work each scene does and the scenes. What it reads from elsewhere is read where it is kept, never
 * copied: each passage's text at its pointer in the design that draws it (an inventory's `from`), the one shell's navigation (the parity
 * design), circuit maintenance's drawing data and kernels, and each held moment's address in the design that plays it (design/scene#beat).
 *
 * Each revision's wording is projected from the catalogue over the source text, and sealed as publish seals it: its bundle's digest is the
 * SHA-256 of the canonical JSON of { surface, locale, revision, approved, wording }. Each capability's examples are run on its SEJ by the
 * shared engine (fixtureRunOf), every provider's answer mocked and held to its contract, resolved through its kernel.
 *
 *   import { bundle } from './bundle.mjs'      bundle() → the data the pages read (bundle.json); throws on the first contract that fails
 *   import { overlay } from './bundle.mjs'     overlay(base, n) → a design's own data with a revision's wording at each passage's pointer
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { circuitDocOfSej, fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { cmDrawing } from '../../coding-agent/scripts/programs.mjs';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DESIGNS = path.resolve(DESIGN, '..');
const ROOT = path.resolve(DESIGNS, '..');
/** @param {string} p a path under the designs folder */
export const read = (p) => JSON.parse(fs.readFileSync(path.join(DESIGNS, p), 'utf8'));
const mine = (/** @type {string} */ p) => read('language-foundry/' + p);
const dir = (/** @type {string} */ p) => fs.readdirSync(path.join(DESIGN, p)).filter((f) => f.endsWith('.json')).sort();
/** The SHA-256 of a text's UTF-8 bytes, in hex, as project.py takes it. @param {string} text */
export const hex = (text) => sha256(text).slice('sha256:'.length);

/** The value at a JSON pointer. @param {any} doc @param {string} pointer */
export const at = (doc, pointer) => pointer.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ x, k) => (x == null ? undefined : x[k]), doc);
/** A copy with the value at a pointer replaced. @param {any} doc @param {string} pointer @param {any} value */
function put(doc, pointer, value) {
  const keys = pointer.split('/').slice(1);
  let x = doc;
  for (const k of keys.slice(0, -1)) x = x[k];
  x[/** @type {string} */ (keys.at(-1))] = value;
}

/** Every contract here, compiled with circuit maintenance's they reference by $id. */
export function validator() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  ajv.addFormat('uri', /^https?:\/\/\S+$/);
  for (const f of ['scene', 'sej-edit', 'sej-source', 'feature-spec', 'panels'].map((n) => 'circuit-maintenance/contracts/' + n + '.draft.schema.json')) ajv.addSchema(read(f));
  for (const f of dir('contracts')) ajv.addSchema(mine('contracts/' + f));
  return ajv;
}

/** @param {any} ajv @param {string} name @param {any} doc @param {string} where */
function hold(ajv, name, doc, where) {
  const v = ajv.getSchema(`https://www.sidefx.io/designs/language-foundry/${name}.draft.json`);
  if (!v) throw new Error(`no contract ${name}`);
  if (!v(doc)) throw new Error(`${where} breaks ${name}: ${ajv.errorsText(v.errors, { separator: '; ' })}`);
}

/** The step a beat of a sibling's scene stands at (design/scene#beat), as its own address counts them. @param {string} ref */
export function frameOf(ref) {
  const [design, scene, beat] = ref.split(/[/#]/);
  const beats = read(`${design}/data/scenes/${scene}.json`).chapters.flatMap((/** @type {any} */ c) => c.beats);
  const k = beats.findIndex((/** @type {any} */ b) => b.id === beat) + 1;
  if (!k) throw new Error(`${ref}: no such beat`);
  return { design, src: `/designs/${design}/prototype.html?scene=${scene}&at=${k}&play=0&framed=1` };
}

/** A screen's passages with their text read where the design keeps it, and whether each excerpt still matches its pinned digest. @param {any} inv */
function inventoryOf(inv) {
  const from = read(inv.from);
  const passages = inv.units.flatMap((/** @type {any} */ u) => u.passages.map((/** @type {any} */ p) => {
    const text = at(from, p.pointer);
    if (typeof text !== 'string') throw new Error(`${inv.id}: ${p.id} points at ${p.pointer}, which ${inv.from} has no text at`);
    return { ...p, unit: u.id, text, held: hex(text) === p.excerpt };
  }));
  return { ...inv, passages };
}

/** Each revision's wording, over the source: revision 0 is the source itself. @param {any} inv @param {any} cat */
function wordingOf(inv, cat) {
  /** @type {Record<number, Record<string, string>>} */
  const out = { 0: Object.fromEntries(inv.passages.map((/** @type {any} */ p) => [p.id, p.text])) };
  let last = out[0];
  for (const r of cat.revisions) {
    const next = { ...last };
    for (const [id, c] of Object.entries(r.changes)) { if (!(id in next)) throw new Error(`${cat.surface} revision ${r.n} changes ${id}, which the screen has no passage for`); next[id] = /** @type {any} */ (c).text; }
    out[r.n] = next;
    last = next;
  }
  return out;
}

/** A revision sealed as publish seals it. @param {any} cat @param {any} r @param {Record<string, string>} wording */
export const sealOf = (cat, r, wording) => ({ surface: cat.surface, locale: cat.locale, revision: r.n, approved: { by: r.approved.by, at: r.approved.at }, wording });

/** A fixture run as the pages light it: each step passed, skipped or failed, and the outcome it reached. @param {any} src @param {any} run */
const litOf = (src, run) => ({
  label: run.label,
  outcome: run.outcome,
  holds: run.holds,
  caught: run.caught ?? null,
  kernel: run.kernel,
  classification: (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === run.outcome)?.classification ?? 'unmatched',
  steps: run.steps.map((/** @type {any} */ s) => ({ op: s.name, result: s.skipped ? 'skip' : s.refused !== undefined || s.calls?.some((/** @type {any} */ c) => c.caught || c.answerHolds?.length) ? 'fail' : 'pass', provider: s.provider ?? null, resolution: s.resolution ?? null })),
});

let memo = /** @type {any} */ (null);
export function bundle() {
  const ajv = validator();
  const surface = mine('data/surface.json'), look = mine('data/look.json'), uses = mine('data/uses.json'), needs = mine('data/needs.json'), rules = mine('data/rules.json'), profiles = mine('data/profiles.json');
  hold(ajv, 'surface', surface, 'data/surface.json');
  hold(ajv, 'look', look, 'data/look.json');
  hold(ajv, 'uses', uses, 'data/uses.json');
  hold(ajv, 'needs', needs, 'data/needs.json');
  hold(ajv, 'rules', rules, 'data/rules.json');
  hold(ajv, 'profiles', profiles, 'data/profiles.json');
  /** @type {Record<string, any>} */ const inventories = {}, catalogues = {}, capabilities = {}, work = {}, scenes = {};
  for (const f of dir('data/surfaces')) { const x = mine('data/surfaces/' + f); hold(ajv, 'inventory', x, 'data/surfaces/' + f); inventories[x.id] = inventoryOf(x); }
  for (const f of dir('data/catalogue')) { const x = mine('data/catalogue/' + f); hold(ajv, 'catalogue', x, 'data/catalogue/' + f); catalogues[x.surface] = x; }
  for (const f of dir('data/capabilities')) { const x = mine('data/capabilities/' + f); hold(ajv, 'capability', x, 'data/capabilities/' + f); capabilities[x.source.id] = x.source; }
  for (const f of dir('data/work')) { const x = mine('data/work/' + f); hold(ajv, 'work', x, 'data/work/' + f); work[x.id] = x; }
  for (const f of dir('data/scenes')) { const x = mine('data/scenes/' + f); hold(ajv, 'scene', x, 'data/scenes/' + f); scenes[x.id] = x; }

  // Each screen's revisions: the wording over its source, and each published one sealed with its digest.
  /** @type {Record<string, any>} */ const wording = {}, bundles = {};
  for (const [id, cat] of Object.entries(catalogues)) {
    const inv = inventories[id];
    if (!inv) throw new Error(`catalogue ${id}: no inventory of that screen`);
    wording[id] = wordingOf(inv, cat);
    bundles[id] = Object.fromEntries(cat.revisions.map((/** @type {any} */ r) => { const seal = sealOf(cat, r, wording[id][r.n]); return [r.n, { digest: sha256(canonical(seal)), bytes: Buffer.byteLength(canonical(seal)), at: `content/${cat.surface}/${cat.locale}/${r.n}.json` }]; }));
  }

  // The states each screen draws: its design's own page at the beat that plays it, and the presses that bring it there.
  /** @type {Record<string, any>} */ const frames = {};
  for (const inv of Object.values(inventories)) frames[inv.id] = Object.fromEntries(inv.moments.map((/** @type {any} */ m) => [m.id, { ...frameOf(m.frame.ref), presses: m.frame.presses ?? [] }]));

  // The one shell, as the parity design keeps it, with the places sfx-platform added, in the rail's order.
  const nav = read(surface.shell.from);
  const placesById = new Map([...nav.places, ...surface.shell.added].map((/** @type {any} */ p) => [p.id, p]));
  const places = surface.shell.rail.map((/** @type {string} */ id) => { const p = placesById.get(id); if (!p) throw new Error(`rail names ${id}, which the shell has no place for`); return p; });
  const shell = { places, bar: nav.bar, dock: nav.dock, rail: nav.rail, trail: nav.trail };

  // Circuit maintenance's drawing data, its kernels with this design's providers profiled onto them.
  const cm = cmDrawing();
  cm.kernels = { ...cm.kernels, profiles: { ...cm.kernels.profiles, ...profiles.profiles } };

  // The capabilities as the engine draws them, and every example run on its SEJ through its kernel.
  /** @type {Record<string, any>} */ const circuits = {}, runs = {};
  for (const src of Object.values(capabilities)) {
    const doc = circuitDocOfSej(src, { derives: cm.sej.derives, namespace: 'sidefx:catalogue' });
    const roles = src.steps.filter((/** @type {any} */ s) => s.role).map((/** @type {any} */ s) => ({ id: s.name, capability: src.id, ops: [s.name], selection: s.role.selection }));
    circuits[src.id] = { doc, roles };
    for (const ex of src.examples ?? []) runs[`${src.id}#${ex.label}`] = litOf(src, fixtureRunOf(src, ex, { world: capabilities, kernels: cm.kernels, kernel: profiles.kernel }));
  }

  // Code in colour: the app's language profiles, where the coding agent design and the app keep them (rule 6).
  const L = read('coding-agent/data/languages.json'), app = JSON.parse(fs.readFileSync(path.join(ROOT, L.app.path), 'utf8')).languages;
  const languages = { json: L.languages.json, gherkin: app.gherkin };

  return { surface, look, uses: uses.uses, needs: needs.needs, rules, profiles, inventories, catalogues, wording, bundles, frames, capabilities, circuits, runs, work, scenes, shell, cm, languages };
}

/**
 * A design's own bundle with a revision's wording put at each passage's pointer, for the client the scenes hold: what the client draws
 * when the manifest selects that revision. @param {any} base the design's bundle @param {string} design @param {number} n
 */
export function overlay(base, design, n) {
  memo ??= bundle();
  const out = JSON.parse(JSON.stringify(base));
  for (const inv of Object.values(memo.inventories)) {
    if (inv.design !== design || !memo.wording[inv.id]?.[n]) continue;
    // Every design's bundle carries its words as surface, the file the inventory's pointers are into.
    for (const p of inv.passages) put(out.surface, p.pointer, memo.wording[inv.id][n][p.id]);
  }
  return out;
}

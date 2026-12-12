// @ts-check
/**
 * The frontend kernel design's data, put together on every request and held to its contracts: its words, look, use cases, needs, kernel,
 * the owner's listing of the console's files, each converted file's module and scene (the scene is the one home of its SEJ), and the
 * parity a headless browser kept. Every JavaScript file of the copy is read by rule (data/mechanics.json, js/mechanics.js): its mechanics
 * and effects detected in its syntax tree, and every form a scene's SEJ edit writes traced to the rule that wrote it, the node kind read
 * plainly, or the model. What it reads from elsewhere is read where it is kept, never copied: the one shell (the parity design's
 * navigation), the coding agent's copy of the console's files, circuit maintenance's engine data (the
 * kernels, the layout, the SEJ derivation, the strip's words), the app's language profiles, and the kept circuits and run the examples
 * are composed from.
 *
 *   import { bundle } from './bundle.mjs'      bundle() → the data the pages read (bundle.json); throws on the first contract that fails
 */
import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { sha256 } from '../../circuit-maintenance/js/declaration.js';
import { cmDrawing } from '../../coding-agent/scripts/programs.mjs';
import { detect, formsIn, scopeOf, authorOf } from '../js/mechanics.js';
import { OPERATORS as CODING } from '../../coding-agent/js/operators.js';
import { OPERATORS as MINE } from '../js/operators.js';
import { DESIGN, DESIGNS, read, mine, moduleOf, revisionsOf, deckOf, timelineOf } from './compose.mjs';

const ROOT = path.resolve(DESIGNS, '..');
const dir = (/** @type {string} */ p) => fs.readdirSync(path.join(DESIGN, p)).filter((f) => f.endsWith('.json')).sort();
const text = (/** @type {string} */ p) => fs.readFileSync(path.join(DESIGNS, p), 'utf8');

/** Every contract here, compiled with the sibling contracts they reference by $id. */
export function validator() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  ajv.addFormat('uri', /^https?:\/\/\S+$/);
  for (const n of ['scene', 'sej-edit', 'sej-source', 'feature-spec', 'panels', 'kernels']) ajv.addSchema(read(`circuit-maintenance/contracts/${n}.draft.schema.json`));
  for (const f of dir('contracts')) ajv.addSchema(mine('contracts/' + f));
  return ajv;
}
/** @param {any} ajv @param {string} name @param {any} doc @param {string} where */
export function hold(ajv, name, doc, where) {
  const v = ajv.getSchema(`https://www.sidefx.io/designs/frontend-kernel/${name}.draft.json`);
  if (!v) throw new Error(`no contract ${name}`);
  if (!v(doc)) throw new Error(`${where} breaks ${name}: ${ajv.errorsText(v.errors, { separator: '; ' })}`);
}

/** Every JavaScript file of the coding agent's copy of the console, read by rule: by its path under live-circuit/, as the listing names it. @param {any} M */
function readings(M) {
  const base = 'coding-agent/data/code/live-circuit';
  /** @type {Record<string, any>} */
  const out = {};
  const walk = (/** @type {string} */ d) => { for (const f of fs.readdirSync(path.join(DESIGNS, d)).sort()) { const p = `${d}/${f}`; if (fs.statSync(path.join(DESIGNS, p)).isDirectory()) walk(p); else if (f.endsWith('.js')) out[p.slice(base.length + 1)] = detect(text(p), M); } };
  walk(base);
  return out;
}
/** Who wrote each form of each SEJ edit a scene makes: traced in the file it was written from (js/mechanics.js). @param {any} scene @param {any} reading @param {any} M */
function authoredOf(scene, reading, M) {
  /** @type {Record<string, any[]>} */
  const out = {};
  for (const c of scene.chapters) for (const b of c.beats) {
    if (!b.sej?.length) continue;
    const members = b.do.map((/** @type {any} */ x) => x.hover ?? x.click ?? '').filter((/** @type {string} */ t) => t.startsWith('member:')).map((/** @type {string} */ t) => t.slice(7));
    out[b.id] = b.sej.map((/** @type {any} */ e) => { const { forms, names, spec } = formsIn(e); return { source: e.source, names, spec, forms: authorOf(forms, scopeOf(reading.found, e.note, members), M) }; });
  }
  return out;
}

export function bundle() {
  const ajv = validator();
  const surface = mine('data/surface.json'), look = mine('data/look.json'), uses = mine('data/uses.json'), needs = mine('data/needs.json'), kernel = mine('data/kernel.json'), inventory = mine('data/inventory.json'), kernels = mine('data/kernels.json'), mechanics = mine('data/mechanics.json');
  hold(ajv, 'surface', surface, 'data/surface.json');
  hold(ajv, 'look', look, 'data/look.json');
  hold(ajv, 'uses', uses, 'data/uses.json');
  hold(ajv, 'needs', needs, 'data/needs.json');
  hold(ajv, 'kernel', kernel, 'data/kernel.json');
  hold(ajv, 'inventory', inventory, 'data/inventory.json');
  hold(ajv, 'kernels', kernels, 'data/kernels.json');
  hold(ajv, 'mechanics', mechanics, 'data/mechanics.json');

  // The listing's totals are its files': each folder's and the whole.
  for (const f of inventory.folders) {
    const bytes = f.files.reduce((/** @type {number} */ a, /** @type {any[]} */ x) => a + x[1], 0);
    if (f.files.length !== f.total.files || bytes !== f.total.bytes) throw new Error(`inventory: ${f.id} lists ${f.files.length} files of ${bytes} bytes, its total says ${f.total.files} of ${f.total.bytes}`);
  }
  const all = inventory.folders.flatMap((/** @type {any} */ f) => f.files.map((/** @type {any[]} */ x) => ({ id: `${f.id}/${x[0]}`, folder: f.id, name: x[0], bytes: x[1], listed: x[2] })));
  if (all.length !== inventory.total.files || all.reduce((a, x) => a + x.bytes, 0) !== inventory.total.bytes) throw new Error('inventory: the folders do not add up to the listing total');

  // Every file in exactly one use case; the last takes the rest.
  const ids = new Set(all.map((x) => x.id)), placed = new Map();
  for (const u of uses.uses) for (const f of u.files) {
    if (!ids.has(f)) throw new Error(`uses: ${u.id} names ${f}, which the listing doesn't have`);
    if (placed.has(f)) throw new Error(`uses: ${f} is in ${placed.get(f)} and ${u.id}`);
    placed.set(f, u.id);
  }
  for (const u of uses.uses) if (u.rest) u.files = all.map((x) => x.id).filter((f) => !placed.has(f));

  /** @type {Record<string, any>} */ const scenes = {}, modules = {};
  for (const f of dir('data/scenes')) { const x = mine('data/scenes/' + f); hold(ajv, 'scene', x, 'data/scenes/' + f); scenes[x.id] = x; }
  const readOf = readings(mechanics);
  for (const f of dir('data/modules')) {
    const m = mine('data/modules/' + f);
    hold(ajv, 'module', m, 'data/modules/' + f);
    if (!scenes[m.scene]) throw new Error(`${m.id}: no scene ${m.scene}`);
    const copy = text(m.copy);
    const revisions = revisionsOf(m.scene).map((r) => ({ n: r.n, beat: r.beat, digest: r.digest }));
    // Parity as the headless browser kept it; stale when the copy or the sources it ran are not the ones here now.
    const pf = path.join(DESIGN, `data/parity/${m.id}.json`);
    const parity = fs.existsSync(pf) ? mine(`data/parity/${m.id}.json`) : null;
    if (parity) hold(ajv, 'parity', parity, `data/parity/${m.id}.json`);
    const stale = !parity || parity.copy.digest !== sha256(copy) || revisions.some((r) => !parity.revisions.some((/** @type {any} */ p) => p.n === r.n && p.digest === r.digest));
    // Its fixtures, written from the kernel's own runs (scripts/fixtures.mjs); stale when the last revision isn't the one they ran on.
    const fxf = path.join(DESIGN, `data/fixtures/${m.id}.json`);
    const fx = fs.existsSync(fxf) ? mine(`data/fixtures/${m.id}.json`) : null;
    if (fx) hold(ajv, 'fixtures', fx, `data/fixtures/${m.id}.json`);
    const fixturesStale = !fx || fx.revision.digest !== revisions.at(-1)?.digest;
    const examples = m.examples.map((/** @type {any} */ ex) => ({ ...ex, ...(ex.deck ? { data: deckOf(ex.deck) } : {}), ...(ex.actions?.[0]?.method === 'new' ? { timeline: timelineOf(ex.actions[0].with.timeline) } : {}) }));
    modules[m.id] = { ...m, address: `/designs/${m.copy}`, examples, code: copy, bytes: Buffer.byteLength(copy), digest: sha256(copy), members: readOf[m.file].members, reading: { nodes: readOf[m.file].nodes, plain: readOf[m.file].plain, model: readOf[m.file].model, found: readOf[m.file].found }, authored: authoredOf(scenes[m.scene], readOf[m.file], mechanics), revisions, parity, stale, fixtures: fx?.fixtures ?? [], fixturesStale };
  }
  // The other files the scenes show in colour: those the converted ones import.
  /** @type {Record<string, any>} */
  const code = {};
  for (const m of Object.values(modules)) for (const f of m.imports) { const p = `coding-agent/data/code/live-circuit/${f}`; code[f] = { text: text(p), digest: sha256(text(p)), members: readOf[f]?.members ?? [] }; }

  // The one shell, as the parity design keeps it, with the coding agent's place, in the rail's order.
  const nav = read(surface.shell.from);
  const placesById = new Map([...nav.places, ...surface.shell.added].map((/** @type {any} */ p) => [p.id, p]));
  const places = surface.shell.rail.map((/** @type {string} */ id) => { const p = placesById.get(id); if (!p) throw new Error(`rail names ${id}, which the shell has no place for`); return p; });
  const shell = { places, bar: nav.bar, dock: nav.dock, rail: nav.rail, trail: nav.trail };

  // Circuit maintenance's drawing data, with its kernels taken from data/kernels.json (the frontend kernel among them and every host
  // provider profiled onto it, as scripts/kernels.mjs writes it), and the operators an expression may use: the kernels', the coding agent's
  // declared ones and this design's.
  const cm = cmDrawing();
  const hostsCode = text('frontend-kernel/js/hosts.js'), kernelCode = text('frontend-kernel/js/kernel.js');
  cm.kernels = { kernels: kernels.kernels, profiles: kernels.profiles };
  const profiles = Object.fromEntries(kernel.hosts.map((/** @type {any} */ h) => [h.id, kernels.profiles[h.id]]));
  const known = new Set(cm.kernel.sej.operators.map((/** @type {any} */ o) => o.op));
  cm.kernel = { sej: { operators: [...cm.kernel.sej.operators, ...[...Object.keys(CODING), ...Object.keys(MINE)].filter((op) => !known.has(op)).map((op) => ({ op, declared: true }))] } };
  const contracts = Object.fromEntries(kernel.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));

  // Code in colour: the app's language profiles, where the coding agent design and the app keep them (rule 6).
  const L = read('coding-agent/data/languages.json'), app = JSON.parse(fs.readFileSync(path.join(ROOT, L.app.path), 'utf8')).languages;
  const languages = { json: L.languages.json, javascript: L.languages.javascript, gherkin: app.gherkin, xml: app.xml };

  return {
    surface, look, uses: uses.uses, needs: needs.needs, scenes, modules, code, shell, cm, languages, mechanics,
    // Each file the reading read: how many nodes, how many read plainly, how many left to the model, and how many of each mechanic and effect.
    read: Object.fromEntries(Object.entries(readOf).map(([f, r]) => [f, { nodes: r.nodes, plain: r.plain, model: r.model.length, found: r.found.reduce((/** @type {Record<string, number>} */ a, /** @type {any} */ x) => ({ ...a, [x.of]: (a[x.of] ?? 0) + 1 }), {}) }])),
    inventory: { ...inventory, files: all },
    kernel: { ...kernel, profiles, contracts, digests: { kernel: sha256(kernelCode), hosts: sha256(hostsCode) } },
  };
}

// @ts-check
/**
 * The frontend kernel design's data, put together on every request and held to its contracts: its words, look, use cases, needs, kernel,
 * the owner's listing of the console's files, each converted file's module and scene, and the parity a headless browser kept. Every
 * JavaScript file of the copy is read by rule (data/mechanics.json, js/mechanics.js): its mechanics and effects detected in its syntax
 * tree. A converted file's SEJ is written by rule (js/writer.js, put together by scripts/compose.mjs): each beat's SEJ edits are computed
 * from the writer and land in the bundled scene, and every form an edit holds is credited as the writer traced it: to the rule that wrote
 * it (and the line it read), the node kind read plainly, or the model (the names it gave, the failures it declared). What it reads from elsewhere is read where it is kept, never copied: the one shell (the parity design's
 * navigation), the coding agent's copy of the console's files, circuit maintenance's engine data (the
 * kernels, the layout, the SEJ derivation, the strip's words), the app's language profiles, and the kept circuits and run the examples
 * are composed from.
 *
 *   import { bundle } from './bundle.mjs'      bundle() → the data the pages read (bundle.json); throws on the first contract that fails
 */
import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { cmDrawing } from '../../coding-agent/scripts/programs.mjs';
import { detect } from '../js/mechanics.js';
import { OPERATORS as CODING } from '../../coding-agent/js/operators.js';
import { OPERATORS as MINE } from '../js/operators.js';
import { catalogueOf } from './catalogue.mjs';
import { bindMeanings } from './meaning.mjs';
import { inspectionsOf } from './inspection.mjs';
import { decompositionsOf } from './decomposition.mjs';
import { DESIGN, DESIGNS, read, mine, moduleOf, sejOf, writtenOf, revisionsOf, againOf, deckOf, timelineOf } from './compose.mjs';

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
/** The parts of a source an SEJ edit lands, as the writer's trace names where each form landed: a step, named:<id>, outcome:<id>. @param {any} e */
function partsOf(e) {
  const c = e.create;
  if (c) return ['given', ...c.steps.map((/** @type {any} */ s) => s.name), ...(c.named ?? []).map((/** @type {any} */ x) => `named:${x.id}`), ...c.outcomes.map((/** @type {any} */ o) => `outcome:${o.id}`)];
  if (e.step) return [e.step.name];
  if (e.named) return [`named:${e.named.id}`];
  if (e.outcome) return [`outcome:${e.outcome.id}`];
  if (e.change) { const [, list, name] = e.change.split('/').map((x) => x.replace(/~1/g, '/').replace(/~0/g, '~')); return [list === 'steps' ? name : list === 'named' ? `named:${name}` : `outcome:${name}`]; }
  return [];
}
/**
 * Who wrote each form of each SEJ edit a scene makes, as the writer traced it: every form in the parts the edit lands, once each, credited
 * to its rule (with the revision and the line), the plain read, or the model. A mend's change holds the forms the revised rules wrote there.
 * The model's names are the outcome names it gave in the parts the edit lands; spec is whether the edit carries the spec's sentences.
 * @param {any} scene @param {Record<string, any[]>} sej @param {any} m the module
 */
function authoredOf(scene, sej, m) {
  /** @type {Record<string, any[]>} */
  const out = {};
  let n = scene.rules;
  const named = new Set([...Object.values(m.model.names), ...m.model.failures.map((/** @type {any} */ x) => x.id)]);
  for (const c of scene.chapters) for (const b of c.beats) {
    if (!sej[b.id]?.length) continue;
    const before = n;
    if (b.mend) n = b.mend.n;
    out[b.id] = sej[b.id].map((e) => {
      const parts = new Set(partsOf(e)), trace = writtenOf(m.id, e.change ? n : before).trace[e.source] ?? [];
      const seen = new Set();
      const forms = trace.filter((/** @type {any} */ x) => parts.has(x.at) && (!e.change || x.n === n || x.by === 'model')).filter((/** @type {any} */ x) => { const k = `${x.at}|${x.form}|${x.by}|${x.rule}|${x.line}`; if (seen.has(k)) return false; seen.add(k); return true; });
      const names = [...parts].filter((p) => p.startsWith('outcome:') && named.has(p.slice(8))).map((p) => p.slice(8));
      return { source: e.source, names, spec: !!e.feature, forms };
    });
  }
  return out;
}

/** What was taken from sfx-platform, kept as it is kept there from its root, so every document's $schema names the schema beside it. */
const TAKEN = path.join(DESIGN, 'data/sej-files');
/**
 * The schema sfx-platform holds its SEJ documents to (.sej.schema.json, generated there from the shared source, writing and manifest
 * contracts), as taken: the whole document by its root, and one source by #/$defs/source, as sfx-platform's validator selects them.
 */
export function sejSchema() {
  const text = fs.readFileSync(path.join(TAKEN, '.sej.schema.json'), 'utf8').replace(/\r\n/g, '\n');
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addSchema(JSON.parse(text), 'sej');
  return { path: path.join(TAKEN, '.sej.schema.json'), digest: sha256(text), document: /** @type {any} */ (ajv.getSchema('sej')), source: /** @type {any} */ (ajv.getSchema('sej#/$defs/source')) };
}

/**
 * The SEJ files sfx-platform's conversion wrote, as taken (data/sej-files.json), each loaded as the page boots one: held to the schema its
 * $schema names (sfx-platform's, taken beside it), every digest it carries worked out again from what it holds (the boundary and each
 * source against their pins, the writing parity ran and held, the original it retired, what the person approved), each finding kept with
 * the source and place it is at. Keyed by its path without .sej.json.
 * @param {any} ajv @param {any} inventory @param {Set<string>} opened the documents a scene opens
 */
function loadedOf(ajv, inventory, opened) {
  const taken = mine('data/sej-files.json');
  hold(ajv, 'sej-files', taken, 'data/sej-files.json');
  const ids = new Map(inventory.folders.flatMap((/** @type {any} */ f) => f.files.map((/** @type {any[]} */ [n]) => [(f.path ? f.path + '/' : '') + n, `${f.id}/${n}`])));
  const schema = sejSchema();
  const base = path.join(TAKEN, taken.from.path);
  /** @param {string} d @returns {string[]} */
  const walk = (d) => fs.readdirSync(path.join(base, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d ? `${d}/${e.name}` : e.name) : [d ? `${d}/${e.name}` : e.name]));
  /** @type {Record<string, any>} */
  const out = {};
  for (const p of walk('').filter((x) => x.endsWith('.sej.json')).sort()) {
    // The seal is the page's: the document's text, its line ends made one, as the boot reads it.
    const text = fs.readFileSync(path.join(base, p), 'utf8').replace(/\r\n/g, '\n'), doc = JSON.parse(text);
    const id = p.slice(0, -'.sej.json'.length), W = doc.written, file = ids.get(doc.file);
    if (doc.file !== `${id}.js`) throw new Error(`data/sej-files/${p} stands for ${doc.file}`);
    if (!file) throw new Error(`data/sej-files/${p}: the listing has no ${doc.file}`);
    const code = fs.readFileSync(path.join(base, doc.parity.copy.path), 'utf8');
    const boundary = sha256(canonical(W)), pins = doc.manifest.sources.filter((/** @type {any} */ x) => x.module === W.module);
    const pinOf = (/** @type {string} */ s) => pins.find((/** @type {any} */ x) => x.id === s);
    const ran = doc.parity.revisions.find((/** @type {any} */ r) => r.n === W.revision.n && r.digest === W.revision.digest);
    const A = doc.boundary.approval;
    // Held as sfx-platform's validator holds it: the schema it names must be the one taken, and the whole document must hold it. A finding
    // keeps the source it is in (or the member of the document) and its place; the if-then wrappers that only point at one are left out.
    const named = path.resolve(path.dirname(path.join(base, p)), doc.$schema ?? '') === schema.path;
    const errors = schema.document(doc) ? [] : /** @type {any[]} */ (schema.document.errors).filter((e, _, all) => e.keyword !== 'if' || all.every((x) => x.keyword === 'if'));
    const findings = [
      ...(named ? [] : [{ source: '$schema', at: '/$schema', says: `names ${doc.$schema ?? 'no schema'}, not the schema taken beside it` }]),
      ...errors.map((e) => { const [, member, src] = e.instancePath.split('/'); return { source: member === 'sources' && src ? src : member || 'document', at: e.instancePath, says: e.message ?? '' }; }),
    ];
    const loads = [
      { id: 'seal', holds: true, value: sha256(text) },
      { id: 'boundary', holds: pins.length === W.sources.length && pins.every((/** @type {any} */ x) => x.boundary === boundary), value: boundary },
      { id: 'sources', holds: W.sources.every((/** @type {string} */ s) => doc.sources[s]?.id === s && sha256(canonical(doc.sources[s])) === pinOf(s)?.digest), value: W.sources.length },
      { id: 'parity', holds: !!ran?.holds && pins.every((/** @type {any} */ x) => x.parity === W.revision.digest), value: W.revision.digest },
      { id: 'original', holds: sha256(code) === doc.parity.copy.digest && pins.every((/** @type {any} */ x) => x.original === doc.parity.copy.digest), value: doc.parity.copy.digest },
      { id: 'approved', holds: A.original === doc.parity.copy.digest && A.writing === W.revision.digest && A.boundary === boundary, value: A.writing },
      { id: 'contract', holds: !findings.length, value: schema.digest },
    ];
    const E = doc.evidence ?? {};
    // Every document is checked as it loads; one a scene opens comes whole, and the rest as what Files and the review draw of them, so the
    // bundle grows by a few hundred bytes for each file converted, never by the size of what was written.
    const summary = { id, path: p, file, bytes: Buffer.byteLength(text), kind: W.original.kind, module: W.module, revision: W.revision, order: W.sources, loads, findings, counts: { fixtures: (E.fixtures ?? []).length, examples: (E.examples ?? []).length } };
    out[id] = !opened.has(id) ? { ...summary, summary: true } : {
      ...summary, retired: doc.parity.copy.path, ports: W.app.ports, original: W.original, callers: doc.boundary.callers, checks: doc.boundary.checks, pins, parity: doc.parity,
      sources: doc.sources, trace: E.trace ?? {}, examples: E.examples ?? [], fixtures: E.fixtures ?? [], retained: E.retained ?? [], writer: E.writer ?? null,
      holes: E.holes ?? [], proof: doc.proof, code, digest: sha256(code),
      // Each source's pins beside what is worked out again from what the document holds, and what the person approved beside what it holds,
      // so each check stands on the source's circuit as a tie with both its ends (data/ties.json).
      checked: Object.fromEntries(W.sources.map((/** @type {string} */ s) => { const p = pinOf(s); return [s, { pin: { pinned: p?.digest ?? null, computed: sha256(canonical(doc.sources[s])) }, boundary: { pinned: p?.boundary ?? null, computed: boundary }, written: { now: W.revision.digest, ran: p?.parity ?? null }, original: { pinned: p?.original ?? null, computed: sha256(code) } }]; })),
      approval: { approved: { original: A.original, writing: A.writing, boundary: A.boundary }, holds: { original: sha256(code), writing: W.revision.digest, boundary } },
    };
  }
  return out;
}

/** A member of a document, by its path. @param {any} v @param {string} p */
const memberOf = (v, p) => p.split('.').reduce((x, k) => x?.[k], v);
/**
 * The projects the IDE opens (data/projects/<id>), each held to its contract: its files' text (its own, or a sibling design's), each operation
 * with the effect, authority and contract of the provider it names read where a sibling keeps them, the kernel each provider runs on, and the
 * values its fixtures name, a deck among them composed as the modules' examples are.
 * @param {any} ajv @param {any} kernels
 */
function projectsOf(ajv, kernels) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const id of fs.readdirSync(path.join(DESIGN, 'data/projects')).sort()) {
    const at = `data/projects/${id}`, P = mine(`${at}/project.json`);
    hold(ajv, 'project', P, `${at}/project.json`);
    if (P.id !== id) throw new Error(`${at} holds ${P.id}`);
    const texts = Object.fromEntries(P.files.map((/** @type {string} */ f) => [f, text(P.from ? `${P.from}/${f}` : `frontend-kernel/${at}/${f}`).replace(/\r\n/g, '\n')]));
    const operations = P.operations.map((/** @type {any} */ o) => {
      if (!o.from) return o;
      const doc = read(o.from.file), e = memberOf(doc, o.from.at), given = Object.fromEntries(doc.given.map((/** @type {any} */ g) => [g.name, { type: g.type, description: g.about }]));
      if (e.reuse !== o.provider) throw new Error(`${at}: ${o.from.file} reads ${e.reuse}, and the operation is bound to ${o.provider}`);
      return { ...o, effect: e.effect, authority: e.authority, request: { type: 'object', additionalProperties: false, required: Object.keys(e.passes), properties: Object.fromEntries(Object.entries(e.passes).map(([k, g]) => [k, given[/** @type {string} */ (g)]])) }, answer: e.returns };
    });
    const examples = Object.fromEntries(Object.entries(P.examples).map(([k, v]) => { const x = /** @type {any} */ (v); if (!x?.$deck) return [k, v]; const d = deckOf(x.$deck); return [k, x.body ? { ...d, detail: { ...d.detail, body: memberOf(d.detail.body, x.body) } } : d]; }));
    const names = P.named ? mine(`data/modules/${P.named}.json`).model.names : {};
    out[id] = { ...P, names, texts, operations, examples, contracts: Object.fromEntries(operations.map((/** @type {any} */ o) => [o.provider, { request: o.request, answer: o.answer }])), kernels: { kernels: kernels.kernels, profiles: { ...kernels.profiles, ...Object.fromEntries(operations.map((/** @type {any} */ o) => [o.provider, { kernel: o.kernel }])) } } };
  }
  return out;
}

export function bundle() {
  const ajv = validator();
  const surface = mine('data/surface.json'), ties = mine('data/ties.json'), look = mine('data/look.json'), uses = mine('data/uses.json'), needs = mine('data/needs.json'), kernel = mine('data/kernel.json'), inventory = mine('data/inventory.json'), kernels = mine('data/kernels.json'), mechanics = mine('data/mechanics.json'), ide = mine('data/ide.json'), inspect = mine('data/inspect.json');
  hold(ajv, 'ide', ide, 'data/ide.json');
  hold(ajv, 'surface', surface, 'data/surface.json');
  hold(ajv, 'look', look, 'data/look.json');
  hold(ajv, 'ties', ties, 'data/ties.json');
  hold(ajv, 'uses', uses, 'data/uses.json');
  hold(ajv, 'needs', needs, 'data/needs.json');
  hold(ajv, 'kernel', kernel, 'data/kernel.json');
  hold(ajv, 'inventory', inventory, 'data/inventory.json');
  hold(ajv, 'kernels', kernels, 'data/kernels.json');
  hold(ajv, 'mechanics', mechanics, 'data/mechanics.json');
  hold(ajv, 'inspect', inspect, 'data/inspect.json');
  const coherence = mine('data/coherence.json');
  hold(ajv, 'coherence', coherence, 'data/coherence.json');
  const reader = mine('data/reader.json');
  hold(ajv, 'reader', reader, 'data/reader.json');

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
  /** @type {Record<string, Record<string, any[]>>} */ const sejs = {};
  for (const f of dir('data/scenes')) {
    const x = mine('data/scenes/' + f);
    hold(ajv, 'scene', x, 'data/scenes/' + f);
    // Each beat's SEJ edits, computed from the writer, land in the scene the pages play. A scene that loads converted files writes none:
    // what it shows is the documents as they are kept.
    const sej = (sejs[x.id] = x.loads || x.reviews || x.project || x.inspects ? {} : sejOf(x.id));
    for (const c of x.chapters) for (const b of c.beats) if (sej[b.id]?.length) b.sej = sej[b.id];
    scenes[x.id] = x;
  }
  const readOf = readings(mechanics);
  for (const f of dir('data/modules')) {
    hold(ajv, 'module', mine('data/modules/' + f), 'data/modules/' + f);
    const m = moduleOf(f.replace(/\.json$/, ''));
    if (!scenes[m.scene]) throw new Error(`${m.id}: no scene ${m.scene}`);
    // What the writer wrote is held to the module contract's own definitions: the app the kernel runs, the shape the bench calls.
    for (const [part, doc] of /** @type {[string, any][]} */ ([['app', m.app], ['shape', m.original]])) {
      const v = ajv.getSchema(`https://www.sidefx.io/designs/frontend-kernel/module.draft.json#/$defs/${part}`);
      if (!v) throw new Error(`no definition ${part} in the module contract`);
      if (!v(doc)) throw new Error(`${m.id}: the writer's ${part} breaks the module contract: ${ajv.errorsText(v.errors, { separator: '; ' })}`);
    }
    const copy = text(m.copy);
    const revisions = revisionsOf(m.scene).map((r) => ({ n: r.n, beat: r.beat, digest: r.digest }));
    // Written again by a later revision of the rules than the scene ends at, as every converted file is when a rule changes.
    const a = againOf(m.id), again = a ? { n: a.n, digest: a.digest } : null;
    // Parity as the headless browser kept it; stale when the copy or the sources it ran are not the ones here now.
    const pf = path.join(DESIGN, `data/parity/${m.id}.json`);
    const parity = fs.existsSync(pf) ? mine(`data/parity/${m.id}.json`) : null;
    if (parity) hold(ajv, 'parity', parity, `data/parity/${m.id}.json`);
    const stale = !parity || parity.copy.digest !== sha256(copy) || revisions.some((r) => !parity.revisions.some((/** @type {any} */ p) => p.n === r.n && p.digest === r.digest)) || (!!again && !parity.revisions.some((/** @type {any} */ p) => p.again && p.n === again.n && p.digest === again.digest));
    // Its fixtures, written from the kernel's own runs (scripts/fixtures.mjs); stale when the last revision isn't the one they ran on.
    const fxf = path.join(DESIGN, `data/fixtures/${m.id}.json`);
    const fx = fs.existsSync(fxf) ? mine(`data/fixtures/${m.id}.json`) : null;
    if (fx) hold(ajv, 'fixtures', fx, `data/fixtures/${m.id}.json`);
    const fixturesStale = !fx || fx.revision.digest !== revisions.at(-1)?.digest;
    const examples = m.examples.map((/** @type {any} */ ex) => ({ ...ex, ...(ex.deck ? { data: deckOf(ex.deck) } : {}), ...(ex.actions?.[0]?.method === 'new' ? { timeline: timelineOf(ex.actions[0].with.timeline) } : {}) }));
    modules[m.id] = { ...m, address: `/designs/${m.copy}`, examples, code: copy, bytes: Buffer.byteLength(copy), digest: sha256(copy), members: readOf[m.file].members, reading: { nodes: readOf[m.file].nodes, plain: readOf[m.file].plain, model: readOf[m.file].model, found: readOf[m.file].found }, authored: authoredOf(scenes[m.scene], sejs[m.scene], m), holes: writtenOf(m.id, m.rules).holes, revisions, again, parity, stale, fixtures: fx?.fixtures ?? [], fixturesStale };
  }
  // The scenes in the use cases' order, then any other (a scene that loads converted files): the prototype opens the first.
  const order = [...uses.uses.map((/** @type {any} */ u) => u.scene).filter(Boolean), ...Object.keys(scenes)];
  for (const id of [...new Set(order)]) { const x = scenes[id]; delete scenes[id]; scenes[id] = x; }
  const sejFiles = loadedOf(ajv, inventory, new Set(Object.values(scenes).flatMap((x) => x.loads ?? [])));
  for (const x of Object.values(scenes)) for (const id of x.loads ?? []) if (!sejFiles[id]) throw new Error(`${x.id}: loads ${id}, which data/sej-files doesn't hold`);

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
  cm.look = { ...cm.look, layout: { ...cm.look.layout, middle: { ...cm.look.layout.middle, least: look.board.middle } } };
  const profiles = Object.fromEntries(kernel.hosts.map((/** @type {any} */ h) => [h.id, kernels.profiles[h.id]]));
  const known = new Set(cm.kernel.sej.operators.map((/** @type {any} */ o) => o.op));
  cm.kernel = { sej: { operators: [...cm.kernel.sej.operators, ...[...Object.keys(CODING), ...Object.keys(MINE)].filter((op) => !known.has(op)).map((op) => ({ op, declared: true }))] } };
  const contracts = Object.fromEntries(kernel.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));

  // Code in colour: the app's language profiles, where the coding agent design and the app keep them (rule 6).
  const L = read('coding-agent/data/languages.json'), app = JSON.parse(fs.readFileSync(path.join(ROOT, L.app.path), 'utf8')).languages;
  const languages = { json: L.languages.json, javascript: L.languages.javascript, gherkin: app.gherkin, xml: app.xml };

  // The read-by-rule review: what the catalogue must do for the need, put together from what the design holds (scripts/catalogue.mjs).
  const catalogue = catalogueOf(ajv, { mechanics, readOf, cm });
  for (const x of Object.values(scenes)) if (x.reviews && x.reviews !== catalogue.need) throw new Error(`${x.id}: reviews ${x.reviews}, and the catalogue's review is for ${catalogue.need}`);

  // The inspections of conversions (scripts/inspection.mjs): each original found in its own syntax tree, each case run through the kernel.
  const inspections = inspectionsOf(ajv, { hold, schema: sejSchema(), cm, options: mechanics.parser.options, constructs: inspect.constructs, reader });
  for (const x of Object.values(scenes)) if (x.inspects && !inspections[x.inspects]) throw new Error(`${x.id}: inspects ${x.inspects}, which data/inspections doesn't hold`);

  const meaning = mine('data/meaning.json');
  hold(ajv, 'meaning', meaning, 'data/meaning.json');
  bindMeanings(meaning, inspections, reader);
  const decompositions = decompositionsOf(ajv, { hold, inspections, reader });
  const projects = projectsOf(ajv, kernels);
  for (const x of Object.values(scenes)) if (x.project && projects[x.project]?.scene !== x.id) throw new Error(`${x.id}: opens the project ${x.project}, which ${projects[x.project] ? `is ${projects[x.project].scene}'s` : 'data/projects doesn\'t hold'}`);

  return {
    ide, projects, inspect, reader, inspections, meaning, decompositions, coherence,
    surface, look, ties: ties.rules, uses: uses.uses, catalogue, needs: needs.needs, scenes, modules, sejFiles, sejTaken: mine('data/sej-files.json').from, code, shell, cm, languages, mechanics,
    // Each file the reading read: how many nodes, how many read plainly, how many left to the model, and how many of each mechanic and effect.
    read: Object.fromEntries(Object.entries(readOf).map(([f, r]) => [f, { nodes: r.nodes, plain: r.plain, model: r.model.length, found: r.found.reduce((/** @type {Record<string, number>} */ a, /** @type {any} */ x) => ({ ...a, [x.of]: (a[x.of] ?? 0) + 1 }), {}) }])),
    inventory: { ...inventory, files: all },
    kernel: { ...kernel, profiles, contracts, digests: { kernel: sha256(kernelCode), hosts: sha256(hostsCode) } },
  };
}

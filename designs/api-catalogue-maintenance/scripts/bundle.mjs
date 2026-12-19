// @ts-check
/**
 * Everything the API catalogue maintenance screens read, as one document: the catalogue as sfx-api keeps it (data/catalogue.json, read by
 * scripts/read.mjs), each command's and operator's circuit, this design's kinds, checks, words, look, story and scenes, and the circuit
 * engine's own documents, read where the circuit maintenance design keeps them (kinds.json `engine`), so a command's circuit is drawn by the
 * one engine every circuit is drawn by. The engineering areas add theirs: data/engineering.json (the estate's and the identity database's
 * objects, the record, the declarations, the credential references and the releases, read by scripts/engineering-read.mjs), the few sources
 * the scenes open (data/sources, each with its digest), the infrastructure's OpenTofu files read where the repository keeps them
 * (kinds.json `areas.infrastructure.read`), the procedures a capability's step runs (from the circuit maintenance design's circuits), and the
 * number of capabilities its workbench maintains. The pictures the data names by asset id (an `art` anywhere in kinds.json or scale.json) are
 * resolved where the infographic layer retains them (kinds.json `art.catalogs`): D.art holds, for each one named and no other, its kind
 * (mark, emblem or artwork), its description and the URL of its file. Read as they are. The server answers bundle.json with it (a page carries no data of its own)
 * and scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
const { featureOfGherkin } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
/** The documents, each by the name the pages read it under. */
export const DOCUMENTS = ['catalogue', 'kinds', 'checks', 'surface', 'look', 'story', 'platform', 'scale', 'flow', 'active', 'runs', 'staged', 'publishing'];
/** @param {string} p */
export const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(path.join(DESIGN, dir)).filter((f) => f.endsWith('.json')).sort().map((f) => [f.slice(0, -5), readJson(`${dir}/${f}`)]));

/** @returns {any} */
export function bundle() {
  /** @type {any} */
  const D = {};
  for (const n of DOCUMENTS) D[n] = readJson(`data/${n}.json`);
  D.circuits = folder('data/circuits');
  D.scenes = folder('data/scenes');
  // The circuit engine's documents, by reference: the kinds of part a blueprint draws, its look and its words. Its checks are the estate's,
  // so none of its rules is read: a command is held by this design's own checks.
  const E = D.kinds.engine;
  /** @param {string} n */
  const engine = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, E.design, `data/${n}.json`), 'utf8'));
  const checks = engine('checks');
  D.engine = { kinds: engine('kinds'), look: engine('look'), surface: engine('surface'), models: { providers: engine('models').providers, roles: [] }, checks: { ...checks, rules: [] }, run: { root: null, short: '', ms: {}, executions: [] }, repairs: engine('repairs'), kernels: engine('kernels') };
  // The estate's capabilities a command may call, as that design reads them: its circuits and the estate's own tools (IDs only).
  const at = (/** @type {string} */ p) => path.join(ROOT, E.design, p);
  const tools = JSON.parse(fs.readFileSync(at(E.estate.tools), 'utf8')).tooling.map((/** @type {any} */ t) => t.id);
  const circuits = fs.readdirSync(at(E.estate.circuits)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  D.estate = [...new Set([...circuits, ...tools])].sort();
  // The operators the kernels evaluate (SEJ), as the circuit maintenance design reads them: what a declaration's SEJ is compiled against.
  D.operators = engine('kernel').sej.operators.map((/** @type {any} */ o) => o.op);
  // What the shared transformation strip reads (circuit maintenance's js/sej-strip.js): the operators an expression may use, where the SEJ in a declaration is and how a list's items are told apart, and what a declaration is composed with.
  D.engine.kernel = { sej: { operators: engine('kernel').sej.operators } };
  D.engine.sej = engine('sej');
  D.engine.authoring = engine('authoring');
  // The capabilities the backend must add, as that design lists them (each need that is one capability, by its ID).
  D.needed = JSON.parse(fs.readFileSync(at('data/needs.json'), 'utf8')).needs.filter((/** @type {any} */ n) => n.capability).map((/** @type {any} */ n) => n.capability);
  // The catalogue's consumers, each with its use cases and needs read where its own design keeps them; the capabilities their commands call
  // that no design lists yet join what the backend must add.
  D.consumers = consumersOf();
  D.needed = [...new Set([...D.needed, ...Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.capabilities.map((/** @type {any} */ x) => x.id))])];
  // The profiles code is drawn in, read where the design that drafts them keeps them (kinds.json `languages`): JSON, as the app's editor draws it.
  const langs = JSON.parse(fs.readFileSync(path.join(ROOT, D.kinds.languages.path), 'utf8')).languages;
  // And the app's own profiles where the app keeps them (kinds.json languages.app): Gherkin, as the app's editor draws a feature file.
  const app = D.kinds.languages.app ? JSON.parse(fs.readFileSync(path.join(ROOT, D.kinds.languages.app.path), 'utf8')).languages : {};
  D.languages = { ...Object.fromEntries((D.kinds.languages.app?.uses ?? []).map((/** @type {string} */ id) => [id, app[id]])), ...Object.fromEntries(D.kinds.languages.uses.map((/** @type {string} */ id) => [id, langs[id]])) };
  // Every feature spec the design keeps (data/features), read from its Gherkin: what a provider's own spec takes, for the findings.
  D.features = Object.fromEntries(fs.readdirSync(path.join(DESIGN, 'data/features')).filter((f) => f.endsWith('.feature')).map((f) => { const s = featureOfGherkin(fs.readFileSync(path.join(DESIGN, 'data/features', f), 'utf8')).spec; return [s.id, s]; }));
  engineering(D, at, circuits);
  readiness(D);
  D.art = artOf(D);
  // Each runtime kernel's language mark, for the circuit engine: every circuit stands its kernels over its providers, each with its mark.
  D.engine.art = Object.fromEntries(D.engine.kernels.kernels.map((/** @type {any} */ k) => [k.art, D.art[k.art]]).filter(([, a]) => a));
  return D;
}

/**
 * Prepublication verification (data/readiness.json): the consumer's scenes read where its design keeps them, in the order it names, each with
 * its acceptance (data/readiness/<scene>.json), the value of every record its expectations read (a pointer into a file the consumer's design
 * keeps, read there, never copied) and what took it (the file's capability, date and means); the consumer's needs, each with what meets it as its design names it; every SEJ source (data/sej); and the store and the publisher's runs read at the basis
 * (data/ready-store.json, data/ready-runs.json). @param {any} D
 */
function readiness(D) {
  const R = readJson('data/readiness.json'), O = R.objective, files = folder('data/readiness');
  const at = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(ROOT, O.design, p), 'utf8'));
  /** @type {Record<string, any>} */ const held = {};
  const file = (/** @type {string} */ f) => (held[f] ??= JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  const pointer = (/** @type {any} */ v, /** @type {string} */ p) => p.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((x, k) => x?.[k], v);
  R.objectives = O.order.filter((/** @type {string} */ id) => files[id]).map((/** @type {string} */ id) => {
    const o = files[id], s = at(`${O.scenes}/${id}.json`);
    return { ...o, title: s.title, chapters: s.chapters.map((/** @type {any} */ ch) => ({ id: ch.id, title: ch.title, beats: ch.beats.map((/** @type {any} */ b) => b.id) })), values: Object.fromEntries(Object.entries(o.records).map(([k, r]) => [k, pointer(file(/** @type {any} */ (r).file), /** @type {any} */ (r).pointer) ?? null])),
      // What took each record, as its file says: the capability, when, and by what.
      taken: Object.fromEntries(Object.entries(o.records).map(([k, r]) => { const f = file(/** @type {any} */ (r).file), x = f.repository && typeof f.repository === 'object' ? f.repository : f; return [k, { capability: x.capability ?? null, taken: x.taken ?? null, by: x.by ?? null }]; })) };
  });
  R.consumerNeeds = at(O.needs).needs;
  R.needs = Object.fromEntries(R.consumerNeeds.map((/** @type {any} */ n) => [n.id, n.by]));
  D.readiness = R;
  D.readySej = folder('data/sej');
  D.readyStore = readJson('data/ready-store.json');
  D.readyRuns = readJson('data/ready-runs.json');
}

/**
 * The catalogue's consumers (data/consumers), each as its file holds it with what its own design keeps, read by reference: its use cases (its
 * scenes in its story's order, each with its chapters and beats) and its needs (its needs.json, then each need it shares, read where the
 * shared needs are kept, with the beats the consumer's file says rely on it).
 * @returns {Record<string, any>}
 */
function consumersOf() {
  const dir = path.join(DESIGN, 'data/consumers');
  /** @type {Record<string, any>} */
  const out = {};
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort() : []) {
    const c = readJson(`data/consumers/${f}`);
    /** @param {string} p */
    const at = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, c.design.path, p), 'utf8'));
    const own = at(c.design.needs), shared = JSON.parse(fs.readFileSync(path.join(ROOT, c.design.shared), 'utf8')).needs;
    const cases = at(c.design.story).scenes.map((/** @type {string} */ id) => {
      const s = at(`${c.design.scenes}/${id}.json`);
      return { id, short: s.short, title: s.title, chapters: s.chapters.map((/** @type {any} */ ch) => ch.title), beats: s.chapters.flatMap((/** @type {any} */ ch) => ch.beats.map((/** @type {any} */ b) => b.id)) };
    });
    const needs = [
      ...own.needs.map((/** @type {any} */ n) => ({ id: n.id, word: n.word, what: n.what, where: n.where, via: n.via ?? null, shares: n.shares ?? null, seen: n.seen ?? [], shared: false })),
      ...own.shared.map((/** @type {string} */ id) => { const n = shared.find((/** @type {any} */ x) => x.id === id) ?? { word: id, what: '', kind: 'catalogue' }; return { id, word: n.word, what: n.what, where: n.kind, via: null, shares: null, seen: c.shared[id]?.seen ?? [], shared: true }; }),
    ];
    // Each declaration's SEJ is kept once, in its source (data/sej): read where the declaration names it.
    const declarations = (c.declarations ?? []).map((/** @type {any} */ d) => ({ ...d, source: readJson(d.declaration.sej.source) }));
    const makes = c.makes.map((/** @type {any} */ m) => (m.declaration?.sej?.source ? { ...m, source: readJson(m.declaration.sej.source) } : m));
    out[c.id] = { ...c, declarations, makes, cases, needs };
  }
  return out;
}

/** Every picture the data names (an `art` anywhere in kinds.json, scale.json or surface.json). @param {any} D @returns {Set<string>} */
export function artNamed(D) {
  /** @type {Set<string>} */
  const named = new Set();
  /** @param {any} v */
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'art' && typeof x === 'string') named.add(x); else walk(x); } };
  walk(D.kinds); walk(D.scale); walk(D.surface); walk(D.engine?.kernels?.kernels);
  return named;
}

/** Every picture the data names, resolved where the infographic layer retains it: { id: { kind, description, url } }. @param {any} D */
function artOf(D) {
  const A = D.kinds.art;
  const named = artNamed(D);
  // Each logo's product name and colour, from the mark sets: a light mark stands on a dark plate.
  /** @type {Record<string, { name: string, fill?: string }>} */
  const marks = {};
  const sets = path.join(ROOT, A.sets);
  for (const f of fs.readdirSync(sets).filter((x) => x.endsWith('.json'))) for (const m of JSON.parse(fs.readFileSync(path.join(sets, f), 'utf8')).marks ?? []) marks[`mark-${m.id}`] ??= { name: m.title, fill: m.fill };
  /** @param {string | undefined} hex */
  const light = (hex) => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? ''); if (!m) return false; const [r, g, b] = m.slice(1).map((x) => { const c = parseInt(x, 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45; };
  /** @type {Record<string, any>} */
  const out = {};
  for (const [kind, file] of Object.entries(A.catalogs)) {
    const assets = JSON.parse(fs.readFileSync(path.join(ROOT, /** @type {string} */ (file)), 'utf8')).assets;
    for (const id of named) if (assets[id] && !out[id]) out[id] = { kind, description: assets[id].description, sha256: assets[id].sha256, url: A.url.replace('{sha256}', assets[id].sha256), ...(kind === 'mark' ? { name: marks[id]?.name ?? id, plate: light(marks[id]?.fill) ? 'dark' : 'light' } : {}) };
  }
  return out;
}

/**
 * What the engineering areas draw: the SQL objects and the record (data/engineering.json, read by scripts/engineering-read.mjs), the
 * sources the scenes open whole (data/sources), the infrastructure's configuration files read where they are kept (kinds.json
 * areas.infrastructure.read), the procedure each capability's step runs (from the bindings of the circuits the circuit maintenance design
 * keeps), how many capabilities the estate declares (that design's catalogue-index.json), and where its workbench is served.
 * @param {any} D @param {(p: string) => string} at @param {string[]} circuits
 */
function engineering(D, at, circuits) {
  const A = D.kinds.areas;
  D.engineering = readJson('data/engineering.json');
  // Security: the vault and the classes of data (js/vault.js), with the classified capability's source where it is kept, and the repair recipes.
  D.security = readJson('data/security.json');
  D.security.classifiedSource = readJson(D.security.classified.source);
  D.sources = {};
  for (const db of fs.existsSync(path.join(DESIGN, 'data/sources')) ? fs.readdirSync(path.join(DESIGN, 'data/sources')) : []) {
    for (const f of fs.readdirSync(path.join(DESIGN, 'data/sources', db)).filter((x) => x.endsWith('.json'))) { const s = readJson(`data/sources/${db}/${f}`); D.sources[`${s.database}:${s.object}`] = s; }
  }
  const root = path.join(ROOT, A.infrastructure.read), match = new RegExp(A.infrastructure.match);
  const files = /** @type {string[]} */ (fs.readdirSync(root, { recursive: true })).map((f) => String(f).replace(/\\/g, '/')).filter((f) => match.test(f)).sort();
  D.infra = { root: A.infrastructure.read, files: files.map((f) => { const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'); return { path: f, text, digest: createHash('sha256').update(text, 'utf8').digest('hex') }; }) };
  /** @type {Record<string, [string, string][]>} */
  const runBy = {};
  for (const id of circuits) {
    const c = JSON.parse(fs.readFileSync(at(`${D.kinds.engine.estate.circuits}/${id}.json`), 'utf8'));
    for (const o of c.operations ?? []) for (const m of String(o.binding ?? '').matchAll(/EXEC(?:UTE)?\s+\[?([A-Za-z_]\w*)\]?\.\[?([A-Za-z_]\w*)\]?/gi)) (runBy[`${m[1]}.${m[2]}`] ??= []).push([c.id, o.name]);
  }
  D.runBy = runBy;
  D.declarations = JSON.parse(fs.readFileSync(at('data/catalogue-index.json'), 'utf8')).capabilities.length;
  D.workbench = `/${A.declarations.workbench}`;
}

// @ts-check
/**
 * The formal verification design's data, put together on every request and held to its contracts. Nothing a screen draws is typed:
 * every disposition is worked out by js/verify.js from what is read here, by reference, never copied.
 *
 *   - The capabilities under verification (data/subject.json), each read where it is kept: the pickup's availability as the coding agent
 *     declares it, the pickup hold this design declares as SEJ (data/sej) with its repairs as SEJ edits (data/edits), the estate's own
 *     governed formal verification as its declaration was taken (data/taken, read into SEJ by rule: js/reader.js over data/rules.json), and
 *     approve() as the foundry writes it from its Java source (the foundry's own bundle, its first and whole writings).
 *   - What the estate recorded of that declaration's delivery: each statement's UTF-16 digest worked out here from the declaration taken,
 *     beside the digest the estate's own read recorded, and the reader's authority.
 *   - The obligations, dispositions and claim rules, the providers' contracts and models, the evidence and the receipts (data/).
 *   - The screens' words, look, glyphs, use cases, scenes and needs, and the one shell as the parity design keeps it.
 *
 *   import { bundle } from './bundle.mjs'   bundle() → bundle.json; throws on the first contract a document breaks
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { cmDrawing } from '../../coding-agent/scripts/programs.mjs';
import { bundle as foundryBundle } from '../../sidefx-foundry/scripts/bundle.mjs';
import { readDeclaration } from '../js/reader.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DESIGNS = path.resolve(DESIGN, '..');
const ROOT = path.resolve(DESIGNS, '..');
/** @param {string} p a path under the designs folder */
export const read = (p) => JSON.parse(fs.readFileSync(path.join(DESIGNS, p), 'utf8'));
const mine = (/** @type {string} */ p) => read('formal-verification/' + p);
const dir = (/** @type {string} */ p) => fs.readdirSync(path.join(DESIGN, p)).filter((f) => f.endsWith('.json')).sort();
const ID = (/** @type {string} */ n) => `https://www.sidefx.io/designs/formal-verification/${n}.draft.json`;
const SEJ = 'https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json';

/** Every contract here, compiled with circuit maintenance's it references by $id. */
export function validator() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  for (const f of ['sej-source', 'sej-edit', 'feature-spec', 'panels', 'glyphs'].map((n) => `circuit-maintenance/contracts/${n}.draft.schema.json`)) if (fs.existsSync(path.join(DESIGNS, f))) ajv.addSchema(read(f));
  for (const f of dir('contracts')) ajv.addSchema(mine('contracts/' + f));
  return ajv;
}
/** @param {any} ajv @param {string} id @param {any} doc @param {string} where */
export function hold(ajv, id, doc, where) {
  const v = ajv.getSchema(id.startsWith('https:') ? id : ID(id));
  if (!v) throw new Error(`no contract ${id}`);
  if (!v(doc)) throw new Error(`${where} breaks ${id}: ${ajv.errorsText(v.errors, { separator: '; ' })}`);
}

/** SHA-256 of a text's UTF-16LE code units, as the estate's own read records a statement's digest. @param {string} text */
const utf16 = (text) => crypto.createHash('sha256').update(Buffer.from(text, 'utf16le')).digest('hex');

/**
 * A declaration taken from the estate, read into SEJ by rule, with what the delivery evidence recorded of it: each scenario's statement
 * digest worked out here beside the one the estate's read recorded, the reader's authority, and the one real invocation.
 * @param {any} cap
 */
function declarationOf(cap) {
  const R = cap.reads, taken = read(R.from), doc = taken.document, d = readDeclaration(doc, read(R.rules));
  const byContract = Object.fromEntries(doc.scenarios.filter((/** @type {any} */ s) => !s.variants).map((/** @type {any} */ s) => [s.outcomeContract, s.scenarioId]));
  const readingOf = Object.fromEntries(doc.scenarios.filter((/** @type {any} */ s) => !s.variants).map((/** @type {any} */ s) => [s.scenarioId, d.contracts[s.outcomeContract]?.properties?.reading?.const ?? null]));
  const ev = read(R.delivery).evidence, set = (/** @type {string} */ n) => ev.find((/** @type {any} */ x) => x.result_set === n);
  const bindings = set('invoked_bindings').rows;
  const rows = doc.scenarios.map((/** @type {any} */ s) => {
    const text = s.portBindings?.[0]?.configuration?.statement ?? '', seen = bindings.find((/** @type {any} */ b) => b.capability_id === cap.id && b.scenario_id === s.scenarioId) ?? null;
    const mine = { chars: text.length, digest: utf16(text) };
    return { scenario: s.scenarioId, declared: mine, observed: seen ? { chars: seen.statement_chars, digest: seen.statement_utf16_digest, operation: seen.execution_operation_pk, provider: seen.provider_id, dispatcher: seen.references_repair_dispatcher } : null, same: !!seen && seen.statement_chars === mine.chars && seen.statement_utf16_digest === mine.digest };
  });
  const others = bindings.filter((/** @type {any} */ b) => b.capability_id !== cap.id).map((/** @type {any} */ b) => ({ capability: b.capability_id, scenario: b.scenario_id }));
  const reader = set('reader_identity'), permission = set('reader_permission'), capture = set('capture'), caps = set('capabilities').rows.find((/** @type {any} */ c) => c.capability_id === cap.id);
  const own = bindings.filter((/** @type {any} */ b) => b.capability_id === cap.id);
  const authority = { reader: reader.name, type: reader.type_desc, dispatcher: permission.can_execute_repair_dispatcher, references: own.filter((/** @type {any} */ b) => b.references_repair_dispatcher).length, bindings: own.length, held: permission.can_execute_repair_dispatcher === 0 && own.every((/** @type {any} */ b) => b.references_repair_dispatcher === 0) };
  const faces = set('referenced_contract_faces').rows.map((/** @type {any} */ r) => r.contract_id), selected = set('selected_contracts').rows.map((/** @type {any} */ r) => r.declared_id);
  return {
    ...d, byContract, readingOf, from: taken.from, digest: taken.from.digest, meaning: doc.meaning,
    delivery: { rows, others, authority, captured: { at: capture.captured_utc, estate: capture.estate_model_pk, capability: caps }, faces, unreferenced: selected.filter((/** @type {string} */ x) => !faces.includes(x)) },
    invocation: { ...read(R.invocation).evidence, from: read(R.invocation).from },
  };
}

/** What the foundry wrote of approve(), at the writings a capability's states name: its sources, its runs on every case, and their parity. */
function foundryOf() {
  const F = foundryBundle(), keep = [F.roles.first, F.roles.whole];
  return {
    roles: F.roles, subject: { repo: F.subject.repo, method: F.subject.method, kernel: F.subject.kernel, language: F.subject.language },
    writings: Object.fromEntries(keep.map((w) => [w, { sources: F.writings[w].sources, root: F.writings[w].root, rules: F.writings[w].rules, forms: F.writings[w].forms, holes: F.writings[w].holes }])),
    runs: Object.fromEntries(keep.map((w) => [w, Object.fromEntries(Object.entries(F.runs[w]).map(([k, r]) => [k, { differences: /** @type {any} */ (r).differences, observed: /** @type {any} */ (r).observed, outcome: /** @type {any} */ (r).lit.outcome }]))])),
    parity: Object.fromEntries(keep.map((w) => [w, F.parity[w]])),
    cases: F.cases.cases.map((/** @type {any} */ k) => ({ id: k.id, from: k.from, original: k.original })),
    learned: F.rules.revisions.find((/** @type {any} */ r) => r.learned) ?? null,
    scope: { tests: F.measures.tests, fromTests: F.measures.testCases, generated: F.measures.generated },
    kernels: F.cm.kernels.profiles,
  };
}

export function bundle() {
  const ajv = validator();
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = mine(file); hold(ajv, name, x, file); return x; };
  const subject = doc('subject', 'data/subject.json'), obligations = doc('obligations', 'data/obligations.json'), dispositions = doc('dispositions', 'data/dispositions.json');
  const providers = doc('providers', 'data/providers.json'), receipts = doc('receipts', 'data/receipts.json');
  const evidence = Object.fromEntries(dir('data/evidence').map((f) => [f.replace(/\.json$/, ''), doc('evidence', `data/evidence/${f}`)]));

  // Every document a world is read from, by the path it is named under: a subject, a design's SEJ and its edits, the catalogue's comparison.
  /** @type {Record<string, any>} */ const docs = {};
  for (const c of subject.capabilities) {
    if (c.reads.kind === 'subject' || c.reads.kind === 'sej') docs[c.reads.from] = read(c.reads.from);
    if (c.reads.kind === 'sej') hold(ajv, SEJ, docs[c.reads.from], c.reads.from);
    for (const s of c.states) for (const e of s.edits ?? []) { docs[e] = read(e); hold(ajv, 'edits', docs[e], e); }
  }
  docs[evidence.kernels.compare.from] = read(evidence.kernels.compare.from);
  /** @type {Record<string, any>} */ const declarations = {};
  for (const c of subject.capabilities.filter((/** @type {any} */ x) => x.reads.kind === 'declaration')) {
    declarations[c.id] = declarationOf(c);
    for (const [id, s] of Object.entries(declarations[c.id].sources)) hold(ajv, SEJ, s, `${c.id}/${id}`);
  }
  const foundry = subject.capabilities.some((/** @type {any} */ c) => c.reads.kind === 'writing') ? foundryOf() : null;

  const cm = cmDrawing();
  // Code in colour: the app's language profiles, where the coding agent design and the app keep them (rule 6).
  const L = read('coding-agent/data/languages.json').languages, policy = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/learning-source.json'), 'utf8')).languages;
  const languages = { json: L.json, java: L.java ?? policy.java, sql: policy.sql, tsql: policy.sql };

  return { capabilities: subject.capabilities, obligations, dispositions, providers, receipts, evidence, docs, declarations, foundry, cm, languages, ...viewData(ajv) };
}

/** The screens' own data, once it is written: words, look, glyphs, use cases, scenes, needs and the shell. @param {any} ajv */
function viewData(ajv) {
  if (!fs.existsSync(path.join(DESIGN, 'data/surface.json'))) return {};
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = mine(file); hold(ajv, name, x, file); return x; };
  const surface = doc('surface', 'data/surface.json'), look = doc('look', 'data/look.json'), uses = doc('uses', 'data/uses.json'), needs = doc('needs', 'data/needs.json'), acts = doc('acts', 'data/acts.json');
  doc('fit', 'data/fit.json');
  const glyphs = mine('data/glyphs.json');
  /** @type {Record<string, any>} */ const scenes = {};
  for (const f of dir('data/scenes')) { const x = mine(`data/scenes/${f}`); hold(ajv, 'scene', x, `data/scenes/${f}`); scenes[x.id] = x; }
  // The one shell, as the parity design keeps it: its places with the ones sfx-platform added, in the rail's order.
  const nav = read(surface.shell.from);
  const byId = new Map([...nav.places, ...surface.shell.added].map((/** @type {any} */ p) => [p.id, p]));
  const places = surface.shell.rail.map((/** @type {string} */ id) => { const p = byId.get(id); if (!p) throw new Error(`rail names ${id}, which the shell has no place for`); return p; });
  return { surface, look, glyphs, acts: acts.acts, uses: uses.uses, needs: needs.needs, needsAbout: needs.about, scenes, shell: { places, bar: nav.bar, status: nav.status, session: nav.session, trail: nav.trail, dock: nav.dock, rail: nav.rail } };
}

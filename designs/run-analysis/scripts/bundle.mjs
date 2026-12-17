// @ts-check
/**
 * Everything the run analysis pages read, as one document: the fixture's seed and stories, the identity database's objects as its catalog
 * gave them, the proposed objects, the captured agent session, the words, the look, the commands, the grains and columns, the claim rules,
 * the needs, the SQL agent's recorded conversations and the contract its replies hold, the scenes and the review page; and, by reference, what circuit maintenance keeps (every circuit a fixture run walks, how run
 * 321bffd5 dispatched the calls a circuit doesn't name, and the words, kinds, layout and model providers its blueprint drawing reads). Read
 * as they are, never copied. The server answers bundle.json with it and scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import GL from '../data/glyphs.json' with { type: 'json' };

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** Circuit maintenance, the design this one reads its circuits and blueprint drawing from. */
export const CM = path.join(ROOT, 'designs/circuit-maintenance');
/** The documents, each by the name the pages read it under. */
export const DOCUMENTS = ['fixture', 'proposed', 'surface', 'look', 'commands', 'grains', 'claims', 'needs', 'story', 'recipes', 'sqlagent', 'forks'];
/** @param {string} p */
export const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @param {string} p */
const cmJson = (p) => JSON.parse(fs.readFileSync(path.join(CM, p), 'utf8'));

const { featureOfGherkin, featureOfSource } = await import(pathToFileURL(path.join(CM, 'js/feature.js')).href);
const { artOf } = await import(pathToFileURL(path.join(CM, 'scripts/bundle.mjs')).href);
/** @param {string} id */
const specOf = (id) => { const f = path.join(CM, `data/features/${id}.feature`); return fs.existsSync(f) ? featureOfGherkin(fs.readFileSync(f, 'utf8')).spec : null; };

/** @returns {any} */
export function bundle() {
  /** @type {any} */
  const D = {};
  for (const n of DOCUMENTS) if (fs.existsSync(path.join(DESIGN, `data/${n}.json`))) D[n] = readJson(`data/${n}.json`);
  D.objects = readJson('data/identity/objects.json');
  D.captured = readJson('data/captured/assess-dividend-safety.json');
  // The contracts the page itself holds data to: the SQL agent's reply (js/sqlagent.js).
  D.contracts = { 'sql-draft': readJson('contracts/sql-draft.draft.schema.json') };
  const dir = path.join(DESIGN, 'data/scenes');
  D.scenes = fs.existsSync(dir) ? Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => [f.slice(0, -5), readJson(`data/scenes/${f}`)])) : {};
  // The calls run 321bffd5 made from operations whose circuit names no callee: (capability, operation) → the capability it reached.
  const run = cmJson('data/run.json');
  const capOf = Object.fromEntries(run.executions.map((/** @type {any} */ e) => [e.key, e.capability]));
  D.dispatch = {};
  for (const e of run.executions) if (e.parent != null) D.dispatch[`${capOf[e.parent]}#${e.by}`] = e.capability;
  D.run321 = { id: run.id, executions: run.executions.length };
  // Every circuit circuit maintenance keeps: the ones the fixture's runs walk, and the rest of what New run can choose from.
  D.circuits = {};
  for (const f of fs.readdirSync(path.join(CM, 'data/circuits')).filter((f) => f.endsWith('.json')).sort()) D.circuits[f.slice(0, -5)] = cmJson(`data/circuits/${f}`);
  // A binding the fixture keeps only the start of is read whole where another design keeps the estate's own copy of it, and only when that copy
  // carries the same digest and begins with exactly what the fixture kept, so what is shown is never a guess.
  const whole = new Map();
  const estate = path.join(ROOT, 'designs/capability-maintenance/data/estate');
  if (fs.existsSync(estate)) for (const f of fs.readdirSync(estate).filter((x) => x.endsWith('.json'))) for (const o of JSON.parse(fs.readFileSync(path.join(estate, f), 'utf8')).authority?.operations ?? []) if (typeof o.config === 'string' && o.digest) whole.set(o.digest, o.config);
  for (const c of Object.values(D.circuits)) for (const o of c.operations ?? []) if (o.digest && whole.has(o.digest) && o.binding.endsWith('…') && whole.get(o.digest).startsWith(o.binding.slice(0, -1))) o.binding = whole.get(o.digest);
  D.catalogue = Object.values(D.circuits).map((/** @type {any} */ c) => ({ id: c.id, version: c.source?.authority?.version ?? null, name: c.name ?? c.id, drawn: true }));
  // What circuit maintenance's blueprint drawing reads (js/layout.js, js/draw.js), by reference.
  const cmLook = cmJson('data/look.json'), cmSurface = cmJson('data/surface.json');
  // The profiles code is drawn in, as circuit maintenance reads them (its kinds.json `languages`): JSON in colour, in every block that shows
  // it and every field that takes it.
  const cmKinds = cmJson('data/kinds.json'), langs = JSON.parse(fs.readFileSync(path.join(ROOT, cmKinds.languages.path), 'utf8')).languages;
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, cmKinds.languages.app.path), 'utf8')).languages;
  D.languages = Object.fromEntries([...cmKinds.languages.uses.map((/** @type {string} */ id) => [id, langs[id]]), ...cmKinds.languages.app.uses.map((/** @type {string} */ id) => [id, app[id]])]);
  // And what its shared SEJ strip reads (js/sej-strip.js): how expressions land on the circuit (data/sej.json), the operators an expression may
  // use (data/kernel.json) and the strip's words (data/surface.json panels.strip).
  D.cm = { kinds: cmKinds, surface: { circuit: cmSurface.circuit }, look: { layout: cmLook.layout, art: cmLook.art, camera: cmLook.camera }, models: cmJson('data/models.json'), sej: cmJson('data/sej.json'), kernel: { sej: { operators: cmJson('data/kernel.json').sej.operators } }, strip: cmSurface.panels.strip, feature: cmSurface.panels.feature, fixture: { ...D.surface.newrun.fixtureKernel, ...cmSurface.panels.fixture }, kernels: cmJson('data/kernels.json') };
  // The repair agent's dock (circuit maintenance's js/dock.js), by reference: its recipes, what is held and learned (data/repairs.json), its
  // words (surface agent.repair) and each spec rule's short name, from its checks.
  // Each runtime kernel's language mark, resolved as circuit maintenance resolves it: every circuit stands its kernels over its providers.
  D.cm.art = artOf({ kernels: D.cm.kernels });
  D.repairs = cmJson('data/repairs.json');
  D.cm.repair = cmSurface.agent.repair;
  D.cm.rules = Object.fromEntries(cmJson('data/checks.json').rules.filter((/** @type {any} */ r) => r.test?.spec).map((/** @type {any} */ r) => [r.test.spec, { short: r.short, glyph: cmKinds.kinds[r.kind]?.glyph ?? GL.wand }]));
  // A fixture run is resolved through a kernel as a real run is (data/kernels.json, by reference: the kernels the host keeps and each provider's
  // profile); the kernel words are circuit maintenance's panels.fixture where it keeps them, else this design's newrun.fixtureKernel.
  // Each capability's feature spec, where circuit maintenance keeps it (data/features): of every circuit the fixture's runs walk or a scene starts
  // from, and of every provider those specs name. A scene's starting source carries its own, brought in step with that source.
  const want = Object.keys(D.circuits).filter((k) => JSON.stringify(D.fixture).includes(`"${k}"`) || Object.values(D.scenes).some((/** @type {any} */ s) => s.sejWorld?.[k]));
  D.features = {};
  for (const k of [...want, ...want.flatMap((k) => specOf(k)?.providers.map((/** @type {any} */ p) => p.spec) ?? [])]) if (k && specOf(k)) D.features[k] = specOf(k);
  for (const s of Object.values(D.scenes)) for (const [k, src] of Object.entries(s.sejWorld ?? {})) if (D.features[k]) /** @type {any} */ (src).feature = featureOfSource(D.features[k], src);
  return D;
}

// @ts-check
/**
 * Everything the workbench reads, as one document: the kinds, checks, model roles, words, look, the kept run, every circuit, every scene,
 * the ontology review, the MCP catalogue, and the capability experience's vocabulary a UI/UX contract is composed in (read where that design keeps it), read as they are. The server answers bundle.json with it (a page carries no data of its own) and scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** The documents, each by the name the pages read it under. */
export const DOCUMENTS = ['repairs', 'kinds', 'checks', 'models', 'surface', 'look', 'run', 'story', 'experience', 'providers', 'authoring', 'declarations', 'kernel', 'needs', 'catalogue-index', 'kernels', 'sej', 'sweep', 'capability-scenarios'];
/** @param {string} p */
export const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(path.join(DESIGN, dir)).filter((f) => f.endsWith('.json')).sort().map((f) => [f.slice(0, -5), readJson(`${dir}/${f}`)]));

/**
 * @param {{ evidence?: any }} [opts] the kept run the UI/UX contract is previewed with (scripts/evidence.mjs), read once by the server and held in
 *   memory; without it the preview reads nothing and says why.
 * @returns {any}
 */
export function bundle(opts = {}) {
  /** @type {any} */
  const D = {};
  for (const n of DOCUMENTS) D[n] = readJson(`data/${n}.json`);
  D.circuits = folder('data/circuits');
  D.art = artOf(D);
  // The kernel schemas the raw editors check a member against, by file name (scripts/kernel-read.mjs keeps them).
  D.kernelSchemas = Object.fromEntries(fs.readdirSync(path.join(DESIGN, 'data/kernel')).filter((f) => f.endsWith('.schema.json')).sort().map((f) => [f, readJson(`data/kernel/${f}`)]));
  // The MCP catalogue as the estate declares it (data/mcp, read by scripts/mcp-read.mjs).
  D.mcp = readJson('data/mcp/catalogue.json');
  D.scenes = folder('data/scenes');
  // Each capability's whole scenario graph and the SEJ of its scenarios (data/graphs, read by scripts/graph.mjs), by its id.
  D.graphs = fs.existsSync(path.join(DESIGN, 'data/graphs')) ? folder('data/graphs') : {};
  // The steps of each graph's UI/UX contract, read where it is kept (its operation and what it says when done), to line them up against the graph.
  for (const g of Object.values(D.graphs)) if (g.experience && fs.existsSync(path.join(ROOT, g.experience.file))) g.aligns = JSON.parse(fs.readFileSync(path.join(ROOT, g.experience.file), 'utf8')).steps.map((/** @type {any} */ s) => ({ operation: s.operation, done: s.say?.done ?? null }));
  // Every capability's canonical feature spec, as its Gherkin (data/features, scripts/features-read.mjs), by its id.
  D.features = Object.fromEntries(fs.readdirSync(path.join(DESIGN, 'data/features')).filter((f) => f.endsWith('.feature')).sort().map((f) => [f.slice(0, -8), fs.readFileSync(path.join(DESIGN, 'data/features', f), 'utf8')]));
  // The authoring agent's simulated sessions (data/agent/sessions), each with the description the person gave, as it is kept beside them.
  // Trial runs of capabilities a person authors on the workbench (data/trials): the answers each step that calls out is simulated to give.
  D.trials = fs.existsSync(path.join(DESIGN, 'data/trials')) ? folder('data/trials') : {};
  D.sessions = fs.existsSync(path.join(DESIGN, 'data/agent/sessions')) ? Object.fromEntries(Object.entries(folder('data/agent/sessions')).map(([k, s]) => [k, { ...s, description: { ...s.description, text: fs.readFileSync(path.join(DESIGN, s.description.file), 'utf8') } }])) : {};
  // The capability experience's vocabulary, by reference: the components, beats, kinds of value, tones and derive rules a UI/UX contract is
  // composed in, as much of it as the composer draws. data/experience.json names where it is kept.
  const V = JSON.parse(fs.readFileSync(path.join(ROOT, D.experience.vocabulary), 'utf8'));
  D.vocab = { components: V.components, beats: V.beats, shows: V.shows, tones: V.tones, presents: V.presents, derive: V.derive, charts: V.charts, statuses: V.statuses, chart: V.stage.chart, words: V.words };
  // The kept UI/UX contracts whose panels a step, an end or a region can reuse, read where their design keeps them (data/experience.json preview reuse).
  D.reuse = (D.experience.preview?.reuse ?? []).map((/** @type {any} */ r) => ({ at: r.at, experience: JSON.parse(fs.readFileSync(path.join(ROOT, r.experience), 'utf8')) }));
  // The kept run the preview reads its figures from, as the server read it (never written to a file).
  // The profiles code is drawn in, read where the design that drafts them keeps them (kinds.json `languages`): JSON, in colour as the app's
  // editor draws it, in every block that shows it and every field that takes it.
  const langs = JSON.parse(fs.readFileSync(path.join(ROOT, D.kinds.languages.path), 'utf8')).languages;
  // A capability's feature spec is drawn as Gherkin, the app's own profile, read where the app keeps it.
  const app = D.kinds.languages.app ? JSON.parse(fs.readFileSync(path.join(ROOT, D.kinds.languages.app.path), 'utf8')).languages : {};
  D.languages = { ...Object.fromEntries((D.kinds.languages.app?.uses ?? []).map((/** @type {string} */ id) => [id, app[id]])), ...Object.fromEntries(D.kinds.languages.uses.map((/** @type {string} */ id) => [id, langs[id]])) };
  D.evidence = opts.evidence ?? { read: null, because: 'Read without a kept run: the server reads it when it starts (scripts/evidence.mjs).', values: {}, calls: [], kept: [] };
  // The ontology review (data/review), as much of it as the workbench draws: the review, its checks' words and domains, the history its trend
  // draws, the status vocabulary, the domains' sizes, and the two version families and two providers it read whole.
  const checks = readJson('data/review/checks.json'), cls = readJson('data/review/classification.json');
  const subjects = folder('data/review/subjects');
  D.review = {
    review: readJson('data/review/review.json'),
    checks: { rules: checks.rules.map((/** @type {any} */ r) => ({ id: r.id, title: r.title, short: r.short, level: r.level, severity: r.severity, about: r.about })), domains: checks.domains.map((/** @type {any} */ d) => ({ id: d.id, label: d.label })) },
    history: readJson('data/review/history.json'),
    vocabulary: readJson('data/review/vocabulary.json'),
    classification: { product: cls.product, unplaced: cls.unplaced, domains: cls.domains.map((/** @type {any} */ d) => ({ id: d.id, label: d.label, size: d.size })) },
    families: Object.fromEntries(Object.entries(subjects).filter(([k]) => k.startsWith('family-')).map(([, v]) => { const { byV, ...rest } = /** @type {any} */ (v); return [rest.id, rest]; })),
    providers: Object.fromEntries(Object.entries(subjects).filter(([k]) => k.startsWith('provider-')).map(([, v]) => [/** @type {any} */ (v).id, v])),
  };
  return D;
}

/**
 * Every picture the data names by asset id (an `art` anywhere in the kernels document), resolved where the infographic layer retains it:
 * { id: { kind, description, name, plate, url } }. A mark stands on a plate that sets it off (light behind a dark mark, dark behind a light
 * one), named by its product, as the API catalogue maintenance bundle resolves its own.
 * @param {any} D
 */
export function artOf(D) {
  const A = D.kernels.art;
  /** @type {Set<string>} */
  const named = new Set();
  /** @param {any} v */
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'art' && typeof x === 'string') named.add(x); else walk(x); } };
  walk(D.kernels.kernels);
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
    for (const id of named) if (assets[id] && !out[id]) out[id] = { kind, description: assets[id].description, sha256: assets[id].sha256, url: A.url.replace('{sha256}', assets[id].sha256), name: marks[id]?.name ?? id, plate: light(marks[id]?.fill) ? 'dark' : 'light' };
  }
  return out;
}

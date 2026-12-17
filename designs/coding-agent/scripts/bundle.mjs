// @ts-check
/**
 * Everything the coding agent's pages read, as one document: this design's words, look, keys, needs, story, conversations, subjects and
 * scenes, the languages its code is drawn in (data/languages.json: the app's own profiles read where src/policy/learning-source.json keeps
 * them, and the ones drafted here), the transformation's invariants (data/transform.json) and the reading profiles (data/profiles), each
 * repository (data/repos) with its files' text and its reading at every revision (js/reading.js readRepo), and the sources the conversations read by reference (data/sources.json), each where its design keeps it: the circuit maintenance
 * dividend session and its description, the beats of that design's agent scene (by ID only), Run Analysis's claim rules and blocked
 * invocation, and the needs circuit maintenance already records that this design shares. Read as they are, never copied. The server answers
 * bundle.json with it and scripts/check.mjs holds it.
 *
 *   import { bundle } from './bundle.mjs';   const D = bundle();
 *
 * A destination is its page beside this one (../<design>/<page>): the server answers each there, and so does the app where it is published.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { programsOf, cmDrawing } from './programs.mjs';
import { readRepo } from '../js/reading.js';
import { zipOf } from './repo-zip.mjs';
import { sourcesOf } from './sej-sources.mjs';
import GL from '../data/glyphs.json' with { type: 'json' };

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** The documents, each by the name the pages read it under. */
export const DOCUMENTS = ['surface', 'look', 'keys', 'needs', 'story', 'sources'];
/** @param {string} p */
export const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @param {string} text */
const digestOf = (text) => `sha256:${crypto.createHash('sha256').update(text, 'utf8').digest('hex')}`;
/** @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(path.join(DESIGN, dir)).filter((f) => f.endsWith('.json')).sort().map((f) => [f.slice(0, -5), readJson(`${dir}/${f}`)]));
/** @param {any} doc @param {string} p */
const at = (doc, p) => (!p ? doc : p.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => o?.[k], doc));

/** @returns {any} */
export function bundle() {
  /** @type {any} */
  const D = {};
  for (const n of DOCUMENTS) D[n] = readJson(`data/${n}.json`);
  D.conversations = folder('data/conversations');
  D.subjects = folder('data/subjects');
  D.scenes = fs.existsSync(path.join(DESIGN, 'data/scenes')) ? folder('data/scenes') : {};
  const declared = D.sources.sources;
  D.sources = {};
  for (const s of declared) {
    const file = path.join(ROOT, s.path), raw = fs.readFileSync(file, 'utf8');
    /** @type {any} */
    const src = { path: s.pointer ? `${s.path}#${s.pointer}` : s.path };
    if (s.text) src.doc = raw;
    else if (s.scene) { const sc = JSON.parse(raw); src.doc = null; src.scene = s.scene; src.beats = sc.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => b.id)); }
    else src.doc = at(JSON.parse(raw), s.pointer ?? '');
    if (s.opens) src.href = `../${s.opens.design}/${s.opens.page}`;
    D.sources[s.id] = src;
  }
  // The needs circuit maintenance already records, by ID, for the ones this design shares rather than writes again.
  const cmNeeds = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/data/needs.json'), 'utf8')).needs;
  // Each attached code file's program, made into its circuit and run by circuit maintenance's engine (scripts/programs.mjs), and what that
  // design's blueprint drawing reads to draw it.
  D.programs = programsOf(D.sources);
  D.cm = cmDrawing();
  // The kernels the host keeps and the profiles that designate them (circuit maintenance's data/kernels.json, read by reference): every fixture
  // run is resolved through one, as a real run is (js/program.js runsOf).
  { const K = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/data/kernels.json'), 'utf8')); D.kernels = { kernels: K.kernels, profiles: K.profiles }; }
  // Every capability the conversations write, as its SEJ source at each revision (circuit maintenance's sej-source contract): a line that
  // compares two revisions draws what changed with circuit maintenance's shared strip (js/sej-strip.js stripOfSources), never a diff of its own.
  const S = sourcesOf(D), div = D.sources.dividend.doc.build.expressions;
  D.sej = {
    programs: Object.fromEntries(Object.values(D.programs).map((/** @type {any} */ P) => [P.id, Object.fromEntries(P.revisions.map((/** @type {any} */ r) => [r.n, S.programSource(P.id, r.n, null)]))])),
    subject: Object.fromEntries(D.sources.pickup.doc.revisions.map((/** @type {any} */ r) => [r.n, S.subjectSource(r.n)])),
    dividend: div.map((/** @type {any} */ e, /** @type {number} */ i) => e.tries.map((/** @type {any} */ _t, /** @type {number} */ k) => S.dividendSource({ ...Object.fromEntries(div.slice(0, i).map((/** @type {any} */ x, /** @type {number} */ j) => [j, x.tries.length - 1])), [i]: k }))),
    dividendStart: S.dividendSource({}),
  };
  // The repair agent's dock (circuit maintenance's js/dock.js), read where that design keeps it: the recipes, what is held back and why, what
  // it learned and when a pattern is stable (data/repairs.json), its words (surface agent.repair), each spec check's short name and glyph
  // (data/checks.json, data/kinds.json), the catalogue entries its review read, and the kept spec of each provider these capabilities name
  // (data/features, only those named: about 30 KB of its 333).
  {
    const cm = (/** @type {string} */ p) => path.join(ROOT, 'designs/circuit-maintenance', p);
    const R = JSON.parse(fs.readFileSync(cm('data/repairs.json'), 'utf8')), checks = JSON.parse(fs.readFileSync(cm('data/checks.json'), 'utf8')).rules;
    const named = new Set([...Object.values(D.sej.programs).flatMap((/** @type {any} */ revs) => Object.values(revs)), ...Object.values(D.sej.subject), D.sej.dividendStart, ...D.sej.dividend.flat()].flatMap((/** @type {any} */ s) => (s.feature?.providers ?? []).map((/** @type {any} */ p) => p.spec)).filter(Boolean));
    D.repair = {
      recipes: R.recipes, held: R.held, learned: R.learned ?? [], stable: R.stable,
      words: JSON.parse(fs.readFileSync(cm('data/surface.json'), 'utf8')).agent.repair,
      rules: Object.fromEntries(checks.filter((/** @type {any} */ r) => r.test?.spec).map((/** @type {any} */ r) => [r.test.spec, { short: r.short, glyph: D.cm.kinds.kinds[r.kind]?.glyph ?? GL.wand }])),
      entries: JSON.parse(fs.readFileSync(cm('data/review/review.json'), 'utf8')).figures.entries,
      features: Object.fromEntries([...named].sort().filter((id) => fs.existsSync(cm(`data/features/${id}.feature`))).map((id) => [id, fs.readFileSync(cm(`data/features/${id}.feature`), 'utf8')])),
    };
  }
  // How code becomes circuits whatever its language, the profiles that read each language and framework, and each repository read by them.
  D.transform = readJson('data/transform.json');
  D.profiles = fs.existsSync(path.join(DESIGN, 'data/profiles')) ? folder('data/profiles') : {};
  D.repos = {};
  const ranTests = fs.existsSync(path.join(DESIGN, 'data/code-runs.json')) ? readJson('data/code-runs.json').repos ?? {} : {};
  if (fs.existsSync(path.join(DESIGN, 'data/repos'))) {
    for (const R of Object.values(folder('data/repos'))) {
      /** @type {Record<string, string>} */
      const files = {};
      const walk = (/** @type {string} */ dir) => { for (const e of fs.readdirSync(path.join(DESIGN, dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = `${dir}/${e.name}`; if (e.isDirectory()) walk(p); else files[p] = fs.readFileSync(path.join(DESIGN, p), 'utf8').replace(/\r\n/g, '\n'); } };
      walk(R.root);
      const programs = Object.fromEntries(R.programs.map((/** @type {string} */ id) => [id, D.programs[id]]));
      // The zip is made from the files, the same bytes every time, and never kept (the repository ignores zips): its size is measured as made.
      // A codebase whose members capabilities stand in for: its own tests, run on its code as it is and as replaced (scripts/code-run.mjs),
      // current while none of its files has changed.
      const ran = ranTests[R.id] ?? null;
      const tests = ran ? { ...ran, current: Object.entries(ran.files).every(([f, d]) => files[f] != null && digestOf(files[f]) === d) && Object.keys(files).every((f) => f in ran.files) } : null;
      D.repos[R.id] = { ...R, files, bytes: zipOf(R.root).length, tests, readings: Object.fromEntries(R.revisions.map((/** @type {any} */ r) => [r.n, readRepo(R, files, D.profiles, programs, r.n, D.transform)])) };
    }
  }
  // The languages code is drawn in: the app's own profiles, read where the app keeps them, then the ones this design drafts.
  const L = readJson('data/languages.json'), app = JSON.parse(fs.readFileSync(path.join(ROOT, L.app.path), 'utf8')).languages;
  D.languages = { ...Object.fromEntries(L.app.uses.map((/** @type {string} */ id) => [id, app[id]])), ...L.languages };
  D.needs = { ...D.needs, shared: Object.fromEntries(D.needs.shared.map((/** @type {string} */ id) => [id, cmNeeds.find((/** @type {any} */ n) => n.id === id) ?? null])) };
  return D;
}

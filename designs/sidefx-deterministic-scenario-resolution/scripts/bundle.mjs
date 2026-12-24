// @ts-check
/**
 * Deterministic scenario resolution's data, put together on every request and held to its contracts. Nothing a screen draws is typed:
 * every disposition is the resolver's run (js/resolve.js), over what is read here by reference, never copied.
 *
 *   - The drawing project (data/project.json): revision 1's circuits as sfx-platform's reader wrote them (data/taken, held to the bytes the
 *     project names), and each later revision as SEJ edits over one before it (data/edits).
 *   - What each action did on each case (data/evidence.json): revision 1's room, full and drag answers read from the research's
 *     qualification where it keeps them (qualification/results/summary.json, held to its digest), the rest the design's simulation.
 *   - The declarations in scope, in their six facets, each feature spec held to circuit maintenance's contract (data/obligations.json).
 *   - The assembly's members and the runs the assembly review recorded for it (data/assembly.json, assembly-review/observations.json held
 *     to its bytes and to the part of it the assembly reads).
 *   - The resolver, an SEJ source held to circuit maintenance's contract and named by its digest (data/sej, data/ruleset.json), and its
 *     fixtures, each put together from the inventory example and its change (data/fixtures.json).
 *   - What the agent infers for an action no declaration explains (data/inference.json): candidates, each an obligation in six facets,
 *     and the case that tells them apart, the design's simulation; tried by the rule, admitted only through the catalogue.
 *   - The experience contract, the first upstream contract (data/experience-contract.json, held to circuit maintenance's): the service the
 *     scenes are views of and, for each scene, the canonical feature its own .feature file holds, every beat's caption one of its scenarios.
 *   - The software the Build scene builds (data/build.json): a new SEJ project as data, its canonical features each a .feature file held
 *     to circuit maintenance's feature spec, and each step's SEJ edits after the scaffold held to its SEJ edit contract; a port's contract
 *     named by reference is the flow contract itself, read where it is kept.
 *   - The projects Build keeps beside its own (data/projects), the Prove scene's backend and frontend, each port implemented in every
 *     kernel's language, and what scripts/prove/prove.mjs proved of them on every kernel (data/prove/proof.json, held to its inputs' bytes).
 *   - The languages a circuit is written in (data/language.json): each profile under circuit maintenance's language profile, by digest.
 *   - The screens' words, look, glyphs, windows (each mode's arrangement, circuit maintenance's windows contract), use cases, scenes and
 *     needs, and the one shell as the parity design keeps it.
 *
 *   import { bundle } from './bundle.mjs'   bundle() → bundle.json; throws on the first contract a document breaks
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { cmDrawing } from '../../coding-agent/scripts/programs.mjs';
import { readExperience, stepCaptions } from '../../circuit-maintenance/scripts/experience.mjs';
import { sha256, canonical } from '../../circuit-maintenance/js/declaration.js';
import { featureOfGherkin } from '../../circuit-maintenance/js/feature.js';
import { applySejEdits, takesOf } from '../../circuit-maintenance/js/from-sej.js';
import { adapterOf, rulesAt } from '../../circuit-maintenance/js/adapter.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DESIGNS = path.resolve(DESIGN, '..');
const ROOT = path.resolve(DESIGNS, '..');
const NAME = path.basename(DESIGN);
/** @param {string} p a path under the designs folder */
export const read = (p) => JSON.parse(fs.readFileSync(path.join(DESIGNS, p), 'utf8'));
const mine = (/** @type {string} */ p) => read(`${NAME}/${p}`);
const dir = (/** @type {string} */ p) => fs.readdirSync(path.join(DESIGN, p)).filter((f) => f.endsWith('.json')).sort();
export const ID = (/** @type {string} */ n) => `https://www.sidefx.io/designs/${NAME}/${n}.draft.json`;
const CM = (/** @type {string} */ n) => `https://www.sidefx.io/designs/circuit-maintenance/${n}.draft.json`;
/** A file's own bytes, digested, as the documents that name it record them. @param {string} p a path under this design */
const bytesOf = (p) => `sha256:${crypto.createHash('sha256').update(fs.readFileSync(path.join(DESIGN, p))).digest('hex')}`;

/** Every contract here, compiled with circuit maintenance's it references by $id. */
export function validator() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  for (const n of ['sej-source', 'sej-edit', 'feature-spec', 'consumer-contract', 'experience-contract', 'panels', 'glyphs', 'windows', 'language-profile', 'adapter-profile', 'adapter-recipe']) { const f = `circuit-maintenance/contracts/${n}.draft.schema.json`; if (fs.existsSync(path.join(DESIGNS, f))) ajv.addSchema(read(f)); }
  for (const f of dir('contracts')) ajv.addSchema(mine(`contracts/${f}`));
  // Every contract a consumer of the experience names, one file each, by its id (contracts/flow/<id>.draft.schema.json).
  for (const f of dir('contracts/flow')) ajv.addSchema(mine(`contracts/flow/${f}`));
  return ajv;
}
/** @param {any} ajv @param {string} id @param {any} doc @param {string} where */
export function hold(ajv, id, doc, where) {
  const v = ajv.getSchema(id.startsWith('https:') ? id : ID(id));
  if (!v) throw new Error(`no contract ${id}`);
  if (!v(doc)) throw new Error(`${where} breaks ${id}: ${ajv.errorsText(v.errors, { separator: '; ' })}`);
}
/** A file named with the bytes it must have: read, and held to them. @param {string} p @param {string} bytes */
function pinned(p, bytes) {
  const got = bytesOf(p);
  if (got !== bytes) throw new Error(`${p} is ${got}, not the ${bytes} it is named with`);
  return mine(p);
}

/** The resolver's fixtures, each its facts and declarations put together from the example and its change. @param {any} F */
function fixturesOf(F) {
  const decl = (/** @type {any} */ x) => { const base = F.declarations.stock, d = F.declarations[x.as]; return { ...base, ...d, ...(x.change ?? {}) }; };
  return F.fixtures.map((/** @type {any} */ f) => ({ id: f.id, label: f.label, about: f.twin ? `${f.twin}` : f.label, expect: f.expect, ...(f.twin ? { twin: f.twin } : {}), given: { facts: { ...F.facts, ...f.facts }, declarations: f.declarations.map(decl), project: F.project } }));
}

export function bundle() {
  const ajv = validator();
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = mine(file); hold(ajv, name, x, file); return x; };
  const project = doc('project', 'data/project.json'), evidence = doc('evidence', 'data/evidence.json'), obligations = doc('obligations', 'data/obligations.json');
  const ruleset = doc('ruleset', 'data/ruleset.json'), F = doc('fixtures', 'data/fixtures.json'), dispositions = doc('dispositions', 'data/dispositions.json');
  const acts = doc('acts', 'data/acts.json'), wording = doc('wording', 'data/wording.json'), inference = doc('inference', 'data/inference.json');
  for (const x of inference.inferences) for (const c of x.candidates) {
    const o = obligations.obligations.find((/** @type {any} */ y) => y.id === c);
    if (!o) throw new Error(`data/inference.json infers ${c}, which no obligation declares`);
    if (!o.evidence.cases.some((/** @type {any} */ k) => k.case === x.tells)) throw new Error(`data/inference.json tells ${x.action}'s candidates apart on ${x.tells}, which ${c} declares no case for`);
  }
  // The first upstream contract: the service every scene is a view of, and each scene's own feature its captions speak for.
  const { experience, sources } = readExperience(DESIGN);
  hold(ajv, CM('experience-contract'), experience, 'data/experience-contract.json');
  const model = experience.consumers.find((/** @type {any} */ c) => c.id === inference.by);
  if (model?.kind !== 'model' || !model.produces.includes(inference.contract)) throw new Error(`${inference.by} must produce ${inference.contract}`);
  if (new Set(inference.inferences.map((/** @type {any} */ x) => x.action)).size !== inference.inferences.length) throw new Error('Expected one recommendation per action');
  for (const x of inference.inferences) if (!x.candidates.includes(x.default)) throw new Error(`${x.action}: the proposed default must be a candidate`);
  // The assembly's members, and the runs the assembly review kept for it, read where the review keeps them, by their bytes.
  const asm = doc('assembly', 'data/assembly.json'), traces = pinned(asm.runs.file, asm.runs.bytes).traces;
  hold(ajv, `${ID('assembly')}#/$defs/traces`, traces, asm.runs.file);
  const output = doc('run-output', 'data/run-output.json');
  // What the user sees after each step of a run, captured from the project's own code (scripts/screens.mjs) and held to its contract.
  const screens = doc('screens', 'data/screens.json');
  const digest = (/** @type {string} */ value) => 'sha256:' + crypto.createHash('sha256').update(value).digest('hex');
  for (const t of traces) {
    const matches = output.records.filter((/** @type {any} */ r) => r.run === t.test && r.revision === t.revision);
    const r = matches[0], root = t.visits.find((/** @type {any} */ v) => !v.parent);
    if (matches.length !== 1 || r.root !== root.id || r.circuit !== root.chip || r.outcome !== root.result ||
        r.trace !== digest(JSON.stringify(t))) throw Error(`No unique output for ${t.test} and its recorded visits`);
    if (digest(JSON.stringify(r.input)) !== r.inputDigest) throw Error(`Wrong input for ${t.test}`);
    if (r.file && (!t.visits.some((/** @type {any} */ v) => v.id === r.file.visit && v.digest === r.file.digest) ||
        digest(r.file.text) !== r.file.digest)) throw Error(`Wrong readback for ${t.test}`);
    if (r.reopened && (!r.file || !t.visits.some((/** @type {any} */ v) => v.id !== r.file.visit && v.digest === r.file.digest) ||
        JSON.stringify(r.ui.facts) !== JSON.stringify(r.reopened.facts)))
      throw Error(`The restored application does not match the verified file for ${t.test}`);
  }
  if (output.records.length !== traces.length) throw Error('Unmatched invocation output');
  const suite = asm.runs.suite;
  const cases = new Set(suite.cases.map((/** @type {any} */ c) => c.id));
  const entry = obligations.obligations.find((/** @type {any} */ d) => d.intent.scenario === output.records[0].circuit);
  if (!entry || cases.size !== suite.cases.length || cases.size !== entry.evidence.cases.length ||
      !entry.evidence.cases.every((/** @type {any} */ c) => cases.has(c.case)))
    throw Error('The integrated set must cover every fixture of its entry circuit exactly once');
  for (const c of suite.cases) {
    const r = output.records.find((/** @type {any} */ item) => item.run === c.id);
    const visits = traces.find((/** @type {any} */ t) => t.test === c.id)?.visits;
    if (!r || !visits || r.circuit !== entry.intent.scenario || !new RegExp(suite.request.pattern).test(r.input[suite.request.field]))
      throw Error(`Missing fixture input for ${c.id}`);
    if (r.file && (!cases.has(c.onMatch) || !cases.has(c.onDifference) || !r.payload ||
        !visits.some((/** @type {any} */ v) => v.via === suite.write && v.digest === digest(r.payload)) ||
        !visits.some((/** @type {any} */ v) => v.via === suite.read && v.id === r.file.visit) ||
        (r.payload === r.file.text ? c.onMatch : c.onDifference) !== c.id))
      throw Error(`Missing or inconsistent external response for ${c.id}`);
    if (!r.file && (c.onMatch || r.payload || visits.some((/** @type {any} */ v) => [suite.read, suite.write].includes(v.via))))
      throw Error(`Unexpected external effect for ${c.id}`);
  }
  for (const t of traces) if (!obligations.cases.some((/** @type {any} */ c) => c.id === t.test)) throw new Error(`${asm.runs.file} runs ${t.test}, which no case declares`);
  for (const m of asm.members) if (!obligations.obligations.some((/** @type {any} */ o) => o.id === m)) throw new Error(`data/assembly.json names ${m}, which no obligation declares`);
  /** @type {Record<string, any>} */ const taken = {}, edits = {};
  for (const r of project.revisions) {
    if (r.taken) { taken[r.taken.file] = pinned(r.taken.file, r.taken.bytes); hold(ajv, 'taken', taken[r.taken.file], r.taken.file); }
    if (r.edits) { edits[r.edits] = mine(r.edits); hold(ajv, CM('sej-edit'), edits[r.edits], r.edits); }
  }
  for (const o of obligations.obligations) hold(ajv, CM('feature-spec'), o.spec, `data/obligations.json ${o.id} spec`);
  for (const [k, d] of Object.entries(F.declarations)) if (/** @type {any} */ (d).spec) hold(ajv, CM('feature-spec'), /** @type {any} */ (d).spec, `data/fixtures.json ${k} spec`);
  const resolver = mine(ruleset.source);
  hold(ajv, CM('sej-source'), resolver, ruleset.source);
  // The qualification, read where the research keeps it, held to the digest the evidence names.
  const qualification = pinned(evidence.real.file, evidence.real.bytes);
  const fromRules = bytesOf(ruleset.from.file), fromTests = bytesOf(F.from.file);
  if (fromRules !== ruleset.from.bytes) throw new Error(`${ruleset.from.file} is ${fromRules}, not ${ruleset.from.bytes}`);
  if (fromTests !== F.from.bytes) throw new Error(`${F.from.file} is ${fromTests}, not ${F.from.bytes}`);
  // The original code the project holds from its commit, each file held to its bytes: a part's lines are shown from it beside its circuit.
  const code = Object.fromEntries(project.from.files.map((/** @type {any} */ x) => { const got = bytesOf(x.file); if (got !== x.bytes) throw new Error(`${x.file} is ${got}, not the ${x.bytes} it is named with`); return [x.path, fs.readFileSync(path.join(DESIGN, x.file), 'utf8')]; }));
  // The import already records each port's function range. A component may point
  // at a smaller interval within it, or at a checked excerpt from a host adapter.
  const review = doc('source-review', 'data/source-review.json');
  const base = project.revisions.find((/** @type {any} */ r) => r.id === review.revision)?.taken;
  if (!base || base.bytes !== review.sej) throw new Error('Source ranges must belong to the imported revision');
  const origins = /** @type {Record<string, any>} */ ({});
  for (const f of project.from.files) {
    const first = f.origin?.first ?? 1;
    origins[f.path] = { path: f.path, from: first, to: first + code[f.path].split('\n').length - 1 };
  }
  for (const m of taken[base.file].modules) {
    for (const binding of m.written.controller.bindings) {
      const file = project.from.files.find((/** @type {any} */ f) => f.path === binding.path);
      if (file && file.bytes !== binding.digest) throw new Error(`Different library bytes for ${binding.path}`);
    }
    for (const [name, port] of Object.entries(m.written.app.ports)) {
      const loc = m.written.controller.entries[name], file = origins[m.path];
      if (!file || loc.line < file.from || loc.end > file.to) throw new Error(`Original function missing for ${m.path} / ${name}`);
      origins[/** @type {any} */ (port).source] = { path: m.path, from: loc.line, to: loc.end };
    }
  }
  for (const [scenario, parts] of Object.entries(review.parts)) for (const [part, spans] of Object.entries(parts)) {
    for (const a of spans) {
      const w = origins[a.source];
      if (!w || a.line < w.from || a.end > w.to || a.line > a.end) throw new Error(`${scenario} ${part}: outside ${a.source}`);
    }
  }

  // The drawing every circuit is drawn with: circuit maintenance's, with the page kernel among its kernels (the frontend kernel's).
  const K = read('frontend-kernel/data/kernels.json'), cm = { ...cmDrawing(), kernels: { kernels: K.kernels, profiles: K.profiles } };
  // Code in colour: the app's language profiles, where the coding agent design and the app keep them (rule 6).
  const L = read('coding-agent/data/languages.json').languages, policy = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/learning-source.json'), 'utf8')).languages;
  const languages = { json: L.json, javascript: L.javascript, typescript: L.typescript, gherkin: policy.gherkin, java: policy.java, python: L.python, csharp: L.csharp, sql: policy.sql };
  for (const x of project.from.files) if (!languages[x.language]) throw new Error(`${x.path} is painted as ${x.language}, which no language profile is`);

  const build = buildOf(ajv), language = languageOf(ajv, languages), { projects } = projectsOf(ajv, languages), prove = proveOf(ajv);
  const views = viewData(ajv);
  const scenes = Object.values(views.scenes ?? {});
  const captions = stepCaptions(experience, scenes, obligations.obligations);
  for (const scene of scenes) for (const chapter of scene.chapters) for (const beat of chapter.beats) {
    Object.assign(beat, captions.get(beat.serves.scenario));
  }
  return {
    project, taken, edits, evidence, qualification: { observed: qualification.observed, counterexample: qualification.counterexample, coverage: qualification.coverage },
    obligations, resolver, ruleset: { ...ruleset, digest: sha256(canonical(resolver)) }, fixtures: { about: F.about, fixtures: fixturesOf(F) },
    dispositions, acts: acts.acts, wording, inference, experience, assembly: { about: asm.about, members: asm.members, runs: { ...asm.runs, traces: traces.map((/** @type {any} */ t) => ({ test: t.test, revision: t.revision, visits: t.visits, capture: t.capture ?? [] })) } },
    cm, languages, code, output, screens, review: { ...review, origins }, featureFiles: sources, build, projects, prove, language, ...views,
  };
}

/**
 * The languages a circuit is written in: each profile held to circuit maintenance's language profile and named by its digest, its editor
 * profile one the bundle paints in colour. @param {any} ajv @param {Record<string, any>} languages
 */
function languageOf(ajv, languages) {
  const X = mine('data/language.json');
  hold(ajv, 'language', X, 'data/language.json');
  const profiles = Object.fromEntries(X.profiles.map((/** @type {string} */ id) => {
    const p = mine(`data/languages/${id}.json`), { $schema, ...profile } = p;
    hold(ajv, CM('language-profile'), p, `data/languages/${id}.json`);
    if (profile.id !== id) throw new Error(`data/languages/${id}.json names itself ${profile.id}`);
    if (!languages[profile.colour]) throw new Error(`data/languages/${id}.json is painted as ${profile.colour}, which no language profile is`);
    return [id, { ...profile, digest: sha256(canonical(profile)) }];
  }));
  return { ...X, profiles };
}

/**
 * The software Build builds: its project, its canonical features as the engineer writes them, and each step's SEJ edits after the
 * scaffold. A port's contract named by reference ({"$ref": "flow/<id>"}) is the flow contract itself, as contracts/flow keeps it, its
 * examples aside: the kernel holds each request and answer to it. @param {any} ajv
 */
function buildOf(ajv) {
  const B = mine('data/build.json');
  hold(ajv, 'build', B, 'data/build.json');
  const features = B.features.map((/** @type {string} */ p) => {
    const text = fs.readFileSync(path.join(DESIGN, p), 'utf8'), { spec } = featureOfGherkin(text);
    hold(ajv, CM('feature-spec'), spec, p);
    return { path: p, text, spec };
  });
  const flow = (/** @type {string} */ id) => { const { examples, ...s } = mine(`contracts/flow/${id}.draft.schema.json`); return s; };
  /** @type {(v: any) => any} */
  const resolved = (v) => (Array.isArray(v) ? v.map(resolved) : v && typeof v === 'object'
    ? (typeof v.$ref === 'string' && v.$ref.startsWith('flow/') ? flow(v.$ref.slice(5)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolved(x)])))
    : v);
  const stages = B.stages.map((/** @type {any} */ st) => {
    const kept = mine(st.edits);
    hold(ajv, CM('sej-edit'), kept, st.edits);
    return { ...st, file: st.edits, kept, edits: resolved(kept) };
  });
  // The answers recorded on the project's own input, by provider step: the kernel holds each to its port's contract when the software runs.
  return { ...B, features, stages, run: { ...B.run, file: B.run.answers, answers: mine(B.run.answers) } };
}

/**
 * The projects Build keeps beside its own (data/projects/<project>.json, under the build-project contract): each one's canonical features,
 * its steps' SEJ edits with every port's contract named by reference resolved (a flow contract, or another project's capability: what it
 * takes and what it answers, read from that capability's circuit as its own project writes it), and each port's implementation in the
 * language of every kernel its profile names, painted in colour and named by its bytes. The Prove scene draws them and
 * scripts/prove/prove.mjs runs them, so the page and the proof read one project.
 *   → { projects: { [project]: data }, worlds: { [project]: { [capability]: SEJ source with every step written } } }
 * @param {any} ajv @param {Record<string, any> | null} [languages] the colour profiles; null where nothing is painted
 */
export function projectsOf(ajv, languages = null) {
  const flow = (/** @type {string} */ id) => { const { examples, ...s } = mine(`contracts/flow/${id}.draft.schema.json`); return s; };
  /** @type {Record<string, any>} */ const capabilities = {}, projects = {}, worlds = {};
  /** @type {(v: any) => any} */
  const resolved = (v) => {
    if (Array.isArray(v)) return v.map(resolved);
    if (!v || typeof v !== 'object') return v;
    if (typeof v.$ref === 'string' && v.$ref.startsWith('flow/')) return flow(v.$ref.slice(5));
    if (typeof v.$ref === 'string' && v.$ref.startsWith('capability/')) {
      const [id, part] = v.$ref.slice(11).split('#'), src = capabilities[id];
      if (!src) throw new Error(`no project builds the capability ${id}`);
      if (part !== 'given' && part !== 'answer') throw new Error(`${v.$ref}: a capability is named by what it takes (#given) or answers (#answer)`);
      return structuredClone(part === 'given' ? takesOf(src) : src.answer);
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolved(x)]));
  };
  const refsOf = (/** @type {any} */ v) => [...JSON.stringify(v).matchAll(/"\$ref":"capability\/([^"#]+)/g)].map((m) => m[1]);
  let pending = dir('data/projects').map((f) => {
    const P = mine(`data/projects/${f}`);
    hold(ajv, 'build-project', P, `data/projects/${f}`);
    if (`${P.project}.json` !== f) throw new Error(`data/projects/${f} names itself ${P.project}`);
    return { P, kept: P.stages.map((/** @type {any} */ st) => { const kept = mine(st.edits); hold(ajv, CM('sej-edit'), kept, st.edits); return kept; }) };
  });
  // A project that binds another's capability is written after it, so the capability's port is read from its circuit as written.
  while (pending.length) {
    const ready = pending.filter((x) => x.kept.flatMap(refsOf).every((id) => capabilities[id]));
    if (!ready.length) throw new Error(`${pending.map((x) => x.P.project).join(', ')} bind a capability no project builds`);
    for (const { P, kept } of ready) {
      const features = P.features.map((/** @type {string} */ p) => {
        const text = fs.readFileSync(path.join(DESIGN, p), 'utf8'), { spec } = featureOfGherkin(text);
        hold(ajv, CM('feature-spec'), spec, p);
        return { path: p, text, spec };
      });
      const stages = P.stages.map((/** @type {any} */ st, /** @type {number} */ i) => ({ ...st, file: st.edits, kept: kept[i], edits: resolved(kept[i]) }));
      let world = applySejEdits({}, features.map((/** @type {any} */ f) => ({ source: f.spec.id, feature: f.spec })));
      for (const st of stages) world = applySejEdits(world, st.edits);
      for (const [id, src] of Object.entries(world)) capabilities[id] = src;
      const repair = P.repair ? mine(P.repair) : null;
      const implementations = P.implementations.map((/** @type {any} */ x) => {
        if (languages && !languages[x.language]) throw new Error(`${x.path ?? x.recipe} is painted as ${x.language}, which no language profile is`);
        if (x.path) return { ...x, text: fs.readFileSync(path.join(DESIGN, x.path), 'utf8'), digest: bytesOf(x.path) };
        // A port written by the adapter generator: from its recipe, its circuit's contracts, the database's schema and the kernel
        // language's adapter rules, every line credited to its rule; the rules before the project's repair write it as it stood before.
        const recipe = mine(x.recipe), rulesPath = `data/adapters/${x.kernel}.json`, rules = mine(rulesPath), language = mine(`data/languages/${x.kernel}.json`);
        hold(ajv, CM('adapter-recipe'), recipe, x.recipe);
        hold(ajv, CM('adapter-profile'), rules, rulesPath);
        const src = Object.values(world).find((/** @type {any} */ c) => (c.providers ?? []).some((/** @type {any} */ q) => String(q.id).startsWith(`${recipe.port}/`)));
        if (!src) throw new Error(`${x.recipe}: no circuit of ${P.project} calls the ${recipe.port} port`);
        const schema = P.database ? fs.readFileSync(path.join(DESIGN, P.database.schema), 'utf8') : '';
        const written = (/** @type {any} */ r) => {
          const a = adapterOf({ src, port: recipe.port, recipe, schema, rules: r, language });
          if (!a.text) throw new Error(`${x.recipe} on the ${x.kernel} kernel: ${a.findings.map((f) => `${f.at} ${f.says}`).join('; ')}`);
          return { file: a.file, text: a.text, credits: a.credits, revision: r.revision, digest: `sha256:${crypto.createHash('sha256').update(a.text).digest('hex')}`, rules: { id: r.id, revision: r.revision, digest: sha256(canonical(r)) } };
        };
        const now = written(rules), before = repair?.rules === x.kernel ? written(rulesAt(rules, repair.edits, true)) : null;
        return { ...x, path: `data/projects/${P.project}/providers/${now.file}`, text: now.text, digest: now.digest, credits: now.credits, rules: { path: rulesPath, id: rules.id, revision: now.revision, digest: bytesOf(rulesPath) }, written: now.rules, ...(before ? { before } : {}) };
      });
      const extra = (/** @type {string | undefined} */ p, /** @type {string} */ language) => (p ? { path: p, language, text: fs.readFileSync(path.join(DESIGN, p), 'utf8'), digest: bytesOf(p) } : null);
      // Each recipe the engineer wrote, by its path: what the adapter generator wrote each port from.
      const recipes = Object.fromEntries([...new Set(P.implementations.filter((/** @type {any} */ x) => x.recipe).map((/** @type {any} */ x) => x.recipe))].map((r) => [r, mine(r)]));
      projects[P.project] = { ...P, features, stages, implementations, recipes, ...(P.database ? { database: { ...P.database, ...extra(P.database.schema, 'sql') } } : {}), ...(repair ? { repair: { path: P.repair, ...repair } } : {}) };
      worlds[P.project] = world;
    }
    pending = pending.filter((x) => !ready.includes(x));
  }
  return { projects, worlds };
}

/**
 * What the proof proved (data/prove/proof.json, held to the prove contract, written by scripts/prove/prove.mjs), held to every input it names by its bytes: a proof
 * of anything since changed is no proof, and the bundle stops until it is run again.
 */
/** @param {any} ajv */
function proofOf(ajv) {
  const file = 'data/prove/proof.json';
  if (!fs.existsSync(path.join(DESIGN, file))) throw new Error(`${file} is missing: run node scripts/prove/prove.mjs --write`);
  const proof = mine(file);
  hold(ajv, `${ID('prove')}#/$defs/proof`, proof, file);
  const stale = Object.entries(proof.inputs ?? {}).filter(([p, d]) => {
    const f = path.resolve(DESIGN, p);
    return !fs.existsSync(f) || `sha256:${crypto.createHash('sha256').update(fs.readFileSync(f, 'utf8')).digest('hex')}` !== d;
  }).map(([p]) => p);
  if (stale.length) throw new Error(`${file} proves what has since changed (${stale.join(', ')}): run node scripts/prove/prove.mjs --write`);
  if (proof.failures.length) throw new Error(`${file} is ${proof.verdict}: ${proof.failures.join('; ')}`);
  return proof;
}
/** The Prove scene's data: its words and glyph roles (data/prove.json), the plan the proof ran and what it proved. @param {any} ajv */
function proveOf(ajv) {
  const view = mine('data/prove.json'), plan = mine('data/prove/plan.json');
  hold(ajv, `${ID('prove')}#/$defs/view`, view, 'data/prove.json');
  hold(ajv, `${ID('prove')}#/$defs/plan`, plan, 'data/prove/plan.json');
  const { $schema, ...rest } = view;
  return { ...rest, plan, proof: proofOf(ajv) };
}

/** The screens' own data: words, look, glyphs, use cases, scenes, needs and the shell. @param {any} ajv */
function viewData(ajv) {
  if (!fs.existsSync(path.join(DESIGN, 'data/surface.json'))) return {};
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = mine(file); hold(ajv, name, x, file); return x; };
  const surface = doc('surface', 'data/surface.json'), look = doc('look', 'data/look.json'), uses = doc('uses', 'data/uses.json'), needs = doc('needs', 'data/needs.json');
  doc('fit', 'data/fit.json');
  const glyphs = mine('data/glyphs.json');
  hold(ajv, CM('glyphs'), glyphs, 'data/glyphs.json');
  // Every window and each mode's arrangement, as circuit maintenance's one layout engine reads them (js/windows.js).
  const windows = mine('data/windows.json');
  hold(ajv, CM('windows'), windows, 'data/windows.json');
  // The scenes, in the order of the use cases they play.
  /** @type {Record<string, any>} */ const found = {};
  for (const f of dir('data/scenes')) { const x = mine(`data/scenes/${f}`); hold(ajv, 'scene', x, `data/scenes/${f}`); found[x.id] = x; }
  const scenes = Object.fromEntries([...uses.uses.map((/** @type {any} */ u) => u.scene), ...Object.keys(found)].filter((id, i, a) => found[id] && a.indexOf(id) === i).map((id) => [id, found[id]]));
  // The one shell, as the parity design keeps it: its places with the ones sfx-platform added, in the rail's order.
  const nav = read(surface.shell.from);
  const byId = new Map([...nav.places, ...surface.shell.added].map((/** @type {any} */ p) => [p.id, p]));
  const places = surface.shell.rail.map((/** @type {string} */ id) => { const p = byId.get(id); if (!p) throw new Error(`rail names ${id}, which the shell has no place for`); return p; });
  return { surface, look, glyphs, windows, uses: uses.uses, usesAbout: uses.about, needs: needs.needs, needsAbout: needs.about, scenes, shell: { places, bar: nav.bar, status: nav.status, session: nav.session, trail: nav.trail, dock: nav.dock, rail: nav.rail } };
}

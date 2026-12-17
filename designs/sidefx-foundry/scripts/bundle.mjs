// @ts-check
/**
 * The foundry's data, put together on every request and held to its contracts. Nothing a screen draws is typed: what it counts is counted
 * here from data/, and what it runs is run here by the shared engine.
 *
 *   - The organization as GitHub lists it (data/org.json), in lanes by language, each lane with the reading profiles it has.
 *   - The repository (data/repos/sfx-springboot.json): every file placed in one area (data/accounting.json), its ways in to approve(), and
 *     the Host operations it depends on.
 *   - approve() written as SEJ by rule (js/writer.js over js/java.js's tree, data/rules.json and the model's share data/model.json) at each
 *     revision of the rules and each revision of its module boundary (data/boundary.json): each writing's sources drawn by circuit
 *     maintenance's engine (circuitDocOfSej), each provider profiled onto the Java kernel, each source carrying its feature spec.
 *   - Every case (data/cases.json) run on every writing through the Java kernel (fixtureRunOf), every provider's answer mocked from the case
 *     and held to its contract, and compared with what the original does: the outcome, the admissions sent and the rows written.
 *   - The measures (the intent's modernization dashboard), each worked out from the above.
 *
 *   import { bundle } from './bundle.mjs'   bundle() → bundle.json; throws on the first contract a document breaks
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { circuitDocOfSej, fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { canonical } from '../../circuit-maintenance/js/declaration.js';
import { cmDrawing } from '../../coding-agent/scripts/programs.mjs';
import { writeMethod, writeModules, kebab } from '../js/writer.js';
import { methodOf, typeOf } from '../js/java.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DESIGNS = path.resolve(DESIGN, '..');
const ROOT = path.resolve(DESIGNS, '..');
/** @param {string} p a path under the designs folder */
export const read = (p) => JSON.parse(fs.readFileSync(path.join(DESIGNS, p), 'utf8'));
const mine = (/** @type {string} */ p) => read('sidefx-foundry/' + p);
const dir = (/** @type {string} */ p) => fs.readdirSync(path.join(DESIGN, p)).filter((f) => f.endsWith('.json')).sort();
export const sha = (/** @type {string | Buffer} */ b) => 'sha256:' + crypto.createHash('sha256').update(b).digest('hex');

/** Every contract here, compiled with circuit maintenance's it references by $id. */
export function validator() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  ajv.addFormat('uuid', /^[0-9a-f-]{36}$/);
  for (const f of ['sej-source', 'feature-spec', 'panels'].map((n) => 'circuit-maintenance/contracts/' + n + '.draft.schema.json')) ajv.addSchema(read(f));
  for (const f of dir('contracts')) ajv.addSchema(mine('contracts/' + f));
  return ajv;
}
/** @param {any} ajv @param {string} id @param {any} doc @param {string} where */
export function hold(ajv, id, doc, where) {
  const v = ajv.getSchema(id.startsWith('https:') ? id : `https://www.sidefx.io/designs/sidefx-foundry/${id}.draft.json`);
  if (!v) throw new Error(`no contract ${id}`);
  if (!v(doc)) throw new Error(`${where} breaks ${id}: ${ajv.errorsText(v.errors, { separator: '; ' })}`);
}
const SEJ = 'https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json';
const SPEC = 'https://www.sidefx.io/designs/circuit-maintenance/feature-spec.draft.json';

/** The writings of approve(): each revision of the rules crossed with each revision of the boundary the scenes reach. */
export const WRITINGS = [
  { id: 'r1-b1', rules: 1, boundary: 1 },
  { id: 'r1-b2', rules: 1, boundary: 2 },
  { id: 'r1-b3', rules: 1, boundary: 3 },
  { id: 'r2-b1', rules: 2, boundary: 1 },
  { id: 'r2-b3', rules: 2, boundary: 3 },
];

/** A case's answer for a line: the base's, with the case's own over it. @param {any} C @param {any} k @param {string} line */
function answerAt(C, k, line) {
  const b = C.base.answers[line], c = k.answers?.[line];
  if (c === undefined) return b;
  return b && typeof b === 'object' && c && typeof c === 'object' ? { ...b, ...c } : c;
}

/** A writing's fixture for a case: each step's answer by the line of the call it makes, into every module it runs. @param {any} w @param {string} id @param {(line: string) => any} at */
function answersOf(w, id, at) {
  const src = w.sources[id], cr = w.credits[id];
  /** @type {Record<string, any>} */ const out = {};
  for (const st of src.steps) {
    const c = cr[`operation:${st.name}`] ?? {};
    if (st.provider) { const a = at(String(c.lines?.[0])); if (a !== undefined) out[st.name] = a; }
    else if (st.runs) {
      if (c.merge) { const inner = w.sources[st.runs]; out[st.name] = { answers: Object.fromEntries(inner.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => [x.name, at(String(c.site))])) }; }
      else out[st.name] = { answers: answersOf(w, st.runs, at) };
    }
  }
  return out;
}

/** What a run observably did: where it ended, the admissions it sent, the rows it wrote (the status each update that changed a row set). @param {any} run */
function observedOf(run) {
  let admissions = 0;
  /** @type {string[]} */ const rows = [];
  (function walk(/** @type {any} */ r) {
    for (const s of r.steps) {
      if (s.kind === 'scenario' && s.run) walk(s.run);
      if (s.kind !== 'call' || s.skipped) continue;
      if (s.provider === 'host.admitRun') admissions += 1;
      const call = s.calls?.[0];
      if (s.provider === 'jdbc.update' && call?.answer === 1) rows.push(String(call.request?.set?.status ?? ''));
    }
  })(run);
  return { ends: run.outcome, admissions, rows };
}

/**
 * A run as the circuit lights it (circuit maintenance's routeOf reads { steps: [{ op, result }], outcome, kernel }), with each module's own run
 * kept by its step, and each call's request and answer where a tie reads them.
 * @param {any} w @param {string} id @param {any} run @returns {any}
 */
function litOf(w, id, run) {
  const src = w.sources[id], oc = src.outcomes.find((/** @type {any} */ x) => x.id === run.outcome);
  return {
    source: id, kernel: run.kernel, given: run.given, outcome: { id: run.outcome, classification: oc?.classification ?? 'unmatched' },
    steps: run.steps.map((/** @type {any} */ s) => {
      const call = s.calls?.[0], answer = call?.answer ?? (s.kind === 'scenario' ? s.run?.result : s.value);
      const result = s.skipped ? 'skip' : answer && typeof answer === 'object' && answer.ok === false ? 'fail' : 'ok';
      return { op: s.name, result, ...(call ? { request: call.request, answer: call.answer } : {}), ...(s.kind === 'value' ? { value: s.value } : {}), ...(s.run ? { inner: litOf(w, s.scenario, s.run), result: s.run.result } : {}) };
    }),
  };
}

/** The differences between what the original did and what a writing did. @param {any} a @param {any} b */
const differencesOf = (a, b) => ['ends', 'admissions', 'rows'].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ({ member: k, original: a[k], circuit: b[k] }));

/** Each provider's contracts, from the requests the writing composes and what its credit says it answers. @param {any} w */
function providersOf(w) {
  /** @type {Map<string, any>} */ const out = new Map();
  for (const [id, src] of Object.entries(w.sources)) for (const st of /** @type {any} */ (src).steps) {
    if (!st.provider) continue;
    const c = w.credits[id][`operation:${st.name}`] ?? {};
    const fields = Object.keys(st.expression?.fields ?? {});
    const answer = c.ok ? { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' }, failure: { type: 'string' } } } : c.answers === 'count' ? { type: 'integer', minimum: 0 } : c.rule === 'clock-now' ? { type: 'string' } : { type: 'object' };
    if (!out.has(st.provider)) out.set(st.provider, { id: st.provider, request: { type: 'object', required: fields }, answer });
  }
  return out;
}

export function bundle() {
  const ajv = validator();
  const surface = mine('data/surface.json'), look = mine('data/look.json'), uses = mine('data/uses.json'), needs = mine('data/needs.json');
  const org = mine('data/org.json'), repo = mine('data/repos/sfx-springboot.json'), accounting = mine('data/accounting.json');
  const rules = mine('data/rules.json'), model = mine('data/model.json'), cases = mine('data/cases.json'), boundary = mine('data/boundary.json'), fit = mine('data/fit.json');
  for (const [name, doc] of /** @type {[string, any][]} */ ([['surface', surface], ['look', look], ['uses', uses], ['needs', needs], ['org', org], ['repo', repo], ['accounting', accounting], ['rules', rules], ['model', model], ['cases', cases], ['boundary', boundary], ['fit', fit]])) hold(ajv, name, doc, `data/${name}`);
  /** @type {Record<string, any>} */ const scenes = {};
  for (const f of dir('data/scenes')) { const x = mine('data/scenes/' + f); hold(ajv, 'scene', x, 'data/scenes/' + f); scenes[x.id] = x; }

  // ---------------------------------------------------------------- the code, as copied

  const kept = repo.copied.find((/** @type {any} */ c) => c.path.endsWith('WorkbenchService.java'));
  const bytes = fs.readFileSync(path.join(DESIGN, kept.kept));
  if (sha(bytes) !== kept.digest) throw new Error(`${kept.kept} is not the file taken (${kept.digest})`);
  const text = bytes.toString('utf8');
  const M = methodOf(text, cases.method), T = typeOf(text);
  const test = repo.copied.find((/** @type {any} */ c) => c.path.endsWith('Test.java'));
  const testText = fs.readFileSync(path.join(DESIGN, test.kept), 'utf8');
  if (sha(testText) !== test.digest) throw new Error(`${test.kept} is not the file taken`);
  const code = {
    file: kept.path, digest: kept.digest, lines: text.split('\n'), method: { name: M.name, line: M.line, end: M.end, params: M.params },
    members: T.methods.map((m) => ({ name: m.name, line: m.line, end: m.end, public: m.public })),
    test: { file: test.path, digest: test.digest, lines: testText.split('\n') },
  };

  // ---------------------------------------------------------------- the writings

  const cm = cmDrawing();
  const revOf = (/** @type {number} */ n) => boundary.revisions.find((/** @type {any} */ r) => r.n === n);
  /** @type {Record<string, any>} */ const writings = {};
  for (const W of WRITINGS) {
    const o = { rules, revision: W.rules, model, types: repo.types };
    /** @type {any} */ let w;
    if (W.boundary === 1) { const x = writeMethod(text, cases.method, o); w = { sources: { [x.source.id]: x.source }, credits: { [x.source.id]: x.credits }, root: x.source.id, whole: x }; }
    else {
      const b = { n: W.boundary, modules: revOf(2).modules, merges: W.boundary >= 3 ? revOf(3).merges : [] };
      const x = writeModules(text, cases.method, { ...o, boundary: b });
      w = { sources: { [x.source.id]: x.source }, credits: { [x.source.id]: x.credits }, root: x.source.id, whole: x.whole };
      for (const [id, m] of Object.entries(x.modules)) { w.sources[id] = m.source; w.credits[id] = m.credits; }
      w.modules = Object.fromEntries(Object.entries(x.modules).map(([id, m]) => [id, { ...m.module, given: m.given, exports: m.exports }]));
    }
    // Every source carries its providers' contracts, held to circuit maintenance's SEJ source contract.
    const provs = providersOf(w);
    for (const [id, src] of Object.entries(w.sources)) {
      src.providers = [...new Set(src.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider))].map((p) => provs.get(p));
      hold(ajv, SEJ, src, `${W.id}/${id}`);
    }
    w.id = W.id; w.rules = W.rules; w.boundary = W.boundary;
    w.forms = w.whole.forms; w.holes = w.whole.holes; w.lines = w.whole.lines; w.wholeCredits = w.whole.credits; w.wholeSteps = w.whole.source.steps.map((/** @type {any} */ s) => s.name);
    delete w.whole;
    writings[W.id] = w;
  }

  // ---------------------------------------------------------------- the kernels: every provider on the Java kernel, by its profile

  const typeFile = (/** @type {string} */ field) => { const t = T.fields.find((f) => f.name === field)?.type; return t ? repo.types[t]?.file ?? null : null; };
  /** @type {Record<string, any>} */ const profiles = {};
  for (const w of Object.values(writings)) for (const [id, src] of Object.entries(w.sources)) for (const st of /** @type {any} */ (src).steps) {
    if (!st.provider || profiles[st.provider]) continue;
    const [head, method] = st.provider.split('.');
    const c = w.credits[id][`operation:${st.name}`] ?? {};
    const file = head === T.name ? kept.path : c.rule === 'clock-now' ? 'java.time.Instant' : c.rule === 'jdbc-update' || c.rule === 'jdbc-query' ? 'org.springframework.jdbc.core.simple.JdbcClient' : typeFile(head) ?? head;
    const via = c.rule === 'host-operation' ? `call("${method}", …)` : method;
    profiles[st.provider] = { kernel: 'java', runtime: surface.kernel.runtime, entry: { module: file, export: via }, says: surface.kernel.says[c.rule] ?? surface.kernel.says.default };
  }
  cm.kernels = { ...cm.kernels, profiles: { ...cm.kernels.profiles, ...profiles } };

  // ---------------------------------------------------------------- each source as the engine draws it, with its feature spec

  const mm = model.methods[cases.method];
  const saysOf = (/** @type {string} */ id) => Object.values(mm.throws).concat(Object.values(mm.fails)).find((/** @type {any} */ x) => x.outcome === id)?.says ?? mm.returns.outcomes[id]?.says ?? boundary.revisions.flatMap((/** @type {any} */ r) => [...(r.modules ?? []), ...(r.merges ?? [])]).find((/** @type {any} */ m) => m.continues?.id === id)?.purpose ?? id;
  /** @type {Record<string, any>} */ const circuits = {};
  for (const w of Object.values(writings)) {
    circuits[w.id] = {};
    for (const [id, src] of Object.entries(w.sources)) {
      const mod = w.modules?.[id];
      const credit = (/** @type {string} */ step) => w.credits[id][`operation:${step}`] ?? {};
      const nameOf = (/** @type {string} */ step) => step === 'hands-back' ? surface.inspect.handsBack : credit(step).module ? w.modules[credit(step).module].name : mm.names[String(credit(step).site ?? credit(step).lines?.[0])] ?? (w.modules?.[step]?.name) ?? step;
      const feature = {
        id, title: mod?.name ?? surface.inspect.title, status: 'proposed-for-review',
        story: { as: surface.inspect.story.as, want: mod ? mod.purpose : surface.inspect.story.want, soThat: surface.inspect.story.soThat },
        purpose: mod?.purpose ?? mm.purpose,
        input: { contract: `${id}-request.v1`, fields: src.given.map((/** @type {any} */ g) => ({ name: g.name, type: g.type })) },
        event: { id: `${id}-requested`, responsibility: mod?.purpose ?? mm.purpose },
        outcomes: src.outcomes.map((/** @type {any} */ x) => ({ id: x.id, classification: x.classification, says: saysOf(x.id) })),
        providers: src.steps.filter((/** @type {any} */ s) => s.provider || s.runs).map((/** @type {any} */ s) => ({ id: s.provider ?? s.runs, step: s.name, says: nameOf(s.name) })),
        scenarios: [], levels: [],
      };
      hold(ajv, SPEC, feature, `${w.id}/${id} feature`);
      const full = { ...src, feature };
      circuits[w.id][id] = { doc: circuitDocOfSej(full, { derives: cm.sej.derives, namespace: 'sidefx:foundry' }), feature, names: Object.fromEntries(src.steps.map((/** @type {any} */ s) => [s.name, nameOf(s.name)])) };
    }
  }

  // ---------------------------------------------------------------- every case on every writing, beside the original

  /** @type {Record<string, any>} */ const runs = {}, parity = {};
  for (const w of Object.values(writings)) {
    runs[w.id] = {};
    const differ = [];
    for (const k of cases.cases) {
      const given = { ...cases.base.given, ...(k.given ?? {}) };
      const fx = { label: k.id, given, answers: answersOf(w, w.root, (line) => answerAt(cases, k, line)), expect: null };
      const run = fixtureRunOf(w.sources[w.root], fx, { world: w.sources, kernels: cm.kernels, kernel: 'java' });
      if (run.caught) throw new Error(`${w.id}: case ${k.id} was caught at ${run.caught.step} (${run.caught.side}): ${JSON.stringify(run.caught.errors).slice(0, 200)}`);
      const observed = observedOf(run), d = differencesOf(k.original, observed);
      runs[w.id][k.id] = { lit: litOf(w, w.root, run), observed, differences: d, given };
      if (d.length) differ.push(k.id);
    }
    const ends = new Set(Object.values(runs[w.id]).map((/** @type {any} */ r) => r.observed.ends));
    parity[w.id] = { cases: cases.cases.length, held: cases.cases.length - differ.length, differ, reached: w.sources[w.root].outcomes.filter((/** @type {any} */ x) => ends.has(x.id)).map((/** @type {any} */ x) => x.id), outcomes: w.sources[w.root].outcomes.map((/** @type {any} */ x) => x.id) };
  }

  // ---------------------------------------------------------------- the organization and the repository

  // A language is read by rule where a profile reads it (data/rules.json profiles, each with the language it reads).
  const readsOf = (/** @type {string | null} */ language) => { const ps = rules.profiles.filter((/** @type {any} */ p) => p.language === language).map((/** @type {any} */ p) => p.word); return ps.length ? ps : null; };
  const lanes = [...new Set(org.repositories.map((/** @type {any} */ r) => r.language ?? null))]
    .map((language) => ({ language, repositories: org.repositories.filter((/** @type {any} */ r) => (r.language ?? null) === language), reads: readsOf(language) }))
    .sort((a, b) => b.repositories.length - a.repositories.length || String(a.language).localeCompare(String(b.language)));
  const areas = accounting.areas.map((/** @type {any} */ a) => ({ ...a, files: /** @type {string[]} */ ([]) }));
  for (const f of repo.files) { const a = areas.find((/** @type {any} */ x) => new RegExp(x.match).test(f)); if (!a) throw new Error(`${f} is placed nowhere`); a.files.push(f); }
  const ways = repo.sites.filter((/** @type {any} */ s) => s.member === cases.method).map((/** @type {any} */ s) => ({ ...s, id: kebab(path.basename(s.file, '.java')), area: areas.find((/** @type {any} */ a) => new RegExp(a.match).test(s.file)).id }));
  // Each way in is a circuit of its own: what it is given and the one call it makes, bound to approve() by reference.
  /** @type {Record<string, any>} */ const entries = {};
  for (const wy of ways) {
    const src = { id: wy.id, revision: 1, intent: fill(surface.repository.entry, { file: path.basename(wy.file) }), given: writings['r1-b1'].sources[writings['r1-b1'].root].given, steps: [{ name: 'approve', runs: 'approve', expression: { op: 'object', fields: Object.fromEntries(M.params.map((p) => [p.name, { op: 'path', path: p.name }])) } }], outcomes: [{ id: 'HANDED_ON', classification: 'success', when: { op: 'literal', value: true } }] };
    hold(ajv, SEJ, src, `entry ${wy.id}`);
    entries[wy.id] = { doc: circuitDocOfSej(src, { derives: cm.sej.derives, namespace: 'sidefx:foundry' }), source: src, names: { approve: fill(surface.repository.handsTo, { member: M.name }) } };
  }
  const repository = {
    id: repo.id, commit: repo.commit, taken: repo.taken, files: repo.files.length,
    areas: areas.map((/** @type {any} */ a) => ({ id: a.id, word: a.word, glyph: a.glyph, becomes: a.becomes, count: a.files.length, sample: a.files.slice(0, 6) })),
    ways, entries,
    operations: repo.operations, depends: surface.repository.depends,
    language: org.repositories.find((/** @type {any} */ r) => r.name === repo.id)?.language ?? null,
  };

  // ---------------------------------------------------------------- the measures

  const read1 = writings['r1-b1'], read2 = writings['r2-b1'], merged = writings['r2-b3'];
  const effects = read2.sources[read2.root].steps.filter((/** @type {any} */ s) => ['jdbc.update', 'host.admitRun'].includes(s.provider));
  const idSteps = read2.sources[read2.root].steps.filter((/** @type {any} */ s) => String(s.provider).startsWith('identity.')).map((/** @type {any} */ s) => s.name);
  const authorized = effects.filter((/** @type {any} */ s) => idSteps.some((n) => JSON.stringify(s.when ?? null).includes(`"${n}.ok"`)));
  const testCases = cases.cases.filter((/** @type {any} */ k) => k.from.test);
  const byTests = new Set(testCases.map((/** @type {any} */ k) => k.original.ends));
  const decisions = Object.keys(mm.throws).length + Object.keys(rules.statements).length * 0 + read2.sources[read2.root].steps.filter((/** @type {any} */ s) => !s.provider && !s.runs).length;
  const sitesOf = (/** @type {any} */ w, /** @type {string} */ p) => Object.values(w.sources).flatMap((/** @type {any} */ s) => s.steps).filter((/** @type {any} */ s) => s.provider === p).length;
  const modelForms = (/** @type {any} */ w) => w.forms.model ?? 0;
  const measures = {
    repositories: org.repositories.length, named: org.repositories.filter((/** @type {any} */ r) => r.name).length,
    withProfile: org.repositories.filter((/** @type {any} */ r) => readsOf(r.language ?? null)).length,
    files: repo.files.length, placed: areas.reduce((n, a) => n + a.files.length, 0),
    outcomes: parity['r2-b3'].outcomes.length, byTests: parity['r2-b3'].outcomes.filter((/** @type {string} */ x) => byTests.has(x)).length,
    tests: new Set(testCases.map((/** @type {any} */ k) => k.from.test)).size, testCases: testCases.length, generated: cases.cases.length - testCases.length,
    decisions, effects: effects.length, authorized: authorized.length,
    identitySites: { before: sitesOf(read2, 'identity.current'), after: sitesOf(merged, 'identity.current') },
    loadShared: T.methods.filter((m) => m.name !== 'load' && methodOf(text, m.name).body && JSON.stringify(methodOf(text, m.name).body).includes('"name":"load"')).map((m) => m.name),
    operations: repo.operations.length,
    modelForms: { before: modelForms(read1), after: modelForms(read2) }, holes: read1.holes.length + read2.holes.length,
    ready: { held: parity['r2-b3'].held, cases: parity['r2-b3'].cases },
    forms: Object.fromEntries(Object.entries(read1.forms).filter(([k]) => k !== 'plain' && k !== 'model')),
    plain: read1.forms.plain ?? 0,
    structure: Object.fromEntries(Object.values(writings).map((w) => [w.id, {
      circuits: Object.keys(w.sources).length,
      most: Math.max(...Object.values(w.sources).map((/** @type {any} */ s) => s.steps.length)),
      // The most ways one piece ends: the method itself where it is whole, else the module with the most (the composition ends where they do).
      outcomes: Math.max(...Object.entries(w.sources).filter(([k]) => w.boundary === 1 || k !== w.root).map(([, s]) => /** @type {any} */ (s).outcomes.length)),
      sites: sitesOf(w, 'identity.current'),
    }])),
  };

  // ---------------------------------------------------------------- the replacement, written by the profile's templates

  const R = rules.replace, ml = code.lines[M.line - 1], head = ml.slice(0, ml.lastIndexOf('{')).trimEnd();
  const notes = /** @type {string[]} */ ([]);
  for (let i = M.line - 2; i >= 0 && code.lines[i].trim().startsWith('@'); i--) notes.unshift(code.lines[i]);
  const ret = T.methods.find((m) => m.name === M.name)?.returns ?? 'Object';
  const final = writings['r2-b3'];
  const pin = { revision: final.rules, boundary: final.boundary, digest: sha(canonical(final.sources)) };
  const replacement = {
    file: kept.path, lines: [M.line - notes.length, M.end],
    before: code.lines.slice(M.line - 1 - notes.length, M.end).join('\n'),
    after: [...notes, R.member.replace('{head}', head).replace('{capability}', final.root).replace('{params}', M.params.map((p) => R.param.replaceAll('{name}', p.name)).join(R.separator)).replace('{returns}', ret)].join('\n'),
    import: R.import, pins: { path: R.pins, doc: { [final.root]: pin, modules: Object.fromEntries(Object.keys(final.sources).filter((k) => k !== final.root).map((k) => [k, sha(canonical(final.sources[k]))])) } },
    tests: [...new Set(cases.cases.filter((/** @type {any} */ k) => k.from.test).map((/** @type {any} */ k) => k.from.test))],
  };

  // What each measure counts, item by item: its popup shows these, never only words about them.
  const effectSteps = (/** @type {any} */ w) => w.sources[w.root].steps.filter((/** @type {any} */ s) => ['jdbc.update', 'host.admitRun'].includes(s.provider));
  measures.evidence = {
    source: areas.map((/** @type {any} */ a) => `${a.id} ${a.files.length}`),
    behavior: parity['r2-b3'].outcomes.map((/** @type {string} */ o) => `${o} ← ${cases.cases.filter((/** @type {any} */ k) => k.original.ends === o).map((/** @type {any} */ k) => k.id).join(', ')}`),
    decisions: [...Object.entries(mm.throws).map(([l, x]) => `line ${l} → ${/** @type {any} */ (x).outcome}`), ...read2.sources[read2.root].steps.filter((/** @type {any} */ s) => !s.provider && !s.runs).map((/** @type {any} */ s) => `${s.name} (value)`)],
    authority: effectSteps(read2).map((/** @type {any} */ s) => `${s.name} ${s.provider} ← when ${idSteps.filter((n) => JSON.stringify(s.when ?? null).includes(`"${n}.ok"`)).join(', ')}`),
    duplication: [...read2.sources[read2.root].steps.filter((/** @type {any} */ s) => s.provider === 'identity.current').map((/** @type {any} */ s) => `${s.name} line ${read2.credits[read2.root][`operation:${s.name}`].lines[0]}`), `load() ← ${measures.loadShared.join(', ')}`],
    dependency: repo.operations.map((/** @type {any} */ o) => `${o.op} ← ${o.files.length} file${o.files.length === 1 ? '' : 's'}`),
    semantics: Object.entries(read1.credits[read1.root]).flatMap(([k, c]) => [c, ...(c.catches ?? [])].filter((x) => x?.by === 'model' && x.what === 'read').map((x) => `${k} ← line ${x.line}`)),
    retirement: [`r2-b3 holds ${parity['r2-b3'].held} of ${parity['r2-b3'].cases}`, `pinned ${pin.digest.slice(0, 19)}…`],
  };

  // Code in colour, the app's language profiles (rule 6).
  const L = read('coding-agent/data/languages.json'), app = JSON.parse(fs.readFileSync(path.join(ROOT, L.app.path), 'utf8')).languages;
  const languages = { json: L.languages.json, java: app.java, gherkin: app.gherkin, sql: app.sql };

  // The one shell, as the parity design keeps it, with the places sfx-platform added, in the rail's order.
  const nav = read(surface.shell.from);
  const placesById = new Map([...nav.places, ...surface.shell.added].map((/** @type {any} */ p) => [p.id, p]));
  const places = surface.shell.rail.map((/** @type {string} */ id) => { const p = placesById.get(id); if (!p) throw new Error(`rail names ${id}, which the shell has no place for`); return p; });
  const shell = { places, bar: nav.bar, dock: nav.dock, rail: nav.rail, trail: nav.trail };

  // The facts a scene's words may name, each worked out above.
  const facts = {
    org: org.id, repositories: measures.repositories, named: measures.named, unnamed: measures.repositories - measures.named, repo: repo.id, commit: repo.commit,
    files: n(measures.files), ways: ways.length, operations: measures.operations, cases: cases.cases.length, testCases: measures.testCases, tests: measures.tests, generated: measures.generated,
    differ: parity['r1-b3'].differ.length, held1: parity['r1-b3'].held, held: parity['r2-b3'].held, outcomes: measures.outcomes, byTests: measures.byTests, modules: revOf(2).modules.length,
    rules: Object.values(read1.forms).reduce((a, v) => a + Number(v), 0) - (read1.forms.plain ?? 0) - (read1.forms.model ?? 0), plain: read1.forms.plain ?? 0, model: read1.forms.model ?? 0,
    decisions: measures.decisions, effects: measures.effects, authorized: measures.authorized, sitesBefore: measures.identitySites.before, sitesAfter: measures.identitySites.after,
    firstDiffer: parity['r1-b3'].differ[0] ?? '', learned: rules.revisions.find((/** @type {any} */ r) => r.learned)?.learned ?? '', steps: read1.sources[read1.root].steps.length,
  };

  return { facts, surface, look, uses: uses.uses, needs: needs.needs, org: { id: org.id, taken: org.taken, lanes }, repository, code, rules, model: mm, cases, boundary, writings, circuits, runs, parity, measures, replacement, scenes, shell, cm, languages };
}

const n = (/** @type {number} */ v) => v.toLocaleString('en-US');
/** @param {string} s @param {Record<string, any>} v */
function fill(s, v) { return String(s).replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')); }

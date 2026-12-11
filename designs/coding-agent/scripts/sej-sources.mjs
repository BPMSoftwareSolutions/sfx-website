// @ts-check
/**
 * Writes each scene's SEJ as data: the world it starts with (`sejWorld`) and, on every beat that builds or updates a circuit, its `sej` edits
 * (circuit maintenance's contracts/sej-edit.draft.schema.json), so the shared strip (its js/sej-strip.js) shows what each beat did. Made from
 * the design's own data, never typed: the scene is replayed beat by beat (js/scene.js replay), and each occurrence that lands in a beat and
 * builds or updates a circuit (data/transform.json `builds`) sets what its capability's source is after it:
 *
 *   - a program (data/programs) is a source of its steps at the revision the occurrence names: each step its revision writes as SEJ (`sej`,
 *     by step name) a value worked out, each call a step whose provider is the capability bound to it (another program of the repository
 *     when the call binds the group, which the edits bind by reference) and whose expression is the request it hands, as the built run sent
 *     it (the step before it when that step works the request out, else the request's fields read from the given fields of the same name);
 *     its outcomes are the circuit's own (each the step's answer equal to the value that selects it), its examples the program's own, each
 *     call answered as the built run answered it. `code` and `repo` write the source with its inputs, outcomes and examples, `call` the call,
 *     `sej` the value step at its revision (a later revision is a change at the pointers that differ), `built` and `group` every step left;
 *   - the pickup subject (data/subjects) is a source of its inventory read (`bind`) and its one selection, kept whole as a `decide` step that
 *     names the read's answer `inventory` as the subject's event binding does, its outcomes selected on that step's answer (`capability`, and
 *     `selection` at each later revision);
 *   - the dividend session (circuit maintenance's, read by reference) is a source of its blueprint's calls and outcomes (`blueprint`) and
 *     each expression's try (`selection`).
 *
 * The edits that take one beat's world to the next are circuit maintenance's own (its scripts/sej-edits.mjs editsOf), a new source created
 * whole. Each scene is then replayed with the shared tool:
 *
 *   node designs/coding-agent/scripts/sej-sources.mjs              every scene
 *   node designs/coding-agent/scripts/sej-sources.mjs node pickup  only those
 *   node designs/circuit-maintenance/scripts/from-sej-try.mjs --edits designs/coding-agent/data/scenes/node.json
 *
 * Only the `sej` member of each beat and the scene's `sejWorld` are written; the rest of each file is left as it is.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { beatsOf, replay } from '../js/scene.js';
import { shownOf, conversationOf } from '../js/stream.js';
import { workedOf } from '../../circuit-maintenance/js/sej-strip.js';
import { preview } from '../../circuit-maintenance/js/sej.js';
import { featureOfSource, featureOfGherkin, gherkinOf } from '../../circuit-maintenance/js/feature.js';
import { applySejEdits, fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P_ = (/** @type {string} */ p, /** @type {string} */ from) => ({ op: 'path', ...(from ? { from } : {}), path: p });
const L_ = (/** @type {any} */ value) => ({ op: 'literal', value });
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
const selects = (/** @type {string} */ step, /** @type {string|null} */ p, /** @type {any} */ is) => ({ op: 'equals', left: P_(p ? `${step}.${p}` : step), right: L_(is) });

/**
 * How the design's capabilities are written as sources, from a bundle (scripts/bundle.mjs keeps every revision's, D.sej, which the lines
 * that compare two revisions draw with the shared strip). @param {any} D
 */
export function sourcesOf(D) {
// ------------------------------------------------------------------ a program as a source, at a revision
/** @param {string} id @param {number} n @param {Set<string>|null} only the steps written so far (null: every step) @param {any} [scaffold] what its spec scaffolded, for the steps not written yet */
function programSource(id, n, only, scaffold) {
  const s = bare(id, n, only, scaffold);
  return { ...s, feature: featureOfSource(specOf(id), s) };
}
/** @param {string} id @param {number} n @param {Set<string>|null} only @param {any} [scaffold] */
function bare(id, n, only, scaffold) {
  const P = D.programs[id], rev = P.revisions.find((/** @type {any} */ r) => r.n === n) ?? P.revisions.at(-1), R = P.built.revisions[rev.n];
  const c = R.circuit, given = P.specification.scenarios[0].given.fields;
  // Each example the capability runs is a fixture: a real execution through its kernel with only its providers' answers mocked, expecting the
  // declared outcome the code ends at (the last revision's run, the same as the code's on every example). An example the input contract
  // refuses at admission never reaches a kernel: it stays the code's test of that contract (its parity), and is no fixture, since a fixture
  // holds only at a declared outcome and testing takes no refusal as a pass.
  const L = P.built.revisions[P.revisions.at(-1).n].runs;
  const examples = P.examples.filter((/** @type {any} */ ex) => L[ex.id]?.admitted && L[ex.id].outcome?.id).map((/** @type {any} */ ex) => ({ label: ex.label, given: ex.given, answers: R.runs[ex.id]?.answers ?? {}, expect: { outcome: L[ex.id].outcome.id } }));
  /** @type {any[]} */
  const steps = [];
  for (const o of c.operations) {
    if (rev.sej[o.name] !== undefined) { steps.push({ name: o.name, expression: rev.sej[o.name] }); continue; }
    if (!o.dispatch) continue;
    const call = P.calls.find((/** @type {any} */ x) => x.step === o.name);
    const provider = call?.binds === 'group' ? call.capability : call?.capability ?? o.provider;
    // The request it hands, as the built run sent it: the step before it when that step works it out on every example, else read from the
    // given fields of the same name.
    const sent = P.examples.map((/** @type {any} */ ex) => R.runs[ex.id]?.requests?.[o.name]).find((/** @type {any} */ x) => x && typeof x === 'object') ?? {};
    const prev = steps.at(-1);
    const worksIt = prev && !prev.provider && P.examples.every((/** @type {any} */ ex) => {
      const r = R.runs[ex.id]?.requests?.[o.name];
      if (r === undefined || r === null) return true;
      const got = preview(prev.expression, workedOf({ steps }, { given: ex.given, answers: R.runs[ex.id]?.answers ?? {} }));
      return got.refused === undefined && same(got.value, r);
    });
    const names = new Set(given.map((/** @type {any} */ f) => f.name));
    const expression = worksIt ? P_(prev.name) : { op: 'object', fields: Object.fromEntries(Object.entries(sent).map(([k, v]) => [k, names.has(k) ? P_(k) : L_(v)])) };
    // A call made only when its request composes a member (`calls[].when`) is made only when that member isn't null.
    const member = call?.when ? (expression.op === 'path' ? P_([expression.path, ...call.when.split('/').slice(1)].join('.')) : expression.fields?.[call.when.split('/')[1]] ?? L_(null)) : null;
    steps.push({ name: o.name, provider, expression, ...(member ? { when: { op: 'if', when: { op: 'equals', left: member, right: L_(null) }, then: L_(false), else: L_(true) } } : {}) });
  }
  return {
    id: P.built.cap,
    given: given.map((/** @type {any} */ f) => ({ name: f.name, ...(f.type ? { type: f.type } : {}) })),
    // A step not written yet stands as its spec scaffolded it.
    steps: only ? steps.flatMap((s) => (only.has(s.name) ? [s] : scaffold?.steps.filter((/** @type {any} */ x) => x.name === s.name) ?? [])) : steps,
    outcomes: c.then.variants.map((/** @type {any} */ v) => ({ id: v.id, ...(v.classification ? { classification: v.classification } : {}), when: v.when.expression })),
    examples,
  };
}

/**
 * A program's canonical feature spec (circuit maintenance's feature-spec contract), the agent's first artifact, from the code it read and
 * its blueprint: the purpose and story, the input, the outcomes and what decides each, the providers its calls bind, each scenario with the
 * examples that end where it does (only where no other scenario ends there too). It proposes no service level: the data measures none.
 * @type {Record<string, any>}
 */
const specs = {};
/** @param {string} id */
function specOf(id) {
  const P = D.programs[id], S = P.specification, sc = S.scenarios[0], last = P.revisions.at(-1).n, c = P.built.revisions[last].circuit, src = bare(id, last, null);
  const [as, want, soThat] = S.feature.narrative.map((/** @type {string} */ l) => l.replace(/^(As|I want|So that) /, ''));
  const scenario = (/** @type {any} */ x) => {
    /** @type {any} */ const o = { id: x.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), title: x.title, given: [], when: [], then: [] };
    let k = 'given';
    for (const l of x.steps) { const m = /^(Given|When|Then|And|But) (.*)$/.exec(l) ?? []; if (!/And|But/.test(m[1])) k = m[1].toLowerCase(); o[k].push(m[2]); }
    o.then.push(`it ends at ${x.outcome}`);
    const fx = S.feature.scenarios.filter((/** @type {any} */ y) => y.outcome === x.outcome).length === 1 ? src.examples.filter((e) => e.expect?.outcome === x.outcome).map((e) => e.label) : [];
    return { ...o, ...(fx.length ? { fixtures: fx } : {}) };
  };
  return (specs[id] ??= {
    id: P.built.cap, title: S.feature.title, story: { as, want, soThat }, purpose: S.capability.promise,
    input: { contract: c.given.contract, fields: sc.given.fields.map((/** @type {any} */ f) => ({ name: f.name, ...(f.type ? { type: f.type } : {}), ...(f.description ? { says: f.description } : {}) })) },
    event: { id: `${P.built.cap}-requested`, responsibility: S.capability.intent },
    outcomes: sc.then.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification ?? null, says: o.when, decidedBy: { step: o.step, path: o.path, is: o.is } })),
    outcomeContract: c.then.contract,
    providers: src.steps.filter((s) => s.provider).map((s) => ({ id: s.provider, step: s.name, kind: sc.event.steps.find((/** @type {any} */ x) => x.name === s.name)?.kind === 'model' ? 'model' : 'capability', ...(s.expression.op === 'object' ? { takes: Object.keys(s.expression.fields) } : {}), spec: D.programs[s.provider]?.built.cap ?? s.provider, ...(S.providers.find((/** @type {any} */ x) => x.id === s.provider)?.for ? { says: S.providers.find((/** @type {any} */ x) => x.id === s.provider).for } : {}) })),
    scenarios: S.feature.scenarios.map(scenario),
    levels: [],
  });
}

// ------------------------------------------------------------------ the pickup subject as a source
const subject = D.sources.pickup.doc;
/** @param {number|null} n the selection's revision, or null before one is written */
function subjectSource(n) {
  const s = subject, decide = 'decide';
  const read = { name: s.event.step, provider: s.event.reuse, expression: { op: 'object', fields: Object.fromEntries(Object.entries(s.event.passes).map(([k, v]) => [k, P_(String(v))])) } };
  const sel = n == null ? null : s.revisions.find((/** @type {any} */ r) => r.n === n).selection;
  const binds = String(s.event.binding).split('.')[0], req = (s.revisions.find((/** @type {any} */ r) => r.n === n) ?? s.revisions[0]).requirement;
  const src = {
    id: s.id,
    given: s.given.map((/** @type {any} */ g) => ({ name: g.name, type: g.type })),
    steps: [read, ...(sel ? [{ name: decide, expression: { op: 'let', bindings: { [binds]: P_(s.event.step) }, value: sel } }] : [])],
    // Before its selection is written, each outcome its spec names stands undecided, as the spec scaffolded it.
    outcomes: s.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: 'success', when: sel ? selects(decide, null, o.id) : L_(null) })),
    examples: s.examples.map((/** @type {any} */ ex) => ({ label: ex.label, given: ex.given, answers: { [s.event.step]: ex.inventory }, expect: { outcome: ex.expect[req] } })),
  };
  return { ...src, feature: featureOfSource(subjectSpec(req), src) };
}
/**
 * The pickup subject's feature spec, from its own data: its feature's lines, its obligation, its input, the reader it reuses and its
 * outcomes, and one scenario, the requirement the revision answers, proved by every example. @param {string} req
 */
function subjectSpec(req) {
  const s = subject, lines = s.feature.split('\n').map((/** @type {string} */ l) => l.trim()).filter(Boolean), q = s.requirements.find((/** @type {any} */ x) => x.id === req);
  /** @type {any} */ const sc = { id: q.id, title: q.text, given: [], when: [], then: [], fixtures: s.examples.map((/** @type {any} */ x) => x.label) };
  let k = 'given';
  for (const l of lines) { const m = /^(Given|When|Then|And|But) (.*)$/.exec(l); if (m) { if (!/And|But/.test(m[1])) k = m[1].toLowerCase(); sc[k].push(m[2]); } }
  return {
    id: s.id, title: s.title, story: { as: 'a customer', want: 'to know whether a store can fill a pickup order now', soThat: lines[1] }, purpose: s.obligation,
    input: { contract: `${s.id}-request.v1`, fields: s.given.map((/** @type {any} */ g) => ({ name: g.name, type: g.type, says: g.about })) },
    event: { id: `${s.id}-requested`, responsibility: sc.when[0] },
    outcomes: s.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: 'success', says: o.means })),
    providers: [{ id: s.event.reuse, step: s.event.step, kind: 'capability', takes: Object.keys(s.event.passes), spec: s.event.reuse, says: s.event.candidates.find((/** @type {any} */ c) => c.capability === s.event.reuse)?.gives }],
    scenarios: [sc], levels: [],
  };
}

// ------------------------------------------------------------------ the dividend session as a source
const dividend = D.sources.dividend.doc;
const authoring = JSON.parse(fs.readFileSync(path.join(DESIGN, '../circuit-maintenance/data/authoring.json'), 'utf8')).answers;
// Its feature spec, the one circuit maintenance keeps for the capability, read where it keeps it.
const dividendFeature = path.join(DESIGN, '../circuit-maintenance/data/features', `${dividend.drafts[0].specification.capability.id}.feature`);
const dividendSpec = fs.existsSync(dividendFeature) ? /** @type {any} */ (featureOfGherkin(fs.readFileSync(dividendFeature, 'utf8'))).spec : null;
/** A value as the blueprint writes it, typed as circuit maintenance's authoring types it. @param {any} v */
const typed = (v) => (v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite(Number(v)) ? Number(v) : v);
/** @param {Record<number, number>} tries the try written of each expression, by its index */
function dividendSource(tries) {
  const src = dividendBare(tries);
  return dividendSpec ? { ...src, feature: featureOfSource(dividendSpec, src) } : src;
}
/** The declared outcome each kept run reaches on the capability as built (every expression at its last try): what its fixture expects. */
const dividendEnds = (() => {
  const built = dividendBare(Object.fromEntries(dividend.build.expressions.map((/** @type {any} */ e, /** @type {number} */ i) => [i, e.tries.length - 1])), null);
  return built.examples.map((/** @type {any} */ ex) => fixtureRunOf(built, ex).outcome);
})();
/** @param {Record<number, number>} tries @param {(string|null)[]|null} [ends] */
function dividendBare(tries, ends = dividendEnds) {
  const spec = dividend.drafts[0].specification, sc = spec.scenarios[0];
  const given = sc.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type }));
  const values = new Map(dividend.build.expressions.map((/** @type {any} */ e, /** @type {number} */ i) => [e.step, i]));
  const steps = sc.event.steps.flatMap((/** @type {any} */ s) => {
    if (values.has(s.name)) { const i = /** @type {number} */ (values.get(s.name)); return tries[i] == null ? [] : [{ name: s.name, expression: dividend.build.expressions[i].tries[tries[i]].expression }]; }
    // A call hands what it uses: each step or field it names, read by its name; one that names nothing hands the required given fields.
    const uses = s.uses ?? sc.given.fields.filter((/** @type {any} */ f) => f.required).map((/** @type {any} */ f) => f.name);
    return [{ name: s.name, provider: s.provider, expression: { op: 'object', fields: Object.fromEntries(uses.map((/** @type {string} */ u) => [u, P_(u)])) } }];
  });
  return {
    id: spec.capability.id,
    given,
    steps,
    // An outcome that names no member of its step's answer reads the one circuit maintenance's authoring reads for the step's provider.
    outcomes: sc.then.outcomes.map((/** @type {any} */ o) => {
      const provider = sc.event.steps.find((/** @type {any} */ s) => s.name === o.step)?.provider ?? '';
      const p = o.path ?? (authoring.byTarget?.[provider] ?? authoring.default).replace('{step}', o.step);
      return { id: o.id, ...(o.classification ? { classification: o.classification } : {}), when: selects(o.step, p, typed(o.is)) };
    }),
    examples: dividend.runs.map((/** @type {any} */ r, /** @type {number} */ i) => ({ label: r.given.ticker, given: r.given, answers: r.answers, ...(ends ? { expect: { outcome: /** @type {string} */ (ends[i]) } } : {}) })),
  };
}

// ------------------------------------------------------------------ what each occurrence sets
/**
 * The world after an occurrence lands, from the world before it. @param {any} w @param {any} e the occurrence @param {any} conv its
 * conversation @param {any} memo what has been written of each source so far
 */
function landed(w, e, conv, memo) {
  const o = e.object ?? {};
  const next = { ...w };
  const program = o.program ?? conv.program;
  const repoProgs = conv.repo ? D.repos[conv.repo].programs : program ? [program] : [];
  const at = (/** @type {string} */ id, /** @type {number} */ n) => { memo[id] ??= { n: 1, steps: new Set() }; memo[id].n = n; next[id] = programSource(id, n, memo[id].steps, memo[id].scaffold); };
  // The agent's first artifact is the capability's feature spec: its SEJ is scaffolded from it (circuit maintenance's `feature` edit), with its examples as fixtures.
  const begin = (/** @type {string} */ id) => { const s = applySejEdits(w, [{ source: id, feature: specOf(id) }])[id]; memo[id] = { n: 1, steps: new Set(), scaffold: s }; next[id] = { ...s, examples: bare(id, 1, null).examples }; };
  const all = (/** @type {string} */ id) => { memo[id] ??= { n: 1, steps: new Set() }; memo[id].steps = new Set(programSource(id, memo[id].n, null).steps.map((s) => s.name)); };
  switch (o.kind) {
    case 'code': case 'repo': for (const id of repoProgs) begin(id); break;
    case 'call': memo[program] ??= { n: 1, steps: new Set() }; memo[program].steps.add(o.step); at(program, memo[program].n); break;
    case 'sej': memo[program] ??= { n: 1, steps: new Set() }; memo[program].steps.add(o.step); at(program, o.revision); break;
    case 'built': for (const id of repoProgs) { all(id); at(id, typeof o.revision === 'number' ? o.revision : memo[id].n); } break;
    case 'group': if (!o.live) for (const id of repoProgs) { all(id); at(id, Math.max(memo[id].n, ...D.programs[id].revisions.filter((/** @type {any} */ r) => r.n <= o.revision).map((/** @type {any} */ r) => r.n))); } break;
    case 'bind': if (conv.subject) next[subject.id] = subjectSource(null); break;
    case 'capability':
      if (conv.subject && typeof o.revision === 'number') next[subject.id] = subjectSource(o.revision);
      break;
    case 'selection':
      if (conv.subject && typeof o.revision === 'number' && o.base != null) next[subject.id] = subjectSource(o.revision);
      else if (typeof o.from === 'string' && o.from.startsWith('dividend#/build/expressions/')) {
        const m = /expressions\/(\d+)\/tries\/(\d+)/.exec(o.from);
        if (m) memo.dividend = { ...(memo.dividend ?? {}), [Number(m[1])]: Number(m[2]) };
        next[dividendSource({}).id] = dividendSource(memo.dividend);
      }
      break;
    case 'blueprint':
      if (typeof o.from === 'string' && o.from.startsWith('dividend#')) next[dividendSource({}).id] = dividendSource(memo.dividend ?? {});
      break;
    default: break;
  }
  return next;
}

return { programSource, specOf, subjectSource, dividendSource, landed };
}

/** What has landed by a state: every occurrence on every conversation, by where it is. @param {any} D @param {any} S */
const shown = (D, S) => S.threads.flatMap((/** @type {any} */ th) => th.turns.flatMap((/** @type {any} */ t, /** @type {number} */ i) => shownOf(t, D).map((/** @type {any} */ e) => ({ key: `${th.id}/${i}/${e.key}`, e, conv: conversationOf(t, D) }))));

/** A scene's starting world and every beat's edits. @param {any} D @param {any} scene */
export async function editsOfScene(D, scene) {
  const { editsOf } = await import('../../circuit-maintenance/scripts/sej-edits.mjs');
  const { landed } = sourcesOf(D);
  const beats = beatsOf(scene);
  /** @type {any} */ const memo = {};
  // What the scene starts with: everything its history already built.
  const first = shown(D, replay(D, scene, 0));
  let w = {}, seen = new Set(first.map((x) => x.key));
  for (const x of first) if (x.conv && D.transform.builds.includes(x.e.object?.kind)) w = landed(w, x.e, x.conv, memo);
  const world = w;
  /** @type {any[][]} */ const out = [];
  for (let k = 0; k < beats.length; k += 1) {
    const now = shown(D, replay(D, scene, k + 1)).filter((x) => !seen.has(x.key));
    let w1 = w;
    for (const x of now) if (x.conv && D.transform.builds.includes(x.e.object?.kind)) w1 = landed(w1, x.e, x.conv, memo);
    for (const x of now) seen.add(x.key);
    // A new source is created whole; what changes in one already there is circuit maintenance's own edits.
    // One that begins with its feature spec is scaffolded from it, and its members (fixtures among them) are written too.
    const made = Object.keys(w1).filter((key) => !(key in w) && !(/** @type {any} */ (w1)[key]).feature).map((key) => ({ source: key, create: /** @type {any} */ (w1)[key] }));
    const rest = editsOf({ ...w, ...Object.fromEntries(made.map((m) => [m.source, m.create])) }, w1, new Map(), () => false, true);
    // A step's condition, which circuit maintenance's edits don't compare yet: a change at its pointer.
    const got = applySejEdits(w, [...made, ...rest]);
    for (const [k, src] of Object.entries(w1)) for (const s of /** @type {any} */ (src).steps) if (JSON.stringify(s.when) !== JSON.stringify(got[k]?.steps.find((/** @type {any} */ x) => x.name === s.name)?.when)) rest.push({ source: k, change: `/steps/${s.name}/when`, to: s.when });
    // A step comes after every step it reads: one the edits leave out of the source's order is taken off and written again, in order, and its spec's providers kept.
    const placed = applySejEdits(w, [...made, ...rest]);
    for (const [k, src] of Object.entries(w1)) {
      const want = /** @type {any} */ (src).steps, have = placed[k]?.steps ?? [], i = want.findIndex((/** @type {any} */ x, /** @type {number} */ j) => have[j]?.name !== x.name);
      if (i < 0 || have.length !== want.length) continue;
      for (const x of want.slice(i)) rest.push({ source: k, remove: `/steps/${x.name}` }, { source: k, step: x });
      if (/** @type {any} */ (src).feature) rest.push({ source: k, change: '/feature/providers', to: /** @type {any} */ (src).feature.providers });
    }
    out.push([...made, ...rest]);
    w = w1;
  }
  return { world, edits: out };
}

// Run as a tool: not awaited at the top, since scripts/bundle.mjs imports this module and would wait on it forever.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) (async () => {
  const { bundle } = await import('./bundle.mjs');
  const { reach } = await import('../js/operators.js');
  const D = bundle();
  reach(D.programs);
  // Each program's feature spec, as the feature file the estate keeps.
  fs.mkdirSync(path.join(DESIGN, 'data/features'), { recursive: true });
  for (const id of Object.keys(D.programs)) fs.writeFileSync(path.join(DESIGN, 'data/features', `${id}.feature`), gherkinOf(sourcesOf(D).specOf(id)));
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(D.scenes);
  for (const id of ids) {
    const file = path.join(DESIGN, 'data/scenes', `${id}.json`);
    let text = fs.readFileSync(file, 'utf8');
    const { world, edits } = await editsOfScene(D, D.scenes[id]);
    const beats = beatsOf(D.scenes[id]);
    // Only the beat's `sej` line and the scene's `sejWorld` are written; the file's own layout is kept.
    text = text.replace(/\n\s*"sejWorld": [^\n]*,(?=\n)/, '').replace(/,\n\s*"sej": [^\n]*(?=\n)/g, '').replace(/, "sej": \[[^\n]*?\] \}(?=,?\n)/g, ' }');
    for (const [i, b] of beats.entries()) {
      if (!edits[i].length) continue;
      // A beat laid out on one line takes its edits on that line.
      const one = new RegExp(`(\\n\\s*\\{ "id": "${b.id}", "say": [^\\n]*?) \\}(?=,?\\n)`);
      if (one.test(text)) { text = text.replace(one, (_x, a) => `${a}, "sej": ${JSON.stringify(edits[i])} }`); continue; }
      const m = new RegExp(`\\n(\\s*)"id": "${b.id}",\\n\\s*"say": `).exec(text);
      if (!m) throw new Error(`${id}: beat ${b.id} not found as laid out`);
      // The beat's object ends where its braces close: the edits go in as its last member.
      let depth = 1, j = text.lastIndexOf('{', m.index) + 1, str = false;
      for (; j < text.length && depth; j += 1) {
        const ch = text[j];
        if (str) { if (ch === '\\') j += 1; else if (ch === '"') str = false; }
        else if (ch === '"') str = true;
        else if (ch === '{' || ch === '[') depth += 1;
        else if (ch === '}' || ch === ']') depth -= 1;
      }
      const end = text.lastIndexOf('\n', j - 1);
      text = `${text.slice(0, end)},\n${m[1]}"sej": ${JSON.stringify(edits[i])}${text.slice(end)}`;
    }
    if (edits.some((e) => e.length)) text = text.replace(/(\n(\s*)"start": [^\n]*,)(?=\n)/, `$1\n$2"sejWorld": ${JSON.stringify(world)},`);
    const parsed = JSON.parse(text), back = beatsOf(parsed);
    if (edits.some((e) => e.length) && JSON.stringify(parsed.sejWorld) !== JSON.stringify(world)) throw new Error(`${id}: its starting world didn't go in as laid out`);
    for (const [i, b] of back.entries()) if (JSON.stringify(b.sej ?? []) !== JSON.stringify(edits[i])) throw new Error(`${id}: beat ${b.id}'s edits didn't go in as laid out`);
    fs.writeFileSync(file, text);
    console.log(`${id}: ${edits.filter((e) => e.length).length} of ${beats.length} beats carry edits${edits.some((e) => e.length) ? ` (${beats.filter((_b, i) => edits[i].length).map((b) => b.id).join(' ')})` : ''}`);
  }
})().catch((e) => { console.error(e); process.exit(1); });

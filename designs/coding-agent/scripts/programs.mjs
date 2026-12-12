// @ts-check
/**
 * Each attached code file's program (data/programs) made into its capability circuit and run, by circuit maintenance's own engine, read where
 * that design keeps it: the blueprint laid out as the person's commits lay one out (js/agent.js layoutOf, the edits js/model.js applies), each
 * model role given the provider the code asks, each revision's SEJ written into its steps (buildEditsOf), the run admitted against the
 * circuit's own request contract (js/source.js sourceOf, held with Ajv as the kernels' admission holds it) and run on every example the way
 * the kernels run it (runBuilt), each call answered by the example's simulated answer: a call the code makes only under a condition answers
 * SKIPPED when its request isn't composed, and a call bound to another program of the same repository runs that program's circuit at the
 * revision this one pins, nested in the run (composition by reference: the shared capability is run, never copied). Then each run beside what the code itself returned
 * on the same example (data/code-runs.json, scripts/code-run.mjs) by the program's own reading of one as the other (js/program.js
 * parityOf). Everything the pages show of a circuit or a run is worked out here, never typed. Node only: scripts/bundle.mjs calls it.
 *
 *   import { programsOf } from './programs.mjs';   const P = programsOf(sources);   // sources: the bundle's D.sources, for answers read by reference
 *   import { runnerOf } from './programs.mjs';     const run = runnerOf();  run(id, n, input)   // a circuit's result, or what refused it
 *
 * Costs about 100 ms: circuit maintenance's bundle and initial state once, then per program one layout, and per revision one build and one
 * run per example.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { bundle as cmBundle, artOf } from '../../circuit-maintenance/scripts/bundle.mjs';
import { initial } from '../../circuit-maintenance/js/app.js';
import { layoutOf, buildEditsOf, runBuilt } from '../../circuit-maintenance/js/agent.js';
import { apply } from '../../circuit-maintenance/js/model.js';
import { sourceOf } from '../../circuit-maintenance/js/source.js';
import { parityOf } from '../js/program.js';
import { reach } from '../js/operators.js';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
const at = (/** @type {any} */ doc, /** @type {string} */ p) => (!p ? doc : p.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => o?.[k], doc));

/** A part as it stands once settled: without the workbench's marks of what an edit did to it, and nothing removed. @param {any} v @returns {any} */
const settled = (v) => (Array.isArray(v) ? v.filter((x) => x?._state !== 'removed').map(settled) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '_state' && k !== '_edits').map(([k, x]) => [k, settled(x)])) : v);

/** What the code's own digest is, as the pages and scripts/code-run.mjs take it. @param {string} text */
const digestOf = (text) => `sha256:${crypto.createHash('sha256').update(text, 'utf8').digest('hex')}`;

/**
 * Every program built: each revision's circuit apart, and how one runs on an input.
 * @param {Record<string, any>} sources the bundle's D.sources, for answers read by reference
 */
function buildAll(sources) {
  const dir = path.join(DESIGN, 'data/programs');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  if (!files.length) return null;
  const D = cmBundle();
  const S0 = initial(D);
  // The capability operator runs a pinned capability's own circuit where an expression calls it: every program, by id.
  reach(Object.fromEntries(files.map((f) => { const P = readJson(`data/programs/${f}`); return [P.id, P]; })));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const runs = fs.existsSync(path.join(DESIGN, 'data/code-runs.json')) ? readJson('data/code-runs.json').programs : {};
  /** An answer, read from its source by reference where the example names one. @param {any} a */
  const answerOf = (a) => (a && typeof a === 'object' && 'from' in a ? (() => { const [n, p] = String(a.from).split('#'); return at(sources[n]?.doc, p); })() : a);
  // Every program built first, each revision's circuit apart, so a call bound to another program of the same repository can run it.
  /** @type {Record<string, any>} */
  const built = {};
  for (const f of files) {
    const P = readJson(`data/programs/${f}`);
    const cap = P.specification.capability.id;
    // The blueprint laid out, each model role given the provider the code asks.
    const laid = layoutOf(S0, D, P.specification);
    let E = laid.S.E;
    for (const [role, selection] of Object.entries(P.models ?? {})) E = apply(E, { verb: 'set', cap, kind: 'model', key: role, field: 'selection', value: selection }, D).estate;
    const src = sourceOf(E, D, cap);
    const c0 = E.circuits[cap];
    const request = src.contracts[c0.given.contract], result = src.contracts[c0.then.contract];
    /** @type {Record<number, any>} */
    const revs = {};
    for (const rev of P.revisions) {
      let R = E;
      for (const e of buildEditsOf(E, D, cap, P.specification, Object.entries(rev.sej).map(([step, expression]) => ({ step, expression })))) R = apply(R, e, D).estate;
      revs[rev.n] = R;
    }
    built[P.id] = { P, cap, laid, request, result, admit: ajv.compile(request), revs };
  }

  /**
   * One program's circuit at a revision run on an input, each call answered as the example answers it: a call the code makes only when its
   * request is composed answers SKIPPED when it isn't, and a call bound to another program of the repository runs that program's circuit at
   * the revision this one pins, on the request it was sent, with that program's own answers.
   * @param {string} id @param {number} n @param {any} input @param {Record<string, any>} given the example's answers, by step
   * @returns {any}
   */
  const runOf = (id, n, input, given) => {
    const B = built[id], P = B.P, R = B.revs[n], rev = P.revisions.find((/** @type {any} */ r) => r.n === n);
    const c = R.circuits[B.cap];
    const admitted = { ...input };
    if (!B.admit(admitted)) return { admitted: false, refused: (B.admit.errors ?? []).map((/** @type {any} */ x) => `${x.instancePath || '/'} ${x.message}`), steps: [], answers: {}, requests: {}, nested: {}, values: {}, result: null, outcome: null };
    /** @type {Record<string, any>} */
    const answers = {}, requests = {}, nested = {};
    const r = runBuilt(R, D, B.cap, admitted, (/** @type {any} */ op, /** @type {any} */ req) => {
      const call = P.calls.find((/** @type {any} */ x) => x.step === op.name);
      const sent = req && typeof req === 'object' && 'dispatchRequest' in req ? req.dispatchRequest : req;
      requests[op.name] = sent ?? null;
      /** @type {any} */
      let a;
      if (call?.when && at(sent, call.when) == null) a = { status: 'SKIPPED' };
      else if (call?.binds === 'group') {
        const pin = rev?.pins?.[call.capability] ?? built[call.capability].P.revisions.at(-1).n;
        const inner = runOf(call.capability, pin, sent ?? {}, given?.[op.name] ?? {});
        nested[op.name] = { program: call.capability, revision: pin, ...inner };
        a = inner.admitted ? inner.result : { status: 'REFUSED', refused: inner.refused };
      } else a = answerOf(given?.[op.name]);
      if (a !== undefined) answers[op.name] = a;
      return a;
    });
    const steps = r.steps.map((s) => ({ op: s.op, kind: s.kind, state: s.state, result: s.state === 'refused' ? 'fail' : 'ok', ...(s.code ? { code: s.code } : {}) }));
    const values = Object.fromEntries(r.steps.filter((s) => s.kind === 'transform' && s.state === 'done').map((s) => [s.op, r.state[s.op]]));
    const variant = (c.then?.variants ?? []).find((/** @type {any} */ v) => v.id === r.result?.status);
    const outcome = r.stopped || !variant ? { id: r.result?.status ?? null, classification: 'unmatched' } : { id: variant.id, classification: variant.classification };
    return { admitted: true, refused: [], steps, answers, requests, nested, values, result: r.result, outcome, stopped: r.stopped };
  };
  return { built, runs, runOf };
}

/**
 * How a program's circuit runs at a revision, where code that a capability stands in for calls it: the input as the code hands it, a field it
 * hands nothing left out, and the circuit's result answered, or an error where admission refuses it or the run stops.
 */
export function runnerOf() {
  const B = buildAll({});
  if (!B) throw new Error('no programs');
  return (/** @type {string} */ id, /** @type {number} */ n, /** @type {Record<string, any>} */ input) => {
    const given = Object.fromEntries(Object.entries(input ?? {}).filter(([, v]) => v != null));
    const r = B.runOf(id, n, JSON.parse(JSON.stringify(given)), {});
    if (!r.admitted) throw new Error(`${id} r${n} refused: ${r.refused.join('; ')}`);
    if (r.stopped || r.outcome?.classification === 'unmatched') throw new Error(`${id} r${n} stopped at ${r.steps.at(-1)?.op ?? 'its start'}`);
    return r.result;
  };
}

/** @param {Record<string, any>} sources the bundle's D.sources */
export function programsOf(sources) {
  const all = buildAll(sources);
  if (!all) return {};
  const { built, runs, runOf } = all;

  /** @type {Record<string, any>} */
  const out = {};
  for (const B of Object.values(built)) {
    const P = B.P;
    const text = fs.readFileSync(path.join(DESIGN, P.file), 'utf8');
    const observed = runs[P.id] ?? null;
    /** @type {Record<string, any>} */
    const revisions = {};
    for (const rev of P.revisions) {
      const R = B.revs[rev.n];
      /** @type {Record<string, any>} */
      const byExample = {};
      for (const ex of P.examples) {
        const run = runOf(P.id, rev.n, ex.given, ex.answers);
        byExample[ex.id] = { ...run, parity: parityOf(P, observed?.observed?.[ex.id] ?? null, run) };
      }
      const circuit = settled(R.circuits[B.cap]);
      revisions[rev.n] = { circuit, digest: digestOf(JSON.stringify(circuit)), roles: settled(R.roles.filter((/** @type {any} */ x) => x.capability === B.cap)), runs: byExample };
    }
    out[P.id] = {
      ...P,
      code: text,
      digest: digestOf(text),
      observed: observed ? { runtime: observed.runtime, digest: observed.digest, current: observed.digest === digestOf(text) && (!observed.files || Object.entries(observed.files).every(([f, d]) => fs.existsSync(path.join(DESIGN, f)) && digestOf(fs.readFileSync(path.join(DESIGN, f), 'utf8')) === d)), results: observed.observed } : null,
      built: { cap: B.cap, findings: B.laid.findings, layout: B.laid.groups.map((/** @type {any} */ g) => ({ where: g.where, edits: g.edits.length })), request: B.request, result: B.result, revisions },
    };
  }
  return out;
}

/**
 * What the pages read of circuit maintenance's blueprint drawing (js/layout.js, js/draw.js) and its estate view's chip sizes, by reference,
 * and what its shared SEJ strip (js/sej-strip.js) reads: how expressions land on the circuit and which blocks the strip shows (data/sej.json),
 * the operators an expression may use (data/kernel.json sej.operators) and the strip's words (data/surface.json panels.strip); and the runtime
 * kernels with each one's language mark (data/kernels.json), which every circuit stands over its providers.
 */
export function cmDrawing() {
  const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, '../circuit-maintenance', p), 'utf8'));
  const look = read('data/look.json'), surface = read('data/surface.json'), models = read('data/models.json'), K = read('data/kernels.json');
  return { kernels: { kernels: K.kernels, profiles: K.profiles }, art: artOf({ kernels: K }), authoring: { namespace: read('data/authoring.json').namespace }, kinds: read('data/kinds.json'), surface: { circuit: surface.circuit }, look: { layout: look.layout, art: look.art, estate: look.estate }, models: { providers: models.providers }, sej: read('data/sej.json'), kernel: { sej: { operators: read('data/kernel.json').sej.operators } }, strip: surface.panels.strip, panels: { feature: surface.panels.feature, fixture: surface.panels.fixture } };
}

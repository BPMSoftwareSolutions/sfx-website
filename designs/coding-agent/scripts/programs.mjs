// @ts-check
/**
 * Each attached code file's program (data/programs) made into its capability circuit and run, by circuit maintenance's own engine, read where
 * that design keeps it: the blueprint laid out as the person's commits lay one out (js/agent.js layoutOf, the edits js/model.js applies), each
 * model role given the provider the code asks, each revision's SEJ written into its steps (buildEditsOf), the run admitted against the
 * circuit's own request contract (js/source.js sourceOf, held with Ajv as the kernels' admission holds it) and run on every example the way
 * the kernels run it (runBuilt), each call answered by the example's simulated answer. Then each run beside what the code itself returned
 * on the same example (data/code-runs.json, scripts/code-run.mjs) by the program's own reading of one as the other (js/program.js
 * parityOf). Everything the pages show of a circuit or a run is worked out here, never typed. Node only: scripts/bundle.mjs calls it.
 *
 *   import { programsOf } from './programs.mjs';   const P = programsOf(sources);   // sources: the bundle's D.sources, for answers read by reference
 *
 * Costs about 100 ms: circuit maintenance's bundle and initial state once, then per program one layout, and per revision one build and one
 * run per example.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { bundle as cmBundle } from '../../circuit-maintenance/scripts/bundle.mjs';
import { initial } from '../../circuit-maintenance/js/app.js';
import { layoutOf, buildEditsOf, runBuilt } from '../../circuit-maintenance/js/agent.js';
import { apply } from '../../circuit-maintenance/js/model.js';
import { sourceOf } from '../../circuit-maintenance/js/source.js';
import { parityOf } from '../js/program.js';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
const at = (/** @type {any} */ doc, /** @type {string} */ p) => (!p ? doc : p.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => o?.[k], doc));

/** A part as it stands once settled: without the workbench's marks of what an edit did to it, and nothing removed. @param {any} v @returns {any} */
const settled = (v) => (Array.isArray(v) ? v.filter((x) => x?._state !== 'removed').map(settled) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '_state' && k !== '_edits').map(([k, x]) => [k, settled(x)])) : v);

/** What the code's own digest is, as the pages and scripts/code-run.mjs take it. @param {string} text */
const digestOf = (text) => `sha256:${crypto.createHash('sha256').update(text, 'utf8').digest('hex')}`;

/** @param {Record<string, any>} sources the bundle's D.sources */
export function programsOf(sources) {
  const dir = path.join(DESIGN, 'data/programs');
  if (!fs.existsSync(dir)) return {};
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  if (!files.length) return {};
  const D = cmBundle();
  const S0 = initial(D);
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const runs = fs.existsSync(path.join(DESIGN, 'data/code-runs.json')) ? readJson('data/code-runs.json').programs : {};
  /** @type {Record<string, any>} */
  const out = {};
  for (const f of files) {
    const P = readJson(`data/programs/${f}`);
    const text = fs.readFileSync(path.join(DESIGN, P.file), 'utf8');
    const cap = P.specification.capability.id;
    // The blueprint laid out, each model role given the provider the code asks.
    const laid = layoutOf(S0, D, P.specification);
    let E = laid.S.E;
    for (const [role, selection] of Object.entries(P.models ?? {})) E = apply(E, { verb: 'set', cap, kind: 'model', key: role, field: 'selection', value: selection }, D).estate;
    const src = sourceOf(E, D, cap);
    const c0 = E.circuits[cap];
    const request = src.contracts[c0.given.contract], result = src.contracts[c0.then.contract];
    const admit = ajv.compile(request);
    /** An answer, read from its source by reference where the example names one. @param {any} a */
    const answerOf = (a) => (a && typeof a === 'object' && 'from' in a ? (() => { const [n, p] = String(a.from).split('#'); return at(sources[n]?.doc, p); })() : a);
    const observed = runs[P.id] ?? null;
    /** @type {Record<string, any>} */
    const revisions = {};
    for (const rev of P.revisions) {
      let R = E;
      for (const e of buildEditsOf(E, D, cap, P.specification, Object.entries(rev.sej).map(([step, expression]) => ({ step, expression })))) R = apply(R, e, D).estate;
      const c = R.circuits[cap];
      /** @type {Record<string, any>} */
      const byExample = {};
      for (const ex of P.examples) {
        const given = { ...ex.given };
        if (!admit(given)) {
          const run = { admitted: false, refused: (admit.errors ?? []).map((x) => `${x.instancePath || '/'} ${x.message}`), steps: [], answers: {}, values: {}, result: null, outcome: null };
          byExample[ex.id] = { ...run, parity: parityOf(P, observed?.observed?.[ex.id] ?? null, run) };
          continue;
        }
        /** @type {Record<string, any>} */
        const answers = {};
        const r = runBuilt(R, D, cap, given, (op) => { const a = answerOf(ex.answers[op.name]); if (a !== undefined) answers[op.name] = a; return a; });
        const steps = r.steps.map((s) => ({ op: s.op, kind: s.kind, state: s.state, result: s.state === 'refused' ? 'fail' : 'ok', ...(s.code ? { code: s.code } : {}) }));
        const values = Object.fromEntries(r.steps.filter((s) => s.kind === 'transform' && s.state === 'done').map((s) => [s.op, r.state[s.op]]));
        const variant = (c.then?.variants ?? []).find((/** @type {any} */ v) => v.id === r.result?.status);
        const outcome = r.stopped || !variant ? { id: r.result?.status ?? null, classification: 'unmatched' } : { id: variant.id, classification: variant.classification };
        const run = { admitted: true, refused: [], steps, answers, values, result: r.result, outcome, stopped: r.stopped };
        byExample[ex.id] = { ...run, parity: parityOf(P, observed?.observed?.[ex.id] ?? null, run) };
      }
      revisions[rev.n] = { circuit: settled(c), roles: settled(R.roles.filter((/** @type {any} */ x) => x.capability === cap)), runs: byExample };
    }
    out[P.id] = {
      ...P,
      code: text,
      digest: digestOf(text),
      observed: observed ? { runtime: observed.runtime, digest: observed.digest, current: observed.digest === digestOf(text), results: observed.observed } : null,
      built: { cap, findings: laid.findings, layout: laid.groups.map((g) => ({ where: g.where, edits: g.edits.length })), request, result, revisions },
    };
  }
  return out;
}

/** What the pages read of circuit maintenance's blueprint drawing (js/layout.js, js/draw.js), by reference. */
export function cmDrawing() {
  const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, '../circuit-maintenance', p), 'utf8'));
  const look = read('data/look.json'), surface = read('data/surface.json'), models = read('data/models.json');
  return { kinds: read('data/kinds.json'), surface: { circuit: surface.circuit }, look: { layout: look.layout, art: look.art }, models: { providers: models.providers } };
}

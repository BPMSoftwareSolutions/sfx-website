// @ts-check
/**
 * The simulation engine (public/js/simulation-model.js) for the server: the same script a page runs, loaded once, so a figure resolves a model at
 * its situation with the very function the page then runs it with. A model is the application's content (src/content/simulation/models, each file
 * under contracts/content/simulation-model.schema.json, read through the contract-validating data loader); its formulas are read by the workspace
 * layer's math.
 *
 *   resolveModel(file, params)        { model, R }: the model as declared, and at a situation (R: its params over the defaults, every formula a
 *                                     number; R.found says what failed)
 *   runModel(file, params)            { model, R, run }: the same, run (run null when R.found has anything); the run of the situation last asked
 *                                     for is kept, so the renders of one situation (a page, a coach's levers at it) run it once
 *   measureOf(run, measure, grid)     { series, rows, p95?, observed? } | null: a measure of the run on a grid ({ from, step, n }, seconds); a measure
 *                                     of replies also says the p95 of every reply in the grid's window and how many there were, each instance's too
 *   modelProblems(scene, model, R)    what a scene that plays a model names that the model does not have
 */
import '../../public/js/simulation-model.js';
import { loadData } from './data.js';
import { evaluate } from './workspace/math.js';

/** The engine, as the script attaches it. @type {any} */
export const SFXModel = Reflect.get(globalThis, 'SFXModel');

/** Where the models live, as a scene and a workspace name them. */
const MODEL_FILE = /^src\/(content\/simulation\/models\/[a-z0-9-]+\.json)$/;

/**
 * The model a file holds, resolved at the params given (a situation's; the model's own defaults for any left out).
 * @param {string} file a path from the repository's root (src/content/simulation/models/<id>.json) @param {Record<string, unknown>} [params]
 * @returns {{ model: any, R: any }}
 */
export function resolveModel(file, params = {}) {
  const at = MODEL_FILE.exec(file);
  if (!at) throw new Error(`${file} is not a model of src/content/simulation/models`);
  const model = loadData(at[1]);
  return { model, R: SFXModel.resolve(model, params, evaluate) };
}

/** The run of the situation last asked for: its key (the file and the params) and the run. @type {{ key: string, got: { model: any, R: any, run: any } } | null} */
let last = null;
/**
 * The model a file holds, resolved at the params given and run: the same run a page plays at that situation (the engine is deterministic). The
 * run of the situation last asked for is kept, so asking again at the same situation reads it; nothing is written.
 * @param {string} file @param {Record<string, unknown>} [params] @returns {{ model: any, R: any, run: any }}
 */
export function runModel(file, params = {}) {
  const key = JSON.stringify([file, params]);
  if (last?.key === key) return last.got;
  const { model, R } = resolveModel(file, params);
  const got = { model, R, run: R.found.length ? null : SFXModel.run(R) };
  last = { key, got };
  return got;
}

/**
 * A measure of a run on a grid of its time ({ from, step, n }: n points of step seconds from from), as its series and its rows (one for each
 * instance of a stage that is per a population); null when the run cannot measure it here (a stage this situation does not stand). A measure of
 * replies (of: reply) is a quantile of observations, so it also says its window's p95 from the observations themselves: every reply in the grid's
 * window, not the p95 of each point's own quantile, with how many replies there were, and the same for each instance (each partner), by its name.
 * @param {any} run @param {any} m the measure, as the model declares it @param {{ from: number, step: number, n: number }} grid
 * @returns {{ series: number[], rows?: number[][], p95?: number, observed?: { from: number, to: number, count: number, rows: { name: string | null, count: number, p95: number }[] } } | null}
 */
export function measureOf(run, m, grid) {
  const got = SFXModel.measure(run, m, grid);
  if (got.found) return null;
  if (m.of !== 'reply') return { series: got.series, rows: got.rows };
  const from = grid.from, to = grid.from + grid.n * grid.step;
  const whole = SFXModel.measure(run, { ...m, q: 0.95, rows: true }, { from, step: to - from, n: 1 });
  const Q = run.requests, k = run.stageIndex.get(m.stage), callee = run.stages[k], counts = new Array(run.instances[k] || 1).fill(0);
  let count = 0;
  for (let q = 0; q < Q.item.length; q++) {
    const t = Q.reply[q];
    if (Number.isNaN(t) || t < from || t >= to) continue;
    count++;
    counts[callee.per ? run.memberOf(callee.per, run.items.member[Q.item[q]]) : 0]++;
  }
  return {
    series: got.series, rows: got.rows, p95: count ? whole.series[0] : 0,
    observed: { from, to, count, rows: counts.map((c, i) => ({ name: callee.per ? SFXModel.nameOf(run, callee.per, i) : null, count: c, p95: c ? whole.rows[i][0] : 0 })) },
  };
}

/**
 * What a scene that plays a model names that the model does not have: a population or a stage with units its populations count, a population a
 * member stands per (one of the scene's, declared before it), a state or a stage its piles hold, a stage its flows follow, a thing or a population a
 * flow goes from or to; what a population holds that the model's items do not carry; status reads (polls) where the model's items are not asked
 * after, from a population or to a thing the scene does not stand; attempts of a stage that is no call, from or expiring at a thing it does not
 * stand, in lanes of a population it does not have; and an object of the reads or the attempts the scene does not list. A stage may stand only in
 * some situations (a dispatch queue only with queued calls), so any stage the model declares may be named.
 * @param {any} scene @param {any} model the model as declared @param {any} R the model at the situation
 * @returns {string[]}
 */
export function modelProblems(scene, model, R) {
  /** @type {string[]} */
  const out = [];
  const declared = new Map(model.stages.map((/** @type {any} */ s) => [s.id, s]));
  const things = new Set((scene.things ?? []).map((/** @type {any} */ t) => t.id)), pops = new Set();
  for (const p of scene.populations ?? []) {
    if (p.count.population && !R.populations[p.count.population]) out.push(`population ${p.id}: the model has no population ${p.count.population}`);
    if (p.count.units && !declared.get(p.count.units)?.units) out.push(`population ${p.id}: the model has no stage with units named ${p.count.units}`);
    if (p.per && !pops.has(p.per)) out.push(`population ${p.id}: it stands per ${p.per}, which is no population declared before it`);
    if (p.holds && model.arrivals.carries?.id !== p.holds.carried) out.push(`population ${p.id}: it holds ${p.holds.carried}, which the model's items do not carry`);
    pops.add(p.id);
  }
  for (const p of scene.piles ?? []) {
    for (const s of p.states) if (!R.states[s]) out.push(`pile ${p.id}: the model has no state ${s}`);
    if (p.stage && !declared.has(p.stage)) out.push(`pile ${p.id}: the model has no stage ${p.stage}`);
    if (p.per && !pops.has(p.per)) out.push(`pile ${p.id}: it stands per ${p.per}, which is no population of the scene`);
  }
  for (const f of scene.flows ?? []) {
    if (!declared.has(f.stage)) out.push(`flow ${f.id}: the model has no stage ${f.stage}`);
    for (const end of [f.from, f.to]) {
      if (end.thing && !things.has(end.thing)) out.push(`flow ${f.id}: the scene stands no thing ${end.thing}`);
      if (end.population && !pops.has(end.population)) out.push(`flow ${f.id}: the scene has no population ${end.population}`);
    }
  }
  const objects = new Set(scene.objects ?? []), Q = scene.polls, T = scene.attempts;
  if (Q) {
    if (!model.arrivals.polls) out.push(`polls: the model's items are not asked after (arrivals.polls)`);
    if (!pops.has(Q.from.population)) out.push(`polls: the scene has no population ${Q.from.population}`);
    if (!things.has(Q.to.thing)) out.push(`polls: the scene stands no thing ${Q.to.thing}`);
    if (!objects.has(Q.pile.object)) out.push(`polls: ${Q.pile.object} is none of the scene's objects`);
  }
  if (T) {
    if (declared.get(T.stage)?.kind !== 'call') out.push(`attempts: ${T.stage} is no call stage of the model`);
    for (const thing of [T.from.thing, T.expired.thing]) if (!things.has(thing)) out.push(`attempts: the scene stands no thing ${thing}`);
    if (!pops.has(T.lane.per)) out.push(`attempts: the scene has no population ${T.lane.per}`);
    if (!objects.has(T.lane.object)) out.push(`attempts: ${T.lane.object} is none of the scene's objects`);
  }
  return out;
}

// @ts-check
/**
 * The simulation engine (public/js/simulation-model.js) for the server: the same script a page runs, loaded once, so a figure resolves a model at
 * its situation with the very function the page then runs it with. A model is the application's content (src/content/simulation/models, each file
 * under contracts/content/simulation-model.schema.json, read through the contract-validating data loader); its formulas are read by the workspace
 * layer's math.
 *
 *   resolveModel(file, params)        { model, R }: the model as declared, and at a situation (R: its params over the defaults, every formula a
 *                                     number; R.found says what failed)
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

/**
 * What a scene that plays a model names that the model does not have: a population or a stage with units its populations count, a population a
 * member stands per (one of the scene's, declared before it), a state or a stage its piles hold, a stage its flows follow, a thing or a population a
 * flow goes from or to. A stage may stand only in some situations (a dispatch queue only with queued calls), so any stage the model declares may be
 * named.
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
  return out;
}

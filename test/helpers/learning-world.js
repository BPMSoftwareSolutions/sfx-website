// @ts-check
/**
 * The Scene Builder's business world, as the tests drive it: from the contracts' own examples (docs/testing.md section 2 rules 2
 * and 3), never typed here. The world-plan, world-brief and world-review contracts carry the model's answers; the System One
 * answer contract carries the answers to every question the conveyor asks about that plan for the lesson the world questions
 * declare (kept coherent by scripts/learning/scene-examples.mjs). The fake estate answers each request from those examples.
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { canonicalDigest } from '../../src/lib/authoring.js';
import { learningCatalog, learningCopy, learningModules, workbenchProjects } from '../../src/content/workbench.js';
import { Q } from '../../src/lib/learning-scene-world-plan.js';
import { responseSchemas } from '../../src/generated/scene-conveyor-response-schemas.js';
import { conveyorPolicy, worldQuestions } from '../../src/policy/learning-scene-conveyor.js';
import { sceneBuilderPolicy } from '../../src/policy/learning-scene-builder.js';
import { kitQuestions, worldBinding, worldVocabulary } from '../../src/policy/learning-world-kit.js';
import { landWorld, projectWorld } from '../../src/server/workbench/learning-world-episode.js';
import renderSceneBuilder from '../../src/views/pages/workbench-learning-scene-builder.js';
import { paths } from '../../src/views/workbench/menus.js';
import { contractId, contractValidator } from './contracts.js';

export const content = { modules: learningModules, catalog: learningCatalog };

/** A contract's own examples, by its file under contracts/. @param {string} file @returns {any[]} */
export const examplesOf = (file) => /** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema.examples ?? [];

const plan = examplesOf('workbench/scene-conveyor/world-plan.schema.json')[0];
/** Every System One answer set the examples hold for a grammar path, each one complete for its path. */
export const answerSets = examplesOf('workbench/scene-conveyor/system-one-answer.schema.json').map((e) => e.answers).filter((a) => a.grammar);
/** The world examples: the model's brief, plan and review, and the answer set that answers the plan's questions. */
export const world = {
  plan,
  brief: examplesOf('workbench/scene-conveyor/world-brief.schema.json')[0],
  answers: answerSets.find((a) => Object.hasOwn(a, Q.who(plan.people[0].id))),
};
assert.ok(world.plan && world.brief && world.answers, 'the world-plan, world-brief and System One answer contracts carry the world examples');

/** The examples the model stations answer with, by the response schema their request names (the conveyor's contracts). */
const modelAnswers = new Map(Object.entries(responseSchemas).map(([name, schema]) =>
  [canonicalDigest(schema), examplesOf(`workbench/scene-conveyor/${name}.schema.json`)[0]]));

/** @param {any} target @param {string} pointer @param {unknown} value */
function place(target, pointer, value) {
  const keys = pointer.split('/').slice(1);
  const last = /** @type {string} */ (keys.pop());
  let at = target;
  for (const key of keys) at = at[key] ??= {};
  at[last] = value;
  return target;
}

/**
 * The estate's answer to one admitted request, from the examples: a model request gets the example of the contract its response
 * schema names, inside the governed evidence carrier the policy points at; a typing request gets the answer set's answers to the
 * questions it asks.
 * @param {any} payload the admitted input @param {Record<string, any>} answers the System One answer set
 */
export function estateAnswer(payload, answers) {
  if (payload.modelRequest) {
    const value = modelAnswers.get(canonicalDigest(payload.modelRequest.responsePolicy.schema));
    assert.ok(value, 'the request names a response schema whose contract carries an example');
    const { evidence } = sceneBuilderPolicy;
    const output = {};
    place(output, evidence.requestId, payload.requestId);
    place(output, evidence.carrierPointer, evidence.carrier);
    place(output, evidence.dispositionPointer, evidence.success);
    return place(output, evidence.valuePointer, structuredClone(value));
  }
  return { status: conveyorPolicy.systemOneAnswered, answers: Object.fromEntries(Object.keys(payload.questions).map((key) => [key, answers[key]])) };
}

/** A fake estate for composeScene's invoke: every request answered at once, each answer kept by run and digest. @param {Record<string, any>} answers */
export function fakeInvoke(answers) {
  /** @type {{station: string, runId: string, digest: string}[]} */
  const calls = [];
  /** @param {any} request */
  async function invoke({ station, payload }) {
    const output = estateAnswer(payload, answers);
    const runId = randomUUID();
    const digest = canonicalDigest(output);
    calls.push({ station, runId, digest });
    return { state: /** @type {const} */ ('output'), runId, digest, output };
  }
  return { invoke, calls };
}

/** The declared lesson's vocabulary, as the Scene Builder composes with it. */
export const vocabulary = () => ({ ...worldVocabulary(worldBinding, content), questions: worldQuestions });

/** The world example's landing record: what the conveyor hands landWorld after its stations answer from the examples. */
export function worldRecord() {
  const vocab = vocabulary();
  const description = world.plan.logline;
  const kit = kitQuestions(description, world.plan, world.answers);
  return { vocab, input: { id: 'c' + randomBytes(6).toString('hex'), description, brief: world.brief, plan: structuredClone(world.plan),
    answers: world.answers, variants: kit.references(world.answers), runs: { compose: randomUUID(), type: randomUUID() } } };
}

/** The Scene Builder page as the app renders it for the Studio's own project, with the given builder view data. @param {Record<string, any>} builder */
export function renderBuilder(builder) {
  // The project that hosts the Studio, as the workbench declares it.
  const { id, name, color } = /** @type {any} */ (workbenchProjects.find((p) => p.id === learningCopy.project));
  const project = { id, name, color };
  const href = paths.learningSceneBuilder(project.id);
  const ctx = {
    path: href, asset: (/** @type {string} */ asset) => asset, origin: 'http://127.0.0.1',
    data: { project, nav: { pinned: [], projects: [], groups: [], archivedCount: 0 }, network: { state: /** @type {any} */ (contractValidator().getSchema(contractId('workbench/view.schema.json')))?.schema.$defs.networkState.properties.state.enum[0], capability: sceneBuilderPolicy.capabilityId, namespace: sceneBuilderPolicy.namespaceId }, builder: { href, ...builder } },
  };
  return String(renderSceneBuilder(/** @type {any} */ (ctx)));
}

/** The normal Studio frame and player, rendered once with the landed world example in its training edition. */
export function worldMarkupExample() {
  const { input, vocab } = worldRecord();
  const { artifact, findings } = landWorld(input, vocab);
  assert.deepEqual(findings, []);
  return renderBuilder({ state: 'landed', description: input.description, training: true, world: projectWorld(artifact, content) });
}

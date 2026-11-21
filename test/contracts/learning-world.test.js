// @ts-check
/**
 * The Scene Builder's business world, driven by the contracts' own examples (test/helpers/learning-world.js): what no schema states,
 * proven from the data alone. The conveyor runs every station against a fake estate answering from the examples and lands the
 * episode by reference; the landing holds a shot to the label budget the noise policy declares; every object's footprint covers
 * what the engine draws of it; the landed page provides every hook its scripts declare. Nothing is typed here.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { objectFootprint } from '../../src/lib/learning-scene-noise.js';
import { fill } from '../../src/lib/learning-scene-world-plan.js';
import { SFXSimulate } from '../../src/lib/learning-world-scripts.js';
import { spatialObjects } from '../../src/policy/learning-spatial.js';
import { worldPolicy } from '../../src/policy/learning-world.js';
import { figures, machines, worldBinding } from '../../src/policy/learning-world-kit.js';
import { landWorld, projectWorld } from '../../src/server/workbench/learning-world-episode.js';
import { composeScene } from '../../src/server/workbench/learning-scene-conveyor.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { content, fakeInvoke, renderBuilder, world, worldMarkupExample, worldRecord } from '../helpers/learning-world.js';
import { HOOK_FILES, assertClientHooks, declaredHooks, renderedHookTargets } from '../helpers/markup.js';

test('a world composition answers every station from the examples and lands its episode by reference', async () => {
  const { vocab, input } = worldRecord();
  const estate = fakeInvoke(world.answers);
  /** @type {any[]} */
  const sent = [];
  /** @type {any[]} */
  const receipts = [];
  const { grammar, artifact, evidence } = await composeScene({
    id: input.id, description: input.description, worldVocabulary: vocab,
    landWorld: (record) => landWorld(record, vocab),
    observe: (receipt) => { receipts.push(receipt); },
    invoke: (request) => { sent.push(request.payload); return estate.invoke(request); },
  });
  assert.equal(grammar, world.answers.grammar.choice);
  assert.deepEqual(receipts, evidence, 'every receipt the composition observed is its evidence');
  for (const call of estate.calls) assert.ok(evidence.some((r) => r.runId === call.runId && r.digest === call.digest), 'each answer is kept by run and digest');
  assertContract(contractId('workbench/learning-world-artifact.schema.json'), artifact, 'the landed episode');
  assert.ok(estate.calls.some((call) => call.runId === artifact.episode.title.run), 'the episode names the run that composed it');

  // The models were told who the world's people are: every cast character's name reaches a system message.
  const systems = sent.flatMap((p) => p.modelRequest?.interaction.messages.filter((/** @type {any} */ m) => m.role === 'system').map((/** @type {any} */ m) => m.content) ?? []);
  for (const character of vocab.cast.characters) assert.ok(systems.some((text) => text.includes(vocab.bw.textOf(character.name).text)), 'the cast reaches the models');

  // The episode teaches the lesson the world questions declare, and its two choices play different outcomes under its condition.
  const projected = projectWorld(artifact, content);
  for (const [key, value] of Object.entries(worldBinding)) assert.equal(projected.episode.teaches[key], value);
  const { simulation, story, decisions } = projected.episode;
  const outcome = (/** @type {string} */ option) => SFXSimulate.evaluate(simulation, story.condition, simulation.clock.at(-1), option).rows.map((/** @type {any} */ r) => r.state);
  const [first, second] = decisions[0].options.map((/** @type {any} */ o) => outcome(o.id));
  assert.notDeepEqual(first, second, 'the decision’s options are told apart by what they make happen');
});

test('a shot framing more than the label budget allows is sent back to the plan, naming the beat', () => {
  const { vocab, input } = worldRecord();
  const [beat] = input.plan.beats;
  const framed = new Set(beat.focus);
  for (const id of [...input.plan.parts, ...input.plan.people].map((x) => x.id)) {
    if (framed.size + worldPolicy.pickedLabels > worldPolicy.labelBudget) break;
    framed.add(id);
  }
  assert.ok(framed.size + worldPolicy.pickedLabels > worldPolicy.labelBudget, 'the plan example declares enough to frame past the budget');
  beat.focus = [...framed];
  const { findings, artifact } = landWorld(input, vocab);
  assert.equal(artifact, undefined);
  assert.ok(findings.includes(fill(worldPolicy.findings.labelBudget, { id: beat.id })), 'the finding is the policy’s, for that beat');
});

test('every object footprint covers every vertex its parts and joints draw at home', () => {
  const { geometry, math: { model, xform }, parts } = /** @type {any} */ (globalThis).SFXSpatialEngine;
  const types = [...Object.entries(spatialObjects.types), ...Object.entries(figures), ...Object.entries(machines)];
  assert.ok(types.length);
  for (const [id, type] of types) {
    const radius = objectFootprint(/** @type {any} */ (type));
    const drawn = [.../** @type {any} */ (type).parts, ...(/** @type {any} */ (type).rig?.joints ?? []).flatMap((/** @type {any} */ joint) => joint.parts)];
    for (const instance of parts.expand(drawn)) {
      const { positions } = geometry(instance.mesh, parts.meshParameter(instance));
      const transform = model(instance.at, instance.size, instance.rotate);
      for (let i = 0; i < positions.length; i += 3) {
        const [x, , z] = xform(transform, positions.slice(i, i + 3));
        assert.ok(Math.hypot(x, z) <= radius + 1e-9, `${id}: a vertex lies outside its footprint`);
      }
    }
  }
});

test('the landed world page provides every hook the scripts it adds declare', () => {
  const scripts = (/** @type {string} */ html) => new Set([...html.matchAll(/<script\b[^>]*\bsrc="\/([^"]+)"/g)].map((m) => `public/${m[1]}`));
  const html = worldMarkupExample();
  // The scripts the landed world adds to its page, beside those every Scene Builder page loads; site-wide scripts are measured
  // across the whole site by the observed suite.
  const before = scripts(renderBuilder({ state: 'empty', description: '' }));
  const added = [...scripts(html)].filter((script) => !before.has(script));
  const files = HOOK_FILES.filter((file) => added.includes(declaredHooks(file).script));
  assert.ok(files.length, 'the page loads scripts that declare hooks');
  const targets = renderedHookTargets(html);
  for (const file of files) assertClientHooks(file, targets);
});

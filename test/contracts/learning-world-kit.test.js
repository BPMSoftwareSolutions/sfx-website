// @ts-check
/**
 * The business world's asset kit held to its data (docs/testing.md rules 2 and 8): what its contract cannot say, proven from the
 * kit's own data alone. Every base figure and machine the kit assembles, and every component option the kit declares for it, is
 * walked from src/content/learning-world-kit.json (the file the contract governs); the slots a group offers, the options of a
 * slot, the mounts a fitting needs and the actions a base's rig carries all come from that data. Nothing is typed here: not an id,
 * an option, a slot or an action.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from '../../src/lib/data.js';
import { NEW, Q } from '../../src/lib/learning-scene-world-plan.js';
import { figures, machines, kitQuestions, kitVariant } from '../../src/policy/learning-world-kit.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { rigProblems } from '../helpers/rigs.js';
import { world } from '../helpers/learning-world.js';

const kit = loadData('content/learning-world-kit.json');
const kitContract = contractId('content/learning-world-kit.schema.json');
const components = kit.components;
const groups = { people: figures, machines };

/** The slots a base offers: its group's slots, a fitting only where the kit declares a mount for the base. */
const slotsOf = (/** @type {string} */ group, /** @type {string} */ base) =>
  components.groups[group].slots.filter((/** @type {string} */ slot) => slot !== 'fitting' || Object.hasOwn(components.mounts, base));

/** Every base the kit assembles with the selections its data declares for it: one option at a time, then every slot together. */
const cases = Object.entries(groups).flatMap(([group, bases]) => Object.entries(bases).flatMap(([base, source]) => {
  const slots = slotsOf(group, base);
  const single = slots.flatMap((/** @type {string} */ slot) => Object.keys(components.parts[slot]).map((option) => ({ base, source, label: `${slot}:${option}`, choices: { [slot]: option } })));
  const together = { base, source, label: 'every slot together', choices: Object.fromEntries(slots.map((/** @type {string} */ slot) => [slot, Object.keys(components.parts[slot])[0]])) };
  return [...single, together];
}));

/** The actions a base's rig carries are the ones its variants must keep playing. */
const actionsOf = (/** @type {any} */ source) => Object.keys(source.rig.actions);

test('the kit assembles a base for each person and machine recipe, and every group offers options', () => {
  assert.deepEqual(Object.keys(figures).sort(), Object.keys(kit.people).sort());
  assert.deepEqual(Object.keys(machines).sort(), Object.keys(kit.machines).sort());
  assert.ok(cases.length > 0);
  for (const group of Object.keys(groups)) {
    for (const slot of components.groups[group].slots) assert.ok(Object.keys(components.parts[slot]).length > 0, `${group} offers ${slot} without an option`);
  }
});

test('the original of every base is the base itself, with no reference', () => {
  for (const [group, bases] of Object.entries(groups)) {
    for (const [base, source] of Object.entries(bases)) {
      for (const choices of [{}, Object.fromEntries(slotsOf(group, base).map((/** @type {string} */ slot) => [slot, 'original']))]) {
        const original = kitVariant(base, choices);
        assert.equal(original.id, base);
        assert.equal(original.ref, null);
        assert.equal(original.type, source);
      }
    }
  }
});

test('every component option of every base builds a distinct variant that replays from its reference and keeps the base\'s rig sound', () => {
  const ids = new Map();
  for (const { base, source, label, choices } of cases) {
    const name = `${base} ${label}`;
    const variant = kitVariant(base, choices);
    assert.notEqual(variant.id, base, `${name} has the base's id`);
    assert.ok(!ids.has(variant.id), `${name} has the id of ${ids.get(variant.id)}`);
    ids.set(variant.id, name);
    assert.deepEqual(variant.ref, { base, ...choices }, `${name} is referenced by its base and its selections alone`);
    assertContract(`${kitContract}#/$defs/variantReference`, variant.ref, `${name} reference`);
    const reference = JSON.parse(JSON.stringify(variant.ref));
    assert.deepEqual(kitVariant(reference.base, reference), variant, `${name} replays from its reference`);
    const problems = rigProblems(variant.id, variant.type.parts, variant.type.rig, { wanted: actionsOf(source) });
    assert.deepEqual(problems, [], `${name}\n${problems.join('\n')}`);
  }
});

test('a plan\'s people and machines are each asked their components, and the answers become references the kit replays', () => {
  // The world-plan contract's example and the System One answers to it, from the contracts' own examples.
  const input = { description: world.plan.logline, plan: world.plan, answers: world.answers };
  const [place] = input.plan.places;
  const plan = {
    ...input.plan,
    machines: Object.entries(machines).map(([base, machine]) => ({ id: base, name: machine.label, is: machine.meaning, near: place.id, does: machine.meaning })),
  };
  assertContract(contractId('workbench/scene-conveyor/world-plan.schema.json'), plan, 'the plan with the kit\'s machines');
  const bases = { ...input.answers };
  for (const base of Object.keys(machines)) bases[Q.machine(base)] = { choice: base };
  const station = kitQuestions(input.description, plan, bases);

  const asked = [
    ...plan.people.filter((/** @type {any} */ person) => bases[Q.who(person.id)]?.choice === NEW).map((/** @type {any} */ person) => ({ id: person.id, group: 'people', base: bases[Q.figure(person.id)].choice })),
    ...plan.machines.map((/** @type {any} */ machine) => ({ id: machine.id, group: 'machines', base: bases[Q.machine(machine.id)].choice })),
  ];
  assert.deepEqual(station.request.state.assets.map((/** @type {any} */ asset) => asset.id), asked.map((asset) => asset.id));
  assert.equal(Object.keys(station.request.questions).length, asked.reduce((sum, asset) => sum + slotsOf(asset.group, asset.base).length, 0), 'one question for each slot of each asked asset');

  const isComponent = (/** @type {string} */ option) => Object.values(components.parts).some((slot) => Object.hasOwn(slot, option));
  /** @param {(options: string[]) => string} pick */
  const answer = (pick) => Object.fromEntries(Object.entries(station.request.questions).map(([id, question]) => [id, { choice: pick(Object.keys(question.criteria)) }]));
  // Choosing the original everywhere keeps every base as it is.
  const kept = station.references(answer((options) => /** @type {string} */ (options.find((option) => !isComponent(option)))));
  for (const asset of asked) assert.deepEqual(Object.keys(kept[asset.id]), ['base'], `${asset.id} keeps its base`);
  // Choosing a component everywhere makes each reference a selection the kit replays.
  const references = station.references(answer((options) => /** @type {string} */ (options.find(isComponent))));
  for (const asset of asked) {
    const reference = references[asset.id];
    assert.equal(reference.base, asset.base);
    assert.deepEqual(Object.keys(reference).slice(1).sort(), slotsOf(asset.group, asset.base).sort(), `${asset.id} selects every slot it was asked`);
    assertContract(`${kitContract}#/$defs/variantReference`, reference, `${asset.id} reference`);
    const variant = kitVariant(reference.base, reference);
    assert.notEqual(variant.id, asset.base);
    assert.deepEqual(kitVariant(reference.base, JSON.parse(JSON.stringify(variant.ref))), variant);
  }
});

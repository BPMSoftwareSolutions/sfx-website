// @ts-check
/**
 * The SRE dashboard's world drawn from the shipped data, without a page (the SRE spatial simulation product specification,
 * designs/simulation-layer/SRE-Spatial-Simulation-Product-Specification.md: POP01 to POP08, AC01, AC02, AC05 and AC23's counts). For each situation
 * the walk of the world holds in the app (scripts/learning/walk-sre-world.mjs: 100 and 682 stores, three regions with five partners, and 10,000
 * stores), the workspace is drawn with its figures, and its world's Spatial view is read from the figure it draws:
 *   - the figure carries the run of the model the workspace's simulation names, resolved at the params the situation gives it, with nothing found;
 *   - every population the world stands by the model's counts exactly the situation's input the simulation passes for it, past any range's reach,
 *     and its members' names are as many and all different;
 *   - nothing the world stands in place of stands in the scene, nor anything on it;
 *   - every word of the run's find drawn is the world's own.
 * Every expectation is read from the data (the workspace, its simulation, the infographic's world, the model); nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workspaceLayer } from '../../src/policy/workspace.js';
import { infographicLayer } from '../../src/policy/infographic.js';
import { renderWorkspace } from '../../src/lib/workspace/render.js';
import { workspaceFigures } from '../../src/views/workbench/workspace-figures.js';
import { resolveModel, SFXModel } from '../../src/lib/simulation.js';
import { icon, iconNames } from '../../src/views/workbench/icons.js';
import { languageById } from '../../src/policy/learning-source.js';
import { jsonAttributes } from '../helpers/workbench-learning.js';

/** The workspace layer as the dashboard's page draws with it: the app's glyphs and languages. */
const layer = { ...workspaceLayer, icon, iconNames, languageById };
/** The workspaces that run a model, and the infographics whose world plays one. */
const runs = Object.entries(workspaceLayer.workspaces).filter(([, ws]) => /** @type {any} */ (ws).simulation);
const worlds = Object.values(infographicLayer.infographics).filter((x) => /** @type {any} */ (x).world);

/** The situations the walk holds in the app: its default scenarios, and the larger declared populations it is asked for. */
const SITUATIONS = [
  { stores: '100', batches: '3', peak: '35', reads: '84', range: 'h6', 'pod-floor': '4' },
  { stores: '682', batches: '3', peak: '35', reads: '84', range: 'h6', 'pod-floor': '4' },
  { stores: '100', regions: '3', partners: '5' },
  { stores: '10000' },
];

test('a world stands exactly what the run of its situation counts, each member its own', () => {
  assert.ok(runs.length > 0, 'a workspace runs a model');
  assert.ok(worlds.length > 0, 'an infographic stands a world');
  for (const [id] of runs) {
    for (const situation of SITUATIONS) {
      const ws = /** @type {any} */ (workspaceLayer.workspaces[id]);
      // Every switch on, as a person turns on the Reveal flow, so the world's figure is drawn.
      const switches = Object.fromEntries(Object.entries(ws.inputs ?? {}).filter(([, d]) => /** @type {any} */ (d).kind === 'switch').map(([name]) => [name, 'on']));
      const drawn = renderWorkspace(layer, id, { inputs: { ...situation, ...switches }, figures: workspaceFigures(`/w/${id}`, {}, undefined), workspaceHref: `/w/${id}` });
      const at = `${id} at ${new URLSearchParams(situation)}`;
      assert.deepEqual(drawn.findings, [], `${at}: the workspace draws without a finding`);
      const sim = /** @type {any} */ (drawn.simulation);
      assert.equal(sim.file, ws.simulation.file, `${at}: the run is of the model its simulation names`);
      const figures = jsonAttributes(drawn.html, 'data-sl-data').filter((d) => d && d.scene?.model);
      const drawnInputs = drawn.values;
      assert.ok(figures.length > 0, `${at}: a figure stands the world`);
      for (const D of figures) {
        const { scene, model: R } = D, source = /** @type {any} */ (worlds.find((x) => /** @type {any} */ (x).world.model.file === scene.model.file)), world = source.world;
        // The figure's run is the situation's: the model resolved at the simulation's params, with nothing found.
        const { R: again } = resolveModel(sim.file, sim.params);
        assert.deepEqual(R, JSON.parse(JSON.stringify(again)), `${at}: the figure carries the run of the situation's params`);
        assert.deepEqual(R.found, [], `${at}: the model resolves with nothing found`);
        // Every population counted by the model's stands the situation's input of its name, which the simulation passes to it as it is, however far
        // past a range's reach the count asked for is.
        for (const p of scene.populations.filter((/** @type {any} */ x) => x.count.population)) {
          const pop = R.populations[p.count.population], name = p.count.population, asked = /** @type {Record<string, string>} */ (situation)[name];
          if (ws.simulation.params[name] === `{${name}}`) assert.equal(pop.count, drawn.values[name], `${at}: ${p.id} counts the situation's ${name}`);
          if (asked !== undefined) assert.equal(pop.count, Number(asked), `${at}: ${p.id} stands the count asked for`);
          const run = SFXModel.run(R), names = new Set(Array.from({ length: pop.count }, (_, m) => SFXModel.nameOf(run, p.count.population, m)));
          assert.equal(names.size, pop.count, `${at}: every member of ${p.id} has its own name`);
        }
        // Every object the world stands (its things, its populations, what they hold, its piles) is one the figure carries the type of.
        const named = [...scene.things.map((/** @type {any} */ t) => t.object), ...scene.populations.flatMap((/** @type {any} */ p) => [p.object, ...(p.holds ? [p.holds.object] : [])]), ...(scene.piles ?? []).map((/** @type {any} */ p) => p.object)];
        for (const o of named) assert.ok(scene.objects.includes(o) && D.types[o], `${at}: the figure carries the type of ${o}`);
        // Nothing the world stands in place of stands, nor anything on it.
        const standing = new Set(scene.things.map((/** @type {any} */ t) => t.id));
        const standIns = [...(world.model.stands ?? []), ...world.populations.flatMap((/** @type {any} */ p) => [...(p.stands ?? []), ...(p.holds?.stands ?? [])])];
        for (const r of standIns) assert.ok(!standing.has(r), `${at}: ${r}, which the world's members stand in place of, does not stand`);
        // Every situation element of the workspace stands in the world: its own object, or the members, tokens or held records that stand in its
        // place; and its value reads in the world itself, on the plaque that prints the words the workspace gives its element.
        const things = new Map(source.things.map((/** @type {any} */ t) => [t.id, t]));
        for (const input of Object.keys(drawnInputs)) {
          assert.ok(standing.has(input) || standIns.includes(input), `${at}: the situation's ${input} stands in the world`);
          const plaque = scene.things.find((/** @type {any} */ t) => t.id === `${input}-plaque`), words = things.get(input)?.faces?.[things.get(input)?.spatial?.plaque?.face];
          assert.ok(plaque, `${at}: the situation's ${input} has its plaque`);
          const printed = plaque.faces[Object.keys(plaque.faces)[0]].lines.map((/** @type {any} */ l) => l.text);
          assert.ok(printed.includes(things.get(input).label), `${at}: ${input}'s plaque names it`);
          if (typeof words === 'string' && !/[{@]/.test(words)) assert.ok(printed.length === 2, `${at}: ${input}'s plaque prints its value`);
        }
        // The find's words are the world's own.
        for (const word of [world.model.words.find, world.model.words.findButton]) assert.ok(drawn.html.includes(`>${word}<`), `${at}: the find says "${word}" as the world does`);
      }
    }
  }
});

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
 *   - every word of the run's find drawn is the world's own, and a world whose members hold records draws Show its receipts in their words.
 * And every occurrence of the run is its own (the specification: every batch, attempt and transaction individually addressable), at the same
 * situations and with 6,000 and with 24 transactions a store a day: each receipt a store records waits at its store or rides in exactly one of its
 * batches, each batch carrying what its store recorded since its previous one, its last receipt recorded before it was sent and the next one after;
 * each batch is asked after as many times as the situation's reads, never before it arrived; each batch's attempts are numbered 1, 2, ... in the order
 * they start. And the dashboard reads the same run: every signal the simulation names a measure for is that measure on the signal's own grid, the
 * partner reply's p95 is the p95 of every reply the run recorded in the window (counted here from the run's own requests), and every derived value
 * that names it is worked from it.
 * Every expectation is read from the data (the workspace, its simulation, the infographic's world, the model); nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workspaceLayer } from '../../src/policy/workspace.js';
import { infographicLayer } from '../../src/policy/infographic.js';
import { renderWorkspace } from '../../src/lib/workspace/render.js';
import { workspaceFigures } from '../../src/views/workbench/workspace-figures.js';
import { resolveModel, runModel, SFXModel } from '../../src/lib/simulation.js';
import { evaluate } from '../../src/lib/workspace/math.js';
import { statOf } from '../../src/lib/workspace/signals.js';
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
/** The situations whose occurrences are held: the walk's, and a store's day at 6,000 transactions and at 24. */
const LOADS = [SITUATIONS[0], SITUATIONS[1], { ...SITUATIONS[0], transactions: '6000' }, { ...SITUATIONS[0], transactions: '24' }];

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
        const named = [...scene.things.map((/** @type {any} */ t) => t.object), ...scene.populations.flatMap((/** @type {any} */ p) => [p.object, ...(p.holds ? [p.holds.object] : [])]), ...(scene.piles ?? []).map((/** @type {any} */ p) => p.object), ...(scene.polls ? [scene.polls.pile.object] : []), ...(scene.attempts ? [scene.attempts.lane.object] : [])];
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
        // The find's words are the world's own; a world whose members hold records offers Show its receipts, in the world's words.
        for (const word of [world.model.words.find, world.model.words.findButton]) assert.ok(drawn.html.includes(`>${word}<`), `${at}: the find says "${word}" as the world does`);
        if (scene.populations.some((/** @type {any} */ p) => p.holds?.open)) assert.ok(drawn.html.includes('data-sl-open-run') && drawn.html.includes(`>${world.model.words.show}<`), `${at}: the run's card offers ${world.model.words.show}`);
      }
    }
  }
});

/** What a formula of a workspace names, as its records give it: an input, a result or derived value, a decision's pick or own value, a signal's statistic. @param {any} drawn */
const lookupOf = (drawn) => (/** @type {string} */ name) => {
  const d = drawn.data;
  if (name in drawn.values) return drawn.values[name];
  if (d.facts[name]) return d.facts[name].value;
  if (d.decisions[name]) return d.decisions[name].pick;
  const stat = statOf(d.signals, name);
  if (stat !== undefined) return stat;
  for (const k of Object.keys(d.decisions)) if (name.startsWith(`${k}-`)) return d.decisions[k][name.slice(k.length + 1)];
  return undefined;
};

test('every occurrence of the run is its own, and the dashboard reads the same run', () => {
  for (const [id] of runs) {
    const ws = /** @type {any} */ (workspaceLayer.workspaces[id]), map = ws.simulation.signals ?? {};
    for (const situation of LOADS) {
      const drawn = renderWorkspace(layer, id, { inputs: situation, recordsOnly: true }), at = `${id} at ${new URLSearchParams(situation)}`;
      assert.deepEqual(drawn.findings, [], `${at}: the workspace draws without a finding`);
      const sim = /** @type {any} */ (drawn.simulation), { R, run } = runModel(sim.file, sim.params), I = run.items, C = R.arrivals.carries, src = R.arrivals.from;
      if (situation.transactions !== undefined) assert.equal(C.each, Number(situation.transactions), `${at}: each store records the transactions asked for`);
      // Each receipt waits at its store or rides in exactly one batch: the batches of a store carry its records in turn, none missed, none twice.
      for (let m = 0; m < R.populations[src].count; m++) {
        let next = SFXModel.pending(run, m, 0).from;
        for (let x = run.memberFrom[m]; x < run.memberFrom[m + 1]; x++) {
          const i = run.memberOrder[x], sent = I.arrive[i], before = SFXModel.pending(run, m, sent - 1e-6), carried = I.carried[i];
          assert.equal(before.from, next, `${at}: ${SFXModel.idOf(run, i)} carries from where its store's previous batch stopped`);
          assert.equal(before.count, carried, `${at}: ${SFXModel.idOf(run, i)} carries what its store had waiting`);
          if (carried > 0) assert.ok(SFXModel.recordOf(run, m, next + carried - 1).at <= sent, `${at}: ${SFXModel.idOf(run, i)}'s last receipt was recorded before it was sent`);
          assert.ok(SFXModel.recordOf(run, m, next + carried).at > sent, `${at}: the receipt after ${SFXModel.idOf(run, i)}'s last was recorded after it was sent`);
          next += carried;
        }
        assert.equal(SFXModel.pending(run, m, R.time.end).from, next, `${at}: what store ${m} holds at the end starts where its last batch stopped`);
      }
      // Each batch is asked after as many times as the situation's reads, never before it arrived; its attempts are numbered in the order they start.
      for (let i = 0; i < run.N; i++) {
        const polls = SFXModel.item(run, i).polls;
        assert.equal(polls.count, R.arrivals.polls.count, `${at}: every batch is asked after as the situation says`);
        assert.ok(polls.first > I.arrive[i] && polls.every > 0, `${at}: ${SFXModel.idOf(run, i)} is asked after once it arrived`);
        for (let y = run.attemptsFrom[i]; y < run.attemptsFrom[i + 1]; y++) {
          const a = run.attemptsOrder[y];
          assert.equal(run.attempts.no[a], y - run.attemptsFrom[i] + 1, `${at}: ${SFXModel.idOf(run, i)}'s attempts are numbered in order`);
          assert.ok(run.attempts.start[a] >= I.arrive[i], `${at}: ${SFXModel.idOf(run, i)}'s attempt ${run.attempts.no[a]} starts after it arrived`);
        }
      }
      // The dashboard reads the run: every signal it draws that the simulation names a measure for is that measure on the signal's own grid.
      const signals = drawn.data.signals, day = Math.floor(R.time.end / 86400) * 86400;
      for (const [name, { measure }] of Object.entries(/** @type {Record<string, { measure: string }>} */ (map))) {
        const s = signals[name];
        if (!s) continue;
        const step = s.step * 60, n = s.series.length, got = SFXModel.measure(run, R.measures[measure], { from: day + s.end * 3600 - n * step, step, n });
        if (got.found) continue;
        assert.equal(s.measure, measure, `${at}: ${name} is the run's ${measure}`);
        if (R.measures[measure].of === 'reply') assert.ok(s.observed, `${at}: ${name}, a quantile of replies, says the replies it is of`);
        assert.deepEqual(s.series, got.series.map((/** @type {number} */ v) => Number(v.toFixed(s.digits))), `${at}: ${name} is the run's ${measure} on its own grid`);
      }
      // A quantile of replies says the p95 of every reply in the window, counted here from the run's requests; what is derived from it is worked from it.
      for (const [name, s] of Object.entries(/** @type {Record<string, any>} */ (signals))) {
        if (!s?.observed) continue;
        const Q = run.requests, xs = [];
        for (let q = 0; q < Q.item.length; q++) { const t = Q.reply[q]; if (!Number.isNaN(t) && t >= s.observed.from && t < s.observed.to) xs.push((t - Q.enq[q]) * (s.unit === 'ms' ? 1000 : 1)); }
        xs.sort((a, b) => a - b);
        const p95 = xs.length ? Number(xs[Math.min(xs.length - 1, Math.floor(xs.length * 0.95))].toFixed(s.digits)) : 0;
        assert.equal(s.observed.count, xs.length, `${at}: ${name} counts every reply the run recorded in its window`);
        assert.equal(s.p95, p95, `${at}: ${name}'s p95 is the p95 of the run's ${xs.length} replies`);
        const look = lookupOf(drawn);
        for (const [dn, dm] of Object.entries(/** @type {Record<string, any>} */ (drawn.data.facts))) {
          if (!drawn.data.derivedNames.includes(dn) || !String(dm.formula).includes(`{${name}-p95}`)) continue;
          assert.equal(dm.value, evaluate(dm.formula, (/** @type {string} */ k) => (k === `${name}-p95` ? p95 : look(k))), `${at}: ${dn} is worked from the run's p95`);
        }
      }
    }
  }
});

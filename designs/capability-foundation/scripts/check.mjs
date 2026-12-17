// node designs/capability-foundation/scripts/check.mjs
//   LIFECYCLE_USES=<id>[,<id>] checks the use cases named and skips what needs every one (the pinned screens, the review page)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { iconNames } from '../../../src/views/workbench/icons.js';
import { measure, said } from '../../../scripts/video/speech.mjs';
import { layoutCircuit, kernelOfProvider } from '../../circuit-maintenance/js/layout.js';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';
import { preview } from '../../circuit-maintenance/js/sej.js';
import { data, read, validator } from './lifecycle.mjs';
import { fold } from '../js/fold.js';
import { visible, endedRun, inherited, beatsOf, initial, main, seek, viewOf, useScene, findingsOf, fixtureOf, dockOf, dockOptsOf, worldOf } from '../js/view.js';
import { repairOf, proveRepair } from '../../circuit-maintenance/js/repair.js';
import { draftOf as dockDraftOf } from '../../circuit-maintenance/js/dock.js';
import { gherkinOf, featureOfGherkin, specOfPart, featureFindingsOf } from '../../circuit-maintenance/js/feature.js';
import fs from 'node:fs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';
const d = data(),
  L = d.lifecycle,
  V = validator(),
  s = initial(d),
  root = main(d),
  c = d.circuits[root];
const R0 = (r, key) => r.work.find((w) => w.key === key);
const check = (name, x) => {
  const test = V(name);
  assert(test(x), name + ' ' + JSON.stringify(test.errors));
};
execFileSync(process.execPath, [fileURLToPath(new URL('derive.mjs', import.meta.url)), '--check']);
for (const name of ['lifecycle', 'uses', 'look', 'surface', 'kinds']) check(name, d[name]);
// Every use case plays its own scene, and that scene names it.
for (const u of d.uses.uses) {
  check('scene', d.scenes[u.id]);
  assert.equal(d.scenes[u.id].use, u.id);
  assert.equal(d.scenes[u.id].id, u.plays.scene);
  assert.equal(d.scenes[u.id].start.run, u.runs[0]);
  for (const id of u.runs) assert.equal(d.runs[id].use, u.id, id);
}
const candidates = read('data/candidates.json');
check('candidates', candidates);
check('bindings', read('data/bindings.json'));
const served = L.foundations
  .flatMap((f) => f.providers)
  .filter((p) => p.where === 'estate')
  .map((p) => p.capability);
assert.deepEqual([...served, ...Object.keys(candidates.outside)].sort(), candidates.candidates.map((x) => x.id).sort());
assert.equal(L.excluded.length, 19);
assert.equal(candidates.candidates.length, L.read.declarations.count);
assert.equal(new Set(L.states.map((x) => x.receipt)).size, L.states.length);
assert.deepEqual(
  c.operations.map((x) => x.name),
  L.stages.map((x) => x.operation),
);
for (const x of Object.values(d.circuits)) check('circuit', x);
for (const op of c.operations) {
  const binding = JSON.parse(op.binding);
  assert.deepEqual(
    binding.guards.map(([id]) => id),
    L.guards,
  );
  for (const [id, digest] of [binding.provider, ...binding.guards, ...(binding.resume ? [binding.resume] : [])]) {
    const p = L.foundations.flatMap((f) => f.providers).find((p) => p.capability === id);
    assert(p);
    assert.equal(
      digest,
      d.circuits[id]?.source.definition ||
        p.digest ||
        'sha256:' + sha256(JSON.stringify({ need: p.need, does: p.does })),
    );
  }
}
for (const f of L.foundations)
  for (const p of f.providers) {
    assert(!L.excluded.some((x) => x.capability === p.capability));
    if (p.standing === 'served' && p.circuit) assert.equal(d.circuits[p.capability].source.definition, p.digest);
    if (p.where === 'estate')
      assert(
        candidates.candidates
          .find((x) => x.id === p.capability)
          ?.parts.some((x) => x.kind === 'CAPABILITY' && x.digest === p.digest),
        p.capability,
      );
    if (p.need) {
      const [design, id] = p.need.split('#');
      if (design !== 'capability-foundation')
        assert(
          read('../' + design + '/data/needs.json').needs.some((x) => x.id === id),
          p.need,
        );
      else assert(d.circuits[id]);
    }
  }
const providers = [...L.foundations.flatMap((f) => f.providers), ...L.nested];
for (const circuit of Object.values(d.circuits).filter((x) => x.namespace === 'design:catalogue')) {
  for (const p of circuit.providers) {
    const source = providers.find((x) => x.capability === p.id);
    assert(source, p.id);
    assert.equal(p.declared, source.standing === 'served', p.id);
  }
}
for (const p of L.nested) assert.equal(p.digest, d.circuits[p.capability].source.definition);
const layout = layoutCircuit(c, [], d.engine.look.layout, { edit: false, kernels: d.engine.kernels }),
  wires = layout.wires;
// Every circuit the view draws stands the runtime kernel that runs each provider over it, wired to it (its profile's, else the run's, through
// the generic capability invocation), each kernel with its language's mark.
for (const [id, circuit] of Object.entries(d.circuits)) {
  const lay = layoutCircuit(circuit, [], d.engine.look.layout, { edit: false, kernels: d.engine.kernels });
  for (const p of lay.parts.filter((x) => x.kind === 'provider')) {
    const want = kernelOfProvider(d.engine.kernels, p.key)?.kernel,
      into = lay.wires.filter((w) => w.from === p.t && w.kind === 'kernel');
    assert(into.length === 1 && into[0].to === 'kernel:' + want, id + ': provider ' + p.key + ' stands under no kernel ' + want);
  }
  for (const k of lay.parts.filter((x) => x.kind === 'kernel')) assert(d.engine.art[k.item.art]?.url, id + ': kernel ' + k.key + ' has no mark');
}
for (const r of Object.values(d.runs)) {
  check('run', r);
  const prior = inherited(d, r),
    steps = [...prior, ...r.stages],
    states = [],
    receipts = new Set(),
    seen = new Map();
  if (r.follows) {
    const parent = d.runs[r.follows.run];
    assert.equal(parent.digest, r.follows.digest);
    assert.deepEqual(parent.subject, r.subject);
    assert(parent.stages.some((x) => x.stage === r.follows.from && x.light === 'held'));
  }
  assert.deepEqual(
    r.stages.flatMap((x) => x.invoked),
    r.executions.slice(1).map((x) => x.key),
  );
  assert.deepEqual(
    r.work.map((x) => x.key),
    r.executions.slice(1).map((x) => x.key),
  );
  // Every SEJ a work wrote or changed answers, on its example, what the run says it answered, by the kernels' own evaluator.
  for (const w of r.work)
    for (const x of w.sej ?? []) {
      const at = r.id + '/' + w.key + ' ' + x.word;
      if (x.example) {
        assert.ok(x.after === null || 'answer' in x, at + ' has an example and no answer');
        if (x.after !== null) assert.deepEqual(preview(x.after, x.example), { value: x.answer }, at);
        if (x.before !== null && x.was !== undefined) assert.deepEqual(preview(x.before, x.example), { value: x.was }, at + ' before');
      }
      if (x.before !== null) assert.notDeepEqual(x.before, x.after, at);
    }
  for (const x of r.executions) {
    assert(d.circuits[x.capability], x.capability);
    assert(!seen.has(x.key));
    if (x.parent) {
      const parent = seen.get(x.parent);
      assert(parent);
      assert.equal(x.depth, parent.depth + 1);
      const w = r.work.find((w) => w.key === x.key);
      if (w.operation) assert(d.circuits[x.capability].operations.some((o) => o.name === w.operation));
      if (w.resume) {
        const cp = d.runs[w.resume.run].work.find((y) => y.checkpoint?.id === w.resume.checkpoint)?.checkpoint;
        assert(cp);
        assert.equal(w.resume.digest, cp.digest);
        if (r.answer) {
          assert.equal(cp.conversation, r.answer.conversation);
          assert.equal(cp.turn, r.answer.turn);
        }
        if (w.operation) assert.equal(w.operation, cp.operation);
      }
      if (w.source) assert(d.frames[w.source]);
      if (parent.parent && d.circuits[parent.capability].namespace === 'design:catalogue')
        assert(d.circuits[parent.capability].operations.some((o) => o.name === x.by && o.provider === x.capability));
    } else assert.equal(x.capability, root);
    seen.set(x.key, x);
  }
  let previous = null;
  for (const x of steps) {
    const t = x.receipt;
    if (t) {
      assert.equal(t.previous, previous);
      previous = t.digest;
      assert(!receipts.has(t.id));
      receipts.add(t.id);
      const state = L.states.find((y) => y.receipt === t.kind);
      assert.equal(state?.id, t.proves);
      if (state) {
        assert.equal(state.stage, x.stage);
        states.push(state.id);
      }
    }
    const direct = r.executions.filter((y) => x.invoked.includes(y.key) && y.parent === r.executions[0].key);
    assert.deepEqual(
      direct.map((y) => y.capability),
      x.calls,
    );
    for (const call of direct) assert.equal(call.by, x.stage);
  }
  assert.deepEqual([...states].sort(), [...r.end.states].sort());
  for (const o of r.end.obligations) if (o.met) assert(receipts.has(o.receipt));
  assert.equal(r.end.outcome, r.end.obligations.every((o) => o.met) ? 'FULFILLED' : 'HELD');
  if (r.answer) {
    const order = r.executions.map((x) => x.key),
      idx = [r.answer.producer, r.answer.observer, r.answer.reader].map((k) => order.indexOf(k));
    assert(idx[0] >= 0 && idx[0] < idx[1] && idx[1] < idx[2]);
    assert.equal(r.answer.digest, d.answers[r.id].digest);
  }
}
// The specs this design keeps (data/features) read back from their own Gherkin and hold the feature-spec contract; every capability a run
// specifies has one; every fixture a work runs ends where it's declared; every revealed part has its piece of the spec.
for (const f of fs.readdirSync(new URL('../data/features/', import.meta.url))) {
  const text = fs.readFileSync(new URL('../data/features/' + f, import.meta.url), 'utf8'),
    { spec } = featureOfGherkin(text);
  assert.equal(gherkinOf(spec), text, f);
}
for (const r of Object.values(d.runs)) {
  if (r.stages.some((x) => x.stage === 'specify')) assert(d.specs[r.subject.id], r.id + ' specifies a capability with no spec');
  for (const w of r.work) {
    // Every fixture run drawn is resolved through a kernel the host keeps, and every call it makes names the kernel that resolved it.
    const kernels = new Set(d.engine.kernels.kernels.map((k) => k.id));
    if (w.fixtures) for (const run of viewOf(d, { ...initial(d), run: r.id, through: w.key, modal: 'fixtures:' + w.key }).dialog.runs) {
      assert(run.run.holds, r.id + '/' + w.key + ' ' + run.run.label);
      assert(kernels.has(run.run.kernel), r.id + '/' + w.key + ' ' + run.run.label + ' is resolved through no kernel');
      for (const st of run.run.steps) if (st.kind === 'call' && !st.skipped) assert(kernels.has(st.resolution?.kernel), r.id + '/' + w.key + ' ' + run.run.label + ' ' + st.name + ' names no kernel');
    }
    for (const x of w.spec ?? []) assert(x.after.source ? d.specs[x.after.source] : x.after.story, r.id + '/' + w.key + ' changes a spec it cannot read');
  }
}
// No personal or health value reaches a model unredacted in any capability as the scenes leave it.
for (const id of Object.keys(d.sources)) if (d.specs[id]) for (const f of findingsOf(d, id)) assert.notEqual(f.rule, 'classified-to-model', id + ' sends ' + f.vars?.field + ' to ' + f.vars?.step + ' unredacted');
const digest = new Map(),
  encountered = new Set(),
  speech = read('../../src/policy/video-production.json').speech.rules;
// Each scene, replayed beat by beat from its start, ends complete: its last run fulfilled.
for (const u of d.uses.uses) {
useScene(d, s, u.id);
const beats = beatsOf(d);
assert.deepEqual(
  measure(beats, speech, (x) => said(x, { measured: true })),
  [],
  u.id,
);
for (let i = 0; i <= beats.length; i++) {
  seek(d, s, i);
  const v = viewOf(d, s),
    r = d.runs[s.run];
  check('view', v);
  // Every step that builds or updates a circuit shows what it did to the expressions, no exception.
  const doing = r.executions.find((x) => x.key === s.through);
  if (i && L.builds.includes(doing?.capability))
    assert(v.strip?.view, u.id + ' beat ' + i + ': ' + s.through + ' builds or updates a circuit and shows no transformation');
  if (i) {
    assert.equal(v.estate.chips.at(-1).key, s.through);
    encountered.add(s.run + '/' + s.through);
  }
  JSON.stringify(v, (k, x) => {
    if (k === 'glyph') assert(iconNames.includes(x), x);
    return x;
  });
  const has = (wires, from, to) =>
    wires.some((w) => (w.from === from && w.to === to) || (w.to === from && w.from === to));
  for (const { from, to } of v.circuit.route) assert(has(wires, from, to), from + ' → ' + to);
  for (const width of [d.look.phone, 1360]) {
    const last = visible(d, s).at(-1),
      placed = fold(layout, c, v.circuit.at, last?.calls[0], width - 56, d.look.fold);
    assert.equal(placed.parts.filter((x) => x.kind === 'operation').length, L.stages.length);
    for (const part of placed.parts)
      assert(part.x >= 0 && part.x + part.w <= placed.w && part.y >= 0 && part.y + part.h <= placed.h);
    for (const edge of placed.wires) assert(has(wires, edge.from, edge.to));
  }
  if (s.frame) assert(d.frames[s.frame]);
  const lit = v.canvas.rows.find((x) => x.id === 'states').chips.filter((x) => x.light !== 'off');
  if (r.answer && !v.estate.chips.some((x) => x.key === r.answer.reader))
    assert(!lit.some((x) => x.id === 'fulfilled'));
  if (endedRun(d, s))
    assert.deepEqual(
      lit.map((x) => x.id),
      r.end.states,
    );
  if (v.dialog?.reveal && d.specs[v.dialog.reveal.cap]) assert(specOfPart(d.specs[v.dialog.reveal.cap], v.dialog.reveal.part), u.id + ' beat ' + i + ' reveals no spec');
  if (v.dialog?.is === 'spec') assert.equal(v.dialog.gherkin, gherkinOf(d.specs[v.dialog.cap]));
  if (v.strip && R0(r, s.through)?.spec) assert(v.strip.view.spec || v.strip.view.telemetry || R0(r, s.through).spec.every((x) => JSON.stringify(x.before) === JSON.stringify(x.after)), u.id + ' beat ' + i + ' changes a spec the strip doesn’t show');
  // The repair agent's dock: each repair drawn is repairOf's and each proof proveRepair's, on the world the dock reads; every pattern card
  // counts what proveRepair proves, and cites the examples its drafts came from.
  if (v.dock) {
    const x = dockOf(d, s),
      world = worldOf(d, s),
      o = dockOptsOf(d, s);
    for (const it of x.estate ? x.view.queue : (x.view?.items ?? []).filter((y) => !y.state)) {
      assert.deepEqual(it.repair, repairOf(it.finding, world[it.key], { recipes: o.recipes, world }), u.id + ' beat ' + i + ' ' + it.id);
      if (it.proof) assert.equal(it.proof.holds, proveRepair(world, it.key, it.repair.edits, { specs: d.specs }).holds, u.id + ' beat ' + i + ' ' + it.id);
    }
    if (x.estate)
      for (const card of x.view.cards.filter((y) => y.its.length)) {
        assert.equal(card.proved, card.its.filter((y) => proveRepair(world, y.key, y.edits, { specs: d.specs }).holds).length, u.id + ' beat ' + i + ' ' + card.rule);
        if (o.learned.some((y) => y.rule === card.rule && y.words)) for (const y of card.its) assert(dockDraftOf(world, y, o).cites.length, card.rule + ' ' + y.id + ' cites no example');
      }
  }
  digest.set(u.id + '#' + v.player.beat, 'sha256:' + sha256(JSON.stringify(v)));
}
assert(endedRun(d, s), u.id);
assert.equal(d.runs[s.run].end.outcome, 'FULFILLED', u.id);
// Every repair approved, alone or as a pattern, holds: what it applied cleared its findings, raised none and left every fixture's end as it
// was. And the scene ends with nothing open: no dialog, no framed screen, no dock.
if (s.repair?.applied?.length) {
  const before = worldOf(d),
    after = worldOf(d, s),
    rules = new Set(s.repair.learned.map((x) => x.rule).concat(Object.keys(s.repair.done)));
  for (const k of Object.keys(after)) {
    if (JSON.stringify(before[k]) === JSON.stringify(after[k])) continue;
    const found = (w) => (w[k].feature ? featureFindingsOf(w[k].feature, w[k], { specs: d.specs }) : []);
    const was = found(before).map((f) => f.rule + '|' + f.at);
    assert(!found(after).some((f) => !was.includes(f.rule + '|' + f.at)), u.id + ' raises a finding on ' + k);
    assert(!found(after).some((f) => rules.has(f.rule)), u.id + ' leaves ' + k + ' with a finding it approved the repair of');
    for (const ex of after[k].examples ?? []) assert.equal(fixtureOf(d, after[k], ex, after).outcome, fixtureOf(d, before[k], ex, before).outcome, k + ' ' + ex.label);
  }
}
assert(!s.repair?.open && (!s.repair || (!s.modal && !s.frame)), u.id + ' ends with something open');
if (d.specs[u.subject.id] && d.sources[u.subject.id]) assert(!findingsOf(d, u.subject.id).some((x) => d.engine.sej.feature.rules[x.rule].level === 'block'), u.id + ' ends with a block-level spec finding');
}
for (const r of Object.values(d.runs))
  for (const x of r.executions.slice(1))
    assert(encountered.has(r.id + '/' + x.key), 'Missing visible call ' + r.id + '/' + x.key);
const all = !process.env.LIFECYCLE_USES;
const pins = read('data/screens.json');
check('screens', pins);
if (all) for (const p of pins.screens) assert.equal(p.facts.view, digest.get(p.scene + '#' + p.beat), p.id);
// No frozen panel (look.json panels): each pinned screen draws its panels with their handles, and no stylesheet the view loads sizes a
// declared panel along its dragged edge without reading its variable (a panel's element is its selector without :not() and :has()).
const P = d.look.panels;
// The repair agent's dock is a declared panel, resized by the shared splitter like every other.
assert(P.some((p) => p.id === 'agent' && p.selector === '#lc > .ag-dock'), 'the dock is no declared panel');
assert.equal(P.find((p) => p.id === 'player').size, d.look.player.height);
for (const p of pins.screens) assert(p.facts.panels.every((id) => P.some((x) => x.id === id)) && p.facts.panels.includes('canvas'), p.id);
for (const css of ['styles/lifecycle.css', '../circuit-maintenance/styles/circuit.css', '../api-catalogue-maintenance/styles/catalogue.css'])
  for (const [, sel, body] of fs.readFileSync(new URL('../' + css, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
    for (const p of P) {
      const el = p.selector.replace(/:(not|has)\([^)]*\)\)?/g, ''), dims = /left|right/.test(p.edge) ? ['width'] : ['height', 'max-height'];
      if (!sel.split(/,(?![^(]*\))/).some((x) => new RegExp(el.replace(/[.#()]/g, '\\$&') + '([.:\\[][^\\s>+~]*)?$').test(x.trim()))) continue;
      for (const [, prop, value] of body.matchAll(/(?:^|;)\s*([a-z-]+)\s*:\s*([^;]+)/g))
        assert(!dims.includes(prop) || P.some((x) => x.selector.startsWith(el) && value.includes('var(' + x.variable)), css + ' ' + sel.trim() + ' ' + prop + ' ignores ' + p.variable);
    }
// The review page (js/review.js): its words, its glyphs, and every scene and beat it opens.
const story = read('data/story.json');
check('story', story);
JSON.stringify(story, (k, x) => {
  if (k === 'glyph') assert(iconNames.includes(x), x);
  return x;
});
if (all)
  assert.deepEqual(
    story.scenes,
    d.uses.uses.map((u) => u.id),
  );
for (const [scene, beat] of [...story.screens.map((x) => [x.scene, x.after]), ...story.parts.flatMap((p) => p.beats)])
  if (all) assert(d.scenes[scene]?.chapters.some((c) => c.beats.some((b) => b.id === beat)), scene + '#' + beat);
// What the backend must add (data/needs.json): every need a lane names is recorded here, or shared by the design that records it,
// with the lanes that name it; the lifecycle itself relies on every lane. Each beat cited shows a stage of a lane the need serves.
const register = read('data/needs.json');
check('needs', register);
JSON.stringify(register, (k, x) => {
  if (k === 'glyph') assert(iconNames.includes(x), x);
  return x;
});
const lanes = (ref) => L.foundations.filter((f) => f.providers.some((p) => p.need === ref)).map((f) => f.id);
const named = [...new Set(L.foundations.flatMap((f) => f.providers).flatMap((p) => (p.need ? [p.need] : [])))];
const entries = [
  ...register.shared.map((x) => [x.need, x]),
  ...register.needs.map((x) => ['capability-foundation#' + x.id, x]),
];
assert.deepEqual(entries.map(([ref]) => ref).sort(), [...named, 'capability-foundation#' + root].sort());
for (const [ref, x] of entries) {
  assert.deepEqual([...x.foundations].sort(), ref.endsWith('#' + root) ? L.foundations.map((f) => f.id).sort() : lanes(ref).sort(), ref);
  const stages = new Set(L.foundations.filter((f) => x.foundations.includes(f.id)).flatMap((f) => f.stages));
  for (const cite of x.seen) {
    const [, scene, beat] = cite.match(/^capability-foundation\/([a-z0-9-]+)#([a-z0-9-]+)$/) ?? [];
    if (!all && !d.scenes[scene]) continue;
    const b = d.scenes[scene]?.chapters.flatMap((c) => c.beats).find((b) => b.id === beat);
    assert(b, cite);
    const run = d.runs[b.through.run];
    let e = run.executions.find((y) => y.key === b.through.execution);
    while (e.depth > 1) e = run.executions.find((y) => y.key === e.parent);
    assert(stages.has(e.by), ref + ' ' + cite);
  }
}
console.log(
  L.read.declarations.count +
    ' candidates, ' +
    Object.keys(d.circuits).length +
    ' circuits, ' +
    d.uses.uses.length +
    ' scenes, ' +
    Object.values(d.scenes).reduce((n, x) => n + beatsOf({ scene: x }).length, 0) +
    ' beats, ' +
    pins.screens.length +
    ' screen pins, ' +
    Buffer.byteLength(JSON.stringify(d)) +
    ' bytes in the lifecycle bundle',
);

// The code names roles of data/glyphs.json, never glyphs (circuit maintenance's glyph guard).
{ const { glyphCheck } = await import('../../circuit-maintenance/scripts/glyph-check.mjs'); const found = await glyphCheck(fileURLToPath(new URL('..', import.meta.url))); assert(found.length === 0, `every glyph is a role of data/glyphs.json:\n  ${found.join('\n  ')}`); }

// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
holdIntegration();

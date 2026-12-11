// node designs/capability-foundation/scripts/check.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { iconNames } from '../../../src/views/workbench/icons.js';
import { measure, said } from '../../../scripts/video/speech.mjs';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';
import { data, read, validator } from './lifecycle.mjs';
import { fold } from '../js/fold.js';
import { visible, endedRun, inherited, beatsOf, initial, main, seek, viewOf } from '../js/view.js';
const d = data(),
  L = d.lifecycle,
  V = validator(),
  s = initial(d),
  beats = beatsOf(d),
  root = main(d),
  c = d.circuits[root];
const check = (name, x) => {
  const test = V(name);
  assert(test(x), name + ' ' + JSON.stringify(test.errors));
};
execFileSync(process.execPath, [fileURLToPath(new URL('derive.mjs', import.meta.url)), '--check']);
for (const name of ['lifecycle', 'uses', 'scene', 'look', 'surface', 'kinds']) check(name, d[name]);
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
const layout = layoutCircuit(c, [], d.engine.look.layout, { edit: false }),
  wires = layout.wires;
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
        assert.equal(cp.conversation, r.answer.conversation);
        assert.equal(cp.turn, r.answer.turn);
        if (w.operation) assert.equal(w.operation, cp.operation);
      }
      if (w.source) assert(d.frames[w.source.split('#')[1]]);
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
assert.deepEqual(
  measure(beats, read('../../src/policy/video-production.json').speech.rules, (x) => said(x, { measured: true })),
  [],
);
const digest = new Map(),
  encountered = new Set();
for (let i = 0; i <= beats.length; i++) {
  seek(d, s, i);
  const v = viewOf(d, s),
    r = d.runs[s.run];
  check('view', v);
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
  digest.set(v.player.beat, 'sha256:' + sha256(JSON.stringify(v)));
}
for (const r of Object.values(d.runs))
  for (const x of r.executions.slice(1)) assert(encountered.has(r.id + '/' + x.key), 'Missing visible call ' + x.key);
assert(endedRun(d, s));
assert.equal(d.runs[s.run].end.outcome, 'FULFILLED');
const pins = read('data/screens.json');
check('screens', pins);
for (const p of pins.screens) assert.equal(p.facts.view, digest.get(p.beat), p.id);
// The review page (js/review.js): its words, its glyphs, and every scene and beat it opens.
const story = read('data/story.json');
check('story', story);
JSON.stringify(story, (k, x) => {
  if (k === 'glyph') assert(iconNames.includes(x), x);
  return x;
});
assert.deepEqual(story.scenes, [d.scene.id]);
for (const [scene, beat] of [...story.screens.map((x) => [x.scene, x.after]), ...story.parts.flatMap((p) => p.beats)])
  assert(scene === d.scene.id && beats.some((b) => b.id === beat), scene + '#' + beat);
console.log(
  L.read.declarations.count +
    ' candidates, ' +
    Object.keys(d.circuits).length +
    ' circuits, ' +
    beats.length +
    ' beats, ' +
    pins.screens.length +
    ' screen pins, ' +
    Buffer.byteLength(JSON.stringify(d)) +
    ' bytes in the lifecycle bundle',
);

// node designs/capability-foundation/scripts/check-lifecycle.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { iconNames } from '../../../src/views/workbench/icons.js';
import { measure, said } from '../../../scripts/video/speech.mjs';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';
import { data, read, validator } from './lifecycle.mjs';
import { beatsOf, initial, main, seek, viewOf } from '../js/view.js';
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
const bindings = read('data/bindings.json');
const served = L.foundations
  .flatMap((f) => f.providers)
  .filter((p) => p.where === 'estate')
  .map((p) => p.capability);
assert.deepEqual([...served, ...Object.keys(bindings.outside)].sort(), candidates.candidates.map((x) => x.id).sort());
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
    binding.throughout.map(([id]) => id),
    bindings.throughout,
  );
  for (const [id, digest] of [binding.provider, ...binding.throughout, ...(binding.resume ? [binding.resume] : [])]) {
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
const wires = layoutCircuit(c, [], d.engine.look.layout, { edit: false }).wires;
for (const r of Object.values(d.runs)) {
  check('run', r);
  const states = [],
    receipts = new Set();
  for (const x of r.stages) {
    const t = x.receipt;
    if (t) {
      const state = L.states.find((y) => y.receipt === t.kind);
      assert.equal(state.id, t.proves);
      assert.equal(state.stage, x.stage);
      states.push(state.id);
      receipts.add(t.id);
      if (x.light === 'prior') {
        assert.equal(t.run, r.follows.run);
        assert(d.runs[t.run].stages.some((y) => y.receipt?.digest === t.digest));
        assert(!r.executions.some((y) => y.by === x.stage));
      }
    }
    for (const call of x.calls)
      if (x.light !== 'prior') assert(r.executions.some((y) => y.by === x.stage && y.capability === call));
  }
  assert.deepEqual(states, r.end.states);
  for (const o of r.end.obligations) if (o.met) assert(receipts.has(o.receipt));
  assert.equal(r.end.outcome, r.end.obligations.every((o) => o.met) ? 'FULFILLED' : 'HELD');
}
assert.deepEqual(
  measure(beats, read('../../src/policy/video-production.json').speech.rules, (x) => said(x, { measured: true })),
  [],
);
const digest = new Map();
for (let i = 0; i <= beats.length; i++) {
  seek(d, s, i);
  const v = viewOf(d, s);
  check('view', v);
  JSON.stringify(v, (k, x) => {
    if (k === 'glyph') assert(iconNames.includes(x), x);
    return x;
  });
  for (const { from, to } of v.circuit.route)
    assert(
      wires.some((w) => (w.from === from && w.to === to) || (w.to === from && w.from === to)),
      from + ' → ' + to,
    );
  if (s.frame) assert(d.frames[s.frame]);
  digest.set(v.player.beat, 'sha256:' + sha256(JSON.stringify(v)));
}
assert(s.finished);
assert.equal(d.runs[s.run].end.outcome, 'FULFILLED');
const pins = read('data/lifecycle-screens.json');
check('screens', pins);
for (const p of pins.screens) assert.equal(p.facts.view, digest.get(p.beat), p.id);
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

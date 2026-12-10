import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import Ajv from 'ajv';
import { bundle, sprite, validator } from './serve.mjs';
import { compare, digest, problems, replay, screenAt } from '../js/model.js';
const read = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url)));
const D = bundle(),
  svg = sprite(),
  view = new Ajv().compile(read('contracts/first-view.draft.schema.json'));
const validate = (await import('data:text/javascript;base64,' + Buffer.from(validator()).toString('base64'))).default;
const unique = (xs) => assert.equal(new Set(xs).size, xs.length, xs.join(', '));
unique(D.order);
unique(D.scenes.map((s) => s.request));
assert.deepEqual(
  fs.readdirSync(new URL('../data/scenes/', import.meta.url)).sort(),
  D.order.map((x) => x + '.json').sort(),
);
for (const key of [
  ...Object.values(D.icons),
  ...[...D.scenes, ...D.stages, ...D.needs, ...D.proofs].map((x) => x.icon),
])
  assert(svg.includes('id="i-' + (D.icons[key] ?? key) + '"'), key);
for (const x of D.screens)
  assert(
    D.scenes.find((s) => s.id === x.scene)?.steps.some((b) => b.id === x.beat),
    x.title,
  );
for (const n of D.needs)
  assert(
    D.scenes.some((s) => s.id === n.example && s.steps.some((b) => n.stages.includes(b.stage))),
    n.name,
  );
for (const t of D.stages) {
  assert(
    D.needs.some((n) => n.stages.includes(t.id)),
    t.id,
  );
  assert(
    D.scenes.some((s) => s.steps.some((b) => b.stage === t.id)),
    t.id,
  );
}
const all = {},
  docs = new Map();
for (const s of D.scenes) {
  unique(s.steps.map((b) => b.id));
  assert.equal(s.steps.filter((b) => b.decision).length, 1, s.id);
  assert(compare(s).every((x) => x.passed));
  assert.equal(compare(s).length, s.observations.length);
  unique(s.observations.map((o) => o.source));
  for (const d of [s.declaration, ...Object.values(s.bases ?? {})]) {
    assert(validate(d));
    assert.deepEqual(problems(d), []);
    const id = d.id + '@' + d.revision;
    if (docs.has(id)) assert.equal(docs.get(id), digest(d), id);
    docs.set(id, digest(d));
    assert.equal(digest(d), digest(Object.fromEntries(Object.entries(d).reverse())));
    assert.notEqual(digest(d), digest({ ...d, effect: 'Different scope' }));
    const broken = structuredClone(d);
    broken.steps[1].input = 'Incompatible';
    assert(problems(broken).length);
  }
  all[s.id] = s.steps.map((_, i) => i + 1).reduce((a, i) => [...a, screenAt(D, s, i)], [screenAt(D, s, 0)]);
  for (const v of all[s.id]) assert(view(v), JSON.stringify(view.errors));
  const end = replay(D, s, s.steps.length);
  assert(end.done, s.id);
  assert.deepEqual(
    Object.keys(end.proof),
    D.proofs.map((p) => p.id),
  );
  assert.equal(end.selected, end.revision);
  for (const r of Object.values(end.proof)) assert.equal(r.digest, end.digest);
  for (const damage of [
    (x) => x.observations.pop(),
    (x) => (x.observations[0].actual = 'Wrong'),
    (x) => (x.steps.at(-1).facts['Opened by'] = 'Someone else'),
  ]) {
    const bad = structuredClone(s);
    damage(bad);
    assert.throws(() => replay(D, bad, bad.steps.length), /Invalid transition/);
  }
}
assert.equal(digest({ a: 1 }), 'sha256:' + createHash('sha256').update('{"a":1}').digest('hex'));
const sample = (id, action) => {
  const s = D.scenes.find((s) => s.id === id);
  const i = s.steps.findIndex((b) => b.action === action);
  assert(i >= 0);
  return replay(D, s, i + 1);
};
const denied = sample('delivery', 'Open as the analyst');
assert(denied.proof.Verified && !denied.done);
const revised = sample('conflict', 'Compare both changes');
assert.equal(revised.selected, 8);
assert.equal(revised.revision, 9);
assert.deepEqual(revised.proof, {});
assert(revised.history.some((b) => b.establish === 'Publish' && b.revision === 8));
assert.equal(sample('lost', 'Resume after the hold').last.facts['Effect key'], 'A41/hold/1');
assert.equal(sample('absent', 'Retry with the same key').last.facts['Effect key'], 'B72/hold/1');
assert.equal(sample('rollback', 'Retire revision 8').selected, 7);
assert(!sample('lease', 'Read the checkpoint').done);
const pin = new URL('../data/screens.json', import.meta.url);
if (process.argv.includes('--record')) fs.writeFileSync(pin, JSON.stringify(all, null, 2) + '\n');
assert.deepEqual(
  all,
  read('data/screens.json'),
  'A pinned screen changed. Inspect the difference before recording an intentional revision.',
);
console.log(
  D.scenes.length,
  'scenes,',
  Object.values(all).flat().length,
  'screen states,',
  D.screens.length,
  'review links. All requests fulfilled.',
);

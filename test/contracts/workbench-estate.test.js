// @ts-check
/**
 * The Composer's Spatial view held to its data (docs/testing.md rule 8): what its contracts cannot say, proven from the data alone.
 * The contracts of policy/workbench-estate, content/workbench-estate and content/workbench-estate-kinds, with the names generated
 * from the data (contracts/generated/estate-families, estate-kind-ids) and the shared scene's palette (learning-spatial-colors),
 * prove every name it uses resolves; this proves the rest, so the loader, the builder and the script trust the data and check nothing
 * (src/policy/workbench-estate.js). Every expectation is read from the data and the files; nothing is typed here but how near two
 * surfaces must be to count as meeting.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { estateCopy } from '../../src/content/workbench.js';
import { estateSettings, estateFamilies, estateKinds, pageCatalog } from '../../src/policy/workbench-estate.js';

const FOLDER = new URL('../../src/content/workbench-estate-kinds/', import.meta.url);
const kinds = Object.values(estateKinds);
/** How near two surfaces count as meeting, in an object's own units. */
const TOUCH = 0.06;

test('every family file is listed, named for its family, and a kind is in one family only', () => {
  const files = fs.readdirSync(FOLDER).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -'.json'.length));
  assert.deepEqual([...files].sort(), [...estateSettings.families].sort(), 'the policy lists every family file and no other');
  for (const name of files) assert.equal(JSON.parse(fs.readFileSync(new URL(`${name}.json`, FOLDER), 'utf8')).family, name, `${name}.json is named for its family`);
  const ids = estateFamilies.flatMap((f) => f.kinds);
  assert.equal(new Set(ids).size, ids.length, 'a kind id is in one family only');
  assert.equal(ids.length, kinds.length);
});

test('every kind is drawn as its own object, and every declared kind names a file of this repository', () => {
  /** @type {Map<string, string>} */
  const drawn = new Map();
  for (const k of kinds) {
    const shapes = JSON.stringify([k.object.parts, k.object.rig ? k.object.rig.joints.map((/** @type {any} */ j) => j.parts) : []]);
    assert.ok(!drawn.has(shapes), `${k.id} draws the same object as ${drawn.get(shapes)}`);
    drawn.set(shapes, k.id);
    if (k.standing === 'declared') assert.ok(fs.existsSync(new URL(`../../${k.source}`, import.meta.url)), `${k.id} names ${k.source}, which is no file of this repository`);
    assert.equal(new Set(k.ports.map((/** @type {any} */ p) => p.id)).size, k.ports.length, `${k.id} has two ports of one id`);
  }
});

/** A part's copies, each with its centre, once its repeat is written out. @param {any} p */
const copies = (p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => /** @type {number[]} */ (p.at).map((v, j) => v + (p.repeat ? p.repeat.step[j] * i : 0)));
/** How far a part reaches from its centre: half a box's diagonal; a round shape's radius and half its height; a sphere's radius. @param {any} p */
const reach = (p) => {
  const [x, y, z] = p.size;
  if (p.mesh === 'box' || p.mesh === 'wedge') return Math.hypot(x, y, z) / 2;
  if (p.mesh === 'sphere') return Math.max(x, y, z);
  return Math.hypot(Math.max(x, z), y / 2);
};
const dist = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const touchesPoint = (/** @type {any[]} */ parts, /** @type {number[]} */ point) => parts.some((p) => copies(p).some((c) => dist(c, point) <= reach(p) + TOUCH));
const touchesParts = (/** @type {any[]} */ parts, /** @type {any[]} */ others, /** @type {number[]} */ shift) => parts.some((p) => copies(p).some((c) => others.some((q) => copies(q).some((d) => dist(c.map((v, i) => v + shift[i]), d) <= reach(p) + reach(q) + TOUCH))));

test('every kind moves when triggered: an action for each action the policy names, unless a circuit of operations is what moves', () => {
  const wanted = [...new Set(/** @type {string[]} */ (Object.values(estateSettings.triggers)))];
  for (const k of kinds) {
    const { rig, miniature } = k.object;
    if (miniature) continue;
    assert.ok(rig, `${k.id} has no rig`);
    const missing = wanted.filter((action) => !rig.actions?.[action]);
    assert.deepEqual(missing, [], `${k.id} declares no ${missing.join(', ')} action`);
  }
});

test('every joint is attached where its parts meet, comes after its parent, keeps its home in its range, and every action runs inside the joints\' ranges', () => {
  for (const k of kinds) {
    const rig = k.object.rig;
    if (!rig) continue;
    /** @type {Map<string, any>} */
    const joints = new Map();
    for (const j of rig.joints) {
      assert.ok(!j.parent || joints.has(j.parent), `${k.id} ${j.id}: its parent ${j.parent} is not a joint before it`);
      assert.ok(j.min < j.max && j.home >= j.min && j.home <= j.max, `${k.id} ${j.id}: home ${j.home} is outside ${j.min} to ${j.max}`);
      const rides = j.parent ? joints.get(j.parent).parts : k.object.parts;
      if (j.type === 'revolute') {
        assert.ok(touchesPoint(j.parts, j.at), `${k.id} ${j.id}: the pivot touches none of the parts it carries`);
        assert.ok(touchesPoint(rides, j.at), `${k.id} ${j.id}: the pivot touches nothing of what it rides on`);
      } else {
        const axis = 'xyz'.indexOf(j.axis.slice(-1));
        const sign = j.axis[0] === '-' ? -1 : 1;
        for (const v of [j.min, j.max]) {
          const shift = [0, 0, 0];
          shift[axis] = sign * (v - j.home);
          assert.ok(touchesParts(j.parts, rides, shift), `${k.id} ${j.id}: at ${v} its parts leave what they slide on`);
        }
      }
      joints.set(j.id, j);
    }
    for (const p of k.ports) assert.ok(!p.joint || joints.has(p.joint), `${k.id} port ${p.id} rides ${p.joint}, which is no joint of it`);
    for (const v of k.volumes ?? []) assert.ok(!v.joint || joints.has(v.joint), `${k.id} a volume rides ${v.joint}, which is no joint of it`);
    if (rig.tool) assert.ok(joints.has(rig.tool.joint), `${k.id}: its tool rides ${rig.tool.joint}, which is no joint of it`);
    for (const [name, action] of Object.entries(rig.actions ?? {})) {
      const at = action.keys.map((/** @type {any} */ x) => x.at);
      assert.ok(at[0] === 0 && at.at(-1) === 1 && at.every((/** @type {number} */ v, /** @type {number} */ i) => !i || v >= at[i - 1]), `${k.id} action ${name}: keys run from at 0 to at 1, in order`);
      for (const key of action.keys) {
        for (const [id, v] of Object.entries(key.joints)) {
          const j = joints.get(id);
          assert.ok(j, `${k.id} action ${name}: ${id} is no joint of it`);
          assert.ok(v >= j.min && v <= j.max, `${k.id} action ${name}: ${id} ${v} is outside ${j.min} to ${j.max}`);
        }
      }
    }
  }
});

test('the camera opens in a view it declares, every view, tool and state has its word, and a tool is on the bar once', () => {
  assert.ok(estateSettings.camera.start in estateSettings.camera.presets, `the camera opens in ${estateSettings.camera.start}, which is no view of it`);
  assert.deepEqual(Object.keys(estateCopy.camera).sort(), Object.keys(estateSettings.camera.presets).sort(), 'a word for each camera view and no other');
  const ids = estateSettings.tools.map((/** @type {any} */ t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'a tool is on the bar once');
  assert.equal(new Set(estateSettings.tools.map((/** @type {any} */ t) => t.key)).size, ids.length, 'a key takes one tool');
  assert.deepEqual([...ids].sort(), Object.keys(estateCopy.tools).sort(), 'a word for each tool and no other');
});

test('a page carries the scene and only the kinds it draws', () => {
  const ids = kinds.map((k) => k.id);
  assert.deepEqual(Object.keys(pageCatalog(ids).kinds).sort(), [...ids].sort(), 'every kind, when every kind is drawn');
  const some = ids.slice(0, 2);
  assert.deepEqual(Object.keys(pageCatalog([...some, 'a-port-no-kind-names.v1']).kinds).sort(), [...some].sort(), 'a port no kind names is not carried');
  assert.equal(pageCatalog(some), pageCatalog([...some].reverse()), 'the same kinds, the same catalog');
});

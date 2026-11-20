// @ts-check
/**
 * The Composer's Spatial view held to its data (docs/testing.md rule 8): what its contracts cannot say, proven from the data alone.
 * The contracts of policy/workbench-estate, content/workbench-estate and content/workbench-estate-kinds, with the names generated
 * from the data (contracts/generated/estate-families, estate-kind-ids) and the shared scene's palette (learning-spatial-colors),
 * prove every name it uses resolves; this proves the rest, so the loader, the builder and the script trust the data and check nothing
 * (src/policy/workbench-estate.js). Every expectation is read from the data and the files; the rigs are held to the rules every
 * Spatial object's rig keeps (test/helpers/rigs.js).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { estateCopy } from '../../src/content/workbench.js';
import { estateSettings, estateFamilies, estateKinds, pageCatalog } from '../../src/policy/workbench-estate.js';
import { rigProblems } from '../helpers/rigs.js';

const FOLDER = new URL('../../src/content/workbench-estate-kinds/', import.meta.url);
const kinds = Object.values(estateKinds);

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

test('every kind moves when triggered, every joint is attached where its parts meet, and every action runs inside its joints\' ranges', () => {
  // Every mechanic, the capability's board too: the owner, 2026-11-20, “every mechanic and diagram component is to have a movement defined”.
  const wanted = [...new Set(/** @type {string[]} */ (Object.values(estateSettings.triggers)))];
  const problems = kinds.flatMap((k) => rigProblems(k.id, k.object.parts, k.object.rig, { wanted, ports: k.ports, volumes: k.volumes }));
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('the camera opens in a view it has, the bar offers every view, every tool has its word, and a tool is on the bar once', () => {
  const views = pageCatalog([]).camera.presets, ids = estateSettings.tools.map((/** @type {any} */ t) => t.id);
  assert.ok(estateSettings.camera.start in views, `the camera opens in ${estateSettings.camera.start}, which is no view of it`);
  for (const view of Object.keys(views)) assert.ok(ids.includes(view), `the camera's view ${view} has no tool on the bar`);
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

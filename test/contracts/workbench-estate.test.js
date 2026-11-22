// @ts-check
/**
 * The Composer's Spatial view held to its data (docs/testing.md rule 8): what its contracts cannot say, proven from the data alone.
 * The contracts of policy/workbench-estate, content/workbench-estate and content/workbench-estate-kinds, with the names generated
 * from the data (contracts/generated/estate-families, estate-kind-ids) and the shared scene's palette (learning-spatial-colors),
 * prove every name it uses resolves; this proves the rest, so the loader, the builder and the script trust the data and check nothing
 * (src/policy/workbench-estate.js). Every expectation is read from the data and the files; the rigs are held to the rules every
 * Spatial object's rig keeps (test/helpers/rigs.js); the stage's markup is held to its view data by the compose observation tests' own helper
 * (test/helpers/workbench-compose-spatial.js), here on the view contract's example, so it holds before a push without an observation run.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { estateCopy } from '../../src/content/workbench.js';
import { estateSettings, estateFamilies, estateKinds, pageCatalog } from '../../src/policy/workbench-estate.js';
import { spatialStage } from '../../src/views/workbench/compose/spatial.js';
import { rigProblems } from '../helpers/rigs.js';
import { assertSceneMarkup } from '../helpers/workbench-compose-spatial.js';

const FOLDER = new URL('../../src/content/workbench-estate-kinds/', import.meta.url);
const kinds = Object.values(estateKinds);
/** A contract under contracts/, as authored. @param {string} rel */
const contract = (rel) => JSON.parse(fs.readFileSync(new URL(`../../contracts/${rel}`, import.meta.url), 'utf8'));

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

test('the stage draws what its view data names, whether a circuit was read and whether the run called between the cards', () => {
  // The view contract's example, and what the builder makes of a run that kept less (src/lib/compose-spatial.js): a run that kept no
  // graph reads no circuit, so no link leaves an operation; a scope that called no other card has no link, no flow and no operation
  // calling a card. The player is drawn by the first fact and its text steps by both, so all four are drawn.
  const [example] = contract('workbench/compose/spatial.schema.json').examples;
  const [composition] = contract('workbench/compose-defs.schema.json').$defs.compositionId.examples;
  /** @param {any} v */
  const unkept = (v) => ({ ...v, cards: v.cards.map((/** @type {any} */ c) => ({ ...c, circuit: { state: 'not-read' } })), links: v.links.map((/** @type {any} */ l) => ({ ...l, from: { card: l.from.card } })) });
  /** @param {any} v */
  const alone = ({ flow, ...v }) => ({ ...v, links: [], cards: v.cards.map((/** @type {any} */ c) => (c.circuit.state === 'read'
    ? { ...c, circuit: { ...c.circuit, scenarios: c.circuit.scenarios.map((/** @type {any} */ s) => ({ ...s, operations: s.operations.map((/** @type {any} */ { calls, ...op }) => op) })) } }
    : c)) });
  const states = {
    'circuits read, calls between the cards': example,
    'no circuit read, calls between the cards': unkept(example),
    'circuits read, no call between the cards': alone(example),
    'no circuit read, no call between the cards': alone(unkept(example)),
  };
  for (const [state, view] of Object.entries(states)) {
    const page = String(spatialStage({ composition: { id: composition }, selection: {}, view: 'spatial', spatial: view, spatialCatalog: pageCatalog([]) }));
    assertSceneMarkup(page, view, state);
  }
});

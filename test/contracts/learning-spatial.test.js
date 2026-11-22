// @ts-check
/**
 * The Learning Studio's Spatial view held to its data (docs/testing.md rule 8): what its contracts cannot say, proven from the data
 * alone. The contracts of policy/learning-spatial, content/workbench-learning-objects and content/workbench-learning-scene, with the
 * names generated from that data (contracts/generated/learning-object-types, -object-families, -spatial-colors), prove every name it
 * uses resolves; this proves the rest, so the loader and the renderer trust the data and check nothing (src/policy/learning-spatial.js,
 * public/js/scene.js); and the figure layer stays within the budgets the policy sets for what a page loads and what a figure carries. Every expectation is read from the data, the diagrams and the files; nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tokens } from '../../src/generated/tokens.js';
import { diagramKit, learningDiagrams } from '../../src/policy/learning-diagram.js';
import { spatialPolicy, spatialObjects, sceneOf, SPATIAL_ENGINE } from '../../src/policy/learning-spatial.js';
import { TIMELINE_SCRIPT, SCENE_SCRIPT, INFOGRAPHIC_SCRIPT, INFOGRAPHIC_STYLES, SCENE_STYLES } from '../../src/policy/infographic.js';
import { learningFigure } from '../../src/views/workbench/infographic-figure.js';
import { rigProblems } from '../helpers/rigs.js';

const SCENES = new URL('../../src/content/workbench-learning-scenes/', import.meta.url);

test('every diagram has its scene, named for it, naming each of its nodes and no other', () => {
  const files = fs.readdirSync(SCENES).filter((name) => name.endsWith('.json'));
  assert.deepEqual(files.map((f) => f.slice(0, -'.json'.length)).sort(), [...learningDiagrams.keys()].sort(), 'one scene file for each declared diagram, named for it');
  for (const file of files) assert.equal(JSON.parse(fs.readFileSync(new URL(file, SCENES), 'utf8')).diagram, file.slice(0, -'.json'.length), `${file} is named for its diagram`);
  for (const [id, diagram] of learningDiagrams) {
    assert.deepEqual(Object.keys(sceneOf(id) ?? {}).sort(), diagram.spec.nodes.map((/** @type {any} */ n) => n.id).sort(), `the scene of ${id} names each of its nodes and no other`);
  }
});

test('every entity type is drawn as its own object, and every family has a type', () => {
  /** @type {Map<string, string>} */
  const drawn = new Map();
  for (const [id, type] of Object.entries(spatialObjects.types)) {
    const shapes = JSON.stringify([type.parts, type.rig.joints.map((/** @type {any} */ j) => j.parts)]);
    assert.ok(!drawn.has(shapes), `${id} draws the same shapes as ${drawn.get(shapes)}`);
    drawn.set(shapes, id);
  }
  for (const family of spatialObjects.families) assert.ok(Object.values(spatialObjects.types).some((t) => t.family === family.id), `the family ${family.id} has a type`);
});

test('every entity type moves when triggered, every joint is attached where its parts meet, and every action runs inside its joints\' ranges', () => {
  // The owner, 2026-11-20: “every mechanic and diagram component is to have a movement defined. No limitations are to be imposed on this.”
  const wanted = [...new Set(/** @type {string[]} */ (Object.values(spatialPolicy.triggers)))];
  const problems = Object.entries(spatialObjects.types).flatMap(([id, type]) => rigProblems(id, type.parts, type.rig, { wanted }));
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('every named color reaches a six-digit hex color through a design token, the diagram theme or a mix, with no cycle', () => {
  const P = spatialPolicy.palette;
  /** @param {string} name @param {string[]} seen */
  const reaches = (name, seen) => {
    assert.ok(!seen.includes(name), `the color ${name} mixes itself (${[...seen, name].join(' > ')})`);
    const entry = P[name];
    if (entry.mix) { reaches(entry.mix[0], [...seen, name]); reaches(entry.mix[1], [...seen, name]); return; }
    const value = entry.token ? /** @type {any} */ (tokens)[entry.token.replace(/-([a-z0-9])/g, (/** @type {string} */ _, /** @type {string} */ c) => c.toUpperCase())]
      : entry.theme.split('.').reduce((/** @type {any} */ o, /** @type {string} */ k) => (o == null ? o : o[k]), diagramKit.theme);
    assert.match(String(value), /^#[0-9a-f]{6}$/i, `the color ${name} (${entry.token ? `token ${entry.token}` : `theme ${entry.theme}`}) reaches a six-digit hex color`);
  };
  for (const name of Object.keys(P)) reaches(name, []);
});

test('the figure layer a page loads and the data each figure carries stay within the budgets', () => {
  const B = spatialPolicy.budgets;
  // What a page that draws a figure loads: the shared 3D engine, the scene layer's clock and runtime, the infographic layer's, and their stylesheets.
  const files = [SPATIAL_ENGINE, TIMELINE_SCRIPT, SCENE_SCRIPT, INFOGRAPHIC_SCRIPT, INFOGRAPHIC_STYLES, SCENE_STYLES];
  const layer = files.reduce((sum, file) => sum + fs.statSync(new URL(`../../public${file}`, import.meta.url)).size, 0);
  // What each figure carries for its runtimes, drawn as a page places it: its own data and its scene's.
  const over = [...learningDiagrams.keys()].map((diagram) => {
    const html = String(learningFigure({ diagram, section: `budget:${diagram}` }));
    const bytes = ['data-ig-data', 'data-sl-data'].reduce((sum, a) => sum + Buffer.byteLength(new RegExp(`${a}='([^']*)'`).exec(html)?.[1] ?? ''), 0);
    return { diagram, bytes };
  }).filter((x) => x.bytes > B.viewData).sort((a, b) => b.bytes - a.bytes);
  assert.ok(layer <= B.layer, `a page with figures loads ${layer} bytes of the figure layer (${files.join(', ')}); the budget is ${B.layer}`);
  assert.deepEqual(over.map((x) => `${x.diagram}: ${x.bytes} bytes`), [], `every figure's data stays within ${B.viewData} bytes`);
});

// @ts-check
/**
 * The Learning Studio's Spatial view held to its data (docs/testing.md rule 8): what its contracts cannot say, proven from the data
 * alone. The contracts of policy/learning-spatial, content/workbench-learning-objects and content/workbench-learning-scene, with the
 * names generated from that data (contracts/generated/learning-object-types, -object-families, -spatial-colors), prove every name it
 * uses resolves; this proves the rest, so the loader and the renderer trust the data and check nothing (src/policy/learning-spatial.js,
 * public/js/workbench-spatial.js). Every expectation is read from the data, the diagrams and the files; nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tokens } from '../../src/generated/tokens.js';
import { learningCatalog, learningCaseStudy, learningLabs, learningModules } from '../../src/content/workbench.js';
import { sectionOf } from '../../src/lib/learning-modules.js';
import { LESSON_TABS } from '../../src/lib/workbench-paths.js';
import { diagramKit, learningDiagrams } from '../../src/policy/learning-diagram.js';
import { spatialPolicy, spatialObjects, sceneOf, spatialView, packView, pageCatalog, jsonAttribute, figurePrefix, SPATIAL_ENGINE, SPATIAL_SCRIPT, SPATIAL_STYLES } from '../../src/policy/learning-spatial.js';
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

test('every placed figure\'s view data and the heaviest page\'s spatial layer stay within the budgets', () => {
  const B = spatialPolicy.budgets;
  /** @type {any} */ const K = learningCatalog;
  /** @type {any} */ const Q = learningCaseStudy;
  // The pages that draw figures and where each places them: each course's modules, the lesson, the lab, the case study and each worked lab.
  const pages = K.courses.map((/** @type {any} */ c) => ({ page: `course ${c.id}`, placed: c.modules.filter((/** @type {any} */ m) => m.diagram).map((/** @type {any} */ m) => ({ diagram: m.diagram, section: `module:${m.id}` })) }));
  const lesson = K.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson')?.lesson;
  if (lesson?.diagram) pages.push({ page: `lesson ${lesson.id}`, placed: [{ diagram: lesson.diagram.id, section: `lesson:${lesson.id}` }] });
  if (K.lab.diagram) pages.push({ page: `lab ${K.lab.id}`, placed: [{ diagram: K.lab.diagram, section: `lab:${K.lab.id}` }] });
  pages.push({ page: 'case study', placed: Object.entries(Q.diagrams).map(([section, id]) => ({ diagram: /** @type {string} */ (id), section: `case:${section}` })) });
  for (const lab of learningLabs) if (/** @type {any} */ (lab).diagram) pages.push({ page: `worked lab ${lab.id}`, placed: [{ diagram: /** @type {any} */ (lab).diagram, section: `lab:${lab.id}` }] });
  // A module's lesson: its contract view, its convergence and its responsibility view.
  for (const m of learningModules) {
    pages.push({ page: `module ${m.course} ${m.module}`, placed: ['boundaries', 'convergence', 'views'].flatMap((kind) => {
      const s = sectionOf(m, kind);
      return s ? [{ diagram: kind === 'views' ? s.realization.diagram : s.diagram, section: `module:${m.module}:${s.id}` }] : [];
    }) });
  }
  // The diagram a page's Reveal flows copy, drawn once on each tab and on the investigation of the lesson's file.
  if (lesson?.reveals) {
    for (const tab of LESSON_TABS) pages.push({ page: `lesson ${lesson.id} ${tab}`, placed: [{ diagram: lesson.reveals, section: `tpl:reveal:lesson:${lesson.id}:${tab}` }] });
    pages.push({ page: "the investigation of the lesson's file", placed: [{ diagram: lesson.reveals, section: 'tpl:reveal:analysis' }] });
  }
  for (const lab of learningLabs) for (const tab of LESSON_TABS) pages.push({ page: `worked lab ${lab.id} ${tab}`, placed: [{ diagram: /** @type {any} */ (lab).diagram, section: `tpl:reveal:lab:${lab.id}:${tab}` }] });
  const layer = [SPATIAL_ENGINE, SPATIAL_SCRIPT].reduce((sum, file) => sum + fs.statSync(new URL(`../../public${file}`, import.meta.url)).size, 0) + fs.statSync(new URL(`../../public${SPATIAL_STYLES}`, import.meta.url)).size;
  for (const { page, placed } of pages.filter((p) => p.placed.length)) {
    for (const { diagram, section } of placed) {
      // What the figure's stage carries: the view packed (src/policy/learning-spatial.js packView).
      const bytes = Buffer.byteLength(jsonAttribute(packView(spatialView(diagram, figurePrefix(section)))));
      assert.ok(bytes <= B.viewData, `${page}: the figure ${section} (${diagram}) carries ${bytes} bytes of view data; the budget is ${B.viewData}`);
    }
    const bytes = layer + Buffer.byteLength(jsonAttribute(pageCatalog(placed.map((p) => p.diagram))));
    assert.ok(bytes <= B.layer, `${page} loads ${bytes} bytes of the spatial layer (the scripts and the stylesheet ${layer}, and its catalog); the budget is ${B.layer}`);
  }
});

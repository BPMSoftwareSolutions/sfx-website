// @ts-check
/**
 * A Reveal flow's layouts held to their data (designs/infographic-layer, approved by the owner 2026-11-22; docs/testing.md rule 8).
 * Every layout of every Reveal flow the infographic layer offers is drawn from the layer's data, in each of its themes, as its page
 * draws it: its view data passes its contract (workbench/learning-flow-layouts); the Layout drop-down the page draws, measured with the
 * crawl's own helper, passes the observed contract and lists the data's layouts with the one drawn selected; every word the drop-down
 * draws is the data's; the figure's Spatial view stands (the scene's contract holds); the page carries no inline style or script; and
 * the markup provides what the scripts it loads declare. The studio's own figure, with its Layout drop-down, is measured the same way
 * on the case study's page. Every expectation is read from the data and the contracts; nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import renderFlow from '../../src/views/pages/workbench-learning-flow.js';
import renderCase from '../../src/views/pages/workbench-learning-case-study.js';
import { infographicLayer, layoutsOf } from '../../src/policy/infographic.js';
import { learningCopy, learningCaseStudy, workbenchProjects } from '../../src/content/workbench.js';
import { assertContract, contractId, contractValidator } from '../helpers/contracts.js';
import { createFormTokens } from '../../src/lib/form-token.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { assertClientHooks, renderedHookTargets } from '../helpers/markup.js';
import { catalogHolds, layoutsObserved, viewsOf } from '../helpers/workbench-learning.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { endpoints } from '../../src/policy/endpoints.js';

const view = contractId('workbench/learning-flow-layouts.schema.json');
const pageContext = contractId('page-context.schema.json');
/** The workbench's own members of a page's data, as the server makes them (src/server/workbench/admin.js baseOf): a signed form token, the
 * sidebar (empty: no conversations yet) and the network chip, named from the workbench policy. */
const shell = {
  token: createFormTokens({ secret: 'test-secret', minSeconds: 0, maxAgeSeconds: 3600, maxClockSkewSeconds: 60 }).issue('workbench'),
  nav: { pinned: [], projects: [], groups: [], archivedCount: 0 },
  network: { state: /** @type {any} */ (contractValidator().getSchema(contractId('workbench/view.schema.json')))?.schema.$defs.networkState.properties.state.enum[0], capability: workbenchPolicy.ov3.capability, namespace: workbenchPolicy.ov3.namespace },
};
const paths = workbenchPaths(endpoints.adminWorkbench);
const observed = contractId('observed/learning-flow-layouts.schema.json');
// The project that hosts the Studio, as the workbench declares it, and the shell's data as a page is handed it.
const { id, name, color } = /** @type {any} */ (workbenchProjects.find((p) => p.id === learningCopy.project));
const network = /** @type {any} */ (contractValidator().getSchema(contractId('workbench/view.schema.json')))?.schema.$defs.networkState.properties.state.enum[0];
/** @param {Record<string, unknown>} data */
const ctxOf = (data) => /** @type {any} */ ({ path: '/', asset: (/** @type {string} */ a) => a, origin: 'http://127.0.0.1', data: { project: { id, name, color }, nav: { pinned: [], projects: [], groups: [], archivedCount: 0 }, network: { state: network }, ...data } });

/** Every layout page: each Reveal flow's layouts, in each theme, as the page draws it. */
const drawn = [...infographicLayer.flowLayouts].flatMap(([diagram, list]) => list.flatMap((y) => infographicLayer.layer.themes.list.map((/** @type {any} */ theme) => ({
  diagram, layout: y.layout, theme: theme.id, html: String(renderFlow(ctxOf({ diagram, state: { layout: y.layout, theme: theme.id } }))),
}))));
/**
 * A Reveal flow's page context as the server hands it to the view (src/server/workbench/admin.js render): its page, as the route table
 * names it, and its data, the workbench's own and the page's. @param {string} diagram @param {Record<string, string>} state
 */
const contextOf = (diagram, state) => {
  const at = paths.learningFlow(id, diagram);
  return { path: at, asset: (/** @type {string} */ a) => a, origin: 'http://127.0.0.1', page: { path: at, key: 'workbench-learning-flow', title: diagram, description: diagram, sitemap: false, noindex: true },
    data: { ...shell, project: { id, name, color }, diagram, state } };
};
const casePage = String(renderCase(ctxOf({ study: learningCaseStudy.id })));

test('the layer offers layouts on Reveal flows, each laid out at startup', () => {
  assert.ok(drawn.length > 0, 'some Reveal flow offers layouts');
  for (const diagram of infographicLayer.layer.layouts.flows) assert.ok(layoutsOf(diagram).length > 1, `${diagram}: its layouts`);
});

for (const page of drawn) {
  test(`${page.diagram} in ${page.layout}, ${page.theme}: its data, its drop-down and its views`, () => {
    const layouts = layoutsOf(page.diagram);
    assertContract(view, { diagram: page.diagram, current: page.layout, layouts }, `${page.diagram}'s layouts`);
    const pickers = layoutsObserved(page.html);
    assert.equal(pickers.length, 1, 'the page draws one Layout drop-down');
    assertContract(observed, pickers[0], `${page.diagram} in ${page.layout}: its Layout drop-down`);
    assert.deepEqual(pickers[0].options, layouts.map((x) => x.layout), 'its options are the layouts, in order');
    assert.equal(pickers[0].selected, page.layout, 'the layout drawn is the one selected');
    // Every word the drop-down draws is the data's: each option's name and its tip.
    const options = [...page.html.matchAll(/<option value="[^"]+" title="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map((m) => ({ about: m[1], label: m[2] }));
    assert.deepEqual(options.map((o) => o.label), layouts.map((x) => x.label.replaceAll('&', '&amp;')), 'its options say the layouts\' names');
    assert.deepEqual(options.map((o) => o.about), layouts.map((x) => x.about.replaceAll('&', '&amp;').replaceAll('"', '&quot;')), 'its options\' tips say what each is');
    // Its Spatial view stands: the scene's contract holds, so the scene layer's figure is drawn.
    assert.match(page.html, /<figure class="sl-figure" data-sl-figure /, 'the Spatial view is drawn');
    assert.doesNotMatch(page.html, /class="ig-found"/, 'the scene breaks nothing');
    assert.match(page.html, new RegExp(`<figure class="ig-figure[^"]*" data-ig-figure data-diagram="${page.diagram}" data-theme="${page.theme}"`), 'the figure stands in the theme asked for');
    assert.doesNotMatch(page.html, /\sstyle="/, 'no style attribute (the CSP is style-src self)');
    assert.doesNotMatch(page.html, /<script(?![^>]*\ssrc=)[^>]*>/, 'no inline script');
    // The page is a registered page of the workbench, its data in its own shape, as the server hands it; and it loads the 3D engine for its
    // scene and nothing of the studio's own Spatial view (the crawl's own measures).
    assertContract(pageContext, contextOf(page.diagram, { layout: page.layout, theme: page.theme }), `${page.diagram} in ${page.layout}: its page context`);
    assert.ok(catalogHolds(page.html, viewsOf(page.html).flatMap((v) => v.data)), 'it loads the 3D engine for its scene, and no studio Spatial view');
  });
}

test('the studio\'s own figure carries the Layout drop-down where the layer offers layouts', () => {
  assert.ok(catalogHolds(casePage, viewsOf(casePage).flatMap((v) => v.data)), 'the case study loads what its figures\' Spatial views need');
  const pickers = layoutsObserved(casePage);
  const offered = Object.values(learningCaseStudy.diagrams).filter((d) => layoutsOf(/** @type {string} */ (d)).length > 0);
  assert.equal(pickers.length, offered.length, 'one drop-down for each of the page\'s figures the layer offers layouts on');
  for (const [k, picker] of pickers.entries()) {
    assertContract(observed, picker, `the case study's Layout drop-down ${k + 1}`);
    assert.deepEqual(picker.options, layoutsOf(/** @type {string} */ (offered[k])).map((x) => x.layout), 'its options are the layouts, in order');
    assert.equal(picker.selected, infographicLayer.layer.layouts.default, 'the studio\'s own drawing is the default layout');
  }
});

test('the markup provides what the infographic and scene scripts declare', () => {
  const targets = renderedHookTargets([...drawn.map((p) => p.html), casePage].join('\n'));
  for (const file of ['infographic-hooks.json', 'scene-hooks.json', 'scene-timeline-hooks.json']) assertClientHooks(file, targets);
  for (const page of [drawn[0].html, casePage]) for (const script of ['/js/scene-timeline.js', '/js/scene.js', '/js/infographic.js']) assert.match(page, new RegExp(`<script[^>]* src="${script}`), `the page loads ${script}`);
});

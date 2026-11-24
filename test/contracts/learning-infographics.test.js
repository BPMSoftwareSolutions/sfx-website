// @ts-check
/**
 * Every Learning Studio figure held before a push (designs/infographic-layer, approved by the owner 2026-11-22; docs/testing.md rule 8;
 * AGENTS.md rule 14). The app draws one page of each kind of placement (test/helpers/workbench-learning.js figurePages) and the figure each of
 * their closed Reveal flows fetches when it opens; each is held to the observation tests' own Learning Studio facts (figurePageFacts: every
 * placement drawn once and as placed, a Reveal flow beside a Reveal code carrying its flow and marked edges, the figure's parts, its text version,
 * its Spatial view, what the page loads), every Layout drop-down to its observed contract, every page context to page-context, and the markup
 * to the hooks the figure's scripts declare. Then every Learning Studio diagram, in every layout and both themes, is laid out, timed and stood up as
 * a scene, without a page: the scene holds its contract and names only objects there are. Every expectation is read from the data, the
 * contracts and the observation tests' helper; nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { infographicLayer, layoutsOf } from '../../src/policy/infographic.js';
import { learningDiagrams } from '../../src/policy/learning-diagram.js';
import { sceneLayer } from '../../src/policy/scene-figure.js';
import { learningWorkspacePlacements } from '../../src/policy/workspace.js';
import { expand, timeOf } from '../../src/lib/infographic/engine.js';
import { sheetOf } from '../../src/lib/infographic/sheet.js';
import { sceneOf } from '../../src/lib/infographic/spatial.js';
import { validate as validScene } from '../../src/generated/validators/scene.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { assertClientHooks, renderedHookTargets } from '../helpers/markup.js';
import { bootIdentity, signIn } from '../helpers/identity.js';
import { startApp } from '../helpers/server-harness.js';
import { figureAddresses, figurePageFacts, figurePages, layoutsObserved, learningViews, workspaceFigurePage, workspacePageHolds } from '../helpers/workbench-learning.js';

const pageContext = contractId('page-context.schema.json');
const layoutsView = contractId('workbench/learning-flow-layouts.schema.json');
const layoutsSeen = contractId('observed/learning-flow-layouts.schema.json');
const paths = workbenchPaths(endpoints.adminWorkbench);

test('every placement draws the one figure, as the observation tests hold it', async (t) => {
  /** @type {{ key: string, ctx: any }[]} */
  const seen = [];
  const views = learningViews((key, ctx) => seen.push({ key, ctx }));
  const { app } = await bootIdentity(t, startApp, { roles: ['workbench'], boot: { loadView: views.loadView, publicDir: path.join(ROOT_DIR, 'public') } });
  const { cookie } = await signIn(app);
  assert.ok(cookie, 'the test signs in');
  /** @param {string} at */
  const get = async (at) => {
    const res = await app.request({ path: at, headers: { Cookie: /** @type {string} */ (cookie) } });
    assert.equal(res.status, 200, `${at}: status`);
    return res.text;
  };
  /** @type {string[]} */
  const markup = [];
  // One page of each kind of placement, and the figure the first closed Reveal flow on it fetches when it opens.
  for (const [what, at] of figurePages()) {
    await t.test(what, async () => {
      const html = await get(at);
      markup.push(html);
      const { red } = figurePageFacts(at, html);
      assert.deepEqual(red, [], `${what}: every figure fact holds`);
      const fetched = figureAddresses(html)[0];
      if (fetched) {
        const figure = await get(fetched);
        markup.push(figure);
        assert.deepEqual(figurePageFacts(fetched, figure).red, [], `${what}: the figure its first Reveal flow fetches`);
      }
    });
  }
  // A Reveal flow's figure in every layout and both themes, as its Layout drop-down and Dark | Light swap it in place.
  const [, course] = figurePages()[0];
  const address = figureAddresses(await get(course))[0];
  assert.ok(address, 'the course page holds a Reveal flow');
  await t.test('an invalid Reveal flow selection draws the default figure', async () => {
    const requested = new URL(address, 'http://localhost');
    for (const [key, value] of Object.entries({ flows: 'invalid_value,not-declared', focus: 'not-declared', trace: 'not-declared', part: 'invalid_value' })) {
      requested.searchParams.set(key, value);
    }
    const at = requested.pathname + requested.search;
    assert.deepEqual(figurePageFacts(at, await get(at)).red, []);
  });
  for (const layout of layoutsOf(/** @type {string} */ (new URL(address, 'http://localhost').pathname.split('/').pop()))) {
    for (const theme of infographicLayer.layer.themes.list) {
      const at = `${address}&layout=${layout.layout}&theme=${theme.id}`;
      await t.test(`a Reveal flow's figure in ${layout.layout}, ${theme.id}`, async () => {
        const figure = await get(at);
        markup.push(figure);
        assert.match(figure, new RegExp(`<figure class="ig-figure[^"]*" data-ig-figure [^>]*data-theme="${theme.id}"`), 'it stands in the theme asked for');
        assert.doesNotMatch(figure, /class="ig-found"/, 'its Spatial view stands');
      });
    }
  }
  // Workspaces declare their own figure placements and may expose them with a switch.
  for (const placement of learningWorkspacePlacements.values()) {
    const href = paths.learningWorkspace(placement.placement.project, placement.route);
    for (const at of [href, workspaceFigurePage(placement)].filter(Boolean)) {
      const page = await get(at);
      assert.ok(workspacePageHolds(placement, at, page), `${at}: the workspace draws and loads its declared figures`);
      markup.push(page);
    }
  }
  // Every Layout drop-down is held to its observed contract and every page context to page-context.
  const pickers = markup.flatMap((html) => layoutsObserved(html));
  assert.ok(pickers.length > 0, 'the figures drawn carry the Layout drop-down');
  for (const [k, picker] of pickers.entries()) assertContract(layoutsSeen, picker, `Layout drop-down ${k + 1}`);
  for (const { key, ctx } of seen) assertContract(pageContext, ctx, `ctx for view "${key}" at ${ctx.path}`);
  // The markup drawn provides what the figure's scripts declare.
  const targets = renderedHookTargets(markup.join('\n'));
  for (const file of ['infographic-hooks.json', 'scene-hooks.json', 'scene-timeline-hooks.json', 'workspace-hooks.json']) assertClientHooks(file, targets);
});

test('every Learning Studio diagram stands in every layout and both themes', () => {
  /** @type {string[]} */
  const found = [];
  let laid = 0;
  for (const diagram of learningDiagrams.keys()) {
    const layouts = layoutsOf(diagram);
    assertContract(layoutsView, { diagram, current: infographicLayer.layer.layouts.default, layouts }, `${diagram}: its layouts`);
    for (const y of layouts) {
      for (const theme of infographicLayer.layer.themes.list) {
        const at = `${diagram} in ${y.layout}, ${theme.id}`;
        try {
          /** @type {{ X: any, time: any }} */
          let built;
          if (y.kind === 'sheet') built = sheetOf(infographicLayer, y.id, { theme: theme.id });
          else { const X = expand(infographicLayer, y.id, { theme: theme.id }); built = { X, time: timeOf(infographicLayer, X) }; }
          const { flatOnly, ...scene } = sceneOf(infographicLayer, built.X, built.time, sceneLayer.catalog, sceneLayer.artwork);
          if (!validScene(scene)) found.push(`${at}: ${(validScene.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}`).join('; ')}`);
          for (const o of scene.objects) if (!sceneLayer.catalog[o]) found.push(`${at}: ${o} is none of the scene layer's object types`);
          laid += 1;
        } catch (e) {
          found.push(`${at}: ${/** @type {Error} */ (e).message}`);
        }
      }
    }
  }
  assert.deepEqual(found, [], 'every diagram lays out, times and stands as a scene in every layout and theme');
  assert.ok(laid > learningDiagrams.size, 'every diagram was laid out in its layouts');
});

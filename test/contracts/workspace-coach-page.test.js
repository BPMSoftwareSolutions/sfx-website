// @ts-check
/**
 * The dashboard's page as the app serves it to a signed-in person (docs/testing.md): the coach stands at the top of the right panel at the
 * defaults, in the state a person with no turn is in, the view data the page was drawn from passes its contract, and viewing the page admits no
 * run of the estate. Read only: nothing is posted. Every expectation is read from the placement, the coach policy and the contract.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeHtml } from '../../src/lib/html.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { learningWorkspacePlacements, workspaceCoaches } from '../../src/policy/workspace.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { validate as validateView } from '../../src/generated/validators/workbench-workspace-view.js';
import { bootIdentity, signIn } from '../helpers/identity.js';
import { bootReal } from '../helpers/real-app.js';
import { learningViews } from '../helpers/workbench-learning.js';
import { workbenchBrowser } from '../helpers/workbench-admin.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
const placement = [...learningWorkspacePlacements.values()].find((p) => Object.hasOwn(workspaceCoaches, p.placement.workspace));

test('the dashboard draws the coach for a signed-in person at the defaults, from view data that holds, and viewing admits nothing', async (t) => {
  assert.ok(placement, 'a placed workspace has a coach');
  /** @type {any} */
  let drawn;
  const views = learningViews((key, ctx) => { if (key === 'workbench-learning-workspace') drawn = ctx.data; });
  const { app, fake } = await bootIdentity(t, bootReal, { roles: ['workbench'], boot: { loadView: views.loadView } });
  const { cookie } = await signIn(app);
  const browser = workbenchBrowser(app, (_label, req) => app.request(req), { cookie });
  const before = fake.admissions.length;
  const address = paths.learningWorkspace(placement.placement.project, placement.route);
  const page = await browser.get('the dashboard', address);
  const again = await browser.get('the dashboard again', address);
  assert.equal(page.status, 200);
  assert.equal(again.status, 200);
  assert.ok(validateView(drawn), JSON.stringify(validateView.errors));
  assert.equal(drawn.coach.state, 'ready');
  assert.deepEqual(drawn.coach.turns, []);
  assert.deepEqual(drawn.coach.starters.map((/** @type {any} */ s) => s.id), workspaceCoaches[placement.placement.workspace].starters.map((s) => s.id));
  assert.match(page.text, /id="coach"/);
  for (const starter of drawn.coach.starters) assert.ok(page.text.includes(escapeHtml(starter.label)), `the starter ${starter.id} is drawn`);
  assert.equal(page.headers.refresh, undefined, 'a page with no turn running does not refresh itself');
  assert.equal(fake.admissions.length, before, 'viewing admits no run');
});

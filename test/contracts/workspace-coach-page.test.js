// @ts-check
/**
 * The dashboard's page as the app serves it to a signed-in person (docs/testing.md): the coach stands at the top of the right panel at the
 * defaults, in the state a person with no turn is in, the view data the page was drawn from passes its contract, and viewing the page admits no
 * run of the estate. A pending follow-up is read at its scenario and again at its deadline. Every expectation comes from the placement, policy and contracts.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeHtml } from '../../src/lib/html.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { learningWorkspacePlacements, workspaceCoaches, workspaceCoachPolicy } from '../../src/policy/workspace.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { documentId } from '../../src/server/workbench/store.js';
import { ui } from '../../src/views/workbench/copy.js';
import { validate as validateView } from '../../src/generated/validators/workbench-workspace-view.js';
import { bootIdentity, signIn } from '../helpers/identity.js';
import { bootReal } from '../helpers/real-app.js';
import { learningViews } from '../helpers/workbench-learning.js';
import { workbenchBrowser } from '../helpers/workbench-admin.js';
import { examplesOf } from '../helpers/learning-world.js';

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

test('turn two refreshes the scenario by GET from #coach, then an expired legacy turn releases the dashboard', async (t) => {
  const [session] = examplesOf('workbench/workspace-coach-session.schema.json');
  const [example] = session.turns;
  let now = Date.now();
  const { app, fake, principalId } = await bootIdentity(t, bootReal, { roles: ['workbench'], now: () => now });
  const { cookie } = await signIn(app);
  const browser = workbenchBrowser(app, (_label, req) => app.request(req), { cookie });
  const at = new Date(now).toISOString();
  const id = documentId(principalId, session.id.split('.')[1]);
  const first = { ...example, n: 1 };
  const second = { id: 't0000000002', n: 2, state: 'explaining', scenario: example.scenario, question: example.question, answer: example.answer, createdAt: at, updatedAt: at };
  await app.content.put('workspace-coach-sessions', id, { ...session, id, principalId, state: 'running', turns: [first, second], updatedAt: at }, { ifMatch: null });
  const address = paths.learningWorkspace(placement.placement.project, placement.route);
  const target = paths.withQuery(address, Object.fromEntries(new URLSearchParams(second.scenario)));
  const running = await browser.get('waiting for turn two', target);
  assert.equal(running.status, 200);
  assert.equal(running.headers.refresh, `${workbenchPolicy.pollSeconds}; url=${target}`);
  assert.ok(running.text.includes(`href="${escapeHtml(target)}">${escapeHtml(ui.progress.check)}</a>`), 'a manual GET checks the same scenario');

  now += workspaceCoachPolicy.model.wait * 1000;
  const stopped = await browser.get('checking at the deadline', target);
  assert.equal(stopped.status, 200);
  assert.equal(stopped.headers.refresh, undefined);
  assert.match(stopped.text, /data-coach-state="ready"/);
  assert.match(stopped.text, /data-turn-state="stopped"/);
  const { doc } = await app.content.get('workspace-coach-sessions', id);
  assert.deepEqual(doc.turns[0], first);
  assert.equal(doc.turns[1].state, 'stopped');
  assert.deepEqual(doc.turns[1].stop, { station: 'explain', state: 'timeout', findings: [] });
  assert.equal(fake.admissions.length, 0, 'checking the turn never resubmits it');
});

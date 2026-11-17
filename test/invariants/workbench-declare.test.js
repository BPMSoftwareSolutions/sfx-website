// The declare page (/admin/workbench/declare; docs/authoring-flight-foundation.md): every state the estate database
// module answers is drawn truthfully, the form works without scripts, a refusal keeps the source, and nothing reaches the
// estate database that was not posted from the page's own form. The estate database is a stand-in (helpers).
import test from 'node:test';
import assert from 'node:assert/strict';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { DOCUMENT_DIGEST, SOURCE_DIGEST, bootDeclare, fakeEstateDatabase, paths } from '../helpers/workbench-declare.js';

const SOURCE = 'capability pick-list\n  intent: "Pick a <value> & go"\n';
const MAX = workbenchPolicy.compose.promotion.sourceMaxChars;
const sent = (/** @type {any[]} */ calls) => calls.map(({ actor, ...c }) => c);
const escaped = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

test('not configured: the page says the estate database is not set up, naming the two settings, and draws no form', async (t) => {
  const db = fakeEstateDatabase({ configured: false });
  const page = await (await bootDeclare(t, db)).get();
  assert.equal(page.status, 200);
  assert.match(page.text, /ESTATE_DATABASE_SERVER/);
  assert.match(page.text, /ESTATE_DATABASE_NAME/);
  assert.doesNotMatch(page.text, /<textarea/);
  assert.deepEqual(db.calls, []);
});

test('ready: the form, the target, the MCP box checked, both buttons, an empty state; viewing calls nothing', async (t) => {
  const db = fakeEstateDatabase({ signIn: 'login' });
  const page = await (await bootDeclare(t, db)).get();
  assert.equal(page.status, 200);
  assert.match(page.text, /estate-sql\.example\.test/);
  assert.match(page.text, /estate_db/);
  assert.match(page.text, new RegExp(`<textarea[^>]*name="source"[^>]*maxlength="${MAX}"`));
  assert.match(page.text, /<input type="checkbox"[^>]*name="isMcpTooling"[^>]* checked/);
  assert.match(page.text, /<button[^>]*name="mode" value="check"/);
  assert.match(page.text, /<button[^>]*name="mode" value="declare"/);
  assert.match(page.text, /Nothing checked or declared yet/);
  assert.match(page.text, /SQL login/);
  assert.deepEqual(db.calls, []);
});

test('the workbench reaches the page: navigation, palette, breadcrumb; a viewer without the workbench role is refused', async (t) => {
  const app = await bootDeclare(t, fakeEstateDatabase());
  const home = await app.get(paths.home());
  const links = home.text.match(new RegExp(`href="${paths.declare()}"`, 'g')) ?? [];
  assert.ok(links.length >= 3, 'the rail, the sidebar and the palette each link to the page');
  const on = await app.get();
  assert.match(on.text, /aria-current="page"/);
  assert.match(on.text, new RegExp(`class="wb-crumb" href="${paths.home()}"`));
  const other = await bootDeclare(t, fakeEstateDatabase(), { roles: ['content'] });
  assert.equal((await other.get()).status, 403);
  assert.equal(other.estateDatabase.calls.length, 0);
});

test('Check compiles only: the compiled panel shows the capability, both digests and the diagnostics; nothing is declared', async (t) => {
  const db = fakeEstateDatabase({ compile: { disposition: 'compiled', capabilityId: 'pick-list', sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST, diagnostics: [{ code: 'W1', message: 'unused <input>', line: 4 }] } });
  const app = await bootDeclare(t, db);
  const res = await app.submit(await app.get(), { mode: 'check', source: SOURCE });
  assert.equal(res.status, 200);
  assert.deepEqual(sent(db.calls), [{ op: 'compile', source: SOURCE }]);
  assert.ok(typeof db.calls[0].actor === 'string' && db.calls[0].actor.length > 0, 'the module is told who checks');
  assert.match(res.text, />\s*Compiled/);
  assert.match(res.text, /pick-list/);
  assert.ok(res.text.includes(SOURCE_DIGEST) && res.text.includes(DOCUMENT_DIGEST));
  assert.ok(res.text.includes('unused &lt;input&gt;'), 'the compiler\'s diagnostic is drawn, escaped');
  assert.match(res.text, /line 4/);
  assert.ok(res.text.includes(escaped(SOURCE)), 'the source stays in the form');
});

test('Declare sends the source and the MCP choice; declared shows version, change, receipt and digests', async (t) => {
  const db = fakeEstateDatabase();
  const app = await bootDeclare(t, db);
  const res = await app.submit(await app.get(), { mode: 'declare', source: SOURCE });
  assert.equal(res.status, 200);
  assert.deepEqual(sent(db.calls), [{ op: 'declare', source: SOURCE, isMcpTooling: true }]);
  assert.ok(typeof db.calls[0].actor === 'string' && db.calls[0].actor.length > 0, 'the module is told who declares');
  for (const shown of ['Declared', 'pick-list', 'change-7', 'receipt-7', SOURCE_DIGEST, DOCUMENT_DIGEST]) assert.ok(res.text.includes(shown), shown);
  const off = await app.submit(await app.get(), { mode: 'declare', source: SOURCE }, ['isMcpTooling']);
  assert.equal(db.calls[1].isMcpTooling, false, 'an unchecked box is not MCP tooling');
  assert.doesNotMatch(off.text, /<input type="checkbox"[^>]* checked/, 'and the form shows it unchecked');
});

test('refused: the diagnostics and the writer\'s code and message are drawn, the source is kept, status 422', async (t) => {
  const db = fakeEstateDatabase({ declare: { disposition: 'refused', status: 'rejected', code: '50001', message: 'The capability id is taken.', diagnostics: [{ code: 'E7', message: 'bad token', line: 2 }] } });
  const app = await bootDeclare(t, db);
  const res = await app.submit(await app.get(), { mode: 'declare', source: SOURCE });
  assert.equal(res.status, 422);
  for (const shown of ['Refused', 'rejected', '50001', 'The capability id is taken.', 'E7', 'bad token']) assert.ok(res.text.includes(shown), shown);
  assert.ok(res.text.includes(escaped(SOURCE)), 'the source is kept');
  db.answers.compile = { disposition: 'refused', diagnostics: [] };
  const checked = await app.submit(await app.get(), { mode: 'check', source: SOURCE });
  assert.equal(checked.status, 422);
  assert.ok(checked.text.includes(escaped(SOURCE)));
});

test('uncertain: the change was sent but not confirmed, with the reason and a lookup that reads the capability, writing nothing', async (t) => {
  const db = fakeEstateDatabase({ declare: { disposition: 'uncertain', capabilityId: 'pick-list', reason: 'answer-lost' } });
  const app = await bootDeclare(t, db);
  const res = await app.submit(await app.get(), { mode: 'declare', source: SOURCE });
  assert.equal(res.status, 200);
  assert.match(res.text, /Sent, not confirmed/);
  assert.match(res.text, /sent to the estate database but could not be confirmed/);
  assert.match(res.text, /pick-list/);
  assert.match(res.text, /answer was lost after the change was sent/);
  assert.match(res.text, /<button[^>]*form="wb-dc-form"[^>]*name="mode" value="status"/);
  assert.ok(res.text.includes(escaped(SOURCE)));
  const looked = await app.submit(res, { mode: 'status' });
  assert.equal(looked.status, 200);
  assert.deepEqual(db.calls.at(-1), { op: 'status', capabilityId: 'pick-list' });
  for (const shown of ['Found in the estate database', 'pick-list', 'change-7', 'COMMITTED', SOURCE_DIGEST, DOCUMENT_DIGEST, 'Nothing was written']) assert.ok(looked.text.includes(shown), shown);
  db.answers.status = { disposition: 'not-found', capabilityId: 'pick-list' };
  const gone = await app.submit(res, { mode: 'status' });
  assert.match(gone.text, /Not in the estate database/);
  assert.equal(db.calls.filter((c) => c.op === 'declare').length, 1, 'a lookup never declares');
});

test('unavailable and not-configured answers are drawn with their fields, and the source is kept', async (t) => {
  const db = fakeEstateDatabase({ compile: { disposition: 'unavailable', reason: 'LOGIN_FAILED', message: 'Sign-in to the estate database failed.' } });
  const app = await bootDeclare(t, db);
  const res = await app.submit(await app.get(), { mode: 'check', source: SOURCE });
  assert.equal(res.status, 200);
  for (const shown of ['The estate database is unavailable', 'LOGIN_FAILED', 'Sign-in to the estate database failed.', 'Nothing was written']) assert.ok(res.text.includes(shown), shown);
  assert.ok(res.text.includes(escaped(SOURCE)));
  db.answers.compile = { disposition: 'not-configured' };
  const missing = await app.submit(await app.get(), { mode: 'check', source: SOURCE });
  assert.match(missing.text, /ESTATE_DATABASE_SERVER/);
  assert.match(missing.text, /ESTATE_DATABASE_NAME/);
});

test('a blank or too long source is shown again with its field named and nothing sent', async (t) => {
  const db = fakeEstateDatabase();
  const app = await bootDeclare(t, db);
  const blank = await app.submit(await app.get(), { mode: 'check', source: '   ' });
  assert.equal(blank.status, 422);
  assert.match(blank.text, /aria-invalid="true"/);
  const over = await app.submit(await app.get(), { mode: 'declare', source: 'x'.repeat(MAX + 1) });
  assert.equal(over.status, 422);
  assert.match(over.text, /aria-invalid="true"/);
  assert.match(over.text, new RegExp(`at most ${MAX} characters`));
  assert.deepEqual(db.calls, []);
  assert.equal((await app.submit(await app.get(), { mode: 'check', source: 'y'.repeat(MAX) })).status, 200, 'a source of exactly the bound is accepted');
  assert.deepEqual(db.calls.map((c) => c.op), ['compile']);
});

test('a post without the page\'s own signed form reaches nothing', async (t) => {
  const db = fakeEstateDatabase();
  const app = await bootDeclare(t, db);
  const res = await app.app.request({ method: 'POST', path: paths.declare(), headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: app.app.origin }, body: new URLSearchParams({ intent: 'declare', mode: 'declare', source: SOURCE, _token: 'forged' }).toString() });
  assert.notEqual(res.status, 200);
  assert.deepEqual(db.calls, []);
});

test('every context the page renders, in every state, satisfies the page-context contract', async (t) => {
  const answers = [
    { compile: { disposition: 'refused', status: 's', code: '1', message: 'm', diagnostics: [{ code: 'E', message: 'd' }] } },
    { compile: { disposition: 'unavailable', reason: 'SIGN_IN', message: 'm' } },
    { compile: { disposition: 'not-configured' } },
    { declare: { disposition: 'uncertain', capabilityId: 'pick-list', reason: 'read-back-differs' } },
    { declare: { disposition: 'declared', capabilityId: 'pick-list', capabilityVersion: 1, isMcpTooling: false, sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST, changeId: null, receipt: null } },
    {},
  ];
  const states = [fakeEstateDatabase({ configured: false }), ...answers.map((a) => fakeEstateDatabase(a))];
  for (const db of states) {
    const app = await bootDeclare(t, db);
    const page = await app.get();
    if (db.configured) {
      await app.submit(page, { mode: 'check', source: SOURCE });
      await app.submit(page, { mode: 'declare', source: SOURCE }, ['isMcpTooling']);
      await app.submit(page, { mode: 'check', source: ' ' });
    }
    const declared = app.contexts.filter((c) => c.page.key === 'workbench-declare');
    assert.ok(declared.length >= (db.configured ? 4 : 1));
    for (const ctx of declared) assertContract(contractId('page-context.schema.json'), ctx, 'the declare page context');
  }
});

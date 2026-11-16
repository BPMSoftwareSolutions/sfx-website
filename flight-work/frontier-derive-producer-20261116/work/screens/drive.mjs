// Screens of a whole-run derivation (desktop 1440 wide, phone 390 wide), against the declared API fake, through the
// rendered forms only: the run page's derive sheet for the whole run, the new composition with its read pending, the
// review before the read is applied, the read approved and applied, the review with the promotion form, and a whole-run
// composition that carries no declaration yet. The run is the retained run 34193871 as the whole-run case keeps its
// events, answering the output the run answered. Working file of this flight, not part of the application.
//   node flight-work/frontier-derive-producer-20261116/work/screens/drive.mjs <out dir>
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';

const REPO = 'file:///c:/lab/repos/sfx-website/';
const { startApp, FORM_HEADERS } = await import(`${REPO}test/helpers/server-harness.js`);
const { bootIdentity, signIn, sessionCookie, BREAK_GLASS_PASSWORD } = await import(`${REPO}test/helpers/identity.js`);
const { composeCatalog, composeViews, compositionIn, linksIn, noticeIn } = await import(`${REPO}test/helpers/workbench-compose.js`);
const { testPolicy } = await import(`${REPO}test/helpers/sfx-api.js`);
const { readsFor, inline } = await import(`${REPO}test/helpers/workbench-compose-promotion.js`);
const { callsShown } = await import(`${REPO}test/helpers/workbench-compose-orchestration.js`);
const { workbenchForm } = await import(`${REPO}test/helpers/workbench-forms.js`);
const { endpoints } = await import(`${REPO}src/policy/endpoints.js`);
const { sfxApiPolicy } = await import(`${REPO}src/policy/sfx-api.js`);
const { workbenchPolicy } = await import(`${REPO}src/policy/workbench.js`);
const { workbenchPaths } = await import(`${REPO}src/lib/workbench-paths.js`);
const { captureRun } = await import(`${REPO}src/lib/composition-run-capture.js`);
const { emptyCandidate, revised } = await import(`${REPO}src/lib/composition.js`);
const { ROOT_DIR } = await import(`${REPO}src/config.js`);

// Absolute: the browser does not open with a relative profile directory.
const OUT = path.resolve(process.argv[2]);
fs.mkdirSync(OUT, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILE = path.join(OUT, '.chrome-profile');
const { openChrome } = await import('./cdp.mjs');
const paths = workbenchPaths(endpoints.adminWorkbench);
const declared = workbenchPolicy.compose.promotion;
const cleanups = [];
const t = { after: (fn) => cleanups.push(fn) };
const clock = { t: Date.parse('2026-11-16T22:00:00.000Z') };
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

// ------------------------------------------------------------------ the app, signed in, and the case's catalog
const views = composeViews();
const ops = testPolicy().operations;
const owner = await bootIdentity(t, startApp, {
  env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: ['workbench'], now: () => clock.t,
  boot: { loadView: views.loadView, publicDir: path.join(ROOT_DIR, 'public') },
  policy: { operations: { ...ops, readRunEvents: { ...ops.readRunEvents, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes } } },
});
const app = owner.app;
let cookie = /** @type {string} */ ((await signIn(app)).cookie);
const keep = (res) => { const s = sessionCookie(res); if (s && !s.endsWith('=')) cookie = s; return res; };
const get = async (p) => keep(await app.request({ path: p, headers: { Cookie: cookie } }));
async function submit(label, page, action, match, set = {}) {
  const fields = workbenchForm(page.text, action, match);
  if (!fields) throw new Error(`${label}: no form ${JSON.stringify(match)} posting to ${action}`);
  for (const [k, v] of Object.entries(set)) fields.set(k, v);
  const res = keep(await app.request({ method: 'POST', path: action, headers: { ...FORM_HEADERS, Origin: app.origin, Cookie: cookie }, body: fields.toString() }));
  if (res.status !== 303) throw new Error(`${label}: status ${res.status}\n${JSON.stringify(app.logs().slice(-3))}`);
  const location = String(res.headers.location);
  console.log(`${label}: 303 ${location}`);
  return { location, page: await get(location) };
}
const conversations = async () => (await app.content.list('workbench')).map((r) => r.doc);
const compositions = async () => (await app.content.list('compositions')).map((r) => r.doc);
const settle = async (conversationId) => {
  for (let i = 0; i < 8; i++) {
    clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
    const state = await get(paths.state(conversationId));
    if (JSON.parse(state.text).turns.every((x) => x.terminal)) return;
  }
  throw new Error('never settled');
};

const dir = new URL('test/fixtures/composition-promotion-cases/', REPO);
const cases = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(fs.readFileSync(new URL(n, dir), 'utf8')));
const c = cases.find((x) => x.caseId === 'derive-whole-run-34193871');
// The output the run answered, as the inspection flight read it (frontier-derive-inspect-20261116).
const output = JSON.parse(fs.readFileSync(new URL('flight-work/frontier-derive-inspect-20261116/work/inspect/actual-api-answers.json', REPO), 'utf8')).output.body.output;
const producer = output.invocationResult.executionTarget;
const src = cases.find((x) => x.source?.capabilityId === producer).source;
{
  const shown = callsShown(c.events);
  const work = shown.filter((x) => x.parent === null && x.capabilityId === producer).at(-1);
  const callees = [...new Set(shown.filter((x) => x.parent === work.cursor).map((x) => x.capabilityId))];
  const ids = [...new Set([declared.import.capability, declared.promote.capability, producer, ...callees])];
  const rows = ids.map((id) => ({ capabilityId: id, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${sha(`pin:${id}`)}`, name: id, scenarioCount: 1, circuitAvailable: true }));
  owner.fake.setCatalog([...composeCatalog().filter((r) => !ids.includes(r.capabilityId)), ...rows]);
  const importSchema = { type: 'object', additionalProperties: false, required: ['capabilityId', 'namespaceId'], properties: { capabilityId: { type: 'string', minLength: 1 }, namespaceId: { type: 'string', minLength: 1 } } };
  owner.fake.setDeclaredReads(declared.import.capability, readsFor(declared.import.capability, 700, { id: 'read-declared-capability-document-request.v1', schema: importSchema }, null));
  owner.fake.setDeclaredReads(declared.promote.capability, readsFor(declared.promote.capability, 5253218, { id: 'composition-promotion-request.v1', schema: inline('workbench/compose/promotion-request.schema.json') }, { id: 'composition-promotion-result.v1' }));
  const input = src.document.contracts.find((k) => k.id === src.document.cli.input.contract);
  const outcome = src.document.scenarios.find((s) => s.root)?.outcomeContract;
  owner.fake.setDeclaredReads(src.capabilityId, readsFor(src.capabilityId, Number(src.capabilityRevision), { id: input.id, schema: input.schema }, { id: outcome }));
  console.log('producer', producer, 'at call', work.cursor, 'callees', callees.join(', '));
}

// ------------------------------------------------------------------ the browser: a proxy that carries the session
const proxy = http.createServer((req, res) => {
  const up = http.request({ host: '127.0.0.1', port: app.port, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${app.port}`, cookie } }, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  up.on('error', () => res.destroy());
  req.pipe(up);
});
await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${proxy.address().port}`;
const browser = await openChrome(CHROME, PROFILE);
/** One screen at desktop (1440x900) and phone (390x844, scale 2) width. @param {string} name @param {string} p */
async function shoot(name, p, { desktop = true, phone = true, tall = false } = {}) {
  const sizes = [...(desktop ? [['desktop', { width: 1440, height: tall ? 2000 : 900, scale: 1, mobile: false }]] : []), ...(phone ? [['phone', { width: 390, height: 844, scale: 2, mobile: true }]] : [])];
  for (const [kind, size] of sizes) {
    const file = path.join(OUT, `${name}-${kind}.png`);
    fs.writeFileSync(file, await browser.shot(`${base}${p}`, size));
    console.log(`  shot ${file}`);
  }
}

try {
  // ---------------------------------------------------------------- the pursuit: an OV3 run carrying the run's events and output
  owner.fake.planRuns({ script: c.events, retained: 'complete', given: output });
  const home = await get(paths.home());
  const started = await submit('objective', home, paths.home(), { intent: 'objective' }, { objective: c.run.objective });
  const pursuit = /\/c\/(c[0-9a-z]{12})/.exec(started.location)[1];
  const first = (await conversations()).find((x) => x.conversationId === pursuit).turns.at(-1);
  await submit('approve the pursuit', await get(paths.conversation(pursuit)), paths.conversation(pursuit), { intent: 'approve', turn: first.turnId });
  await settle(pursuit);
  const runId = (await conversations()).find((x) => x.conversationId === pursuit).turns.at(-1).runId;

  // ---------------------------------------------------------------- the run page: Derive a composition (the whole run)
  const tab = paths.withQuery(paths.networkRun(runId), { tab: 'orchestration' });
  await shoot('01-orchestration', tab, { phone: false });
  const sheetAt = paths.withQuery(paths.networkRun(runId), { tab: 'orchestration', derive: 'root' });
  await shoot('02-derive-sheet-whole-run', sheetAt);
  const proposed = await submit('derive the whole run', await get(sheetAt), paths.compose(), { intent: 'compose-derive', call: 'root' }, { title: 'Executive financial report for MSFT' });
  owner.fake.planRuns();
  const id = compositionIn(proposed.location);
  const at = paths.composition(id);
  let doc = (await compositions()).find((d) => d.compositionId === id);
  const pending = doc.import;
  console.log('pending read:', pending.capabilityId, 'derivation:', JSON.stringify(doc.derivation), 'capture:', Boolean(doc.candidate.runCapture), noticeIn(proposed.location));

  // ---------------------------------------------------------------- the new composition: its read pending
  await shoot('03-derived-read-pending', proposed.location);
  await shoot('04-review-read-pending', paths.composeReview(id));
  const toTurn = linksIn(proposed.page.text).find((h) => { const u = new URL(h, 'http://x.invalid'); return u.pathname === at && u.searchParams.get('panel') === 'ov3' && u.hash === `#turn-${pending.turnId}`; });
  console.log('band links to the turn in the panel:', toTurn);
  await shoot('05-approval-card-in-panel', toTurn, { phone: false });

  // ---------------------------------------------------------------- approve in the panel, then apply the derivation
  owner.fake.planRuns({ given: { capabilityId: src.capabilityId, documentInstalled: true, documentDigest: src.documentDigest, document: src.document } });
  const panel = await get(toTurn.split('#')[0]);
  const approved = await submit('approve the read in the panel', panel, paths.conversation(pending.conversationId), { intent: 'approve', turn: pending.turnId });
  console.log('approval answered to the composition:', new URL(approved.location, 'http://x.invalid').pathname === at, noticeIn(approved.location));
  await settle(pending.conversationId);
  owner.fake.planRuns();
  await shoot('06-read-completed-apply', at);
  await shoot('07-review-read-completed', paths.composeReview(id), { phone: false });
  const applied = await submit('apply the derivation', await get(at), at, { intent: 'compose-derive-apply' });
  doc = (await compositions()).find((d) => d.compositionId === id);
  console.log('applied:', noticeIn(applied.location), 'source', doc.candidate.source?.capabilityId, 'scenario operations', doc.candidate.scenario?.operations.length, 'cards', doc.candidate.cards.length, 'capture kept', Boolean(doc.candidate.runCapture));
  await shoot('08-derivation-applied', applied.location);
  await shoot('08b-derivation-applied-tall', applied.location, { phone: false, tall: true });
  await shoot('09-review-promote', paths.composeReview(id));
  await shoot('09b-review-promote-tall', paths.composeReview(id), { phone: false, tall: true });
  await shoot('10-compositions', paths.compose(), { phone: false });

  // ---------------------------------------------------------------- a whole-run composition that carries no declaration yet
  const principalId = owner.principalId.toLowerCase();
  const captured = captureRun(c.events, { runId, eventsDigest: c.run.eventsDigest, readAt: new Date(clock.t).toISOString(), readBy: principalId });
  const bareId = 'm0captureonly';
  const key = `p${principalId.replaceAll('-', '')}.${bareId}`;
  const stamp = new Date(clock.t).toISOString();
  await app.content.put('compositions', key, { id: key, compositionId: bareId, principalId, title: 'A run captured before this change', createdAt: stamp, updatedAt: stamp, counters: { card: 0, binding: 0 }, history: { undo: [], redo: [] }, candidate: revised({ ...emptyCandidate(), runCapture: captured.runCapture }, 1), layout: { revision: 0, positions: [], expanded: [] } }, { ifMatch: null });
  await shoot('11-capture-without-declaration', paths.composition(bareId));
  await shoot('12-review-capture-without-declaration', paths.composeReview(bareId), { phone: false });
  owner.fake.planRuns({ script: c.events, retained: 'complete', given: output });
  const again = await submit('propose the declaration read from the composition', await get(paths.composeReview(bareId)), paths.composition(bareId), { intent: 'compose-derive' });
  const bare = (await compositions()).find((d) => d.compositionId === bareId);
  console.log('proposed from the composition:', noticeIn(again.location), 'read', bare.import?.capabilityId, 'derivation call', bare.derivation?.call, 'compositions', (await compositions()).length);
} finally {
  await browser.close();
  proxy.close();
  for (const fn of cleanups.reverse()) await fn();
}
console.log('done');
process.exit(0);

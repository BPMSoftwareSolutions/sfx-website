// Screens of the composer's derive flow (desktop 1440 wide, phone 390 wide), against the declared API fake, through the
// rendered forms only, as test/helpers/workbench-compose-orchestration.js drives it. Not part of the repository.
//   node drive.mjs <out dir>
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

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
const { ROOT_DIR } = await import(`${REPO}src/config.js`);

const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILE = path.join(OUT, '.chrome-profile');
const { openChrome } = await import('./cdp.mjs');
const paths = workbenchPaths(endpoints.adminWorkbench);
const declared = workbenchPolicy.compose.promotion;
const cleanups = [];
const t = { after: (fn) => cleanups.push(fn) };
const clock = { t: Date.parse('2026-11-16T14:00:00.000Z') };

// ------------------------------------------------------------------ the app, signed in, and the case's catalog
const views = composeViews();
const ops = testPolicy().operations;
const owner = await bootIdentity(t, startApp, {
  env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: ['workbench'], now: () => clock.t,
  boot: { loadView: views.loadView, publicDir: path.join(ROOT_DIR, 'public') },
  policy: { operations: { ...ops, readRunEvents: { ...ops.readRunEvents, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes } } },
});
const app = owner.app;
owner.fake.setCatalog(composeCatalog());
let cookie = /** @type {string} */ ((await signIn(app)).cookie);
const keep = (res) => { const s = sessionCookie(res); if (s && !s.endsWith('=')) cookie = s; return res; };
const get = async (p) => keep(await app.request({ path: p, headers: { Cookie: cookie } }));
async function submit(label, page, action, match, set = {}) {
  const fields = workbenchForm(page.text, action, match);
  if (!fields) throw new Error(`${label}: no form ${JSON.stringify(match)} posting to ${action}`);
  for (const [k, v] of Object.entries(set)) fields.set(k, v);
  const res = keep(await app.request({ method: 'POST', path: action, headers: { ...FORM_HEADERS, Origin: app.origin, Cookie: cookie }, body: fields.toString() }));
  if (res.status !== 303) throw new Error(`${label}: status ${res.status}`);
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
const c = cases.find((x) => x.caseId === 'derive-msft-report-94573e62');
const source = cases.find((x) => x.caseId === c.derive.sourceCase);
const src = source.source;
{
  const shown = callsShown(c.events);
  const derived = shown.find((x) => x.cursor === c.derive.call);
  const callees = [...new Set(shown.filter((x) => x.parent === c.derive.call).map((x) => x.capabilityId))];
  const sha = (s) => import('node:crypto').then((m) => m.createHash('sha256').update(s, 'utf8').digest('hex'));
  const ids = [declared.import.capability, declared.promote.capability, derived.capabilityId, ...callees];
  const rows = await Promise.all(ids.map(async (id) => ({ capabilityId: id, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${await sha(`pin:${id}`)}`, name: id, scenarioCount: 1, circuitAvailable: true })));
  owner.fake.setCatalog([...composeCatalog().filter((r) => !ids.includes(r.capabilityId)), ...rows]);
  const importSchema = { type: 'object', additionalProperties: false, required: ['capabilityId', 'namespaceId'], properties: { capabilityId: { type: 'string', minLength: 1 }, namespaceId: { type: 'string', minLength: 1 } } };
  owner.fake.setDeclaredReads(declared.import.capability, readsFor(declared.import.capability, 700, { id: 'read-declared-capability-document-request.v1', schema: importSchema }, null));
  owner.fake.setDeclaredReads(declared.promote.capability, readsFor(declared.promote.capability, 5253218, { id: 'composition-promotion-request.v1', schema: inline('workbench/compose/promotion-request.schema.json') }, { id: 'composition-promotion-result.v1' }));
  const input = src.document.contracts.find((k) => k.id === src.document.cli.input.contract);
  const outcome = src.document.scenarios.find((s) => s.root)?.outcomeContract;
  owner.fake.setDeclaredReads(src.capabilityId, readsFor(src.capabilityId, Number(src.capabilityRevision), { id: input.id, schema: input.schema }, { id: outcome }));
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
/** One screen at desktop (1440x900) and phone (390x844, scale 2) width. @param {string} name @param {string} p */
const browser = await openChrome(CHROME, PROFILE);
async function shoot(name, p, { desktop = true, phone = true } = {}) {
  const sizes = [...(desktop ? [['desktop', { width: 1440, height: 900, scale: 1, mobile: false }]] : []), ...(phone ? [['phone', { width: 390, height: 844, scale: 2, mobile: true }]] : [])];
  for (const [kind, size] of sizes) {
    const file = path.join(OUT, `${name}-${kind}.png`);
    fs.writeFileSync(file, await browser.shot(`${base}${p}`, size));
    console.log(`  shot ${file}`);
  }
}

try {
  // ---------------------------------------------------------------- the pursuit: an OV3 run carrying the case's events
  owner.fake.planRuns({ script: c.events, retained: 'complete' });
  const home = await get(paths.home());
  const started = await submit('objective', home, paths.home(), { intent: 'objective' }, { objective: c.run.objective });
  const pursuit = /\/c\/(c[0-9a-z]{12})/.exec(started.location)[1];
  const first = (await conversations()).find((x) => x.conversationId === pursuit).turns.at(-1);
  await submit('approve the pursuit', await get(paths.conversation(pursuit)), paths.conversation(pursuit), { intent: 'approve', turn: first.turnId });
  await settle(pursuit);
  owner.fake.planRuns();
  const runId = (await conversations()).find((x) => x.conversationId === pursuit).turns.at(-1).runId;

  // ---------------------------------------------------------------- the Orchestration tab's derive sheet, and Derive
  const sheetAt = paths.withQuery(paths.networkRun(runId), { tab: 'orchestration', derive: String(c.derive.call) });
  await shoot('01-derive-sheet', sheetAt);
  const proposed = await submit('derive', await get(sheetAt), paths.compose(), { intent: 'compose-derive', call: String(c.derive.call) }, { title: 'Financial performance report' });
  const id = compositionIn(proposed.location);
  const at = paths.composition(id);
  const doc = (await compositions()).find((d) => d.compositionId === id);
  const pending = doc.import;
  const own = (await conversations()).find((x) => x.conversationId === pending.conversationId);
  console.log('read in own conversation:', doc.conversationId === pending.conversationId && own?.compositionId === id, 'phase', own.turns.at(-1).phase);

  // ---------------------------------------------------------------- the new composition: band, empty canvas, OV3 panel
  await shoot('02-derived-needs-approval', proposed.location);
  const toTurn = linksIn(proposed.page.text).find((h) => { const u = new URL(h, 'http://x.invalid'); return u.pathname === at && u.searchParams.get('panel') === 'ov3' && u.hash === `#turn-${pending.turnId}`; });
  console.log('band links to the turn in the panel:', toTurn);
  await shoot('03-approval-card-in-panel', toTurn);

  // ---------------------------------------------------------------- approve in the panel: back on the composition, running
  owner.fake.planRuns({ given: { capabilityId: src.capabilityId, documentInstalled: true, documentDigest: src.documentDigest, document: src.document } });
  const panel = await get(toTurn.split('#')[0]);
  const approved = await submit('approve the read in the panel', panel, paths.conversation(pending.conversationId), { intent: 'approve', turn: pending.turnId });
  console.log('approval answered to the composition:', new URL(approved.location, 'http://x.invalid').pathname === at, noticeIn(approved.location));
  await shoot('04-read-running', approved.location);

  // ---------------------------------------------------------------- completed: Apply the derivation
  await settle(pending.conversationId);
  owner.fake.planRuns();
  await shoot('05-read-completed-apply', at);

  // ---------------------------------------------------------------- applied: the canvas with the scenario
  const applied = await submit('apply the derivation', await get(at), at, { intent: 'compose-derive-apply' });
  await shoot('06-derivation-applied', applied.location);

  // ---------------------------------------------------------------- a read that can't be applied: an import, cancelled
  const list = await get(paths.compose());
  const imported = await submit('import', list, paths.compose(), { intent: 'compose-import' }, { title: 'Imported report', capabilityId: src.capabilityId });
  const iid = compositionIn(imported.location);
  const ipending = (await compositions()).find((d) => d.compositionId === iid).import;
  await shoot('07-import-needs-approval', imported.location, { phone: false });
  const ipanel = await get(paths.withQuery(paths.composition(iid), { panel: 'ov3' }));
  await submit('cancel the import read', ipanel, paths.conversation(ipending.conversationId), { intent: 'cancel', turn: ipending.turnId });
  await shoot('08-import-cancelled', paths.composition(iid));
} finally {
  await browser.close();
  proxy.close();
  for (const fn of cleanups.reverse()) await fn();
}
console.log('done');
process.exit(0);

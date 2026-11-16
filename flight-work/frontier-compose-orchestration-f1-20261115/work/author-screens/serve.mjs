// Flight frontier-compose-orchestration-f1-20261115, authoring the screens: a working aid (not a test). Boots the real app
// (real views, real /public) against the declared API fake, signs in, drives the compose orchestration crawl's own steps
// (test/helpers/workbench-compose-orchestration.js) so every screen has its real state, prints the facts measured, then
// serves the app through a loopback proxy that adds the session cookie, so headless Chrome can open each page and
// screenshot it at desktop and phone widths.
//
//   node serve.mjs [--shots <dir>] [--keep]
//     --shots <dir>  write the screenshots there (1440x900 and 520x900 each), then exit unless --keep
//     --keep         keep serving (prints the proxy's URLs)
//     --only a,b     only these pages; --tall: 1440x2200 and 520x2600, to see a whole page
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT_DIR } from '../../../../src/config.js';
import { endpoints } from '../../../../src/policy/endpoints.js';
import { workbenchPaths } from '../../../../src/lib/workbench-paths.js';
import { startApp, FORM_HEADERS } from '../../../../test/helpers/server-harness.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, signIn } from '../../../../test/helpers/identity.js';
import { composeBrowser, composeCatalog, composeViews, noticeIn } from '../../../../test/helpers/workbench-compose.js';
import { workbenchForm } from '../../../../test/helpers/workbench-forms.js';
import { driveOrchestration } from '../../../../test/helpers/workbench-compose-orchestration.js';
import { testPolicy } from '../../../../test/helpers/sfx-api.js';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const keep = args.includes('--keep');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const tall = args.includes('--tall');
const paths = workbenchPaths(endpoints.adminWorkbench);
const cleanups = [];
const t = { after: (fn) => cleanups.push(fn) };
const clock = { t: Date.parse('2026-11-13T12:00:00.000Z') };
const views = composeViews();
const owner = await bootIdentity(/** @type {any} */ (t), startApp, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: ['workbench'], now: () => clock.t, boot: { loadView: views.loadView, publicDir: path.join(ROOT_DIR, 'public'), captureLogs: true }, policy: { operations: { ...testPolicy().operations, readRunEvents: { ...testPolicy().operations.readRunEvents, maxDecodedBytes: 16777216 } } } });
owner.fake.setCatalog(composeCatalog());
const fetch = (_label, req) => owner.app.request(req);
const { cookie } = await signIn(owner.app);
const b = composeBrowser(owner.app, fetch, { cookie });
const expect = async (br, label, p, status) => {
  const res = await br.get(label, p);
  if (res.status !== status) throw new Error(`${label}: ${res.status} (wanted ${status}) at ${p}\n${res.text.slice(0, 2000)}`);
  return res;
};
const submit = async (br, label, page, action, match, opts = {}) => {
  const fields = workbenchForm(page.text, action, match);
  if (!fields) throw new Error(`${label}: no form ${JSON.stringify(match)} posting to ${action}`);
  for (const [k, v] of Object.entries(opts.set ?? {})) fields.set(k, v);
  const res = await br.post(label, action, fields);
  if (res.status !== (opts.status ?? 303)) throw new Error(`${label}: ${res.status}\n${res.text.slice(0, 2000)}`);
  if (res.status !== 303) return { fields, page: res, location: '' };
  const location = String(res.headers.location);
  return { fields, page: await br.get(`${label} -> ${location}`, location), location };
};
const postBody = async (br, label, page, action, body, opts = {}) => {
  const token = workbenchForm(page.text, action, {})?.get('_token');
  const fields = new URLSearchParams({ _token: String(token), ...body });
  const res = await br.post(label, action, fields);
  if (res.status !== (opts.status ?? 303)) throw new Error(`${label}: ${res.status}`);
  const location = String(res.headers.location);
  return { page: await br.get(`${label} -> ${location}`, location), location };
};
const stored = async () => (await owner.app.content.list('compositions')).map((r) => r.doc);
const facts = await driveOrchestration(/** @type {any} */ ({ owner, clock, b, expect, submit, postBody, stored, views }));
console.log(JSON.stringify(Object.fromEntries(facts), null, 1));

// The states each screen shows: a composition derived and promoted, a run with its orchestration.
const docs = await stored();
const comp = docs.find((d) => d.candidate.scenario);
const convs = (await owner.app.content.list('workbench')).map((r) => r.doc);
const runId = comp.candidate.scenario.derivedFrom.runId;
const call = comp.candidate.scenario.derivedFrom.call;
const at = paths.composition(comp.compositionId);
const claimed = comp.candidate.scenario.operations.find((o) => o.claim);
const pages = {
  'orchestration': paths.withQuery(paths.networkRun(runId), { tab: 'orchestration' }),
  'orchestration-act-steps': paths.withQuery(paths.networkRun(runId), { tab: 'orchestration', open: String(call), steps: String(call) }),
  'orchestration-deep': paths.withQuery(paths.networkRun(runId), { tab: 'orchestration', open: '496' }),
  'orchestration-outline': paths.withQuery(paths.networkRun(runId), { tab: 'orchestration', open: String(call), outline: '1' }),
  'derive-sheet': paths.withQuery(paths.networkRun(runId), { tab: 'orchestration', derive: String(call) }),
  'composition': at,
  'operation-call': paths.withQuery(at, { inspect: 'operation', op: claimed.id }),
  'operation-step': paths.withQuery(at, { inspect: 'operation', op: 'o1' }),
  'compare': paths.withQuery(at, { compare: runId }),
  'compare-differs': paths.withQuery(at, { compare: convs.flatMap((c) => c.turns).map((x) => x.runId).filter(Boolean).find((r) => r !== runId && r !== comp.candidate.source.readRunId && convs.some((c) => c.turns.some((x) => x.runId === r && !x.invocation))) }),
  'claimed-card': paths.withQuery(at, { card: claimed.claim.card }),
  'review': paths.composeReview(comp.compositionId),
  'outline': paths.withQuery(at, { outline: '1' }),
  'conversation': paths.conversation(convs.find((c) => c.turns.some((x) => x.runId === runId)).conversationId),
};
console.log(JSON.stringify(pages, null, 1));

// The proxy: every request on to the app with the owner's session.
const proxy = http.createServer((req, res) => {
  const fwd = http.request({ host: '127.0.0.1', port: owner.app.port, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${owner.app.port}`, cookie } }, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  req.pipe(fwd);
});
await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
const port = proxy.address().port;
const base = `http://127.0.0.1:${port}`;
console.log(`proxy ${base}`);

if (shots) {
  fs.mkdirSync(shots, { recursive: true });
  const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const profile = fs.mkdtempSync(path.join(shots, '.profile-'));
  for (const [name, p] of Object.entries(pages)) {
    if (only && !only.includes(name)) continue;
    for (const [w, h, tag] of tall ? [[1440, 2200, 'desktop-tall'], [520, 2600, 'phone-tall']] : [[1440, 900, 'desktop'], [520, 1100, 'phone']]) {
      const out = path.join(shots, `${name}-${tag}.png`);
      // Async: this process serves the pages Chrome loads.
      await promisify(execFile)(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, `--window-size=${w},${h}`, `--screenshot=${out}`, '--virtual-time-budget=3000', `${base}${p}`], { timeout: 90000 });
      console.log(out);
    }
  }
  fs.rmSync(profile, { recursive: true, force: true });
}
if (!keep) {
  proxy.close();
  for (const fn of cleanups.reverse()) await fn();
  process.exit(0);
}
void FORM_HEADERS;
void noticeIn;

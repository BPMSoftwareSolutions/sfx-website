// @ts-check
/**
 * The SRE dashboard's Retail closing hour world walked as a person walks it, in headless Chrome with WebGL (SwiftShader): this working tree, signed
 * in, with the dashboard's Reveal flow on, so the world a change stands is seen working before it is handed back (docs/sdlc.md; the SRE spatial
 * simulation product specification, designs/simulation-layer/SRE-Spatial-Simulation-Product-Specification.md). It only views: nothing it does
 * admits an estate run or asks a model (viewing, orbiting, selecting and scrubbing never do). The app starts as the local proof does
 * (scripts/proof/env.mjs) on a free loopback port with a data folder of its own, removed at the end; it is signed in with a live SideFX session handed
 * to it on stdin (the owner's `sfx login` session), sealed into the site's session cookie in memory and never written, logged or shown.
 *
 * At each scenario it opens the dashboard, waits for the world's figure to be ready and screenshots it; then, for every population the world stands
 * by a population of the model, it finds the first member, the last and the one past the last through the world's own find (as a person types into
 * it), so the world's identities are held to exactly the scenario's count; then it frames the first member of each other population (a region
 * with its units, a partner with the work at it) and finds a store and one of its batches, screenshotting each card. It prints what each
 * find showed, and exits 0 only when every population stood exactly its count and no script failed.
 *
 *   node scripts/proof/cli-session.mjs | node scripts/learning/walk-sre-world.mjs [options]
 *
 *   stdin        {"token", "sessionId", "principalId", "expiresAt"} of a live session at the SideFX API .env.proof names
 *   --scenario   a dashboard query string (repeatable); default stores=100&… and stores=682&… at the review's situation, Reveal flow on
 *   --workspace  the workspace's id; default retail-settlement-sre
 *   --project    the Workbench project holding it; default the Learning Studio's (content/workbench-learning.json)
 *   --figure     the world's infographic; default retail-closing-hour
 *   --change     store counts typed in place after the first scenario, each held as the first is; default 101,682,100 (the specification's AC03)
 *   --out        where the screenshots and the app's log go; default: a new folder in the system's temporary folder
 *   --help       this text
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USAGE = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].split('\n').slice(2).map((l) => l.replace(/^ \* ?/, '')).join('\n').trimEnd();
const args = process.argv.slice(2);
const VALUED = new Set(['--scenario', '--workspace', '--project', '--figure', '--out', '--change']);
/** @param {string} flag @param {string} fallback */
const option = (flag, fallback) => { const at = args.indexOf(flag); return at < 0 ? fallback : String(args[at + 1] ?? ''); };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--help') { console.log(USAGE); process.exit(0); }
  if (!VALUED.has(args[i])) { console.error(`Unknown argument ${args[i]}.\n\n${USAGE}`); process.exit(2); }
  if (++i >= args.length || args[i].startsWith('--')) { console.error(`${args[i - 1]} needs a value.\n\n${USAGE}`); process.exit(2); }
}
const REVIEW = 'batches=3&peak=35&reads=84&range=h6&pod-floor=4&flow=on';
const given = args.flatMap((a, i) => (a === '--scenario' ? [args[i + 1]] : []));
const scenarios = given.length ? given : [`stores=100&${REVIEW}`, `stores=682&${REVIEW}`];
if (scenarios.some((s) => /[\s#?]/.test(s))) { console.error('--scenario is a query string with no leading "?", no "#" and no spaces.'); process.exit(2); }
const changes = option('--change', '101,682,100').split(',').filter(Boolean).map(Number);
if (changes.some((n) => !Number.isInteger(n) || n < 1)) { console.error('--change is a list of store counts, each a whole number from 1: 101,682,100'); process.exit(2); }

const { loadData } = await import('../../src/lib/data.js');
const { createSealer } = await import('../../src/lib/seal.js');
const { workbenchPaths } = await import('../../src/lib/workbench-paths.js');
const { learningWorkspacePlacements } = await import('../../src/policy/workspace.js');
const { endpoints } = await import('../../src/policy/endpoints.js');
const { validate: validateSession } = await import('../../src/generated/validators/identity-session.js');
const { ROOT, proofEnv } = await import('../proof/env.mjs');
const { devtools, launchChrome } = await import('./chrome.mjs');

/** What the walk stops when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
const pause = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** @type {any} */
const sessionPolicy = /** @type {any} */ (loadData('policy/sfx-api.json')).session;

/** The session on stdin, as the site seals one at sign-in (contracts/identity/session.schema.json). Nothing of it is printed. */
async function sessionIn() {
  if (process.stdin.isTTY) throw new Error('Pipe a live SideFX session to stdin: {"token", "sessionId", "principalId", "expiresAt"}.');
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  /** @type {any} */
  let s;
  try { s = JSON.parse(raw); } catch { throw new Error('The session on stdin is not JSON.'); }
  const now = Date.now(), ends = Date.parse(s?.expiresAt);
  if (!(ends > now)) throw new Error('The session on stdin has no expiry ahead: sign in again.');
  const payload = { v: 1, kind: 'identity', token: s.token, sessionId: s.sessionId, principalId: s.principalId,
    expiresAt: new Date(Math.min(ends, now + sessionPolicy.maxAgeSeconds * 1000)).toISOString(), verifiedAt: new Date(now).toISOString() };
  if (!validateSession(payload)) throw new Error('The session on stdin is not a SideFX identity session (contracts/identity/session.schema.json).');
  return payload;
}

/** A free loopback port. @returns {Promise<string>} */
const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer();
  probe.on('error', reject);
  probe.listen(0, '127.0.0.1', () => { const { port } = /** @type {import('node:net').AddressInfo} */ (probe.address()); probe.close(() => resolve(String(port))); });
});

/** This working tree as the proof starts it, on its own port and data folder, its log in `out`. @param {string} out */
async function startApp(out) {
  const port = await freePort(), dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'world-walk-data-')), env = proofEnv({ port, dataDir });
  const log = path.join(out, 'app.log'), fd = fs.openSync(log, 'w');
  const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env, stdio: ['ignore', fd, fd], windowsHide: true });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  after(async () => { if (child.exitCode === null) child.kill(); await exited; fs.closeSync(fd); fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); });
  const origin = `http://localhost:${port}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`The app exited (${child.exitCode}); its log: ${log}`);
    try { if ((await fetch(`${origin}${endpoints.health}`)).ok) return { origin, sessionKey: /** @type {string} */ (env.SESSION_KEY) }; } catch { /* not listening yet */ }
    await pause(500);
  }
  throw new Error(`The app did not answer at ${origin}; its log: ${log}`);
}

/** @param {string} out @returns {Promise<boolean>} whether every population stood exactly its count */
async function walk(out) {
  const project = option('--project', /** @type {any} */ (loadData('content/workbench-learning.json')).project ?? 'learning-studio');
  const workspace = option('--workspace', 'retail-settlement-sre'), diagram = option('--figure', 'retail-closing-hour');
  const session = await sessionIn();
  const { origin, sessionKey } = await startApp(out);
  const placement = [...learningWorkspacePlacements.values()].find((p) => p.placement.workspace === workspace && (p.placement.project === project || !args.includes('--project')));
  if (!placement) throw new Error(`No dashboard places ${workspace}.`);
  const entry = workbenchPaths(endpoints.adminWorkbench).learningWorkspace(placement.placement.project, placement.route);
  const browser = await devtools(await launchChrome(after, { webgl: true }), after);
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await browser.send(`${domain}.enable`, {}, sessionId);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1200, deviceScaleFactor: 1, mobile: false }, sessionId);
  const { cookie } = sessionPolicy;
  const set = await browser.send('Network.setCookie', { name: cookie.name, value: createSealer({ keys: [sessionKey] }).seal(session), url: `${origin}/`,
    path: cookie.path, secure: cookie.secure, httpOnly: cookie.httpOnly, sameSite: cookie.sameSite }, sessionId);
  if (!set.success) throw new Error('Chrome refused the session cookie.');
  /** @param {string} expression @returns {Promise<any>} */
  const evaluate = async (expression) => {
    const answer = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
    return answer.result.value;
  };
  let shots = 0;
  /** The world's figure, in sight, as a person sees it. @param {string} name */
  const screenshot = async (name) => {
    await evaluate(`document.querySelector(${JSON.stringify(`figure[data-diagram="${diagram}"]`)})?.scrollIntoView({ block: 'start' })`);
    await pause(400);
    const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    const file = path.join(out, `${String(++shots).padStart(2, '0')}-${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  };
  const world = `document.querySelector(${JSON.stringify(`figure[data-diagram="${diagram}"]`)})`;
  let held = true;
  /** The world as it stands now: ready, framed whole, and every population held to its count through its own find. @param {string} label */
  const holdWorld = async (label, { cards = true } = {}) => {
    // The world's figure opens in Spatial; its scene is ready when the runtime has started it.
    let ready = false;
    for (let i = 0; i < 240 && !ready; i++) { ready = await evaluate(`!!${world}?.querySelector('figure[data-sl-figure][data-sl-ready]')`); if (!ready) await pause(500); }
    const failed = await evaluate(`!!${world}?.querySelector('figure[data-sl-figure][data-sl-failed]')`);
    if (!ready || failed) { console.log(`${label}\n  the world's scene did not stand (${failed ? 'it failed' : 'not ready'})`); held = false; return; }
    await evaluate(`${world}.querySelector('[data-sl-tool="fit"]')?.click()`);
    await pause(1500);
    const tag = label.split('&')[0].replace(/[^a-z0-9-]+/gi, '-');
    console.log(`${label}\n  world           ${await screenshot(tag)}`);

    // The populations the world stands by the model's, with the run's counts, read from the figure's own data.
    const pops = await evaluate(`(() => { const D = JSON.parse(${world}.querySelector('figure[data-sl-figure]').getAttribute('data-sl-data'));
      return D.scene.populations.filter((p) => p.count.population).map((p) => { const R = D.model.populations[p.count.population]; return { id: p.id, count: R.count, name: R.name }; }); })()`);
    /** What the world's find shows for a name: the card's title, or what the find says. @param {string} text */
    const find = (text) => evaluate(`(async () => { const f = ${world}.querySelector('[data-sl-find]'), i = f.querySelector('[data-sl-find-input]');
      i.value = ${JSON.stringify(text)}; f.querySelector('[data-sl-find-go]').click(); await new Promise((r) => setTimeout(r, 400));
      const card = f.closest('figure[data-sl-figure]').querySelector('[data-sl-model-card]'), said = f.querySelector('[data-sl-find-said]').textContent;
      return { found: !card.hidden && !said, title: card.querySelector('[data-sl-mc-title]').textContent, kind: card.querySelector('[data-sl-mc-kind]').textContent,
        rows: [...card.querySelectorAll('dt')].map((dt) => dt.textContent + ': ' + dt.nextElementSibling.textContent), said }; })()`);
    const nameOf = (/** @type {any} */ p, /** @type {number} */ n) => String(p.name).replace(/\{n(?::(0+))?\}/g, (/** @type {string} */ _, /** @type {string} */ pad) => String(n).padStart(pad ? pad.length : 0, '0'));
    for (const p of pops) {
      const first = await find(nameOf(p, 1)), last = await find(nameOf(p, p.count)), past = await find(nameOf(p, p.count + 1));
      const exact = first.found && last.found && !past.found && first.title === nameOf(p, 1) && last.title === nameOf(p, p.count);
      held &&= exact;
      console.log(`  ${p.id.padEnd(15)} ${p.count} by the run; ${nameOf(p, 1)} ${first.found ? 'stands' : 'MISSING'}, ${nameOf(p, p.count)} ${last.found ? 'stands' : 'MISSING'}, ${nameOf(p, p.count + 1)} ${past.found ? 'STANDS' : 'does not'}${exact ? '' : '  <- not exact'}`);
    }
    if (!cards) return;
    // The first member of every other population, framed among its neighbors (a region with its units, a partner with the work at it).
    for (const p of pops.filter((x) => x.id !== 'stores')) {
      const m = await find(nameOf(p, 1));
      console.log(`  ${(p.id + ' card').padEnd(15)} ${m.kind} ${m.title}: ${m.rows.join(' | ')}\n                  ${await screenshot(`${tag}-${p.id}`)}`);
    }
    if (!cards) return;
    // A store's card, then a batch of it.
    const store = pops.find((p) => p.id === 'stores');
    if (store) {
      const s = await find(nameOf(store, Math.min(66, store.count)));
      console.log(`  store card      ${s.kind} ${s.title}: ${s.rows.slice(0, 6).join(' | ')}\n                  ${await screenshot(`${tag}-store`)}`);
      const batch = s.rows.find((/** @type {string} */ r) => /·/.test(r.split(':')[0]));
      if (batch) {
        const b = await find(batch.split(':')[0]);
        console.log(`  batch card      ${b.kind} ${b.title}: ${b.rows.slice(0, 9).join(' | ')}\n                  ${await screenshot(`${tag}-batch`)}`);
      }
    }
  };
  for (const [k, scenario] of scenarios.entries()) {
    const loaded = browser.next('Page.loadEventFired', sessionId, 120_000);
    await browser.send('Page.navigate', { url: `${origin}${entry}?${scenario}` }, sessionId);
    await loaded;
    await holdWorld(scenario);
    // Then the store count changed in place, as a person types it into its field: the dashboard draws again beside the panel, and the new world stands.
    if (k > 0) continue;
    for (const n of changes) {
      await evaluate(`(() => { const f = document.querySelector('[data-ws-input][name="stores"]'); f.value = ${JSON.stringify(String(n))}; f.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      let drawn = false;
      for (let i = 0; i < 240 && !drawn; i++) {
        drawn = await evaluate(`(() => { const f = ${world}?.querySelector('figure[data-sl-figure][data-sl-ready]'); if (!f) return false; const D = JSON.parse(f.getAttribute('data-sl-data')); return D.model.populations.stores.count === ${Number(n)}; })()`);
        if (!drawn) await pause(500);
      }
      if (!drawn) { console.log(`stores changed in place to ${n}\n  the world did not stand again at ${n}`); held = false; continue; }
      await holdWorld(`stores changed in place to ${n}`, { cards: false });
    }
  }
  const errors = [...browser.errors, ...browser.consoleErrors];
  if (errors.length) { held = false; console.log(`script errors:\n  ${errors.join('\n  ')}`); }
  return held;
}

const out = option('--out', fs.mkdtempSync(path.join(os.tmpdir(), 'world-walk-')));
fs.mkdirSync(out, { recursive: true });
let ok = false;
try { ok = await walk(out); } catch (e) { console.error(String(/** @type {Error} */ (e).stack ?? e)); } finally { for (const fn of cleanups.reverse()) { try { await fn(); } catch { /* stopping what was started */ } } }
console.log(ok ? 'every population stood exactly its count' : 'the world did not hold');
process.exit(ok ? 0 : 1);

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
 * with its units, a partner with the work at it) and finds a store and one of its batches, screenshotting each card. Then it walks every occurrence
 * the run gives an identity of its own (the specification: every batch, attempt and transaction individually addressable), read back against the
 * same run computed here from the model the figure carries: a receipt found while it waits keeps its name and the time it was recorded through Play
 * and then names the batch that carried it, whose state moves on; Show its receipts lays the batch's receipts out; the batch's card names its first
 * and last receipt and how many; a status read's and an attempt's cards name their batch, store and time; the dashboard's partner reply p95 is the
 * run's. At thousands of transactions a store a day: the store's card counts what it holds as the run does, the arrow keys step onto a batch's
 * receipts one by one, and a click and the arrows pick without an error. At a few a day: the form keeps the count, and the receipt past the day's last
 * is not found. It prints what each find showed, and exits 0 only when every population stood exactly its count, every occurrence read as the run
 * says, and no script failed.
 *
 *   node scripts/proof/cli-session.mjs | node scripts/learning/walk-sre-world.mjs [options]
 *
 *   stdin        {"token", "sessionId", "principalId", "expiresAt"} of a live session at the SideFX API .env.proof names
 *   --scenario   a dashboard query string (repeatable); default stores=100&… and stores=682&… at the review's situation, Reveal flow on, and stores=100&…
 *                with 6,000 and with 24 transactions a store a day
 *   --store      the store whose occurrences are walked; default S-068 for what a store holds, and for a receipt through Play the store whose batch
 *                leaves first after the world opens (so the play is short at any count); given, that store for both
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
const VALUED = new Set(['--scenario', '--workspace', '--project', '--figure', '--out', '--change', '--store']);
/** @param {string} flag @param {string} fallback */
const option = (flag, fallback) => { const at = args.indexOf(flag); return at < 0 ? fallback : String(args[at + 1] ?? ''); };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--help') { console.log(USAGE); process.exit(0); }
  if (!VALUED.has(args[i])) { console.error(`Unknown argument ${args[i]}.\n\n${USAGE}`); process.exit(2); }
  if (++i >= args.length || args[i].startsWith('--')) { console.error(`${args[i - 1]} needs a value.\n\n${USAGE}`); process.exit(2); }
}
const REVIEW = 'batches=3&peak=35&reads=84&range=h6&pod-floor=4&flow=on';
const given = args.flatMap((a, i) => (a === '--scenario' ? [args[i + 1]] : []));
const scenarios = given.length ? given : [`stores=100&${REVIEW}`, `stores=682&${REVIEW}`, `stores=100&${REVIEW}&transactions=6000`, `stores=100&${REVIEW}&transactions=24`];
const storeName = option('--store', 'S-068'), storeGiven = args.includes('--store');
if (scenarios.some((s) => /[\s#?]/.test(s))) { console.error('--scenario is a query string with no leading "?", no "#" and no spaces.'); process.exit(2); }
const changes = option('--change', '101,682,100').split(',').filter(Boolean).map(Number);
if (changes.some((n) => !Number.isInteger(n) || n < 1)) { console.error('--change is a list of store counts, each a whole number from 1: 101,682,100'); process.exit(2); }

const { loadData } = await import('../../src/lib/data.js');
const { createSealer } = await import('../../src/lib/seal.js');
const { workbenchPaths } = await import('../../src/lib/workbench-paths.js');
const { learningWorkspacePlacements } = await import('../../src/policy/workspace.js');
const { endpoints } = await import('../../src/policy/endpoints.js');
const { validate: validateSession } = await import('../../src/generated/validators/identity-session.js');
const { SFXModel } = await import('../../src/lib/simulation.js');
const { renderWorkspace } = await import('../../src/lib/workspace/render.js');
const { workspaceLayer } = await import('../../src/policy/workspace.js');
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
  /** The time of day of a moment of the run, to the second. @param {number} t */
  const dayClock = (t) => { const s = ((t % 86400) + 86400) % 86400; return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)].map((v) => String(v).padStart(2, '0')).join(':'); };
  /** @param {string} t @param {Record<string, unknown>} v */
  const fillIn = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
  /** A count as the page's language writes it. @param {number} n */
  const grouped = (n) => n.toLocaleString('en');
  /** One step of the occurrences: what it saw, and whether that is what the run says. @param {boolean} ok @param {string} what @param {unknown} [saw] */
  const step = (ok, what, saw) => { held &&= ok; console.log(`  ${ok ? 'ok ' : 'NOT'} ${what}${saw === undefined ? '' : `\n        saw: ${typeof saw === 'string' ? saw : JSON.stringify(saw)}`}`); };
  /** The run's card as the world shows it, with the clock and Show its receipts (null when it is not offered). */
  const cardNow = () => evaluate(`(() => { const f = ${world}.querySelector('figure[data-sl-figure]'), c = f.querySelector('[data-sl-model-card]'), card = f.querySelector('[data-sl-card]'), o = f.querySelector('[data-sl-open-run]');
    const clock = f.querySelector('[data-sl-clock]')?.textContent ?? '';
    if (!c || c.hidden || !card || card.hidden) return { clock };
    const rows = {}; for (const dt of c.querySelectorAll('[data-sl-mc-rows] dt')) rows[dt.textContent] = dt.nextElementSibling ? dt.nextElementSibling.textContent : '';
    return { kind: c.querySelector('[data-sl-mc-kind]').textContent, title: c.querySelector('[data-sl-mc-title]').textContent, rows, clock, open: o && !o.hidden ? o.getAttribute('aria-pressed') : null }; })()`);
  /** Find, as a person types it; what the find said back (empty when it found it). @param {string} text */
  const findIt = async (text) => { const said = await evaluate(`(() => { const f = ${world}.querySelector('[data-sl-find]'); f.querySelector('[data-sl-find-input]').value = ${JSON.stringify(text)}; f.querySelector('[data-sl-find-go]').click(); return f.querySelector('[data-sl-find-said]').textContent; })()`); await pause(300); return said; };
  const playButton = `${world}.querySelector('figure[data-sl-figure] [data-sl-time="play"]')`;
  const playing = async () => (await evaluate(`${playButton}.getAttribute('aria-pressed')`)) === 'true';
  /** Play until the card says what is asked or the time runs out, then pause; the card it stopped at. @param {(c: any) => boolean} until @param {number} ms */
  const playUntil = async (until, ms) => {
    if (!(await playing())) await evaluate(`${playButton}.click()`);
    let c = await cardNow();
    for (let waited = 0; waited < ms && !until(c); waited += 150) { await pause(150); c = await cardNow(); }
    if (await playing()) await evaluate(`${playButton}.click()`);
    return cardNow();
  };
  /** A key pressed inside the world, as the keyboard sends it there. @param {string} key */
  const press = async (key) => { await evaluate(`(() => { const h = ${world}.querySelector('[data-sl-host]'); h.focus(); h.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true })); })()`); await pause(250); };
  /** Every occurrence of the run walked at a scenario, against the run of the model the figure carries, computed here. @param {string} scenario */
  const holdOccurrences = async (scenario) => {
    const D = await evaluate(`JSON.parse(${world}.querySelector('figure[data-sl-figure]').getAttribute('data-sl-data'))`);
    const R = D.model, W = D.scene.model.words, run = SFXModel.run(R), I = run.items, src = R.arrivals.from, C = R.arrivals.carries, tag = scenario.split('&').filter((p) => /^(stores|transactions)=/.test(p)).join('-');
    let m = -1;
    for (let x = 0; x < R.populations[src].count; x++) if (SFXModel.nameOf(run, src, x) === storeName) m = x;
    if (m < 0 || !C) { console.log(`  (no store ${storeName} or no records at ${scenario}: its occurrences are not walked)`); return; }
    const items = [];
    for (let x = run.memberFrom[m]; x < run.memberFrom[m + 1]; x++) items.push(run.memberOrder[x]);
    const clockNow = async () => { const c = /(\d\d):(\d\d):(\d\d)/.exec((await cardNow()).clock); return c ? R.time.last * 86400 + Number(c[1]) * 3600 + Number(c[2]) * 60 + Number(c[3]) : NaN; };
    const opened = await clockNow(), day = R.time.days - 1;
    console.log(`  occurrences of ${storeName} from ${dayClock(opened)}`);
    // The dashboard beside it says the run's partner reply p95.
    const records = renderWorkspace(workspaceLayer, option('--workspace', 'retail-settlement-sre'), { inputs: Object.fromEntries(new URLSearchParams(scenario)), recordsOnly: true }).data.signals;
    const lat = Object.values(records).find((s) => s?.observed);
    if (lat) {
      const tile = await evaluate(`document.getElementById('kpi-latency')?.innerText ?? ''`), want = lat.p95.toLocaleString('en', { minimumFractionDigits: lat.digits, maximumFractionDigits: lat.digits });
      step(tile.includes(want), `the dashboard's partner reply p95 is the run's: ${want} ${lat.unit}, of ${grouped(lat.observed.count)} replies`, tile.replace(/\s+/g, ' ').slice(0, 120));
    }
    if (C.each >= 1000) {
      // Thousands a day: what the store holds, then its biggest batch of the day, Show its receipts, and the arrow keys onto its receipts.
      step(!(await findIt(storeName)), `Find ${storeName}`);
      const hold = SFXModel.pending(run, m, await clockNow()), sc = await cardNow(), want = fillIn(W.held, { n: grouped(hold.count), time: dayClock(hold.since) });
      step(sc.rows?.[C.label] === want, `its card: ${C.label} ${want}`, sc.rows);
      await screenshot(`${tag}-store-holding`);
      const big = items.filter((i) => I.day[i] === day && I.arrive[i] > opened).sort((a, b) => I.carried[b] - I.carried[a])[0];
      if (big === undefined) { console.log('  (no batch of the store after the opening)'); return; }
      const batch = SFXModel.idOf(run, big), from = SFXModel.pending(run, m, I.arrive[big] - 1e-6).from;
      step(!(await findIt(batch)), `Find ${batch}`);
      const c = await playUntil((x) => /(\d\d):(\d\d):(\d\d)/.test(x.clock) && (() => { const k = /(\d\d):(\d\d):(\d\d)/.exec(x.clock); return R.time.last * 86400 + Number(k[1]) * 3600 + Number(k[2]) * 60 + Number(k[3]) > I.arrive[big] + 30; })(), 120000);
      step(c.rows?.[W.carries] === fillIn(W.receipts, { first: SFXModel.recordOf(run, m, from).name, last: SFXModel.recordOf(run, m, from + I.carried[big] - 1).name, n: grouped(I.carried[big]) }), `its card names all ${grouped(I.carried[big])} receipts it carries`, c.rows?.[W.carries]);
      await evaluate(`${world}.querySelector('figure[data-sl-figure] [data-sl-open-run]').click()`);
      await pause(500);
      step((await cardNow()).open === 'true', `${W.show} on ${batch}`);
      await screenshot(`${tag}-batch-receipts`);
      const seen = [];
      for (const k of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowUp']) { await press(k); const x = await cardNow(); seen.push(`${k}: ${x.title ?? '(none)'}${x.rows?.[W.carriedBy] ? ` · ${x.rows[W.carriedBy]}` : ''}`); }
      step(seen.some((s) => s.includes(`${batch} · ${W.arrived}`)), `the arrow keys step onto ${batch}'s receipts one by one`, seen);
      await screenshot(`${tag}-a-receipt`);
      const before = browser.errors.length + browser.consoleErrors.length;
      await evaluate(`(() => { const h = ${world}.querySelector('[data-sl-host]'), b = h.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, isPrimary: true, clientX: b.left + b.width * 0.62, clientY: b.top + b.height * 0.55, button: 0, pointerType: 'mouse' }; h.dispatchEvent(new PointerEvent('pointerdown', o)); h.dispatchEvent(new PointerEvent('pointerup', o)); })()`);
      await pause(400);
      const walked = [];
      for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await press(k); walked.push((await cardNow()).title ?? '(none)'); }
      step(browser.errors.length + browser.consoleErrors.length === before, `a click on the world and the arrow keys pick at ${grouped(R.populations[src].count)} stores × ${grouped(C.each)} a day without an error`, walked);
      return;
    }
    if (C.each < 100) {
      // A few a day: the form keeps the count, the day's last receipt is found (not yet recorded, when the moment is before it), and the one past it is not.
      const field = await evaluate(`(() => { const f = document.querySelector('[data-ws-input][name="transactions"]'); return f ? { value: f.value, max: f.getAttribute('max') } : null; })()`);
      step(field?.value === String(C.each) && field?.max === null, `the form keeps ${C.each} transactions a day, with no most`, field);
      const rec = SFXModel.recordOf(run, m, day * C.each + C.each - 1), now = await clockNow();
      step(!(await findIt(rec.name)), `Find ${rec.name}`);
      const c = await cardNow(), want = rec.at > now ? fillIn(W.notYet, { time: dayClock(rec.at) }) : dayClock(rec.at);
      step(c.title === rec.name && c.rows?.[W.recorded] === want, `its card: ${want}`, c.rows);
      const past = fillIn(C.name, { member: storeName, n: C.each + 1 }), said = await findIt(past);
      step(said === fillIn(W.notFound, { id: past }), `Find ${past}: ${fillIn(W.notFound, { id: past })}`, said);
      return;
    }
    // A receipt found while it waits keeps its name and its time through Play, then names the batch that carried it, whose state moves on: the batch
    // that leaves first after the world opens (the given store's, when one is given), so the play is short however many stores there are.
    let next = -1;
    for (let i = 0; i < run.N; i++) if (I.day[i] === day && I.arrive[i] > opened && I.carried[i] >= 3 && (!storeGiven || I.member[i] === m) && (next < 0 || I.arrive[i] < I.arrive[next])) next = i;
    if (next < 0) { console.log(`  (no batch with receipts leaves after ${dayClock(opened)})`); return; }
    const sm = I.member[next], store = SFXModel.nameOf(run, src, sm), from = SFXModel.pending(run, sm, I.arrive[next] - 1e-6).from, rec = SFXModel.recordOf(run, sm, from + 2), batch = SFXModel.idOf(run, next);
    step(!(await findIt(rec.name)), `Find ${rec.name} (${batch} leaves at ${dayClock(I.arrive[next])} carrying ${grouped(I.carried[next])})`);
    let c = await cardNow();
    step(c.kind === W.transaction && c.title === rec.name && c.rows?.[W.recorded] === dayClock(rec.at) && c.rows?.[W.now] === W.waits, `its card names it, recorded ${dayClock(rec.at)}, waiting at its store`, c);
    c = await playUntil((x) => !!x.rows?.[W.carriedBy], 180000);
    const reached = /(\d\d):(\d\d):(\d\d)/.exec(c.clock), past = !!reached && R.time.last * 86400 + Number(reached[1]) * 3600 + Number(reached[2]) * 60 + Number(reached[3]) >= I.arrive[next];
    step(past && c.title === rec.name && c.rows?.[W.recorded] === dayClock(rec.at), `played past ${dayClock(I.arrive[next])}, the card still names ${rec.name}, recorded ${dayClock(rec.at)}`, { title: c.title, recorded: c.rows?.[W.recorded], clock: c.clock });
    step((c.rows?.[W.carriedBy] ?? '').startsWith(`${batch} · ${W.arrived} ${dayClock(I.arrive[next])}`), `and names ${batch}, sent ${dayClock(I.arrive[next])}, as what carried it`, c.rows?.[W.carriedBy]);
    // Playing on to the batch's next state change in the run after the moment reached: the card says the run's state at the moment reached, and stays the receipt.
    const clockOf = (/** @type {any} */ x) => { const k = /(\d\d):(\d\d):(\d\d)/.exec(x.clock ?? ''); return k ? R.time.last * 86400 + Number(k[1]) * 3600 + Number(k[2]) * 60 + Number(k[3]) : NaN; };
    const states = [c.rows?.[W.then]];
    let agrees = true;
    const reachedAt = clockOf(c);
    for (const h of SFXModel.item(run, next).history.filter((/** @type {any} */ x) => x.at > reachedAt).slice(0, 1)) {
      c = await playUntil((x) => clockOf(x) >= h.at, 180000);
      const at = clockOf(c), s = SFXModel.stateOf(run, next, at), want = s ? `${R.states[s.state].label} ${fillIn(W.since, { time: dayClock(s.since) })}` : W.none;
      agrees &&= at >= h.at && c.title === rec.name && c.rows?.[W.then] === want;
      states.push(c.rows?.[W.then]);
    }
    step(agrees && new Set(states).size > 1, `playing on, ${batch}'s state moves on as the run says while the card stays ${rec.name}`, states);
    step(c.open === 'false', `the card offers ${W.show}`, c.open);
    await evaluate(`${world}.querySelector('figure[data-sl-figure] [data-sl-open-run]').click()`);
    await pause(400);
    step((await cardNow()).open === 'true', `${W.show}: laid out`);
    await screenshot(`${tag}-receipt-carried`);
    step(!(await findIt(batch)), `Find ${batch}`);
    c = await cardNow();
    step(c.rows?.[W.carries] === fillIn(W.receipts, { first: SFXModel.recordOf(run, sm, from).name, last: SFXModel.recordOf(run, sm, from + I.carried[next] - 1).name, n: grouped(I.carried[next]) }), `its card names the receipts it carries`, c.rows?.[W.carries]);
    const polls = SFXModel.item(run, next).polls, readName = fillIn(D.scene.polls.name, { item: batch, n: 3 });
    step(!(await findIt(readName)), `Find ${readName}`);
    c = await cardNow();
    step(c.kind === W.read && c.title === readName && c.rows?.[W.asked] === dayClock(polls.first + 2 * polls.every) && c.rows?.[W.of] === batch && c.rows?.[W.from] === store, `a status read's card: asked ${dayClock(polls.first + 2 * polls.every)}, of ${batch}, from ${store}`, c);
    if (run.attemptsFrom[next + 1] > run.attemptsFrom[next]) {
      const a = run.attemptsOrder[run.attemptsFrom[next]], attName = fillIn(D.scene.attempts.name, { item: batch, n: run.attempts.no[a] });
      step(!(await findIt(attName)), `Find ${attName}`);
      c = await cardNow();
      step(c.kind === W.anAttempt && c.title === attName && c.rows?.[W.of] === batch && c.rows?.[W.started] === dayClock(run.attempts.start[a]), `an attempt's card: of ${batch}, started ${dayClock(run.attempts.start[a])}`, c);
    }
  };
  for (const [k, scenario] of scenarios.entries()) {
    const loaded = browser.next('Page.loadEventFired', sessionId, 120_000);
    await browser.send('Page.navigate', { url: `${origin}${entry}?${scenario}` }, sessionId);
    await loaded;
    await holdWorld(scenario);
    await holdOccurrences(scenario);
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
console.log(ok ? 'every population stood exactly its count, and every occurrence read as the run says' : 'the world did not hold');
process.exit(ok ? 0 : 1);

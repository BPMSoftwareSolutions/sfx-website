// @ts-check
/**
 * The Scene Builder walked as a person walks it, in headless Chrome: this working tree against the real estate, so a change to the
 * Scene Builder is seen working before it is handed back (docs/sdlc.md). The app starts as the local proof does (scripts/proof/env.mjs:
 * the SideFX API .env.proof names; Azure storage and a SQL login off) on a free loopback port, with a data folder of its own that is
 * removed at the end, so the owner's proof and its documents are untouched. It is signed in with a live SideFX session handed to it
 * on stdin (the owner's `sfx login` session, for one), sealed into the site's session cookie in memory: no password is asked for,
 * and the session is never written, logged, shown or ended. Then each step is screenshotted:
 *
 *   1. the Scene Builder, empty;
 *   2. the supplied description or the input contract's example entered with its line breaks;
 *   3. Review request: the request waiting for approval;
 *   4. Approve and generate admits one composition under that principal. The page follows its model calls;
 *   5. the landed teaching scene in Flat and Spatial, or the business-world episode and its training choices.
 *
 * A step's state is the page's status heading, named from the copy (src/content/workbench-learning-scene-builder.json). Every script
 * and console error a page raises is printed, and the app's warnings and errors at the end. It exits 1 unless the scene lands with
 * no script error.
 *
 *   <session JSON> | node --experimental-websocket scripts/learning/walk-scene-builder.mjs [--out <dir>] [--wait <seconds>]
 *
 *   stdin    {"token", "sessionId", "principalId", "expiresAt"} of a live session at the SideFX API .env.proof names
 *   --out    where the screenshots and the app's log go; default: a new folder in the system's temporary folder
 *   --wait   how long the approved composition may take to land, in seconds; default 600
 *   --description-file reads the scene description from a file. A business-world episode teaches the lesson the world questions
 *            declare (src/policy/learning-scene-world-questions.json assemble).
 *   --estate-fixture walks the recorded estate scene through the app's renderer with no stdin or estate calls.
 *
 * On Node 22 and later --experimental-websocket is not needed.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { validate as validateSession } from '../../src/generated/validators/identity-session.js';
import { loadData } from '../../src/lib/data.js';
import { createSealer } from '../../src/lib/seal.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { ROOT, proofEnv } from '../proof/env.mjs';
import { devtools, launchChrome } from './chrome.mjs';

/** What the walk stops when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
/** @param {number} ms */
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @type {any} */
const copy = loadData('content/workbench-learning-scene-builder.json');
/** @type {any} */
const sessionPolicy = /** @type {any} */ (loadData('policy/sfx-api.json')).session;
/** The state a status heading names, or the heading itself when it names none (a bare error page's). @param {string} heading */
const stateOf = (heading) => Object.entries(copy.states).find(([, s]) => /** @type {any} */ (s).title === heading)?.[0] ?? heading;
/** The states the walk waits through once the run is approved. */
const WAITING = new Set(['running']);

/** The value after a flag, or a default. @param {string[]} args @param {string} flag @param {string} fallback */
const option = (args, flag, fallback) => {
  const at = args.indexOf(flag);
  return at < 0 ? fallback : String(args[at + 1]);
};

/** What the walk found, printed at the end whatever happened. */
const found = { /** @type {string[]} */ errors: [], /** @type {string[]} */ consoleErrors: [], log: '' };

/** The session on stdin, as the site seals one at sign-in (contracts/identity/session.schema.json). Nothing of it is printed. */
async function sessionIn() {
  if (process.stdin.isTTY) throw new Error('Pipe a live SideFX session to stdin: {"token", "sessionId", "principalId", "expiresAt"}.');
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  /** @type {any} */
  let given;
  try { given = JSON.parse(raw); } catch { throw new Error('The session on stdin is not JSON.'); }
  const now = Date.now();
  const ends = Date.parse(given?.expiresAt);
  if (!(ends > now)) throw new Error('The session on stdin has no expiry ahead: sign in again.');
  const payload = {
    v: 1, kind: 'identity', token: given.token, sessionId: given.sessionId, principalId: given.principalId,
    // As a sign-in seals it: the API's expiry, or the policy's maxAgeSeconds from now, whichever is sooner.
    expiresAt: new Date(Math.min(ends, now + sessionPolicy.maxAgeSeconds * 1000)).toISOString(),
    verifiedAt: new Date(now).toISOString(),
  };
  if (!validateSession(payload)) throw new Error('The session on stdin is not a SideFX identity session (contracts/identity/session.schema.json).');
  return payload;
}

/** A free loopback port. @returns {Promise<string>} */
const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer();
  probe.on('error', reject);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = /** @type {import('node:net').AddressInfo} */ (probe.address());
    probe.close(() => resolve(String(port)));
  });
});

/**
 * This working tree as the proof starts it, on its own port and data folder, its log in `out`.
 * @param {string} out @returns {Promise<{origin: string, sessionKey: string}>}
 */
async function startApp(out) {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-walk-data-'));
  const env = proofEnv({ port, dataDir });
  found.log = path.join(out, 'app.log');
  const fd = fs.openSync(found.log, 'w');
  const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env, stdio: ['ignore', fd, fd], windowsHide: true });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  after(async () => {
    if (child.exitCode === null) child.kill();
    await exited;
    fs.closeSync(fd);
    fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  });
  const origin = `http://localhost:${port}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`The app exited (${child.exitCode}); its log: ${found.log}`);
    try {
      if ((await fetch(`${origin}${endpoints.health}`)).ok) return { origin, sessionKey: /** @type {string} */ (env.SESSION_KEY) };
    } catch { /* not listening yet */ }
    await pause(500);
  }
  throw new Error(`The app did not answer at ${origin}; its log: ${found.log}`);
}

/** @param {string} out @param {number} wait @returns {Promise<boolean>} whether the scene landed and drew */
async function walk(out, wait) {
  const session = await sessionIn();
  // The longest description the input contract's examples declare, as a person types it: a line break is one key.
  const contract = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts/workbench/input/learning-scene.schema.json'), 'utf8'));
  const source = option(process.argv.slice(2), '--description-file', '');
  const description = (source ? fs.readFileSync(source, 'utf8').trim() : contract.examples.map((/** @type {any} */ e) => String(e.description)).sort((/** @type {string} */ a, /** @type {string} */ b) => b.length - a.length)[0]).replace(/\r\n/g, '\n');
  const { origin, sessionKey } = await startApp(out);
  const entry = workbenchPaths(endpoints.adminWorkbench).learningSceneBuilder(/** @type {any} */ (loadData('content/workbench-learning.json')).project);

  const browser = await devtools(await launchChrome(after, { webgl: true }), after);
  found.errors = browser.errors;
  found.consoleErrors = browser.consoleErrors;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await browser.send(`${domain}.enable`, {}, sessionId);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1200, deviceScaleFactor: 1, mobile: false }, sessionId);
  // Signed in as a sign-in leaves the browser: the site's session cookie, with the policy's attributes.
  const { cookie } = sessionPolicy;
  const set = await browser.send('Network.setCookie', {
    name: cookie.name, value: createSealer({ keys: [sessionKey] }).seal(session), url: `${origin}/`,
    path: cookie.path, secure: cookie.secure, httpOnly: cookie.httpOnly, sameSite: cookie.sameSite,
  }, sessionId);
  if (!set.success) throw new Error('Chrome refused the session cookie.');

  /** @param {string} expression @returns {Promise<any>} */
  const evaluate = async (expression) => {
    const answer = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
    return answer.result.value;
  };
  /** Whatever `act` does, then the page it loads, its fonts ready. @param {() => Promise<unknown>} act */
  const load = async (act) => {
    const loaded = browser.next('Page.loadEventFired', sessionId, 60_000);
    loaded.catch(() => {}); // awaited below; an act that fails must not leave it unhandled
    try {
      await act();
    } catch (e) {
      // A click that navigates can take its page's context with it before the answer comes back.
      if (!/context|navigat/i.test(String(/** @type {Error} */ (e).message))) throw e;
    }
    await loaded;
    await evaluate('document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 300)))');
  };
  const state = async () => stateOf(await evaluate(`(document.querySelector('#wb-ls-builder-status') ?? document.querySelector('h1'))?.textContent.trim() ?? ''`));
  /** @param {string} intent the form's intent */
  const submit = (intent) => evaluate(`document.querySelector('input[name="intent"][value=${JSON.stringify(intent)}]').form.querySelector('[type="submit"]').click()`);
  let shots = 0;
  /** @param {string} name @param {string} [top] a selector scrolled to the top first */
  const screenshot = async (name, top) => {
    if (top) await evaluate(`document.querySelector(${JSON.stringify(top)})?.scrollIntoView({ block: 'start' })`);
    const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    const file = path.join(out, `${String(++shots)}-${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  };
  /** @param {string} step @param {string} what @param {string} [file] */
  const say = (step, what, file) => console.log(`${step.padEnd(11)}${what}${file ? `\n${''.padEnd(11)}${file}` : ''}`);

  // 1. The Scene Builder, empty.
  await load(() => browser.send('Page.navigate', { url: `${origin}${entry}` }, sessionId));
  let now = await state();
  say('1 open', `${now} at ${entry}`, await screenshot('open'));
  if (now !== 'empty') throw new Error(`The Scene Builder opened as "${now}", not empty: was the session accepted?`);

  // 2. The description typed into the box, as a person types it.
  await evaluate(`document.querySelector('textarea[name="description"]').focus()`);
  await browser.send('Input.insertText', { text: description }, sessionId);
  const box = await evaluate(`(() => { const t = document.querySelector('textarea[name="description"]'); return { length: t.value.length, breaks: (t.value.match(/\\n/g) ?? []).length, limit: t.maxLength, whole: t.value === ${JSON.stringify(description)} }; })()`);
  say('2 type', `${box.length} of ${box.limit} characters in the box, ${box.breaks} line breaks${box.whole ? '' : ': the box kept less than was typed'}`, await screenshot('typed'));

  // 3 and 4: review the request, approve it and follow the page's own poll. A composition stopped because the estate never
  // confirmed a call is sent again once, as a person sends it from the stopped page: the runs that finished are reused (W2).
  const started = Date.now();
  for (let attempt = 1; ; attempt++) {
    await load(() => submit('learning-scene'));
    now = await state();
    const reuses = await evaluate(`document.querySelector('.wb-ls-builder-review')?.innerText.match(/\\d+/)?.[0] ?? ''`);
    say(attempt === 1 ? '3 review' : '3 again', `${now} at ${await evaluate('location.pathname')}${attempt > 1 && reuses ? `, reusing ${reuses} finished runs` : ''}`, await screenshot(attempt === 1 ? 'review' : 'review-again'));
    if (now !== 'ready') throw new Error(`Review request answered "${now}", not ready.`);

    await load(() => submit('approve'));
    now = await state();
    say(attempt === 1 ? '4 approve' : '4 again', now, await screenshot(attempt === 1 ? 'approve' : 'approve-again'));
    let quiet = Date.now();
    while (WAITING.has(now) && Date.now() - started < wait * 1000) {
      await pause(5000);
      if (Date.now() - quiet > 30_000) {
        // Check progress, as a person does after a quiet while.
        await load(() => browser.send('Page.reload', {}, sessionId)).catch(() => {});
        quiet = Date.now();
      }
      let next;
      try { next = await state(); } catch { continue; } // the poll is reloading the page
      if (next !== now) {
        now = next;
        quiet = Date.now();
        say('', `${now} after ${Math.round((Date.now() - started) / 1000)}s`);
      }
    }
    if (now !== 'uncertain' || attempt > 1) break;
    say('stopped', await evaluate(`document.querySelector('.wb-ls-builder-status')?.innerText ?? ''`), await screenshot('uncertain'));
    say('calls', await evaluate(`[...document.querySelectorAll('.wb-ls-builder-evidence li')].map(li => li.innerText.replace(/\\s+/g, ' ').trim()).join('\\n           ')`));
  }
  if (now !== 'landed') {
    say('5 landed', `no: ${now}${WAITING.has(now) ? ` after ${wait}s` : ''}`, await screenshot('not-landed'));
    say('findings', await evaluate(`document.querySelector('.wb-ls-builder-status')?.innerText ?? ''`));
    return false;
  }
  const calls = await evaluate(`[...document.querySelectorAll('.wb-ls-builder-evidence li')].map(li => li.textContent.trim()).join(' | ')`);
  say('runs', calls);
  if (await evaluate(`Boolean(document.querySelector('[data-bw-world]'))`)) {
    const title = await evaluate(`document.querySelector('.bw-page h1')?.textContent`);
    say('5 landed', title, await screenshot('world', '.bw-page'));
    await load(() => evaluate(`document.querySelector('a.bw-edition[href*="training=1"]').click()`));
    const branches = await evaluate(`document.querySelectorAll('[data-bw-option]').length`);
    say('6 training', `${branches} choices`, await screenshot('training', '[data-bw-training]'));
    return branches > 1;
  }

  // 5. The scene, in the Learning Studio's one figure: in Flat, playing, then in Spatial.
  const F = 'figure.ig-figure';
  const evidence = await evaluate(`[...document.querySelectorAll('.wb-ls-builder-evidence dt')].map((dt) => dt.textContent.trim() + ' ' + (dt.nextElementSibling?.textContent.trim() ?? '')).join(' | ')`);
  const scene = await evaluate(`(() => { const f = document.querySelector('${F}'); return { title: f?.querySelector('.ig-title')?.textContent.trim() ?? '', things: f?.querySelectorAll('[data-ig-thing]').length ?? 0, ready: Boolean(f?.matches('[data-ig-ready]')), stages: document.querySelectorAll('.wb-ls-builder-stages > li').length }; })()`);
  const plays = await evaluate(`(async () => { const f = document.querySelector('${F}'); if (!f) return false; const dot = () => [...f.querySelectorAll('[data-ig-dot]')].map((d) => d.getAttribute('transform') + d.getAttribute('opacity')).join('|'); const a = dot(); for (let k = 0; k < 30; k++) { await new Promise((r) => setTimeout(r, 400)); if (dot() !== a) return true; } return false; })()`);
  say('5 landed', `${evidence}`);
  say('', `Flat: "${scene.title}", ${scene.things} things, ${scene.stages} stages, ${scene.ready ? 'ready' : 'not ready'}, ${plays ? 'playing' : 'still'}`, await screenshot('flat', F));
  const turned = await evaluate(`(() => { const b = document.querySelector('${F} [data-ig-view="spatial"]'); if (!b || b.closest('[hidden]')) return false; b.click(); return true; })()`);
  if (!turned) {
    say('', 'Spatial: not offered, so the page could not draw the scene');
    return false;
  }
  await pause(5000); // the scene builds and the camera frames it
  const tools = await evaluate(`[...document.querySelectorAll('${F} [data-sl-tool]')].map((b) => b.getAttribute('aria-label')).join(', ')`);
  const canvas = await evaluate(`(() => { const f = document.querySelector('${F}'); const c = f.querySelector('[data-sl-ready] canvas'); return c ? { width: c.width, height: c.height, shown: c.offsetParent !== null && !f.querySelector('[data-ig-spatial]').hidden } : null; })()`);
  const chips = await evaluate(`[...document.querySelectorAll('${F} [data-sl-chip]')].map((b) => b.textContent.trim())`);
  const clear = await evaluate(`(() => { const f = document.querySelector('${F}'); const k = f.querySelector('[data-ig-spatial] .sl-keys'), x = f.querySelector('details.ig-text'); return Boolean(k && x && k.getBoundingClientRect().bottom <= x.getBoundingClientRect().top); })()`);
  say('', `Spatial: ${canvas ? `${canvas.width}x${canvas.height} canvas${canvas.shown ? '' : ', hidden'}` : 'no canvas'}; things: ${chips.join(', ')}; ${clear ? 'clear of the text version' : 'running over the text version'}; camera tools: ${tools}`, await screenshot('spatial', F));
  return Boolean(scene.ready && plays && canvas?.shown && chips.length && clear);
}

/** Exercise a recorded estate's concurrent story with the same player the app serves. @param {string} out */
async function estateFixture(out) {
  const { landEstate } = await import('../../src/server/workbench/learning-scene-estate.js');
  const { estatePlayback } = await import('../../src/server/workbench/learning-scene-estate-playback.js');
  const { estateScene } = await import('../../src/views/workbench/learning-scene-estate.js');
  const record = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/learning-studio-scene-builder/data/estate/capability-estate.json'), 'utf8'));
  const { artifact, findings } = landEstate({ ...record, runs: { compose: record.compose.run, type: record.type.run } });
  if (findings.length) throw new Error(findings.join('\n'));
  const story = artifact.assembly.flows.find((/** @type {any} */ flow) => flow.steps.some((/** @type {string[]} */ step) => step.length > 1));
  if (!story) throw new Error('The recorded fixture has no concurrent scene to play.');
  const playback = estatePlayback(artifact, { story: story.id });
  const asset = (/** @type {string} */ name) => pathToFileURL(path.join(ROOT, 'public', name)).href;
  const file = path.join(out, 'estate-fixture.html');
  fs.writeFileSync(file, `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <link rel="stylesheet" href="${asset('css/site.css')}"><link rel="stylesheet" href="${asset('css/workbench-estate.css')}">
    <script defer src="${asset('js/spatial-engine.js')}"></script><script defer src="${asset('js/workbench-estate.js')}"></script></head>
    <body><main id="wb-view">${estateScene(playback, () => '#wb-view')}</main></body></html>`);
  after(() => fs.rmSync(file, { force: true }));

  const browser = await devtools(await launchChrome(after, { webgl: true }), after);
  found.errors = browser.errors;
  found.consoleErrors = browser.consoleErrors;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log']) await browser.send(`${domain}.enable`, {}, sessionId);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 980, deviceScaleFactor: 1, mobile: false }, sessionId);
  const loaded = browser.next('Page.loadEventFired', sessionId, 10_000);
  await browser.send('Page.navigate', { url: pathToFileURL(file).href }, sessionId);
  await loaded;
  /** @param {string} expression */
  const evaluate = async (expression) => (await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)).result?.value;
  if (!await evaluate(`(() => { const button = document.querySelector('.ee-on [data-ee-step="play"]'); if (!button) return false; button.click(); return true; })()`)) return false;
  const labels = await evaluate(`new Promise(resolve => {
    function measure(attempt) {
      const canvas = document.querySelector('.ee-canvas').getBoundingClientRect();
      const labels = [...document.querySelectorAll('.ee-shot-labels .ee-pill')].filter(label => label.getClientRects().length);
      if (labels.length < 2 && attempt < 180) { requestAnimationFrame(() => measure(attempt + 1)); return; }
      const rects = labels.map(label => label.getBoundingClientRect());
      const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      resolve({ names: labels.map(label => label.querySelector('.ee-pill-name').textContent), clear: rects.every((rect,i) => !overlaps(rect,canvas) && rects.slice(i+1).every(other => !overlaps(rect,other))) });
    }
    requestAnimationFrame(() => measure(0));
  })`);
  if (!labels) return false;
  const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
  fs.writeFileSync(path.join(out, 'estate-fixture.png'), Buffer.from(data, 'base64'));
  console.log(`Recorded concurrent estate labels: ${labels.names.join(', ')}. Clear of canvas and each other: ${labels.clear}.`);
  return labels.names.length > 1 && labels.names.length <= playback.spatial.labelBudget && labels.clear;
}

const args = process.argv.slice(2);
const out = path.resolve(option(args, '--out', '') || fs.mkdtempSync(path.join(os.tmpdir(), 'scene-walk-')));
fs.mkdirSync(out, { recursive: true });
let landed = false;
try {
  landed = args.includes('--estate-fixture') ? await estateFixture(out) : await walk(out, Number(option(args, '--wait', '600')));
} catch (e) {
  console.log(`stopped:   ${/** @type {Error} */ (e).message}`);
} finally {
  for (const fn of cleanups.reverse()) await fn();
}
for (const e of found.errors) console.log(`script error: ${e}`);
for (const e of found.consoleErrors) console.log(`console error: ${e}`);
if (found.log && fs.existsSync(found.log)) {
  // The app's warnings and errors (it never logs a bearer or a session: H5), and anything it printed that is not a log line.
  const lines = fs.readFileSync(found.log, 'utf8').split('\n').filter((line) => line && !/"level":"(info|debug)"/.test(line) && !/^Restarting|^Completed running/.test(line));
  for (const line of lines.slice(0, 40)) console.log(`app: ${line}`);
  console.log(`app log:   ${found.log}`);
}
process.exit(landed && !found.errors.length ? 0 : 1);

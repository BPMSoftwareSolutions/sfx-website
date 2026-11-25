// @ts-check
/**
 * The SRE Coach walked as a person walks it, in headless Chrome: this working tree against the real estate, so a change to the
 * coach is seen working before it is handed back (docs/sdlc.md). The app starts as the local proof does (scripts/proof/env.mjs:
 * the SideFX API .env.proof names; Azure storage and a SQL login off) on a free loopback port, with a data folder of its own that is
 * removed at the end, so the owner's proof and its documents are untouched. It is signed in with a live SideFX session handed to it
 * on stdin (the owner's `sfx login` session), sealed into the site's session cookie in memory: no password is asked for, and the
 * session is never written, logged, shown or ended. Then each step is screenshotted:
 *
 *   1. the SRE dashboard at --scenario, with the coach's section (#coach);
 *   2. --ask typed into the ask form, as a person types it;
 *   3. Ask admits one ask-model run per round as the person. The walk watches the displayed turn until the dashboard
 *      updates itself and prints each run row and the answer;
 *   4. Run experiment on the proposal (no run is admitted by it: it evaluates, then the EXPLAIN station asks the model once more);
 *   5. the page at the experiment's query: the walk waits until the explanation lands and prints the result and the verdict.
 *
 * It admits real ask-model runs, so run it only when the owner has asked for a live walk (docs/sdlc.md). It exits 0 only when the
 * turn is explained, or answered when checking just the question.
 *
 *   node scripts/proof/cli-session.mjs | node --experimental-websocket scripts/learning/walk-sre-coach.mjs --ask "<question>" [options]
 *
 *   stdin        {"token", "sessionId", "principalId", "expiresAt"} of a live session at the SideFX API .env.proof names
 *   --ask        the question the person types (required; repeat to check a follow-up in the same conversation)
 *   --answer-only  finish when the answer appears, before running its proposal
 *   --scenario   the dashboard's query string; default stores=682&batches=3&peak=35&reads=84&range=h6
 *   --workspace  the workspace's id; default retail-settlement-sre
 *   --project    the Workbench project holding it; default the Learning Studio's (content/workbench-learning.json)
 *   --out        where the screenshots and the app's log go; default: a new folder in the system's temporary folder
 *   --wait       how long a turn (the answer, then the explanation) may take to settle, in seconds; default 600
 *   --check      starts the app, waits until it answers, and stops it: no sign-in, no browser, no admission; exit 0 when it answered
 *   --help       this text
 *
 * What the page must carry for the walk to read it, besides #coach and its plain forms (fields `intent`, `question`, `turn`): each
 * turn is an element `[data-coach-turn]` whose `data-turn-state` names its state (running, answered, refused, explaining,
 * explained, stopped), and each run row is `[data-coach-run]`. A page that names no state is reported as such, never guessed.
 *
 * On Node 22 and later --experimental-websocket is not needed.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USAGE = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].split('\n').slice(2).map((l) => l.replace(/^ \* ?/, '')).join('\n').trimEnd();

/** The value after a flag, or a default. @param {string[]} args @param {string} flag @param {string} fallback */
const option = (args, flag, fallback) => {
  const at = args.indexOf(flag);
  return at < 0 ? fallback : String(args[at + 1] ?? '');
};
const args = process.argv.slice(2);
const FLAGS = new Set(['--ask', '--scenario', '--workspace', '--project', '--out', '--wait', '--check', '--help', '--answer-only']);
const VALUED = new Set(['--ask', '--scenario', '--workspace', '--project', '--out', '--wait']);
const questions = args.flatMap((arg, i) => arg === '--ask' ? [args[i + 1]?.trim()] : []);

/** What is wrong with the arguments, or ''. @param {string[]} given */
function problemWith(given) {
  for (let i = 0; i < given.length; i++) {
    if (!FLAGS.has(given[i])) return `Unknown argument ${given[i]}.`;
    if (VALUED.has(given[i])) {
      i += 1;
      if (i >= given.length || given[i].startsWith('--')) return `${given[i - 1]} needs a value.`;
    }
  }
  const wait = Number(option(given, '--wait', '600'));
  if (!Number.isFinite(wait) || wait <= 0) return '--wait is a finite number of seconds above zero.';
  const scenario = option(given, '--scenario', 'stores=682&batches=3&peak=35&reads=84&range=h6');
  if (/[\s#?]/.test(scenario)) return '--scenario is a query string with no leading "?", no "#" and no spaces.';
  if (!given.includes('--check') && !given.includes('--help') && (!questions.length || questions.some((q) => !q))) return '--ask "<question>" is required.';
  return '';
}

if (args.includes('--help')) {
  console.log(USAGE);
  process.exit(0);
}
const problem = problemWith(args);
if (problem) {
  console.error(`${problem}\n\n${USAGE}`);
  process.exit(2);
}

// Everything below loads the app's modules, so a bad invocation never reaches it.
const { loadData } = await import('../../src/lib/data.js');
const { createSealer } = await import('../../src/lib/seal.js');
const { workbenchPaths } = await import('../../src/lib/workbench-paths.js');
const { learningWorkspacePlacements } = await import('../../src/policy/workspace.js');
const { endpoints } = await import('../../src/policy/endpoints.js');
const { validate: validateSession } = await import('../../src/generated/validators/identity-session.js');
const { ROOT, proofEnv } = await import('../proof/env.mjs');

/** What the walk stops when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
/** @param {number} ms */
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** @type {any} */
const sessionPolicy = /** @type {any} */ (loadData('policy/sfx-api.json')).session;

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
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'coach-walk-data-'));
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

/**
 * @param {string} out @param {{scenario: string, workspace: string, project: string, wait: number}} want
 * @returns {Promise<boolean>} whether the requested station landed
 */
async function walk(out, want) {
  const { devtools, launchChrome } = await import('./chrome.mjs');
  const session = await sessionIn();
  const { origin, sessionKey } = await startApp(out);
  const placement = [...learningWorkspacePlacements.values()].find((p) => p.placement.project === want.project && p.placement.workspace === want.workspace);
  if (!placement) throw new Error(`No dashboard places ${want.workspace} in ${want.project}.`);
  const entry = workbenchPaths(endpoints.adminWorkbench).learningWorkspace(want.project, placement.route);
  const at = (/** @type {string} */ query) => `${origin}${entry}?${query}`;

  const browser = await devtools(await launchChrome(after, { webgl: false }), after);
  found.errors = browser.errors;
  found.consoleErrors = browser.consoleErrors;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await browser.send(`${domain}.enable`, {}, sessionId);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1400, deviceScaleFactor: 1, mobile: false }, sessionId);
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
  /** The submit button belongs to its form even when the panel and form are drawn apart. @param {string} intent */
  const submit = (intent) => evaluate(`Array.from(document.querySelector('#coach input[name="intent"][value=${JSON.stringify(intent)}]').form.elements).filter(el => el.type === 'submit').at(-1).click()`);
  let shots = 0;
  /** @param {string} name */
  const screenshot = async (name) => {
    await evaluate(`document.querySelector('#coach')?.scrollIntoView({ block: 'start' })`);
    const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    const file = path.join(out, `${String(++shots)}-${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  };
  /** @param {string} step @param {string} what @param {string} [file] */
  const say = (step, what, file) => console.log(`${step.padEnd(11)}${what}${file ? `\n${''.padEnd(11)}${file}` : ''}`);

  /** The last turn as the page draws it: its state, its run rows and its text; null when the page draws no turn. */
  const lastTurn = () => evaluate(`(() => {
    const turns = [...document.querySelectorAll('#coach [data-coach-turn]')];
    const turn = turns[turns.length - 1];
    if (!turn) return null;
    const text = (el) => el.innerText.replace(/\\s+/g, ' ').trim();
    return { id: turn.getAttribute('data-coach-turn'), count: turns.length, state: turn.getAttribute('data-turn-state') ?? '',
      runs: [...turn.querySelectorAll('[data-coach-run]')].map(el => [el.getAttribute('data-coach-run'), el.getAttribute('data-run-state'), el.textContent.trim()].filter(Boolean).join(' ')), text: text(turn) };
  })()`);
  /**
   * Watch only what the person sees. Making our own GET or reloading here would hide a stuck dashboard. @param {string} what
   */
  const settle = async (what) => {
    const started = Date.now();
    while (Date.now() - started < want.wait * 1000) {
      const state = await evaluate(`document.querySelector('#coach')?.getAttribute('data-coach-state')`);
      if (state && state !== 'running') {
        say('', `${what}: appeared after ${Math.round((Date.now() - started) / 1000)}s`);
        return;
      }
      await pause(500);
    }
    throw new Error(`The displayed coach did not settle within ${want.wait}s while waiting for ${what}.`);
  };

  // 1. The dashboard at the scenario, with the coach.
  await load(() => browser.send('Page.navigate', { url: at(want.scenario) }, sessionId));
  const open = await evaluate(`({ path: location.pathname + location.search, coach: Boolean(document.querySelector('#coach')), ask: Boolean(document.querySelector('#coach input[name="intent"][value="coach-ask"]')), signIn: Boolean(document.querySelector('#coach [href*="sign-in"], #coach a[href*="signin"]')) })`);
  say('1 open', `${open.path}: ${open.coach ? 'the coach is drawn' : 'no #coach on the page'}, ${open.ask ? 'the ask form is offered' : 'no ask form'}`, await screenshot('open'));
  if (!open.coach || !open.ask) throw new Error(`The page offers no ask form${open.signIn ? ' (it asks to sign in: was the session accepted?)' : ''}.`);

  let turn = await lastTurn();
  for (const question of questions) {
    await evaluate(`document.querySelector('#coach textarea[name="question"]').focus()`);
    await browser.send('Input.insertText', { text: question }, sessionId);
    const box = await evaluate(`(() => { const t = document.querySelector('#coach textarea[name="question"]'); return { length: t.value.length, limit: t.maxLength, whole: t.value === ${JSON.stringify(question)} }; })()`);
    if (!box.whole) throw new Error('The question box did not keep the full question.');
    say('2 type', `${box.length} of ${box.limit} characters in the box`, await screenshot('typed'));

    const previous = turn?.id;
    await load(() => submit('coach-ask'));
    say('3 ask', `now at ${await evaluate('location.pathname + location.search + location.hash')}`, await screenshot('asked'));
    await settle('the answer');
    turn = await lastTurn();
    if (!turn?.state || turn.id === previous) throw new Error('The dashboard did not display a new turn after Ask.');
    say('', `turn ${turn.id} (${turn.count} on the page) is ${turn.state}`, await screenshot('answered'));
    for (const run of turn.runs) say('  run', run);
    say('  text', turn.text.slice(0, 900));
    if (turn.state !== 'answered') return false;
  }
  if (args.includes('--answer-only')) return true;

  // 4. Run experiment, then the page at the experiment's query.
  const proposes = await evaluate(`Boolean(document.querySelector('#coach input[name="intent"][value="coach-run"]'))`);
  if (!proposes) throw new Error('The answered turn offers no Run experiment form (intent coach-run).');
  await load(() => submit('coach-run'));
  const experiment = await evaluate('location.search.slice(1)');
  say('4 run', `now at ${await evaluate('location.pathname + location.search + location.hash')}${experiment === want.scenario ? ' (the same scenario: the experiment is not on the page)' : ''}`, await screenshot('run'));
  await settle('the explanation');

  // 5. The explanation.
  turn = await lastTurn();
  if (!turn?.state) throw new Error('The turn names no state after Run experiment.');
  say('5 explain', `turn ${turn.id} is ${turn.state}`, await screenshot('explained'));
  for (const run of turn.runs) say('  run', run);
  say('  text', turn.text.slice(0, 1800));
  return turn.state === 'explained';
}

const out = path.resolve(option(args, '--out', '') || fs.mkdtempSync(path.join(os.tmpdir(), 'coach-walk-')));
fs.mkdirSync(out, { recursive: true });
let ok = false;
try {
  if (args.includes('--check')) {
    const { origin } = await startApp(out);
    console.log(`The app answered at ${origin}${endpoints.health}; stopping it. No session was read and no run was admitted.`);
    ok = true;
  } else {
    ok = await walk(out, {
      scenario: option(args, '--scenario', 'stores=682&batches=3&peak=35&reads=84&range=h6'),
      workspace: option(args, '--workspace', 'retail-settlement-sre'),
      project: option(args, '--project', '') || /** @type {any} */ (loadData('content/workbench-learning.json')).project,
      wait: Number(option(args, '--wait', '600')),
    });
  }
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
process.exit(ok && !found.errors.length ? 0 : 1);

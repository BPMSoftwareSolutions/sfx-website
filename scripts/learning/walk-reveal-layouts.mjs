// @ts-check
/**
 * The Learning Studio's one figure walked as a person walks it, in headless Chrome (designs/infographic-layer; docs/sdlc.md: the agent's
 * one walk of what it changed). The app starts in this process on fixture data with a fake identity: the test stand-in for the SideFX
 * API (test/helpers/sfx-api-fake.js), one account with the workbench role, memory stores, nothing of the owner's and no estate call.
 * Viewing the Learning Studio reads no store and calls no API, so fixture data shows it as the owner's proof does. Each step is
 * screenshotted and measured:
 *
 *   1. the case study's "who depends" Reveal flow opened: its figure fetched then, playing, its Layout drop-down on the default layout;
 *   2. a layout picked: the figure swapped in place for that layout's, playing (its dots move);
 *   3. Spatial: the scene layer's figure of it, drawn;
 *   4. Light: the figure again in the light theme, still Spatial;
 *   5. every trace at once (a sheet), in Flat, playing;
 *   6. the default theme and layout again;
 *   7. the case study's open figure (one batch's path, standing in the page), playing, its topology last in its text version;
 *   8. the lesson's first Reveal flow beside a Reveal code: its figure fetched when opened, on the one flow its code takes, the edges it
 *      carries out marked (their focus line drawn);
 *   9. the lesson's Explore Reveal flow (the lesson's flows offered, in its order), swapped to the whole diagrams sheet.
 *
 * Every script and console error a page raises is printed. It exits 1 unless every step holds with no script error.
 *
 *   node --experimental-websocket scripts/learning/walk-reveal-layouts.mjs [--out <dir>]
 *
 *   --out   where the screenshots go; default: a new folder in the system's temporary folder
 *
 * On Node 22 and later --experimental-websocket is not needed.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultViewLoader } from '../../src/app.js';
import { ROOT_DIR } from '../../src/config.js';
import { loadData } from '../../src/lib/data.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { infographicLayer, layoutsOf } from '../../src/policy/infographic.js';
import { learningCopy, learningCaseStudy, learningCatalog } from '../../src/content/workbench.js';
import { bootIdentity, signIn } from '../../test/helpers/identity.js';
import { startApp } from '../../test/helpers/server-harness.js';
import { devtools, launchChrome } from './chrome.mjs';

/** What the walk stops when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
/** @param {number} ms */
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const args = process.argv.slice(2);
const out = args.includes('--out') ? path.resolve(String(args[args.indexOf('--out') + 1])) : fs.mkdtempSync(path.join(os.tmpdir(), 'reveal-layouts-walk-'));
fs.mkdirSync(out, { recursive: true });

const paths = workbenchPaths(endpoints.adminWorkbench);
const P = /** @type {any} */ (learningCopy).project;
const Y = infographicLayer.layer.layouts;
/** The layouts in the drop-down's order, by kind. */
const pick = (/** @type {string} */ diagram, /** @type {'infographic' | 'sheet'} */ kind, /** @type {number} */ n) => layoutsOf(diagram).filter((x) => x.kind === kind && x.layout !== Y.default)[n].layout;
const themes = infographicLayer.layer.themes.list.map((/** @type {any} */ t) => t.id);
const other = themes.find((/** @type {string} */ t) => t !== infographicLayer.layer.themes.default);

/** @type {string[]} */
const failed = [];
let browser = /** @type {any} */ (null);

async function walk() {
  // The app, signed in as the fixture's one workbench account.
  const t = /** @type {any} */ ({ after });
  const { app } = await bootIdentity(t, startApp, { roles: ['workbench'], boot: { loadView: defaultViewLoader(), publicDir: path.join(ROOT_DIR, 'public') } });
  const { cookie } = await signIn(app);
  if (!cookie) throw new Error('signing in set no session');
  const [name, ...rest] = cookie.split('=');

  browser = await devtools(await launchChrome(after, { webgl: true }), after);
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await browser.send(`${domain}.enable`, {}, sessionId);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false }, sessionId);
  // As a sign-in leaves the browser: the site's session cookie, with the policy's attributes (a loopback origin is a secure context).
  const { cookie: attributes } = /** @type {any} */ (loadData('policy/sfx-api.json')).session;
  const origin = app.origin.replace('127.0.0.1', 'localhost');
  const set = await browser.send('Network.setCookie', { name, value: rest.join('='), url: `${origin}/`, path: attributes.path, secure: attributes.secure, httpOnly: attributes.httpOnly, sameSite: attributes.sameSite }, sessionId);
  if (!set.success) throw new Error('Chrome refused the session cookie.');

  /** @param {string} expression @returns {Promise<any>} */
  const evaluate = async (expression) => {
    const answer = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
    return answer.result.value;
  };
  /** @param {string} url */
  const open = async (url) => {
    const loaded = browser.next('Page.loadEventFired', sessionId, 60_000);
    await browser.send('Page.navigate', { url: `${origin}${url}` }, sessionId);
    await loaded;
    await evaluate('document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 400)))');
  };
  /** Wait until an expression holds, or fail the step. @param {string} expression @param {string} what @param {number} [ms] */
  const until = async (expression, what, ms = 20_000) => {
    for (let waited = 0; waited < ms; waited += 200) {
      if (await evaluate(expression)) return true;
      await pause(200);
    }
    failed.push(what);
    return false;
  };
  let shots = 0;
  /** @param {string} name @param {string} top a selector scrolled into view first */
  const screenshot = async (name, top) => {
    await evaluate(`document.querySelector(${JSON.stringify(top)})?.scrollIntoView({ block: 'start' })`);
    await pause(300);
    const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    const file = path.join(out, `${String(++shots)}-${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  };
  /** @param {string} step @param {string} what @param {string} [file] */
  const say = (step, what, file) => console.log(`${step.padEnd(13)}${what}${file ? `\n${''.padEnd(13)}${file}` : ''}`);
  /** The figure in a Reveal flow, as the page holds it now. @param {string} reveal a selector for the Reveal flow */
  const figureIn = (reveal) => `document.querySelector(${JSON.stringify(reveal)})?.querySelector('figure.ig-figure')`;
  /** Whether the figure in a Reveal flow plays: a dot of its pool moves within twelve seconds (an opening and a step's dwell hold them a while). @param {string} reveal */
  const moving = (reveal) => evaluate(`(async () => { const f = ${figureIn(reveal)}; const dot = () => [...f.querySelectorAll('[data-ig-dot]')].map((d) => d.getAttribute('transform') + d.getAttribute('opacity')).join('|'); const a = dot(); for (let k = 0; k < 30; k++) { await new Promise((r) => setTimeout(r, 400)); if (dot() !== a) return true; } return false; })()`);
  /** Pick a layout in the Reveal flow's drop-down, as a person picks it. @param {string} reveal @param {string} layout */
  const choose = (reveal, layout) => evaluate(`(() => { const s = ${figureIn(reveal)}.querySelector('select[name="layout"]'); s.value = ${JSON.stringify(layout)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  /** Click a link or button in the figure. @param {string} reveal @param {string} selector */
  const click = (reveal, selector) => evaluate(`${figureIn(reveal)}.querySelector(${JSON.stringify(selector)}).click()`);
  /** The figure a layout shows, in the theme, its view shown. @param {string} reveal */
  const shows = (reveal) => evaluate(`(() => { const f = ${figureIn(reveal)}; if (!f) return null; const sp = f.querySelector('[data-ig-spatial]'); return { layout: f.querySelector('select[name="layout"]')?.value, theme: f.getAttribute('data-theme'), ready: f.hasAttribute('data-ig-ready'), spatial: Boolean(sp && !sp.hidden), scene: Boolean(f.querySelector('[data-sl-ready]')), sheet: f.classList.contains('is-sheet'), width: Math.round(f.getBoundingClientRect().width) }; })()`);

  // The case study's "who depends" Reveal flow: its figure fetched when it opens, then every way the drop-down and the switches take it.
  const people = 'details[data-flow-reveal][data-section="case:people"]';
  const diagram = /** @type {string} */ (learningCaseStudy.diagrams.people);
  await open(paths.learningCaseStudy(P, learningCaseStudy.id));
  const before = await evaluate(`Boolean(${figureIn(people)})`);
  await evaluate(`document.querySelector(${JSON.stringify(people)}).open = true`);
  await until(`${figureIn(people)}?.matches('[data-ig-ready]')`, '1: the Reveal flow fetches its figure when it opens');
  await pause(1200);
  let now = await shows(people);
  const opened = await moving(people);
  say('1 open', `fetched on open (${before ? 'already drawn' : 'not in the page before'}), layout ${now?.layout}, ${opened ? 'playing' : 'still'}`, await screenshot('opened', people));
  if (before || now?.layout !== Y.default || !opened) failed.push(`1: the Reveal flow's figure is fetched on open and plays (${JSON.stringify(now)})`);

  const night = pick(diagram, 'infographic', 0);
  await choose(people, night);
  await until(`${figureIn(people)}?.matches('[data-ig-ready]') && ${figureIn(people)}.querySelector('select[name="layout"]').value === ${JSON.stringify(night)}`, `2: ${night} swapped in`);
  await pause(1200);
  now = await shows(people);
  const plays = await moving(people);
  say('2 layout', `${now?.layout}, ${now?.theme}, ${plays ? 'playing' : 'still'}`, await screenshot(night, people));
  if (now?.layout !== night || !plays) failed.push(`2: ${night} shows and plays (${JSON.stringify(now)}, plays ${plays})`);

  await click(people, '[data-ig-view="spatial"]');
  await until(`(() => { const f = ${figureIn(people)}; const c = f?.querySelector('[data-sl-ready] canvas'); return Boolean(c && c.width > 0 && !f.querySelector('[data-ig-spatial]').hidden); })()`, '3: the Spatial view drawn');
  await pause(1500);
  now = await shows(people);
  const clear = await evaluate(`(() => { const f = ${figureIn(people)}; return f.querySelector('[data-ig-spatial] .sl-keys').getBoundingClientRect().bottom <= f.querySelector('details.ig-text').getBoundingClientRect().top; })()`);
  say('3 spatial', `${now?.layout}, spatial ${now?.spatial}, scene ready ${now?.scene}, ${clear ? 'clear of the text version' : 'running over the text version'}`, await screenshot('spatial', people));
  if (!clear) failed.push('3: the Spatial view, its things and keys, stands above the text version, not over it');

  await click(people, `[data-ig-theme="${other}"]`);
  await until(`${figureIn(people)}?.matches('[data-ig-ready][data-theme="${other}"]')`, `4: the figure in ${other}`);
  await until(`(() => { const f = ${figureIn(people)}; return Boolean(f?.querySelector('[data-sl-ready]') && !f.querySelector('[data-ig-spatial]').hidden); })()`, '4: still Spatial after the theme');
  await pause(1500);
  now = await shows(people);
  say('4 theme', `${now?.layout}, ${now?.theme}, spatial ${now?.spatial}`, await screenshot(other, people));

  const windows = pick(diagram, 'sheet', 0);
  await choose(people, windows);
  await until(`${figureIn(people)}?.matches('.is-sheet[data-ig-ready]')`, `5: ${windows} swapped in`);
  await click(people, '[data-ig-view="flat"]');
  await pause(1500);
  now = await shows(people);
  const sheetPlays = await moving(people);
  say('5 sheet', `${now?.layout}, ${now?.theme}, ${sheetPlays ? 'playing' : 'still'}, ${now?.width}px wide`, await screenshot(windows, people));
  if (!now?.sheet || !sheetPlays) failed.push(`5: the sheet shows and plays (${JSON.stringify(now)})`);

  await click(people, `[data-ig-theme="${infographicLayer.layer.themes.default}"]`);
  await until(`${figureIn(people)}?.matches('[data-ig-ready][data-theme="${infographicLayer.layer.themes.default}"]')`, '6: back in the default theme');
  await choose(people, Y.default);
  await until(`${figureIn(people)}?.matches('[data-ig-ready]:not(.is-sheet)') && ${figureIn(people)}.querySelector('select[name="layout"]').value === ${JSON.stringify(Y.default)}`, '6: the default layout again');
  now = await shows(people);
  say('6 back', `${now?.layout}, ${now?.theme}`, await screenshot('default-again', people));

  // The case study's open figure: one batch's path, standing in the page, with the topology last in its text version.
  const follow = 'figure.ig-figure[data-section="case:follow"]';
  const open7 = await evaluate(`(() => { const f = document.querySelector(${JSON.stringify(follow)}); if (!f) return null; const own = f.querySelector('details.ig-text [data-ig-own="extra"]'); return { ready: f.hasAttribute('data-ig-ready'), extra: Boolean(own) }; })()`);
  const followPlays = open7 ? await evaluate(`(async () => { const f = document.querySelector(${JSON.stringify(follow)}); const dot = () => [...f.querySelectorAll('[data-ig-dot]')].map((d) => d.getAttribute('transform') + d.getAttribute('opacity')).join('|'); const a = dot(); for (let k = 0; k < 30; k++) { await new Promise((r) => setTimeout(r, 400)); if (dot() !== a) return true; } return false; })()`) : false;
  say('7 open', `case:follow ${JSON.stringify(open7)}, ${followPlays ? 'playing' : 'still'}`, await screenshot('follow', follow));
  if (!open7?.ready || !open7.extra || !followPlays) failed.push(`7: the open figure plays with its topology in its text version (${JSON.stringify(open7)})`);

  // The lesson's first Reveal flow beside a Reveal code: its figure fetched when opened, on its code's one flow, the edges it carries out marked.
  const course = /** @type {any} */ (learningCatalog).courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson');
  await open(paths.withQuery(paths.learningLesson(P, course.id, course.lesson.id), { tab: 'predict' }));
  const beside = `details[data-flow-reveal][data-section="reveal:lesson:${course.lesson.id}:predict:1"]`;
  if (!(await evaluate(`Boolean(document.querySelector(${JSON.stringify(beside)}))`))) failed.push('8: the lesson\'s Predict tab has a Reveal flow beside its first Reveal code');
  else {
    const src = await evaluate(`document.querySelector(${JSON.stringify(beside)}).querySelector('[data-ig-src]')?.getAttribute('data-ig-src')`);
    await evaluate(`for (let d = document.querySelector(${JSON.stringify(beside)}); d; d = d.parentElement?.closest('details')) d.open = true`);
    await until(`${figureIn(beside)}?.matches('[data-ig-ready]')`, '8: the Reveal flow beside the code fetches its figure when it opens');
    await pause(1200);
    const marks = await evaluate(`(() => { const f = ${figureIn(beside)}; return { shown: f.querySelectorAll('.ig-focus:not([visibility="hidden"])').length, chips: f.querySelectorAll('[data-ig-trace]').length }; })()`);
    const q = new URL(String(src), 'http://localhost').searchParams;
    say('8 beside', `trace ${q.get('trace')}, focus ${q.get('focus')}: ${marks.shown} focus parts drawn, ${marks.chips} trace chips`, await screenshot('beside-code', beside));
    if (!q.get('trace') || !q.get('focus') || marks.shown === 0 || marks.chips !== 0) failed.push(`8: the figure shows its code's one flow with the edges it carries out marked (${JSON.stringify(marks)})`);
  }

  // The lesson's Explore Reveal flow: the lesson's flows offered, in its order, then swapped to the whole diagrams sheet.
  await open(paths.learningLesson(P, course.id, course.lesson.id));
  const lesson = `details[data-flow-reveal][data-section="lesson:${course.lesson.id}"]`;
  if (!(await evaluate(`Boolean(document.querySelector(${JSON.stringify(lesson)}))`))) failed.push(`9: lesson ${course.lesson.id}'s Explore tab has its Reveal flow`);
  else {
    await evaluate(`document.querySelector(${JSON.stringify(lesson)}).open = true`);
    await until(`${figureIn(lesson)}?.matches('[data-ig-ready]')`, "9: the lesson's Reveal flow fetches its figure when it opens");
    const offered = await evaluate(`[...${figureIn(lesson)}.querySelectorAll('[data-ig-trace]')].map((a) => a.getAttribute('data-ig-trace'))`);
    const whole = pick(course.lesson.diagram.id, 'sheet', 1);
    await choose(lesson, whole);
    await until(`${figureIn(lesson)}?.matches('.is-sheet[data-ig-ready]')`, `9: ${whole} swapped in`);
    await pause(1500);
    now = await shows(lesson);
    const wholePlays = await moving(lesson);
    say('9 lesson', `offered ${offered.join(', ')}; ${now?.layout}, ${wholePlays ? 'playing' : 'still'}`, await screenshot(`lesson-${whole}`, lesson));
    if (offered.join() !== course.lesson.diagram.flows.join() || !wholePlays) failed.push(`9: the lesson's flows in its order, then the whole diagrams sheet plays (${offered.join()})`);
  }
}

let code = 0;
try {
  await walk();
} catch (e) {
  failed.push(`the walk stopped: ${/** @type {Error} */ (e).message}`);
}
const errors = [...(browser?.errors ?? []), ...(browser?.consoleErrors ?? [])];
for (const e of errors) console.log(`script error: ${e}`);
for (const f of failed) console.log(`did not hold: ${f}`);
if (failed.length || errors.length) code = 1;
console.log(code ? 'The walk found what is above.' : `Every step held, with no script error. Screenshots: ${out}`);
for (const fn of cleanups.reverse()) { try { await fn(); } catch { /* stopping what was started */ } }
process.exit(code);

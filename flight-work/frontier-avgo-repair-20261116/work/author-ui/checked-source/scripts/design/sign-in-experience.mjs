#!/usr/bin/env node
// @ts-check
/**
 * The sign-in experience, as built: `node scripts/design/sign-in-experience.mjs`
 *
 * Renders the real sign-in screens with this checkout's code: server.js, started with a minimal environment
 * (local storage only), against the test stand-in for the SideFX API (test/helpers/sfx-api-fake.js). The
 * stand-in's one account carries the first principal of src/policy/access.json, so the screens show that
 * person signed in exactly as production would. Then writes, in designs/sign-in-experience/:
 *
 *   screens.json  the captured pages and stylesheets, one line per array item so a change to the sign-in
 *                 markup or styles reads as a diff (contract design/walkthrough-screens)
 *   index.html    the walkthrough page: page.html filled from walkthrough.json (contract design/walkthrough)
 *                 and the screens. Open it in a browser.
 *
 * walkthrough.json is validated before anything runs, and screens.json before it is written. No real
 * account, no Azure storage and no network beyond loopback are used. Exit code 0 on success, 1 on failure.
 */
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { STATUS_CODES } from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { ROOT, createAjv } from '../contracts/lib.mjs';
import { fakeSfxApi } from '../../test/helpers/sfx-api-fake.js';
import { html, raw } from '../../src/lib/html.js';

const DIR = path.join(ROOT, 'designs', 'sign-in-experience');
const WALKTHROUGH = 'https://www.sidefx.io/contracts/design/walkthrough/v1.json';
const SCREENS = 'https://www.sidefx.io/contracts/design/walkthrough-screens/v1.json';
const SCREENS_POINTER = '../../contracts/editor/design/walkthrough-screens.schema.json';
const HOST = 'www.sidefx.io';
/** Process variables the server may inherit: what Node needs to run, nothing that configures the site. */
const INHERITED = ['PATH', 'Path', 'PATHEXT', 'SystemRoot', 'SYSTEMROOT', 'windir', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'];

const ajv = createAjv();
/** @param {string} id @param {unknown} value @param {string} label */
function check(id, value, label) {
  const validate = ajv.getSchema(id);
  if (!validate) throw new Error(`unknown contract ${id}`);
  if (!validate(value)) throw new Error(`${label} violates ${id}:\n${ajv.errorsText(validate.errors, { separator: '\n' })}`);
}
/** @param {string} rel */
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
/** @param {...string} args */
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
/** @param {string} text */
const lines = (text) => text.replace(/\r\n/g, '\n').split('\n');

/** A free loopback port. @returns {Promise<number>} */
const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('no port'))));
    });
  });

// ---------------------------------------------------------------- inputs
const definition = readJson('designs/sign-in-experience/walkthrough.json');
check(WALKTHROUGH, definition, 'designs/sign-in-experience/walkthrough.json');
const access = readJson('src/policy/access.json');
const people = /** @type {{principalId: string, name: string}[]} */ (access.principals);
if (!people.length) throw new Error('src/policy/access.json admits nobody: the walkthrough needs someone to sign in as');
const notices = /** @type {Record<string, string>} */ (readJson('src/content/identity.json').notices);
const highlight = readJson('designs/tokens.json').tokens.find((/** @type {{name: string}} */ t) => t.name === 'gold')?.value;
const build = git('rev-parse', '--short=7', 'HEAD') + (git('status', '--porcelain', '--', 'server.js', 'src', 'public') ? '+changes' : '');
const date = new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------- the app, against the stand-in API
/** @type {Array<() => unknown>} */
const cleanups = [];
const fake = await fakeSfxApi({ after: (fn) => cleanups.push(fn) });
const identifier = people[0].name.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9.-]/g, '') || 'editor';
const password = crypto.randomBytes(16).toString('hex');
fake.addAccount(identifier, password, people[0].principalId);

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const env = Object.fromEntries(INHERITED.filter((k) => process.env[k] !== undefined).map((k) => [k, /** @type {string} */ (process.env[k])]));
Object.assign(env, {
  PORT: String(port),
  NODE_ENV: 'development',
  SFX_API_ORIGIN: fake.origin,
  SESSION_KEY: crypto.randomBytes(32).toString('base64'),
  // Production sets the admin password, so its sign-in page shows the emergency link; so does this one.
  ADMIN_PASSWORD: crypto.randomBytes(16).toString('hex'),
});
const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env, stdio: ['ignore', 'ignore', 'pipe'] });
let stderr = '';
child.stderr.on('data', (d) => (stderr += d));
cleanups.push(() => child.kill());

try {
  for (let i = 0; ; i++) {
    if (child.exitCode !== null) throw new Error(`server.js exited (${child.exitCode}):\n${stderr}`);
    try {
      if ((await fetch(`${base}/healthz`)).ok) break;
    } catch {
      /* not listening yet */
    }
    if (i > 100) throw new Error(`server.js did not answer /healthz within 20 s:\n${stderr}`);
    await new Promise((r) => setTimeout(r, 200));
  }

  const origins = [base, `http://localhost:${port}`];
  /** @type {Map<string, string>} */
  const dataUris = new Map();
  /** @param {string} ref @param {string} from */
  async function dataUri(ref, from) {
    const url = new URL(ref, from).href;
    if (!dataUris.has(url)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`asset ${url}: ${res.status}`);
      const type = res.headers.get('content-type')?.split(';')[0] ?? 'application/octet-stream';
      dataUris.set(url, `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`);
    }
    return /** @type {string} */ (dataUris.get(url));
  }

  /** @type {Record<string, string[]>} */
  const css = {};
  /** @param {string} href */
  async function stylesheet(href) {
    if (css[href]) return;
    const url = new URL(href, base).href;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`stylesheet ${href}: ${res.status}`);
    let text = await res.text();
    const refs = new Set([...text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]).filter((r) => !/^(?:data:|#)/.test(r)));
    for (const r of refs) text = text.split(r).join(await dataUri(r, url));
    css[href] = lines(text);
  }

  /** The page as the walkthrough stores it: no scripts, blank form tokens, stylesheets as markers, images inline. @param {string} page */
  async function clean(page) {
    for (const o of origins) page = page.split(o).join(`https://${HOST}`);
    page = page.replace(/<script\b[\s\S]*?<\/script>\s*/gi, '');
    page = page.replace(/<link\b[^>]*\brel="(?:preload|modulepreload|icon|apple-touch-icon|manifest|alternate|canonical)"[^>]*>\s*/gi, '');
    const sheets = /<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/gi;
    for (const m of page.matchAll(sheets)) await stylesheet(m[1]);
    page = page.replace(sheets, (_, href) => `<!--css:${href}-->`);
    page = page.replace(/name="_token" value="[^"]*"/g, 'name="_token" value="sample"');
    for (const m of [...page.matchAll(/\ssrc="(\/[^"]+)"/g)]) page = page.split(`src="${m[1]}"`).join(`src="${await dataUri(m[1], base)}"`);
    page = page.replace(/\ssrcset="[^"]*"/g, '');
    return lines(page);
  }

  /** @param {Response} res @param {string} pathname */
  const shot = async (res, pathname) => ({
    url: `${HOST}${pathname}`,
    status: res.status,
    statusText: `${res.status} ${STATUS_CODES[res.status]}`,
    html: await clean(await res.text()),
  });
  /** @param {string} pathname @param {string} [cookie] */
  const get = (pathname, cookie) => fetch(base + pathname, { redirect: 'manual', headers: cookie ? { cookie } : {} });
  /** @param {string} pathname @param {Record<string, string>} fields @param {string} [cookie] */
  const post = (pathname, fields, cookie) =>
    fetch(base + pathname, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, ...(cookie ? { cookie } : {}) },
      body: new URLSearchParams(fields).toString(),
    });
  /** The hidden fields of the form posting to `action`. @param {string} page @param {string} action */
  const hidden = (page, action) => {
    const form = page.match(new RegExp(`<form[^>]*action="${action}"[\\s\\S]*?</form>`))?.[0];
    if (!form) throw new Error(`no form posting to ${action}`);
    return Object.fromEntries([...form.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  };
  /** @param {Response} res @param {number} status @param {string} what */
  const expect = (res, status, what) => {
    if (res.status !== status) throw new Error(`${what}: expected ${status}, got ${res.status}`);
    return res;
  };
  const SIGN_IN = '/admin/sign-in';
  const SIGN_OUT = '/admin/sign-out';

  /** @type {Record<string, unknown>} */
  const screens = {};
  screens.home = await shot(expect(await get('/'), 200, 'home'), '/');
  const formRes = expect(await get(SIGN_IN), 200, 'sign-in page');
  const formPage = await formRes.text();
  screens['sign-in'] = { url: `${HOST}${SIGN_IN}`, status: 200, statusText: `200 ${STATUS_CODES[200]}`, html: await clean(formPage) };
  screens.refused = await shot(expect(await post(SIGN_IN, { ...hidden(formPage, SIGN_IN), identifier, password: 'not-the-password' }), 401, 'wrong password'), SIGN_IN);

  const freshForm = await (await get(SIGN_IN)).text();
  const signedIn = expect(await post(SIGN_IN, { ...hidden(freshForm, SIGN_IN), identifier, password }), 303, 'sign-in');
  const cookie = signedIn.headers.get('set-cookie')?.split(';')[0];
  const landing = signedIn.headers.get('location');
  if (!cookie || !landing) throw new Error('signing in set no session or named no destination');
  const landingRes = expect(await get(landing, cookie), 200, 'landing');
  const landingPage = await landingRes.text();
  screens.landing = { url: `${HOST}${landing}`, status: 200, statusText: `200 ${STATUS_CODES[200]}`, html: await clean(landingPage) };
  screens.leads = await shot(expect(await get('/admin', cookie), 200, 'lead inbox'), '/admin');
  const signedOut = expect(await post(SIGN_OUT, hidden(landingPage, SIGN_OUT), cookie), 303, 'sign-out');
  const after = /** @type {string} */ (signedOut.headers.get('location'));
  screens['signed-out'] = await shot(expect(await get(after), 200, 'signed out'), after);

  /** @type {Record<string, unknown>} */
  const noticePages = {};
  for (const key of Object.keys(definition.messages.when)) {
    const p = `${SIGN_IN}?${new URLSearchParams({ notice: key })}`;
    noticePages[key] = await shot(expect(await get(p), 200, `notice ${key}`), p);
  }

  // ---------------------------------------------------------------- screens.json
  const names = people.map((p) => p.name);
  const captured = { $schema: SCREENS_POINTER, build, date, names, highlight, css, screens, notices: noticePages };
  check(SCREENS, captured, 'designs/sign-in-experience/screens.json');
  fs.writeFileSync(path.join(DIR, 'screens.json'), `${JSON.stringify(captured, null, 2)}\n`);

  // ---------------------------------------------------------------- index.html
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  /** @type {Record<string, string>} */
  const values = { build, date, names: list, notAdmitted: notices['not-admitted'] };
  /** Copy as HTML: escaped, `code` marked, placeholders filled. @param {string} s */
  const text = (s) => raw(html`${s.replace(/\{(build|date|names|notAdmitted)\}/g, (_, k) => values[k])}`.toString().replace(/`([^`]+)`/g, '<code>$1</code>'));

  const steps = definition.steps.map(
    (/** @type {any} */ s, /** @type {number} */ i) => html`    <section class="step" aria-labelledby="h-${s.id}">
      <div class="step-head"><span class="step-num">${i + 1}</span><h2 id="h-${s.id}">${text(s.title)}</h2>
        <p>${text(s.caption)}</p></div>
      <div class="browser" data-screen="${s.screen}"${s.annotate ? raw(html` data-annotate="${s.annotate}"`.toString()) : ''}${s.crop ? raw(' data-crop="true"') : ''}></div>
    </section>`
  );
  const messages = Object.entries(definition.messages.when).map(
    ([key, when]) => html`        <li><button type="button" class="msg" id="msg-${key}" data-notice="${key}" aria-pressed="${String(key === definition.messages.initial)}"><span class="text">${notices[key]}</span><span class="when">${text(/** @type {string} */ (when))}</span></button></li>`
  );
  const page = {
    frames: Object.fromEntries(['desktop', 'phone'].map((m) => [m, { width: definition.frames[m].width, height: definition.frames[m].height }])),
    highlight,
    css: Object.fromEntries(Object.entries(css).map(([k, v]) => [k, v.join('\n')])),
    screens: Object.fromEntries(Object.entries(screens).map(([k, v]) => [k, { ...(/** @type {any} */ (v)), html: /** @type {any} */ (v).html.join('\n') }])),
    notices: Object.fromEntries(Object.entries(noticePages).map(([k, v]) => [k, { ...(/** @type {any} */ (v)), html: /** @type {any} */ (v).html.join('\n') }])),
  };
  /** @type {Record<string, string>} */
  const fill = {
    title: html`${definition.title}`.toString(),
    eyebrow: text(definition.eyebrow).toString(),
    heading: text(definition.heading).toString(),
    lede: text(definition.lede).toString(),
    'access.label': text(definition.access.label).toString(),
    'access.text': text(definition.access.text).toString(),
    'access.other': text(definition.access.other).toString(),
    'frames.label': html`${definition.frames.label}`.toString(),
    'frames.desktop': text(definition.frames.desktop.label).toString(),
    'frames.phone': text(definition.frames.phone.label).toString(),
    'frames.note': text(definition.frames.note).toString(),
    steps: steps.map(String).join('\n\n'),
    'messages.heading': text(definition.messages.heading).toString(),
    'messages.intro': text(definition.messages.intro).toString(),
    'messages.list': messages.map(String).join('\n'),
    'messages.initial': html`${definition.messages.initial}`.toString(),
    'messages.annotate': html`${definition.messages.annotate}`.toString(),
    footer: text(definition.footer).toString(),
    data: JSON.stringify(page).replace(/</g, '\\u003c'),
  };
  const used = new Set();
  const template = fs.readFileSync(path.join(DIR, 'page.html'), 'utf8');
  const out = template.replace(/\{\{([a-z.]+)\}\}/gi, (m, key) => {
    if (!(key in fill)) throw new Error(`page.html: unknown placeholder ${m}`);
    used.add(key);
    return fill[key];
  });
  const unused = Object.keys(fill).filter((k) => !used.has(k));
  if (unused.length) throw new Error(`page.html never places: ${unused.join(', ')}`);
  fs.writeFileSync(path.join(DIR, 'index.html'), out);

  console.log(`build ${build}, ${date}: ${Object.keys(screens).length} screens, ${Object.keys(noticePages).length} messages, ${Object.keys(css).length} stylesheets`);
  console.log(`wrote designs/sign-in-experience/screens.json and index.html (${Math.round(out.length / 1024)} KB)`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  for (const fn of cleanups.reverse()) await fn();
}

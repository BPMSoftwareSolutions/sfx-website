// @ts-check
/**
 * SQL worked by a person's hands, in Chrome: the browser's own keys (with Ctrl, Shift and Alt), mouse (drags and right-clicks) and wheel, never
 * events fired at an element. What the scenes can't drive, because they press parts, not keys: F5 and Alt+Break, a splitter dragged, rows
 * dragged over and Shift-clicked, Ctrl+C in the grid, a right-click menu, Ctrl+wheel zoom, F8, full screen and Esc, and the layout kept over a
 * reload. Starts the design's server and a headless Chrome on a pipe (both closed at the end), prints each step and what it found, writes a
 * screenshot of each into the folder named (throwaway images), and exits 1 when a step fails or the page threw. A walk, not a check.
 *
 *   node designs/api-catalogue-maintenance/scripts/hands.mjs <out-dir> [--width 1440] [--height 900]
 *
 *   CHROME    the Chrome executable (default: C:/Program Files/Google/Chrome/Application/chrome.exe)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start } from './serve.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const out = args[0];
if (!out) { console.error('usage: node designs/api-catalogue-maintenance/scripts/hands.mjs <out-dir> [--width 1440] [--height 900]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ Chrome on a pipe
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'acm-hands-'));
const child = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const pipeOut = /** @type {import('node:stream').Writable} */ (child.stdio[3]), pipeIn = /** @type {import('node:stream').Readable} */ (child.stdio[4]);
let id = 0, buffer = '';
/** @type {Map<number, { ok: (v: any) => void, fail: (e: Error) => void }>} */
const waiting = new Map();
/** @type {((m: any) => void)[]} */
const listeners = [];
pipeIn.setEncoding('utf8');
pipeIn.on('data', (chunk) => {
  buffer += chunk;
  for (let at = buffer.indexOf('\0'); at >= 0; at = buffer.indexOf('\0')) {
    const m = JSON.parse(buffer.slice(0, at));
    buffer = buffer.slice(at + 1);
    const w = m.id ? waiting.get(m.id) : null;
    if (w) { waiting.delete(m.id); m.error ? w.fail(new Error(m.error.message)) : w.ok(m.result); } else listeners.forEach((fn) => fn(m));
  }
});
/** @param {string} method @param {any} [params] @param {string} [sessionId] @returns {Promise<any>} */
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => { const n = ++id; waiting.set(n, { ok, fail }); pipeOut.write(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0'); });

const server = await start(0);
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const call = (/** @type {string} */ m, /** @type {any} */ p) => send(m, p, sessionId);
/** @type {string[]} */
const errors = [];
listeners.push((m) => {
  if (m.sessionId !== sessionId) return;
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((/** @type {any} */ a) => a.value ?? a.description).join(' '));
});
await call('Page.enable'); await call('Runtime.enable');
await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
await call('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'], origin: new URL(server.url).origin }, undefined).catch(() => {});
/** @param {string} expression */
const evaluate = async (expression) => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluate failed'); return r.result.value; };
/** @param {string} url */
const goto = async (url) => { const loaded = new Promise((ok) => { const fn = (/** @type {any} */ m) => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(fn), 1); ok(undefined); } }; listeners.push(fn); }); await call('Page.navigate', { url }); await loaded; };
/** @param {string} expression */
const until = async (expression, ms = 15000) => { for (let t = 0; t < ms; t += 100) { if (await evaluate(expression)) return true; await sleep(100); } return false; };

// The person's hands: modifiers are Alt 1, Ctrl 2, Shift 8.
const MOD = /** @type {Record<string, number>} */ ({ Alt: 1, Ctrl: 2, Shift: 8 });
const VK = /** @type {Record<string, number>} */ ({ F5: 116, F8: 119, Pause: 19, Escape: 27, Enter: 13, KeyA: 65, KeyC: 67 });
/** A key, as "Ctrl+KeyC" or "F5". @param {string} spec */
async function press(spec) {
  const parts = spec.split('+'), code = /** @type {string} */ (parts.pop()), modifiers = parts.reduce((a, p) => a | MOD[p], 0);
  const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: VK[code] ?? 0, modifiers });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: VK[code] ?? 0, modifiers });
}
/** Where an element's centre is. @param {string} sel */
async function at(sel) {
  const r = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
  if (!r) throw new Error(`nothing at ${sel}`);
  return /** @type {{ x: number, y: number }} */ (r);
}
/** A press and release, left or right, with modifiers. @param {string} sel @param {{ button?: 'left' | 'right', mods?: string[] }} [o] */
async function click(sel, o = {}) {
  const { x, y } = await at(sel), button = o.button ?? 'left', modifiers = (o.mods ?? []).reduce((a, p) => a | MOD[p], 0), buttons = button === 'left' ? 1 : 2;
  await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, modifiers });
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons, clickCount: 1, modifiers });
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1, modifiers });
}
/** A drag from an element by some pixels, or onto another element. @param {string} sel @param {{ dx?: number, dy?: number, to?: string }} o */
async function drag(sel, o) {
  const a = await at(sel), b = o.to ? await at(o.to) : { x: a.x + (o.dx ?? 0), y: a.y + (o.dy ?? 0) };
  await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a.x, y: a.y });
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: a.x, y: a.y, button: 'left', buttons: 1, clickCount: 1 });
  for (let k = 1; k <= 8; k += 1) { await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a.x + ((b.x - a.x) * k) / 8, y: a.y + ((b.y - a.y) * k) / 8, button: 'left', buttons: 1 }); await sleep(30); }
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b.x, y: b.y, button: 'left', buttons: 0, clickCount: 1 });
}
/** Ctrl+wheel over an element. @param {string} sel @param {number} dy */
async function zoomWheel(sel, dy) { const { x, y } = await at(sel); await call('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: MOD.Ctrl }); }
/** Text typed where the focus is, a line at a time with Enter between (an IntelliSense list a line leaves open is closed first, as Esc does). @param {string} text */
async function typeText(text) {
  const lines = text.split('\n');
  for (const [i, line] of lines.entries()) {
    if (line) await call('Input.insertText', { text: line });
    if (i === lines.length - 1) break;
    if (await evaluate(`!!document.querySelector('.sx-suggest')`)) await press('Escape');
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  }
}
const shot = async (/** @type {string} */ name) => { const { data } = await call('Page.captureScreenshot', { format: 'png' }); const f = path.join(out, `hands-${name}.png`); fs.writeFileSync(f, Buffer.from(data, 'base64')); return f; };
const ui = (/** @type {string} */ k) => evaluate(`window.cm.S.Q.ui[${JSON.stringify(k)}]`);

let failed = 0;
/** One step: what is done, then what it should leave. @param {string} name @param {() => Promise<void>} act @param {() => Promise<[boolean, string]>} see */
async function step(name, act, see) {
  let ok = false, what = '';
  try { await act(); await sleep(250); [ok, what] = await see(); } catch (e) { what = /** @type {Error} */ (e).message; }
  if (!ok) failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${name}: ${what}  ${await shot(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))}`);
}

try {
  await goto(`${server.url}prototype.html?view=sql&theme=dark`);
  await until(`!!document.querySelector('.sx-ta')`);
  await step('Type a query that waits', async () => { await click('.sx-ta'); await typeText("WAITFOR DELAY '00:00:20';\nGO\nSELECT * FROM sys.procedures WHERE schema_name LIKE 'analysis';"); },
    async () => { const t = await evaluate(`document.querySelector('.sx-ta').value`); return [t.includes('WAITFOR') && t.includes('sys.procedures'), `${t.split('\n').length} lines in the editor`]; });
  await step('F5 turns Execute into the square', () => press('F5'),
    async () => { await sleep(900); const r = await evaluate(`({ sq: !!document.querySelector('[data-t="sql:cancel"].is-running'), st: document.querySelector('.sx-status')?.className, t: document.querySelector('.sx-ss[data-s="time"]')?.textContent })`); return [r.sq && /st-running/.test(r.st), `square ${r.sq}, ${r.st}, clock ${r.t}`]; });
  await step('Alt+Break cancels it', () => press('Alt+Pause'),
    async () => { const r = await evaluate(`({ st: document.querySelector('.sx-status')?.className, exec: !!document.querySelector('[data-t="sql:exec"]'), m: document.querySelector('.sx-msgs')?.textContent.slice(0, 60) })`); return [/st-canceled/.test(r.st) && r.exec, `${r.st}, Execute back ${r.exec}, “${r.m}”`]; });
  await step('Ctrl+A and type, F5 runs at once', async () => { await click('.sx-ta'); await evaluate(`document.querySelector('.sx-ta').select()`); await typeText("SELECT * FROM sys.procedures WHERE schema_name LIKE 'analysis';"); await press('F5'); await until(`!!document.querySelector('.sx-grid')`, 5000); },
    async () => { const n = await evaluate(`document.querySelectorAll('.sx-grid tbody tr').length`); return [n > 5, `${n} rows in the grid`]; });
  await step('Drag over row numbers selects the rows', () => drag('[data-t="row:0:1"]', { to: '[data-t="row:0:4"]' }),
    async () => { const r = await evaluate(`({ rows: document.querySelectorAll('.sx-grid th.sx-rh.on').length, said: document.querySelector('.sx-gh span')?.textContent })`); return [r.rows === 4, `${r.rows} rows lit, “${r.said}”`]; });
  await step('Shift+click a row number extends it', () => click('[data-t="row:0:7"]', { mods: ['Shift'] }),
    async () => { const n = await evaluate(`document.querySelectorAll('.sx-grid th.sx-rh.on').length`); return [n === 7, `${n} rows lit`]; });
  await step('Ctrl+click a cell adds it', () => click('td[data-cell="0:10:1"]', { mods: ['Ctrl'] }),
    async () => { const r = await evaluate(`({ n: document.querySelectorAll('.sx-grid td.on').length, said: document.querySelector('.sx-gh span')?.textContent })`); return [r.n === 36, `${r.n} cells lit, “${r.said}”`]; });
  await step('Ctrl+C in the grid copies them', () => press('Ctrl+KeyC'),
    async () => { const t = await evaluate(`document.querySelector('.toast')?.textContent ?? ''`); const clip = await evaluate(`navigator.clipboard.readText().catch(() => '')`); return [/cop/i.test(t), `“${t}”${clip ? `, clipboard holds ${clip.split('\r\n').length} lines` : ''}`]; });
  await step('Arrow keys move the active cell', async () => { await press('Escape'); await click('td[data-cell="0:2:2"]'); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }); },
    async () => { const c = await evaluate(`document.querySelector('.sx-grid td.at')?.dataset.cell`); return [c === '0:3:2', `active cell ${c}`]; });
  await step('Drag a column edge wider', () => drag('[data-colw="0:1"]', { dx: 90 }),
    async () => { const w = await evaluate(`window.cm.S.Q.tabs.find((t) => t.id === window.cm.S.Q.at).colw?.[0]?.[1]`); return [w > 0, `the name column is ${w}px`]; });
  await step('Drag the Object Explorer splitter', () => drag('[data-split="explorer"]', { dx: 120 }),
    async () => { const w = await ui('explorerW'); return [w === 440, `Object Explorer is ${w}px`]; });
  await step('Drag the results splitter up', () => drag('[data-split="pane"]', { dy: -100 }),
    async () => { const h = await ui('paneH'); return [h === 360, `the results pane is ${h}px`]; });
  await step('Ctrl+wheel zooms the editor', () => zoomWheel('.sx-ta', -100),
    async () => { const z = await ui('zoom'); const s = await evaluate(`document.querySelector('[data-ui="zoom"]').value`); return [z === 110 && s === '110', `editor ${z}%, slider ${s}`]; });
  await step('Right-click an object opens its menu there', async () => { await click('[data-t="input:filter"]'); await typeText('finance_position'); await sleep(200); await click('[data-t="obj:estate:analysis.finance_position_analysis_step"]', { button: 'right' }); },
    async () => { const r = await evaluate(`(() => { const m = document.querySelector('.sx-ctx'); if (!m) return null; const b = m.getBoundingClientRect(), o = document.querySelector('[data-t="obj:estate:analysis.finance_position_analysis_step"]').getBoundingClientRect(); return { n: m.querySelectorAll('.sx-mi').length, near: Math.abs(b.top - (o.top + o.height / 2)) < 40 }; })()`); return [!!r && r.n > 5 && r.near, r ? `${r.n} items, beside the pointer ${r.near}` : 'no menu']; });
  await step('Esc closes it', () => press('Escape'), async () => { const n = await evaluate(`document.querySelectorAll('.sx-ctx').length`); return [n === 0, `${n} menus open`]; });
  await step('F8 hides Object Explorer to its dock', async () => { await click('.sx-ta'); await press('F8'); },
    async () => { const r = await evaluate(`({ ex: !!document.querySelector('.sx-explorer'), dock: !!document.querySelector('[data-t="dock:explorer"]') })`); return [!r.ex && r.dock, `explorer ${r.ex}, dock ${r.dock}`]; });
  await step('Shift+Alt+Enter goes full screen', () => press('Shift+Alt+Enter'),
    async () => { const r = await evaluate(`({ full: !!document.querySelector('.sx.is-full'), top: !!document.querySelector('.topbar, header.top') })`); return [r.full, `full ${r.full}`]; });
  await step('Esc leaves full screen', () => press('Escape'), async () => { const f = await evaluate(`!!document.querySelector('.sx.is-full')`); return [!f, `full ${f}`]; });
  await step('The layout is kept over a reload', async () => { await goto(`${server.url}prototype.html?view=sql&theme=dark`); await until(`!!document.querySelector('.sx')`); },
    async () => { const r = { ew: await ui('explorerW'), ph: await ui('paneH'), z: await ui('zoom'), hide: await ui('explorerHide') }; return [r.ew === 440 && r.ph === 360 && r.z === 110 && r.hide === true, JSON.stringify(r)]; });
} finally {
  await send('Browser.close').catch(() => {});
  await Promise.race([new Promise((r) => child.on('exit', r)), sleep(3000)]);
  child.kill();
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  await server.close();
}
console.log(errors.length ? `The page threw: ${errors.join(' | ')}` : 'No page threw.');
console.log(failed ? `${failed} step(s) failed.` : 'Every step did what it should.');
process.exit(failed || errors.length ? 1 : 0);

// @ts-check
/**
 * Headless Chrome for the Learning Studio's browser tools (screenshot.mjs, walk-scene-builder.mjs): a throwaway profile, DevTools
 * on loopback only, and a DevTools protocol connection. Each hands what it starts to `after`, which the tool runs, in reverse,
 * when it ends. It talks to Chrome over Node's WebSocket, built in from Node 22; on Node 20 run the tool as
 * node --experimental-websocket ... The browser is the installed Chrome; CHROME names another executable.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME ?? /** @type {Record<string, string>} */ ({
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
})[process.platform] ?? 'google-chrome';

/** @typedef {(fn: () => unknown) => void} After */

/**
 * Headless Chrome with a throwaway profile, stopped and removed at the end.
 * @param {After} after
 * @param {{webgl?: boolean}} [opts] webgl: WebGL drawn on the CPU (SwiftShader), as the Spatial view's scene needs; otherwise no GPU
 * @returns {Promise<string>} its DevTools address
 */
export function launchChrome(after, { webgl = false } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-chrome-'));
  const gpu = webgl ? ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-gpu'];
  const child = spawn(CHROME, ['--headless=new', ...gpu, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', `--user-data-dir=${profile}`, '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  after(async () => {
    child.kill();
    await exited;
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  });
  return new Promise((resolve, reject) => {
    let said = '';
    child.stderr.on('data', (chunk) => {
      said += chunk;
      const listening = /DevTools listening on (ws:\/\/\S+)/.exec(said);
      if (listening) resolve(listening[1]);
    });
    child.on('error', reject);
    exited.then((code) => reject(new Error(`Chrome exited (${code}) before its DevTools listened`)));
  });
}

/**
 * A DevTools protocol connection: commands, the next event of a kind, and what the pages raise: script errors, and the console's
 * and the browser log's errors (each kept only for a page whose Runtime, or Log, domain is enabled).
 * @param {string} address @param {After} after
 */
export function devtools(address, after) {
  const socket = new WebSocket(address);
  let last = 0;
  /** @type {Map<number, {resolve: (v: any) => void, reject: (e: Error) => void}>} */
  const pending = new Map();
  /** @type {{method: string, sessionId: string, resolve: (v: any) => void}[]} */
  const waiting = [];
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const consoleErrors = [];
  socket.addEventListener('message', (event) => {
    const m = JSON.parse(String(event.data));
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text ?? 'a script error');
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map((/** @type {any} */ a) => a.value ?? a.description ?? '').join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') consoleErrors.push(`${m.params.entry.text}${m.params.entry.url ? ` (${m.params.entry.url})` : ''}`);
    const call = m.id ? pending.get(m.id) : undefined;
    if (call) {
      pending.delete(m.id);
      if (m.error) call.reject(new Error(m.error.message));
      else call.resolve(m.result);
      return;
    }
    const at = waiting.findIndex((w) => w.method === m.method && w.sessionId === m.sessionId);
    if (at >= 0) waiting.splice(at, 1)[0].resolve(m.params);
  });
  const api = {
    errors,
    consoleErrors,
    /** @param {string} method @param {Record<string, unknown>} [params] @param {string} [sessionId] @returns {Promise<any>} */
    send: (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      last += 1;
      pending.set(last, { resolve, reject });
      socket.send(JSON.stringify({ id: last, method, params, ...(sessionId ? { sessionId } : {}) }));
    }),
    /**
     * The next event of a kind; with a timeout, given up on (and no longer waited for) once it passes.
     * @param {string} method @param {string} sessionId @param {number} [timeoutMs] @returns {Promise<any>}
     */
    next: (method, sessionId, timeoutMs) => new Promise((resolve, reject) => {
      const entry = { method, sessionId, resolve };
      waiting.push(entry);
      if (timeoutMs) setTimeout(() => {
        const at = waiting.indexOf(entry);
        if (at < 0) return;
        waiting.splice(at, 1);
        reject(new Error(`No ${method} within ${Math.round(timeoutMs / 1000)}s`));
      }, timeoutMs);
    }),
  };
  after(() => socket.close());
  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve(api));
    socket.addEventListener('error', () => reject(new Error(`No DevTools connection at ${address}`)));
  });
}

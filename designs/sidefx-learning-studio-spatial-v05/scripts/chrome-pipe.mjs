// Drives the installed Chrome in real time over its debugging pipe (no server, no port, no install, nothing left running).
// The sibling designs' chrome.mjs runs Chrome in virtual time, where requestAnimationFrame and IntersectionObserver barely
// fire; the spatial view needs both, so scripts/observe.mjs measures through this helper instead. It also sets any viewport
// width (320 included) and reduced motion without a window.
//
//   import { launch } from './chrome-pipe.mjs';
//   const browser = await launch();                              // throwaway profile, removed on close()
//   const browser = await launch({ webgl: true });               // WebGL on the CPU (swiftshader), for the spatial scenes
//   const browser = await launch({ args: ['--disable-3d-apis'] }); // any other Chrome switch; with no WebGL the scene falls back to Canvas
//   const page = await browser.page({ width: 390, height: 900, reducedMotion: true, scripts: true });
//   await page.goto(fileUrl);                                    // resolves after the load event
//   const text = await page.until('document.getElementById("out") && document.getElementById("out").textContent', 60000);
//   page.errors                                                  // uncaught exceptions and console.error calls so far
//   await page.onNew(source);                                    // a script run in every document it opens next, before the document's own
//   await page.screenshot('out.png');                            // the viewport as drawn now
//   await page.close(); await browser.close();
//
// The browser is the installed Chrome; set CHROME to another executable to use that instead.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ webgl = false, args = [], executable = chromePath } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'sp-chrome-'));
  const gpu = webgl ? ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-gpu'];
  const child = spawn(executable, ['--headless=new', ...gpu, ...args, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--allow-file-access-from-files', `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const out = child.stdio[3], inn = child.stdio[4];
  let id = 0, buffer = '';
  const waiting = new Map(), listeners = [];
  inn.setEncoding('utf8');
  inn.on('data', (chunk) => {
    buffer += chunk;
    for (let at = buffer.indexOf('\0'); at >= 0; at = buffer.indexOf('\0')) {
      const message = JSON.parse(buffer.slice(0, at));
      buffer = buffer.slice(at + 1);
      if (message.id && waiting.has(message.id)) {
        const { ok, fail } = waiting.get(message.id);
        waiting.delete(message.id);
        message.error ? fail(new Error(message.error.message)) : ok(message.result);
      } else listeners.forEach((fn) => fn(message));
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
    const n = ++id;
    waiting.set(n, { ok, fail });
    out.write(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  const gone = new Promise((r) => child.on('exit', r));

  return {
    /** Opens a tab with a fixed viewport (width and height in CSS pixels), reduced motion and scripts on or off. */
    async page({ width = 1440, height = 900, reducedMotion = false, scripts = true } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const call = (method, params) => send(method, params, sessionId);
      await call('Page.enable');
      await call('Runtime.enable');
      const errors = [];
      listeners.push((m) => {
        if (m.sessionId !== sessionId) return;
        if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
        else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
      });
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      if (reducedMotion) await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      if (!scripts) await call('Emulation.setScriptExecutionDisabled', { value: true });
      const evaluate = async (expression) => {
        const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluate failed');
        return r.result.value;
      };
      return {
        evaluate,
        /** Script errors and console.error calls since the page opened. */
        errors,
        async goto(url) {
          const loaded = new Promise((ok) => { const fn = (m) => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(fn), 1); ok(); } }; listeners.push(fn); });
          await call('Page.navigate', { url });
          await loaded;
        },
        /** Polls an expression until it is truthy (or the time is up) and returns its value. */
        async until(expression, ms = 60000) {
          for (let waited = 0; waited < ms; waited += 150) { const v = await evaluate(expression); if (v) return v; await sleep(150); }
          return null;
        },
        sleep,
        /** Runs a script in every document this tab opens from now on, before the document's own scripts (a probe a look reads back). */
        async onNew(source) { await call('Page.addScriptToEvaluateOnNewDocument', { source }); },
        /** The mouse as a person moves and presses it (moved, pressed or released at x, y in the page): trusted input, hit-tested and captured as a real one is. */
        /** A key as a person presses it (keyDown or keyUp, to whatever has the focus), with the modifiers held (Alt 1, Ctrl 2, Meta 4, Shift 8): trusted input. */
        async key(kind, key, modifiers = 0) { await call('Input.dispatchKeyEvent', { type: kind, key, code: key, modifiers, windowsVirtualKeyCode: { Enter: 13, ' ': 32 }[key] ?? 0 }); },
        /** Text typed where the focus is, as a keyboard's characters land there (the field's input events fired as typing fires them): trusted input. */
        async type(text) { await call('Input.insertText', { text }); },
        /** The mouse as a person moves it: `held` moves with the left button down, so a drag is one press, held moves and a release. */
        async mouse(kind, x, y, held = false) { await call('Input.dispatchMouseEvent', { type: kind, x, y, button: kind === 'mouseMoved' && !held ? 'none' : 'left', buttons: kind === 'mousePressed' || (kind === 'mouseMoved' && held) ? 1 : 0, clickCount: kind === 'mouseMoved' ? 0 : 1 }); },
        async screenshot(file, { transparent = false } = {}) {
          if (transparent) await call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
          try {
            const { data } = await call('Page.captureScreenshot', { format: 'png' });
            writeFileSync(file, Buffer.from(data, 'base64'));
          } finally {
            if (transparent) await call('Emulation.setDefaultBackgroundColorOverride', {});
          }
        },
        close: () => send('Target.closeTarget', { targetId }).catch(() => {}),
      };
    },
    async close() {
      try { await send('Browser.close'); } catch { /* already gone */ }
      await Promise.race([gone, sleep(3000)]);
      child.kill();
      rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    },
  };
}

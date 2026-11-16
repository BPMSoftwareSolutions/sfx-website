// A headless Chrome driven over the DevTools protocol on a pipe (--remote-debugging-pipe): device metrics emulated, so a
// phone is a real 390 CSS px layout. Not part of the repository.
import { spawn } from 'node:child_process';

export async function openChrome(chrome, profile) {
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-pipe', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const out = /** @type {any} */ (proc.stdio[3]);
  const inp = /** @type {any} */ (proc.stdio[4]);
  let buf = '';
  let next = 0;
  const pending = new Map();
  const waiters = [];
  inp.on('data', (d) => {
    buf += d.toString('utf8');
    for (let i = buf.indexOf('\0'); i >= 0; i = buf.indexOf('\0')) {
      const msg = JSON.parse(buf.slice(0, i));
      buf = buf.slice(i + 1);
      if (msg.id !== undefined && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); continue; }
      for (const w of [...waiters]) if (w.method === msg.method && (!w.sessionId || w.sessionId === msg.sessionId)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg.params); }
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++next;
    pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${JSON.stringify(m.error)}`)) : resolve(m.result)));
    out.write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
  });
  const once = (method, sessionId, ms = 30000) => new Promise((resolve, reject) => {
    const w = { method, sessionId, resolve };
    waiters.push(w);
    setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); reject(new Error(`timeout waiting for ${method}`)); } }, ms);
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  return {
    /** Open url at a size and keep a PNG of the viewport. */
    async shot(url, { width, height, scale, mobile }) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile }, sessionId);
      await send('Emulation.setTouchEmulationEnabled', { enabled: mobile }, sessionId);
      // Through a blank page first: the same URL again (a fragment only) would be a same-document navigation, with no load.
      const blank = once('Page.loadEventFired', sessionId);
      await send('Page.navigate', { url: 'about:blank' }, sessionId);
      await blank;
      const loaded = once('Page.loadEventFired', sessionId);
      await send('Page.navigate', { url }, sessionId);
      await loaded;
      await new Promise((r) => setTimeout(r, 1200));
      const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
      return Buffer.from(data, 'base64');
    },
    async close() {
      try { await send('Browser.close'); } catch { /* gone */ }
      proc.kill();
    },
  };
}

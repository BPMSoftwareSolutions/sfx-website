// @ts-check
/**
 * A scene recorded as a person watches it: the design's server (a free port, closed when the recording ends), Chrome (headless, its own
 * throwaway profile), the scene opened paused, its Play pressed with the browser's own mouse, and every frame Chrome paints taken as it paints
 * it (Page.startScreencast, real time, at the speed the player offers first) until the player reaches its own end. FFmpeg makes the frames one
 * MP4 at their own times. Beside it, a log of each step as it started, with its caption. With --voice, each step's caption is spoken by the
 * narrator (scripts/voice.mjs, its lines kept in the folder named), each step is held at least as long as its line, and the lines are laid
 * under the picture where each step starts, at the film settings' loudness, with the captions beside it as SRT. Proof that a scene plays through: it exits 1 when the
 * player stops before its last step, stalls on a step, or the page throws. Output goes to the folder named (throwaway, never the design's).
 *
 *   node designs/circuit-maintenance/scripts/record.mjs <out-dir> [--only troubleshoot,compose,ontology,mcp] [--theme dark|light] [--width 1440] [--height 900] [--stall 90] [--voice <dir>]
 *
 *   <out-dir>/<scene>.mp4   the scene, from the press of Play to its end
 *   <out-dir>/<scene>.txt   each step, the second it started and what it said, and how the recording ended
 *   <out-dir>/<scene>.srt   with --voice: each step's caption, timed to its line
 *
 *   CHROME    the Chrome executable (default: C:/Program Files/Google/Chrome/Application/chrome.exe)
 *   FFmpeg and ffprobe on PATH.
 */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DESIGN, start } from './serve.mjs';
import { mastered, narration, voiced } from './voice.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const story = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/story.json'), 'utf8'));
const W = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/surface.json'), 'utf8')).player;
const only = option('--only')?.split(',') ?? story.scenes;
const theme = option('--theme') ?? 'dark', width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900), stall = Number(option('--stall') ?? 90) * 1000;
const voiceDir = option('--voice');
const out = args[0];
if (!out) { console.error('usage: node designs/circuit-maintenance/scripts/record.mjs <out-dir> [--only troubleshoot,compose,ontology,mcp] [--theme dark|light]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/** Chrome over its debugging pipe: one tab, its calls and its events. */
async function browser() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-record-'));
  const child = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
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
      const w = m.id ? waiting.get(m.id) : undefined;
      if (w) { waiting.delete(m.id); if (m.error) w.fail(new Error(m.error.message)); else w.ok(m.result); } else for (const fn of listeners) fn(m);
    }
  });
  /** @param {string} method @param {any} [params] @param {string} [sessionId] @returns {Promise<any>} */
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => { const n = ++id; waiting.set(n, { ok, fail }); pipeOut.write(`${JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })}\0`); });
  const gone = new Promise((r) => child.on('exit', r));
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  /** @param {string} method @param {any} [params] */
  const call = (method, params) => send(method, params, sessionId);
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  /** @type {string[]} */
  const errors = [];
  listeners.push((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((/** @type {any} */ a) => a.value ?? a.description).join(' '));
  });
  /** @param {string} expression */
  const evaluate = async (expression) => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluate failed'); return r.result.value; };
  return {
    call, evaluate, errors, sessionId,
    /** @param {(m: any) => void} fn */
    on: (fn) => listeners.push(fn),
    /** @param {string} url */
    async goto(url) {
      const loaded = new Promise((ok) => { const fn = (/** @type {any} */ m) => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(fn), 1); ok(undefined); } }; listeners.push(fn); });
      await call('Page.navigate', { url });
      await loaded;
    },
    /** The mouse as a person presses it. @param {number} x @param {number} y */
    async click(x, y) {
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
    },
    async close() {
      try { await send('Browser.close'); } catch { /* already gone */ }
      await Promise.race([gone, sleep(3000)]);
      child.kill();
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    },
  };
}

const STATE = `JSON.stringify({ step: document.querySelector('.pl-badge small')?.textContent ?? '', play: document.querySelector('[data-pl="play"]')?.getAttribute('aria-label') ?? '', end: !!document.querySelector('.pl-say p.pl-end'), say: document.querySelector('.pl-say p')?.textContent ?? '' })`;

/** Record one scene. @param {any} server @param {string} id @returns {Promise<boolean>} whether it played through */
async function record(server, id) {
  const scene = JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8'));
  const n = scene.chapters.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + c.beats.length, 0);
  const last = W.step.replace('{n}', String(n)).replace('{of}', String(n));
  // Narrated: each step's line, and each step held at least as long as its line is heard.
  const lines = voiceDir ? voiced(id, path.resolve(voiceDir)) : null;
  const hold = lines ? `&hold=${lines.map((l) => Math.round((narration.lead + l.seconds + narration.gap) * 1000)).join(',')}` : '';
  /** @type {{ k: number, at: number }[]} when each step started, in seconds since the epoch */
  const starts = [];
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), `cm-frames-${id}-`));
  const b = await browser();
  const log = [`${scene.title}: ${n} steps, recorded ${new Date().toISOString()} at ${width}×${height}, ${theme}`];
  /** @type {{ file: string, t: number }[]} */
  const shots = [];
  let ok = false;
  try {
    await b.goto(`${server.url}prototype.html?scene=${encodeURIComponent(id)}&play=0&at=0&theme=${theme}${hold}`);
    for (let w = 0; w < 200 && !(await b.evaluate(`!!document.querySelector('[data-pl="play"]') && !!document.querySelector('#app .canvas > svg')`)); w += 1) await sleep(100);
    b.on((m) => {
      if (m.sessionId !== b.sessionId || m.method !== 'Page.screencastFrame') return;
      const file = path.join(frames, `${String(shots.length).padStart(6, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(m.params.data, 'base64'));
      shots.push({ file, t: m.params.metadata.timestamp });
      b.call('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {});
    });
    await b.call('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
    await sleep(2600); // the estate's intro settles, as a person sees it before pressing Play
    const at = JSON.parse(await b.evaluate(`(() => { const r = document.querySelector('[data-pl="play"]').getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`));
    const t0 = Date.now();
    await b.click(at.x, at.y);
    log.push(`  0.0 s  Play pressed`);
    let seen = '', since = Date.now();
    for (;;) {
      await sleep(lines ? 100 : 250);
      const s = JSON.parse(await b.evaluate(STATE));
      if (s.step !== seen && s.play === W.pause) { seen = s.step; since = Date.now(); starts.push({ k: Number(/\d+/.exec(s.step)?.[0] ?? 0) - 1, at: Date.now() / 1000 }); log.push(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${s.step}  ${s.say}`); }
      if (s.end && s.play === W.play) { ok = s.step === last; log.push(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${ok ? `ended at ${s.step}` : `ended early at ${s.step}`}`); break; }
      if (s.play === W.play) { log.push(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  STOPPED at ${s.step}`); break; }
      if (Date.now() - since > stall) { log.push(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  STALLED on ${s.step}`); break; }
    }
    await sleep(2500); // the end, held
    await b.call('Page.stopScreencast');
    if (b.errors.length) { ok = false; log.push(`the page threw: ${b.errors.join(' | ')}`); }
  } finally {
    await b.close();
  }
  // The frames at their own times: each held until the next, the last held a second.
  const list = shots.map((s, i) => `file '${s.file.replace(/\\/g, '/')}'\nduration ${Math.max(0.001, (shots[i + 1]?.t ?? s.t + 1) - s.t).toFixed(4)}`).join('\n') + (shots.length ? `\nfile '${shots[shots.length - 1].file.replace(/\\/g, '/')}'\n` : '');
  const listFile = path.join(frames, 'frames.txt');
  fs.writeFileSync(listFile, list);
  const mp4 = path.join(out, `${id}-${theme}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', mp4]);
  const secs = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], { encoding: 'utf8' }).trim());
  if (lines && shots.length && starts.length) {
    // Each step's line where the step starts in the picture (the picture's own clock starts at its first frame), mixed, at the film's loudness.
    const t0v = shots[0].t;
    const placed = starts.filter((s) => lines[s.k]).map((s, i, all) => ({ line: lines[s.k], at: Math.max(0, s.at - t0v + narration.lead), next: (all[i + 1]?.at ?? s.at + 60) - t0v }));
    for (let i = 1; i < placed.length; i += 1) if (placed[i - 1].at + placed[i - 1].line.seconds > placed[i].at) throw new Error(`${id}: two lines overlap at ${placed[i].at.toFixed(2)} s`);
    const script = path.join(frames, 'mix.txt');
    fs.writeFileSync(script, `${placed.map((p, i) => `[${i}:a]aresample=${narration.rate},adelay=${Math.round(p.at * 1000)}:all=1[a${i}]`).join(';\n')};\n${placed.map((_, i) => `[a${i}]`).join('')}amix=inputs=${placed.length}:normalize=0:dropout_transition=0[voice]`);
    const raw = path.join(frames, 'voice-raw.wav'), track = path.join(frames, 'voice.wav');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...placed.flatMap((p) => ['-i', p.line.file]), '-filter_complex_script', script, '-map', '[voice]', '-c:a', 'pcm_s24le', raw]);
    const level = mastered(raw, track);
    const voicedMp4 = path.join(frames, 'voiced.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-i', track, '-filter_complex', '[1:a]apad[voice]', '-map', '0:v', '-map', '[voice]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', String(narration.rate), '-shortest', '-movflags', '+faststart', voicedMp4]);
    fs.copyFileSync(voicedMp4, mp4);
    const stamp = (/** @type {number} */ t) => { const ms = Math.round(t * 1000); return `${String(Math.floor(ms / 3600000)).padStart(2, '0')}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
    fs.writeFileSync(path.join(out, `${id}-${theme}.srt`), placed.map((p, i) => `${i + 1}\n${stamp(p.at)} --> ${stamp(Math.min(p.next, p.at + p.line.seconds + 0.4))}\n${p.line.say}\n`).join('\n'));
    log.push(`narrated: ${placed.length} lines (${narration.voice}, pace ${narration.pace}), ${level.lufs} LUFS, peak ${level.peak} dBTP, range ${level.range} LU, captions in ${id}-${theme}.srt`);
  }
  log.push(`${mp4}: ${secs.toFixed(1)} s, ${shots.length} frames painted, ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB`);
  fs.writeFileSync(path.join(out, `${id}-${theme}.txt`), `${log.join('\n')}\n`);
  fs.rmSync(frames, { recursive: true, force: true });
  console.log(`${id}: ${ok ? 'played through' : 'DID NOT play through'} · ${log[log.length - 2]?.trim()} · ${log[log.length - 1]}`);
  return ok;
}

const server = await start(0);
let all = true;
try {
  const results = await Promise.all(only.map((id) => record(server, id)));
  all = results.every(Boolean);
} finally {
  await server.close();
}
process.exit(all ? 0 : 1);

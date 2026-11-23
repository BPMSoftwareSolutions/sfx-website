// @ts-check
/**
 * An infographic's traces as a video: its page opened in Chrome, the drawing alone filling the frame, Play pressed, and every trace played in turn,
 * frame by frame on a stepped clock (performance.now and requestAnimationFrame are the runtime's only time, so each frame is the exact moment, however
 * long a screenshot takes), then encoded by ffmpeg (FFMPEG, or ffmpeg on the PATH) to H.264 MP4, or, when <out> ends in .gif, to a GIF that loops
 * forever (one palette made from all its frames, each frame only what changed). It opens on the whole infographic, plays from its first trace
 * through its last (the tour, or every trace at once where its time is together), and closes on the whole again. The camera follows each trace (the
 * page's Follow), or with --camera still holds the whole infographic throughout. Words are the drawing's; the page's controls and captions are left
 * out unless --captions.
 *
 *   node designs/infographic-layer/scripts/video.mjs <infographic> <out.mp4|out.gif> [--theme light|dark] [--width 1920] [--height 1080] [--fps 30]
 *                                                    [--lead 2] [--tail 1.5] [--captions] [--camera follow|still] [--flows one|all]
 *
 *   --flows     its flows one at a time or all at once, as the page's switch plays them (default: as its time opens)
 *   --lead      seconds on the whole infographic before Play (default 2)
 *   --tail      seconds on the whole infographic after the last trace (default 1.5)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, loadLayer, expand, timeOf, lookOf } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag, /** @type {string} */ fallback) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const flag = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const theme = option('--theme', 'light'), width = Number(option('--width', '1920')), height = Number(option('--height', '1080')), fps = Number(option('--fps', '30'));
const lead = Number(option('--lead', '2')), tail = Number(option('--tail', '1.5')), captions = flag('--captions'), camera = option('--camera', 'follow');
const flows = option('--flows', ''), together = ({ all: true, one: false })[flows];
const [id, out] = args;
if (!id || !out) { console.error('usage: video.mjs <infographic> <out.mp4|out.gif> [--theme light|dark] [--width 1920] [--height 1080] [--fps 30] [--lead 2] [--tail 1.5] [--captions] [--camera follow|still] [--flows one|all]'); process.exit(2); }
if (!['follow', 'still'].includes(camera)) { console.error(`--camera ${camera}: follow or still`); process.exit(2); }
if (flows && together === undefined) { console.error(`--flows ${flows}: one or all`); process.exit(2); }

// How long its traces play, one after another, and the color round the drawing where the frame is wider than the canvas: the look's own ground.
const L = loadLayer();
if (!L.infographics[id]) { console.error(`${id}: none of the layer's infographics`); process.exit(2); }
const X = expand(L, id, { together }), time = timeOf(L, X), seconds = time.scene.time.seconds;
const ground = /** @type {string[]} */ (lookOf(L, X.ig?.look ?? L.infographics[id].look, theme).tokens.canvas.background)[1];

// The stepped clock: the page's time stands still until the tool moves it a frame on, and every animation frame it asked for then runs at once.
const CLOCK = `(() => {
  let now = 0, next = 1; const waiting = new Map();
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => { const id = next++; waiting.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { waiting.delete(id); };
  window.__videoTick = (ms) => { now += ms; const due = [...waiting.values()]; waiting.clear(); for (const cb of due) cb(now); return now; };
})();`;

const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-video-'));
const server = await start(0);
const browser = await launch();
try {
  const page = await browser.page({ width, height });
  await page.onNew(CLOCK);
  await page.goto(`${server.url}infographics/${encodeURIComponent(id)}?theme=${theme}${flows ? `&flows=${flows}` : ''}`);
  await page.evaluate(`document.fonts.ready.then(() => Promise.all([...document.querySelectorAll('image')].map((i) => i.decode ? i.decode().catch(() => {}) : null)))`);
  // The drawing alone: its frame laid over the whole page, everything in it but the drawing (and the caption, when asked) put away.
  const laid = await page.evaluate(`(() => {
    const frame = document.querySelector('[data-ig-frame]'), svg = document.querySelector('[data-ig-svg]');
    if (!frame || !svg) return false;
    Object.assign(frame.style, { position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh', margin: '0', border: '0', borderRadius: '0', zIndex: '2147483647', background: ${JSON.stringify(ground)} });
    for (const c of frame.children) if (!c.contains(svg) && !(${captions} && c.matches('[data-ig-caption], :has([data-ig-caption])'))) c.style.display = 'none';
    document.body.style.overflow = 'hidden';
    window.dispatchEvent(new Event('resize'));
    return true;
  })()`);
  if (!laid) throw new Error(`${id}: its page has no drawing to film`);
  // A frame's time in steps no longer than the runtime lets one animation frame move (its frameCap), so any frame rate plays at true speed.
  const step = 1000 / fps, parts = Math.ceil(step / 40), tick = `for (let k = 0; k < ${parts}; k++) __videoTick(${step / parts})`;
  const total = Math.round((lead + seconds + tail) * fps), play = Math.round(lead * fps), stop = Math.round((lead + seconds - 0.05) * fps);
  const press = (/** @type {string[]} */ ...controls) => page.evaluate(controls.map((c) => `document.querySelector('[${c}]').click();`).join(''));
  // It opens on the whole (Fit, which hands the camera to the viewer), follows once Play is pressed (unless the camera is still), and pauses on the
  // whole after the last trace.
  await press('data-ig-tool="fit"');
  for (let k = 0; k < fps; k++) await page.evaluate(tick);
  for (let f = 0; f < total; f++) {
    if (f === play) await press('data-ig-time="play"', ...(camera === 'follow' ? ['data-ig-time="follow"'] : []));
    if (f === stop) await press('data-ig-time="play"', 'data-ig-tool="fit"');
    await page.evaluate(tick);
    await page.screenshot(path.join(frames, `f${String(f).padStart(5, '0')}.png`));
    if (f % (fps * 5) === 0) console.log(`${(f / fps).toFixed(0)} s of ${(total / fps).toFixed(1)} s`);
  }
  if (page.errors.length) console.error(`the page said: ${page.errors.join(' | ')}`);
  await page.close();
} finally {
  await browser.close();
  await server.close();
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const encode = out.toLowerCase().endsWith('.gif')
  ? ['-vf', 'split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle', '-loop', '0']
  : ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frames, 'f%05d.png'), ...encode, path.resolve(out)], { stdio: 'inherit' });
fs.rmSync(frames, { recursive: true, force: true });
console.log(`${out}: ${width} × ${height}, ${fps} fps, ${(lead + seconds + tail).toFixed(1)} s, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);

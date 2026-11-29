// @ts-check
/**
 * An infographic's traces as a video: its page opened in Chrome, the drawing alone filling the frame, Play pressed, and every trace played in turn,
 * frame by frame on a stepped clock (performance.now and requestAnimationFrame are the runtime's only time, so each frame is the exact moment, however
 * long a screenshot takes), then encoded by ffmpeg (FFMPEG, or ffmpeg on the PATH) to H.264 MP4, or, when <out> ends in .gif, to a GIF that loops
 * forever (one palette made from all its frames, each frame only what changed). With --encoder filmcraft the frames go to FilmCraft's CLI instead
 * (FILMCRAFT_CLI or --filmcraft, the release data/layer.json filmcraft names): imported as one image sequence, made a sequence of the film's size and
 * rate, and exported by FilmCraft's own encoders (H.264 MP4, ProRes MOV, or a GIF that writes every frame whole with its own palette, so long GIFs are
 * ffmpeg's). It opens on the whole infographic, plays from its first trace through its last (the tour, or every trace at once where its time is
 * together), and closes on the whole again. The camera follows each trace (the page's Follow), or with --camera still holds the whole infographic
 * throughout. Words are the drawing's; the page's controls and captions are left out unless --captions.
 *
 *   node designs/infographic-layer/scripts/video.mjs <infographic> <out.mp4|out.gif|out.mov> [--theme light|dark] [--width 1920] [--height 1080]
 *                                                    [--fps 30] [--lead 2] [--tail 1.5] [--captions] [--camera follow|still] [--flows one|all]
 *                                                    [--speed 1] [--trace <id>] [--encoder ffmpeg|filmcraft] [--filmcraft <filmcraft-cli>]
 *                                                    [--keep <dir> | --frames <dir>] [--cycle]
 *
 *   --flows     its flows one at a time or all at once, as the page's switch plays them (default: as its time opens)
 *   --trace     that one trace alone, as the page opened at ?trace=<id> with its tour off plays it: the film as long as the trace, not the tour
 *   --lead      seconds on the whole infographic before Play (default 2)
 *   --tail      seconds on the whole infographic after the last trace (default 1.5)
 *   --speed     how many times faster than the page the film plays (default 1): each frame moves the page's clock that many frames on, so every
 *               frame is still an exact moment and the film has that many times fewer
 *   --encoder   who makes the film from the frames (default ffmpeg; .mov is FilmCraft's only)
 *   --keep      film the frames into this folder (made empty first) and keep them, so another encoding needs no filming
 *   --frames    make the film from frames filmed before with --keep, at the --fps they were filmed at, without Chrome
 *   --cycle     one loop of a time that plays every flow at once and loops (time.together and time.loop): Play, the opening played unfilmed, then
 *               exactly one cycle (from the end of the opening to the end of the time) filmed with no lead or tail, so a GIF of it loops without a
 *               seam wherever every looping action's length divides the cycle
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
const speed = Number(option('--speed', '1')), only = option('--trace', '');
const flows = option('--flows', ''), together = ({ all: true, one: false })[flows];
const cycle = flag('--cycle');
const encoder = option('--encoder', 'ffmpeg'), filmcraft = option('--filmcraft', process.env.FILMCRAFT_CLI ?? ''), keep = option('--keep', ''), filmed = option('--frames', '');
const [id, out] = args;
if (!id || !out) { console.error('usage: video.mjs <infographic> <out.mp4|out.gif|out.mov> [--theme light|dark] [--width 1920] [--height 1080] [--fps 30] [--lead 2] [--tail 1.5] [--captions] [--camera follow|still] [--flows one|all] [--speed 1] [--trace <id>] [--encoder ffmpeg|filmcraft] [--filmcraft <filmcraft-cli>] [--keep <dir> | --frames <dir>] [--cycle]'); process.exit(2); }
if (!['follow', 'still'].includes(camera)) { console.error(`--camera ${camera}: follow or still`); process.exit(2); }
if (flows && together === undefined) { console.error(`--flows ${flows}: one or all`); process.exit(2); }
if (!['ffmpeg', 'filmcraft'].includes(encoder)) { console.error(`--encoder ${encoder}: ffmpeg or filmcraft`); process.exit(2); }
if (keep && filmed) { console.error('--keep films frames and --frames uses filmed ones: one or the other'); process.exit(2); }
if (!(speed > 0)) { console.error(`--speed ${speed}: a number above 0`); process.exit(2); }
if (filmed && speed !== 1) { console.error('--speed is set when the frames are filmed, not with --frames'); process.exit(2); }
if (only && together) { console.error('--trace plays one trace: not with --flows all'); process.exit(2); }

// How long its traces play, one after another, and the color round the drawing where the frame is wider than the canvas: the look's own ground.
const L = loadLayer();
if (!L.infographics[id]) { console.error(`${id}: none of the layer's infographics`); process.exit(2); }
const X = expand(L, id, { together: only ? false : together, trace: only || undefined }), time = timeOf(L, X);
// One trace (--trace) plays from its start to its end as the page's clock plays it (the scene layer's timeline on that trace's path); otherwise the tour.
const option1 = only ? time.options.find((/** @type {any} */ o) => o.id === only) : null;
if (only && !option1) { console.error(`--trace ${only}: none of ${id}'s traces (${time.options.map((/** @type {any} */ o) => o.id).join(', ')})`); process.exit(2); }
const P1 = option1 ? /** @type {any} */ (globalThis).SFXTimeline.make(time.scene, time.settings).path({ [time.scene.choices[0].id]: only }) : null;
const seconds = P1 ? P1.played(option1.to) - P1.played(option1.from) : time.scene.time.seconds;
if (cycle && !(X.together && time.scene.time.loop)) { console.error(`--cycle: ${id} does not play every flow at once on a loop (time.together and time.loop, or --flows all)`); process.exit(2); }
const ground = /** @type {string[]} */ (lookOf(L, X.ig?.look ?? L.infographics[id].look, theme).tokens.canvas.background)[1];

// The stepped clock: the page's time stands still until the tool moves it a frame on, and every animation frame it asked for then runs at once.
const CLOCK = `(() => {
  let now = 0, next = 1; const waiting = new Map();
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => { const id = next++; waiting.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { waiting.delete(id); };
  window.__videoTick = (ms) => { now += ms; const due = [...waiting.values()]; waiting.clear(); for (const cb of due) cb(now); return now; };
})();`;

// The frames: filmed before (--frames), filmed into a folder kept (--keep, made empty first), or filmed into a folder of their own and put away after.
const frames = filmed ? path.resolve(filmed) : keep ? path.resolve(keep) : fs.mkdtempSync(path.join(os.tmpdir(), 'ig-video-'));
if (filmed && !fs.existsSync(path.join(frames, 'f00000.png'))) { console.error(`--frames ${filmed}: no frames filmed there (f00000.png …)`); process.exit(2); }
if (keep) { fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true }); }
if (!filmed) await film();

async function film() {
const server = await start(0);
const browser = await launch();
try {
  const page = await browser.page({ width, height });
  await page.onNew(CLOCK);
  await page.goto(`${server.url}infographics/${encodeURIComponent(id)}?theme=${theme}${flows ? `&flows=${flows}` : ''}${only ? `&trace=${encodeURIComponent(only)}&tour=off` : ''}`);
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
  // A frame's time (the page's, --speed times the film's) in steps no longer than the runtime lets one animation frame move (its frameCap), so any
  // frame rate and speed play true. Lead, the traces and tail are the page's seconds, so the film is --speed times shorter.
  const step = (1000 * speed) / fps, parts = Math.ceil(step / 40), tick = `for (let k = 0; k < ${parts}; k++) __videoTick(${step / parts})`;
  const at = (/** @type {number} */ s) => Math.round((s * fps) / speed);
  const total = at(lead + seconds + tail), play = at(lead), stop = at(lead + seconds - 0.05);
  const press = (/** @type {string[]} */ ...controls) => page.evaluate(controls.map((c) => `document.querySelector('[${c}]').click();`).join(''));
  // It opens on the whole (Fit, which hands the camera to the viewer), follows once Play is pressed (unless the camera is still), and pauses on the
  // whole after the last trace.
  await press('data-ig-tool="fit"');
  if (cycle) {
    // One loop at steady state: playing (Play pressed only when the page does not play on its own), past the opening, then one cycle filmed.
    if (await page.evaluate(`document.querySelector('[data-ig-time="play"]').getAttribute('aria-pressed')`) !== 'true') await press('data-ig-time="play"');
    for (let k = 0; k < at(time.opened + 0.5); k++) await page.evaluate(tick);
    const loop = at(seconds - time.opened);
    for (let f = 0; f < loop; f++) {
      await page.evaluate(tick);
      await page.screenshot(path.join(frames, `f${String(f).padStart(5, '0')}.png`));
    }
    console.log(`one cycle: ${loop} frames, ${(loop / fps).toFixed(2)} s`);
  } else {
    for (let k = 0; k < at(1); k++) await page.evaluate(tick);
    for (let f = 0; f < total; f++) {
      if (f === play) await press('data-ig-time="play"', ...(camera === 'follow' ? ['data-ig-time="follow"'] : []));
      if (f === stop) await press('data-ig-time="play"', 'data-ig-tool="fit"');
      await page.evaluate(tick);
      await page.screenshot(path.join(frames, `f${String(f).padStart(5, '0')}.png`));
      if (f % (fps * 5) === 0) console.log(`${(f / fps).toFixed(0)} s of ${(total / fps).toFixed(1)} s`);
    }
  }
  if (page.errors.length) console.error(`the page said: ${page.errors.join(' | ')}`);
  await page.close();
} finally {
  await browser.close();
  await server.close();
}
}

const target = path.resolve(out), ext = path.extname(target).slice(1).toLowerCase();
fs.mkdirSync(path.dirname(target), { recursive: true });
if (encoder === 'ffmpeg') {
  if (!['mp4', 'gif'].includes(ext)) { console.error(`${out}: ffmpeg makes .mp4 or .gif (.mov is --encoder filmcraft's)`); process.exit(2); }
  const encode = ext === 'gif'
    ? ['-vf', 'split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle', '-loop', '0']
    : ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frames, 'f%05d.png'), ...encode, target], { stdio: 'inherit' });
} else {
  filmcraftFilm();
}
const count = fs.readdirSync(frames).filter((f) => /^f\d{5}\.png$/.test(f)).length;
if (!filmed && !keep) fs.rmSync(frames, { recursive: true, force: true });
console.log(`${out}: ${filmed ? '' : `${width} × ${height}, `}${fps} fps, ${(count / fps).toFixed(1)} s, ${(fs.statSync(target).size / 1e6).toFixed(1)} MB${keep ? `; its frames kept in ${keep}` : ''}`);

/**
 * The film made by FilmCraft (data/layer.json filmcraft): the frames imported as one image sequence, read at the lowest of its timebases that is a whole
 * multiple of the film's rate; a sequence made from that clip at the film's rate, the clip played at the speed that brings it back to one frame a
 * frame; and the sequence exported by FilmCraft's own encoder for the film's extension, with no sound. FilmCraft keeps its preferences in a data
 * folder of this run's own, so the person's are never touched.
 */
function filmcraftFilm() {
  const release = L.layer.filmcraft, format = release?.formats?.[ext];
  if (!release) { console.error('data/layer.json names no filmcraft release'); process.exit(2); }
  if (!format) { console.error(`${out}: FilmCraft makes ${Object.keys(release.formats).map((e) => `.${e}`).join(', ')}`); process.exit(2); }
  if (!filmcraft || !fs.existsSync(filmcraft)) { console.error(`FilmCraft's CLI: set FILMCRAFT_CLI (or --filmcraft) to filmcraft-cli of release ${release.version}`); process.exit(2); }
  const version = execFileSync(filmcraft, ['--version'], { encoding: 'utf8' }).trim();
  if (!version.endsWith(` ${release.version}`)) { console.error(`${filmcraft} is ${version}; films are made with FilmCraft ${release.version}`); process.exit(2); }
  const timebase = /** @type {number[]} */ (release.timebases).find((t) => t >= fps && Math.abs(t / fps - Math.round(t / fps)) < 1e-9);
  if (!timebase) { console.error(`--fps ${fps}: FilmCraft reads image sequences at ${release.timebases.join(', ')} fps, none a whole multiple of it`); process.exit(2); }
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'filmcraft-')), script = path.join(work, 'film.jsonl');
  const steps = [
    { id: 'prefs.set', params: { key: 'media.indeterminateTimebase', value: String(timebase) } },
    { id: 'file.importImageSequence', params: { path: path.join(frames, 'f00000.png') } },
    { id: 'project.selectAll', params: {} },
    { id: 'file.newSequenceFromClip', params: {} },
    { id: 'sequence.settings', params: { fps, name: id } },
    ...(timebase === fps ? [] : [{ id: 'edit.selectAll', params: {} }, { id: 'clip.speedDuration', params: { speed: (100 * fps) / timebase, interpolation: 'frameSampling' } }]),
    { id: 'file.exportMedia', params: { path: target, format, audio: false, range: 'entire', wait: true } },
  ];
  fs.writeFileSync(script, steps.map((s) => JSON.stringify(s)).join('\n') + '\n');
  fs.rmSync(target, { force: true });
  try {
    // `run` prints a line a step and exits 1 when one fails; the failing step's own words are the error.
    let said = '';
    try { said = execFileSync(filmcraft, ['--data-dir', path.join(work, 'data'), '--compact', 'run', script], { encoding: 'utf8', maxBuffer: 64 << 20 }); }
    catch (e) { said = String(/** @type {any} */ (e).stdout ?? ''); if (!said) throw e; }
    const failed = said.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)).find((r) => !r.ok);
    if (failed) throw new Error(`FilmCraft ${failed.id}: ${failed.error}`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  if (!fs.existsSync(target)) throw new Error(`FilmCraft wrote no ${out}`);
}

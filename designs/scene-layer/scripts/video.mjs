// Film all the authored chapters and choice alternatives of a narrated station or other authored scene.
// CHROME=/path/to/chrome FILMCRAFT_CLI=/path/to/filmcraft-cli node designs/scene-layer/scripts/video.mjs <scene-id> <output.mp4> [--work <dir>]
// Add --narration-in-progress when video-narration.mjs is already generating speech in the same --work folder.
// Needs ffmpeg and ffprobe on PATH. --work retains local speech and capture checkpoints for a retry.
// The player renders native 1440p frames. Only the WebGL canvas enters the encoder. The MP4 and optional SRT are the deliverables.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';
import { start } from './serve.mjs';
import { loadLayer } from './layer.mjs';
import { availableTiming, prepareNarration, sceneData } from './video-narration.mjs';

const fps = 30, width = 2560, height = 1440;

// Runs in the export tab. The normal scene player owns the geometry, poses, timeline, in-world text and camera.
async function recorder({ width, height, fps }) {
  const data = JSON.parse(document.querySelector('[data-sl-data]').textContent);
  const scene = data.scene, settings = data.layer, voice = data.voice;
  const timeline = window.SFXTimeline.make(scene, {
    turnSeconds: settings.motion.turnSeconds, dwell: settings.flow.dwell, arrive: settings.flow.arrive,
    say: settings.say, direction: settings.direction, pacing: settings.pacing, ways: data.ways, types: data.types,
    voice: { gap: voice.gap, rate: voice.rate, seconds: Object.fromEntries(Object.entries(voice.clips).map(([k, c]) => [k, c.seconds])) }
  });
  const style = document.createElement('style');
  style.textContent = '[data-sl-host]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-height:none!important;border:0!important;border-radius:0!important;z-index:2147483640!important}[data-sl-host]>:not(canvas){display:none!important}';
  document.head.append(style);
  await document.fonts.ready;
  const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await nextPaint();
  const figure = document.querySelector('[data-sl-figure]');
  const canvas = figure.querySelector('canvas');
  const gl = canvas.getContext('webgl');
  if (!gl || canvas.width !== width || canvas.height !== height) throw new Error('Full-resolution WebGL canvas unavailable.');

  // Change the branch at the editorial cut. Keep the most recent alternative for later chapters.
  const choices = (scene.choices || []).map(c => ({ ...c, options: [...c.options].sort((a, b) => a.from - b.from) }));
  let oldKey, active;
  const config = { codec: 'avc1.640033', width, height, framerate: fps, bitrate: 28000000,
    latencyMode: 'realtime', avc: { format: 'annexb' } };
  if (!(await VideoEncoder.isConfigSupported(config)).supported) throw new Error('A 1440p H.264 WebCodecs encoder is required.');

  // Each segment begins with a keyframe and is closed before it is checkpointed. CDP transfers encoded bytes only.
  window.captureSceneSegment = async (start, end, spans) => {
    let error, count = 0, last = -1;
    const buffers = [];
    const encoder = new VideoEncoder({
      output: chunk => {
        if (chunk.timestamp <= last) { error = new Error('Encoder returned non-monotonic frames.'); return; }
        last = chunk.timestamp;
        const bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes); buffers.push(bytes); count++;
      },
      error: e => { error = e; }
    });
    encoder.configure(config);
    try {
      for (let i = start; i < end; i++) {
        const time = i / fps, s = spans.find(s => time < s.end) || spans.at(-1);
        const a = s.from + (s.to - s.from) * Math.min(1, (time - s.start) / (s.end - s.start));
        const chosen = Object.fromEntries(choices.map(c => [c.id, (c.options.findLast(o => o.from <= a) ?? c.options[0]).id]));
        const key = JSON.stringify(chosen), changed = key !== oldKey;
        if (changed) { active = timeline.path(chosen); oldKey = key; }
        figure.dispatchEvent(new CustomEvent('sl-show', { detail: {
          at: active.played(a), ...(changed ? { choose: chosen } : {}), captions: false, play: false
        } }));
        await nextPaint();
        if (gl.isContextLost()) throw new Error('WebGL context lost during capture.');
        if (error) throw error;
        const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1000000 / fps), duration: Math.round(1000000 / fps) });
        try { encoder.encode(frame, { keyFrame: i === start || i % (fps * 2) === 0 }); }
        finally { frame.close(); }
        if (encoder.encodeQueueSize > 5) await encoder.flush();
      }
      await encoder.flush();
      if (error) throw error;
      if (count !== end - start) throw new Error('Encoder did not return every rendered frame.');
      const bytes = new Uint8Array(buffers.reduce((sum, b) => sum + b.length, 0));
      let offset = 0;
      for (const b of buffers) { bytes.set(b, offset); offset += b.length; }
      let binary = '';
      for (let p = 0; p < bytes.length; p += 16384) binary += String.fromCharCode(...bytes.subarray(p, p + 16384));
      return btoa(binary);
    } finally { encoder.close(); }
  };
  return JSON.stringify(data);
}

// The picture is a closed H.264 stream containing exactly the scheduled frames. Packaging never re-encodes it.
export function writeMovie({ out, elementary, narration, scene, work }) {
  const frames = Math.ceil(narration.seconds * fps);
  const stamp = a => {
    const s = narration.spans.find(s => a < s.to) ?? narration.spans.at(-1);
    return Math.round(1000 * (s.start + (a - s.from) / (s.to - s.from) * (s.end - s.start)));
  };
  const escapeTag = text => text.replace(/([\\=;#\n])/g, '\\$1');
  const chapters = scene.chapters ?? [];
  const library = loadLayer();
  const modelIds = new Set(scene.objects.flatMap(id => {
    const type = library.catalog[id];
    return [...type.parts, ...type.rig.joints.flatMap(j => j.parts)].filter(p => p.solid).map(p => p.solid);
  }));
  const credits = [...modelIds].map(id => library.layer.solid?.imports?.assets[id]).filter(Boolean)
    .map(asset => asset.credit + ' ' + asset.source);
  const description = [scene.source?.description ?? scene.about ?? scene.title, ...credits].join('\n');
  const meta = [';FFMETADATA1', 'title=' + escapeTag(scene.title), 'comment=' + escapeTag(description), ...chapters.flatMap((c, i) =>
    ['[CHAPTER]', 'TIMEBASE=1/1000', 'START=' + stamp(c.start), 'END=' + stamp(chapters[i + 1]?.start ?? scene.time.seconds), 'title=' + escapeTag(c.title)])];
  const tags = path.join(work, 'chapters.ffmeta');
  fs.writeFileSync(tags, meta.join('\n') + '\n');
  const movie = out.slice(0, -4) + '.partial.mp4';
  const inputs = ['-r', String(fps), '-f', 'h264', '-i', elementary];
  if (narration.audio) inputs.push('-i', narration.audio);
  const metadataInput = narration.audio ? '2' : '1';
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-f', 'ffmetadata', '-i', tags,
    '-map', '0:v:0', ...(narration.audio ? ['-map', '1:a:0', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-metadata:s:a:0', 'language=eng'] : []),
    '-map_metadata', metadataInput, '-map_chapters', metadataInput, '-c:v', 'copy', '-tag:v', 'avc1',
    '-bsf:v', 'h264_metadata=sample_aspect_ratio=1/1:video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', movie]);
  const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-of', 'json', movie], { encoding: 'utf8' }));
  const v = info.streams.find(s => s.codec_type === 'video');
  if (v?.width !== width || v.height !== height || Number(v.nb_read_packets) !== frames || v.color_space !== 'bt709' || v.r_frame_rate !== fps + '/1') throw new Error('Final video dimensions or frame count differ from capture.');
  if (narration.audio && !info.streams.some(s => s.codec_name === 'aac' && s.sample_rate === '48000')) throw new Error('Final narration track is missing.');
  if (narration.subtitles) fs.writeFileSync(out.slice(0, -4) + '.en.srt', narration.subtitles);
  fs.renameSync(movie, out);
}

async function film() {
  const [id, outArg, ...args] = process.argv.slice(2);
  // A separate narration run may already be filling --work. Start filming its ready cues while the later lines are spoken.
  const pending = args.indexOf('--narration-in-progress');
  if (pending >= 0) args.splice(pending, 1);
  if ((pending >= 0 && !args.includes('--work')) || !id || !outArg || path.extname(outArg).toLowerCase() !== '.mp4' ||
      (args.length && !(args.length === 2 && args[0] === '--work'))) {
    throw new Error('Usage: video.mjs <scene-id> <out.mp4> [--work <dir>]');
  }
  const out = path.resolve(outArg);
  const srt = out.slice(0, -4) + '.en.srt';
  if (fs.existsSync(out) || fs.existsSync(srt)) throw new Error('Choose a fresh output name.');
  const work = args.length ? path.resolve(args[1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'scene-film-'));
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const scene = sceneData(id);
  if (scene.model || scene.effects) throw new Error('This export supports authored scenes with a narration track.');
  let narration = pending < 0 ? prepareNarration(scene, work) : null;
  let frames;
  const server = await start(0);

  const browser = await launch({ webgl: true, args: process.platform === 'darwin' ? ['--use-angle=metal', '--disable-renderer-backgrounding'] : [] });
  const segments = [];
  try {
    const page = await browser.page({ width, height, reducedMotion: true });
    await page.goto(server.url + 'scenes/' + encodeURIComponent(id) + '?t=0');
    if (!await page.until("Boolean(document.querySelector('[data-sl-ready]'))", 120000)) throw new Error('Scene did not become ready: ' + page.errors.join('\n'));
    const source = await page.evaluate('(' + recorder.toString() + ')(' + JSON.stringify({ width, height, fps }) + ')');
    const fingerprint = createHash('sha256').update(source).update(recorder.toString());
    const players = await page.evaluate("Array.from(document.scripts, s => s.src).filter(Boolean)");
    for (const url of players) {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not fingerprint ' + url);
      fingerprint.update(Buffer.from(await response.arrayBuffer()));
    }
    const key = fingerprint.digest('hex');
    const dir = path.join(work, key);
    fs.mkdirSync(dir, { recursive: true });
    // A small checkpoint also bounds peak encoder and DevTools transfer memory at full resolution.
    const perSegment = fps * 2;
    for (let first = 0; ; first += perSegment) {
      let timing = narration ?? availableTiming(scene, work);
      const deadline = Date.now() + 15 * 60 * 1000;
      while (!narration && !timing.complete && (first + perSegment) / fps > timing.seconds) {
        if (Date.now() >= deadline) throw new Error('No speech progress in --work. Resume after preparing narration.');
        await new Promise(resolve => setTimeout(resolve, 1000));
        timing = availableTiming(scene, work);
      }
      if (!narration && timing.complete) narration = prepareNarration(scene, work);
      frames = Math.ceil(timing.seconds * fps);
      if (first >= frames) break;
      const end = Math.min(first + perSegment, frames);
      const spans = timing.spans.filter(s => s.end > first / fps && s.start <= (end - 1) / fps);
      const signature = createHash('sha256').update(JSON.stringify(spans)).digest('hex').slice(0, 16);
      const file = path.join(dir, String(first).padStart(7, '0') + '-' + signature + '-' + end + '.h264');
      if (!fs.existsSync(file)) {
        const base64 = await page.evaluate('window.captureSceneSegment(' + first + ',' + end + ',' + JSON.stringify(spans) + ')');
        if (page.errors.length) throw new Error(page.errors.join('\n'));
        fs.writeFileSync(file + '.partial', Buffer.from(base64, 'base64'));
        fs.renameSync(file + '.partial', file);
      }
      segments.push(file);
      if (end % (fps * 10) === 0 || end === frames) console.log('Rendered ' + (end / fps).toFixed(1) + ' s' + (narration ? ' of ' + (frames / fps).toFixed(1) + ' s' : ''));
    }
    await page.close();
  } finally {
    await browser.close();
    await server.close();
  }

  const elementary = path.join(work, 'picture.h264');
  const fd = fs.openSync(elementary, 'w');
  try { for (const file of segments) fs.writeFileSync(fd, fs.readFileSync(file)); } finally { fs.closeSync(fd); }
  writeMovie({ out, elementary, narration, scene, work });
  if (!args.length) fs.rmSync(work, { recursive: true, force: true });
  console.log(out + ' (' + width + ' × ' + height + ', ' + frames + ' frames, ' + fps + ' fps)');
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await film();

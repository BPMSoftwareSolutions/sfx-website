// Build a scene film's narration from its authored lines. Called by video.mjs.
// To prepare and audition speech before filming: FILMCRAFT_CLI=... node designs/scene-layer/scripts/video-narration.mjs <scene-id> <work-dir>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, DESIGN, clipFile } from './layer.mjs';

const film = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/business-world/data/film.json'), 'utf8'));
const command = (bin, args, options = {}) => execFileSync(bin, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options });
const secondsOf = (file) => Number(command('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).trim());

// FilmCraft writes RIFF WAV. A second process may be filming while these files are still arriving.
function readyClip(file) {
  if (!fs.existsSync(file)) return false;
  const fd = fs.openSync(file, 'r'), header = Buffer.alloc(12);
  try {
    return fs.readSync(fd, header, 0, 12, 0) === 12 && header.toString('ascii', 0, 4) === 'RIFF' &&
      header.toString('ascii', 8, 12) === 'WAVE' && header.readUInt32LE(4) + 8 === fs.fstatSync(fd).size;
  } finally { fs.closeSync(fd); }
}

export function sceneData(id) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error('Expected a scene id.');
  return JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/scenes', id + '.json'), 'utf8'));
}

function timeCode(seconds) {
  const ms = Math.round(seconds * 1000);
  return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map(n => String(n).padStart(2, '0')).join(':') + ',' + String(ms % 1000).padStart(3, '0');
}

// A sentence gets its own subtitle when the recording has a corresponding sentence pause.
function subtitlesFor(cues) {
  const blocks = [];
  for (const cue of cues) {
    const sentences = cue.text.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(s => s.trim()).filter(Boolean) ?? [cue.text];
    let pieces = [cue.text], stops = [0, cue.seconds];
    if (sentences.length > 1) {
      const analysis = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', cue.file, '-af', 'silencedetect=n=-36dB:d=0.48', '-f', 'null', '-'], { encoding: 'utf8' });
      if (analysis.status !== 0) throw new Error('Could not measure subtitle pauses for ' + cue.file);
      const quiet = [...analysis.stderr.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)]
        .map(m => ({ end: Number(m[1]), length: Number(m[2]) }))
        .filter(p => p.end - p.length > 0.1 && p.end < cue.seconds - 0.1);
      if (quiet.length === sentences.length - 1) {
        pieces = sentences;
        stops = [0, ...quiet.map(p => p.end - p.length / 2), cue.seconds];
      }
    }
    pieces.forEach((text, i) => {
      const words = text.split(/\s+/);
      let line = '', lines = [];
      for (const word of words) {
        if (line && line.length + 1 + word.length > 46) { lines.push(line); line = ''; }
        line += (line ? ' ' : '') + word;
      }
      lines.push(line);
      blocks.push((blocks.length + 1) + '\n' + timeCode(cue.at + stops[i]) + ' --> ' + timeCode(cue.at + stops[i + 1]) + '\n' + lines.join('\n') + '\n');
    });
  }
  return blocks.join('\n');
}

function cueList(scene, dir) {
  const tracks = scene.tracks.filter(t => t.say).sort((a, b) => a.start - b.start);
  const voices = new Map((scene.voices ?? []).map(v => [v.id, v]));
  const speaker = new Map(scene.things.map(t => [t.id, t.voice]));
  return tracks.map(t => {
    const v = voices.get(t.voice ?? speaker.get(t.who)) ?? film.voices.narrator;
    const pitch = v.pitch ?? 'default', pace = v.pace ?? 1;
    const file = path.join(dir, clipFile(t.say, v.natural, pitch, pace));
    return { text: t.say, start: t.start, file, voice: v.natural, pitch, pace };
  });
}

const durations = new Map();
export function availableTiming(scene, dir) {
  const cues = cueList(scene, dir);
  // Stretch only the shot interval that needs more time for a line. A voice is never cut or sped up.
  const spans = [];
  let position = 0;
  function append(from, to, duration) {
    if (to <= from) return;
    spans.push({ from, to, start: position, end: position + duration });
    position += duration;
  }
  append(0, cues[0]?.start ?? scene.time.seconds, cues[0]?.start ?? scene.time.seconds);
  for (const [i, c] of cues.entries()) {
    const next = cues[i + 1]?.start ?? scene.time.seconds;
    c.at = position;
    if (!readyClip(c.file)) return { spans, seconds: position, complete: false };
    if (!durations.has(c.file)) durations.set(c.file, secondsOf(c.file));
    c.seconds = durations.get(c.file);
    if (!(next > c.start && c.seconds > 0)) throw new Error('Narration requires distinct cues with positive lengths.');
    append(c.start, next, Math.max(next - c.start, c.seconds + film.dialogue.gapSeconds));
  }
  return { spans, seconds: position, complete: true, cues };
}

export function prepareNarration(scene, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const cues = cueList(scene, dir);
  const fresh = [...new Map(cues.map(c => [c.file, c])).values()].filter(c => !readyClip(c.file));
  if (fresh.length) {
    const cli = process.env.FILMCRAFT_CLI;
    if (!cli) throw new Error('Set FILMCRAFT_CLI to render the narration.');
    const jobs = fresh.map(c => JSON.stringify({ id: 'tts.preview', params: { text: c.text, path: c.file, voice: c.voice, pitch: c.pitch, pace: c.pace } }));
    console.log('Speaking ' + fresh.length + ' distinct lines in FilmCraft.');
    const out = command(cli, ['run', '-'], { input: jobs.join('\n') + '\n' });
    const answers = new Map(out.trim().split('\n').filter(l => l.trim().startsWith('{')).map(l => JSON.parse(l)).map(a => [a.line, a]));
    for (const [i, cue] of fresh.entries()) {
      const answer = answers.get(i + 1);
      if (!answer?.ok || answer.result?.voice !== cue.voice || !fs.existsSync(cue.file)) throw new Error('FilmCraft did not produce: ' + cue.text);
    }
  }
  const mix = availableTiming(scene, dir);
  if (!mix.complete) throw new Error('Missing speech after preparing the score.');
  const { spans, seconds: position } = mix;
  const subtitles = subtitlesFor(mix.cues);
  let audio = null;
  if (cues.length) {
    audio = path.join(dir, 'narration.wav');
    const temporary = path.join(dir, 'mix-' + process.pid + '.wav');
    const filters = mix.cues.map((c, i) => '[' + i + ':a]aresample=48000,adelay=' + Math.round(c.at * 1000) + ':all=1[a' + i + ']');
    filters.push(cues.map((_, i) => '[a' + i + ']').join('') + 'amix=inputs=' + cues.length + ':normalize=0,loudnorm=I=' + film.export.loudnessLufs + ':TP=-1.5:LRA=7,apad,atrim=duration=' + position + ',aresample=48000[audio]');
    command('ffmpeg', ['-loglevel', 'error', '-y', ...cues.flatMap(c => ['-i', c.file]), '-filter_complex', filters.join(';'), '-map', '[audio]', '-c:a', 'pcm_s24le', temporary]);
    fs.renameSync(temporary, audio);
  }
  return { spans, seconds: position, audio, subtitles };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [id, dir] = process.argv.slice(2);
  const mix = prepareNarration(sceneData(id), path.resolve(dir));
  console.log('Narration timeline: ' + mix.seconds.toFixed(3) + ' seconds.');
}

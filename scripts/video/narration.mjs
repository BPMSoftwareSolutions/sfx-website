// Speech, timing, audio mix and SRT generation used by the production worker.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cliOf, loadSuite } from '../../designs/craft-suite/scripts/suite.mjs';
import { ROOT, DESIGN, clipFile, loadLayer, timeOf, soundBytes } from '../../designs/scene-layer/scripts/layer.mjs';

import { settings } from './plan.mjs';
import { said } from './speech.mjs';
import { soundBytes as cueBytes } from '../../designs/scene-cues/scripts/pages.mjs';
import { writeEffectStem } from '../../designs/scene-layer/scripts/effect-audio.mjs';

const film = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/learning-world-film.json'), 'utf8'));
const command = (bin, args, options = {}) =>
  execFileSync(bin, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options });
const secondsOf = (file) =>
  Number(command('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).trim());

// FilmCraft writes RIFF WAV. A second process may be filming while these files are still arriving.
function readyClip(file) {
  if (!fs.existsSync(file)) return false;
  const fd = fs.openSync(file, 'r'),
    header = Buffer.alloc(12);
  try {
    return (
      fs.readSync(fd, header, 0, 12, 0) === 12 &&
      header.toString('ascii', 0, 4) === 'RIFF' &&
      header.toString('ascii', 8, 12) === 'WAVE' &&
      header.readUInt32LE(4) + 8 === fs.fstatSync(fd).size
    );
  } finally {
    fs.closeSync(fd);
  }
}

export function sceneData(id) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error('Expected a scene id.');
  return JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/scenes', id + '.json'), 'utf8'));
}

function timeCode(seconds) {
  const ms = Math.round(seconds * 1000);
  return (
    [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':') +
    ',' +
    String(ms % 1000).padStart(3, '0')
  );
}

// A sentence gets its own subtitle when the recording has a corresponding sentence pause.
function subtitlesFor(cues) {
  const blocks = [];
  for (const cue of cues) {
    const sentences = cue.text
      .match(/[^.!?]+(?:[.!?]+|$)/g)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? [cue.text];
    let pieces = [cue.text],
      stops = [0, cue.seconds];
    if (sentences.length > 1) {
      const analysis = spawnSync(
        'ffmpeg',
        [
          '-hide_banner',
          '-nostats',
          '-i',
          cue.file,
          '-af',
          'silencedetect=n=' + settings.captions.silenceDb + 'dB:d=' + settings.captions.pauseSeconds,
          '-f',
          'null',
          '-'
        ],
        { encoding: 'utf8' }
      );
      if (analysis.status !== 0) throw new Error('Could not measure subtitle pauses for ' + cue.file);
      const quiet = [...analysis.stderr.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)]
        .map((m) => ({ end: Number(m[1]), length: Number(m[2]) }))
        .filter((p) => p.end - p.length > 0.1 && p.end < cue.seconds - 0.1);
      if (quiet.length === sentences.length - 1) {
        pieces = sentences;
        stops = [0, ...quiet.map((p) => p.end - p.length / 2), cue.seconds];
      }
    }
    pieces.forEach((text, i) => {
      const words = text.split(/\s+/);
      let line = '',
        lines = [];
      for (const word of words) {
        if (line && line.length + 1 + word.length > settings.captions.lineWidth) {
          lines.push(line);
          line = '';
        }
        line += (line ? ' ' : '') + word;
      }
      lines.push(line);
      blocks.push(
        blocks.length +
          1 +
          '\n' +
          timeCode(cue.at + stops[i]) +
          ' --> ' +
          timeCode(cue.at + stops[i + 1]) +
          '\n' +
          lines.join('\n') +
          '\n'
      );
    });
  }
  return blocks.join('\n');
}

// An edition can run successive alternatives or select a single branch. Read lines from the same selected footage as the picture.
function sceneLines(scene, options) {
  if (!scene.tracks.some(t => t.say && t.on)) return scene.tracks.filter(t => t.say);
  const clock = timeOf(options.layer ?? loadLayer(), scene);
  const edges = [...new Set([0, ...clock.choices.flatMap(c => c.options.flatMap(o => [o.from, o.to])), scene.time.seconds])].sort((a, b) => a - b);
  return edges.slice(0, -1).flatMap((from, i) => {
    const path = clock.path(clock.editorialChoices(from, options.choices ?? {}));
    return path.narration.filter(line => from <= line.start && line.start < edges[i + 1]);
  });
}

function cueList(scene, dir, options) {
  if (options.narration?.mode === 'silent') return [];
  const lines = options.narration?.lines ?? sceneLines(scene, options);
  const tracks = lines
    .filter((t) => !options.ranges || options.ranges.some((r) => t.start >= r.from && t.start < r.to))
    .sort((a, b) => a.start - b.start);
  const voices = new Map((scene.voices ?? []).map((v) => [v.id, v]));
  const speaker = new Map(scene.things.map((t) => [t.id, t.voice]));
  return tracks.map((t) => {
    const v = voices.get(t.voice ?? speaker.get(t.who)) ?? film.voices.narrator;
    const voice = options.narration?.voice ?? v.natural,
      pitch = options.narration?.pitch ?? v.pitch ?? 'default',
      pace = options.narration?.pace ?? v.pace ?? 1;
    // The voice is given the line as it is said (an acronym letter by letter); the caption keeps it as written.
    const spoken = said(t.say);
    const file = path.join(dir, clipFile(spoken, voice, pitch, pace));
    return { text: t.say, spoken, start: t.start, file, voice, pitch, pace };
  });
}

export function availableTiming(scene, dir, options = {}) {
  const cues = cueList(scene, dir, options);
  // Stretch only the shot interval that needs more time for a line. A voice is never cut or sped up.
  const spans = [];
  let position = 0;
  function append(from, to, duration) {
    if (to <= from) return;
    spans.push({ from, to, start: position, end: position + duration });
    position += duration;
  }
  for (const range of options.ranges ?? [{ from: 0, to: scene.time.seconds }]) {
    const selected = cues.filter((c) => c.start >= range.from && c.start < range.to);
    const first = selected[0]?.start ?? range.to;
    append(range.from, first, first - range.from);
    for (const [i, c] of selected.entries()) {
      const next = selected[i + 1]?.start ?? range.to;
      c.at = position;
      if (!readyClip(c.file)) return { spans, seconds: position, complete: false };
      c.seconds = secondsOf(c.file);
      if (!(next > c.start && c.seconds > 0)) throw new Error('Narration requires distinct cues with positive lengths.');
      append(c.start, next, Math.max(next - c.start, c.seconds + film.dialogue.gapSeconds));
    }
  }
  return { spans, seconds: position, complete: true, cues };
}

export function prepareNarration(scene, dir, options = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const cues = cueList(scene, dir, options);
  const fresh = [...new Map(cues.map((c) => [c.file, c])).values()].filter((c) => !readyClip(c.file));
  if (fresh.length) {
    const cli = cliOf(loadSuite(), 'filmcraft');
    const batch = fs.mkdtempSync(path.join(dir, 'recording-'));
    try {
      const jobs = fresh.map((c) =>
        JSON.stringify({
          id: 'tts.preview',
          params: {
            text: c.spoken,
            path: path.join(batch, path.basename(c.file)),
            voice: c.voice,
            pitch: c.pitch,
            pace: c.pace
          }
        })
      );
      console.error('Speaking ' + fresh.length + ' distinct lines in FilmCraft.');
      const out = command(cli, ['run', '-'], { input: jobs.join('\n') + '\n' });
      const answers = new Map(
        out
          .trim()
          .split('\n')
          .filter((l) => l.trim().startsWith('{'))
          .map((l) => JSON.parse(l))
          .map((a) => [a.line, a])
      );
      for (const [i, cue] of fresh.entries()) {
        const answer = answers.get(i + 1);
        const recorded = path.join(batch, path.basename(cue.file));
        if (!answer?.ok || answer.result?.voice !== cue.voice || !readyClip(recorded))
          throw new Error('FilmCraft did not produce: ' + cue.text);
        fs.renameSync(recorded, cue.file);
      }
    } finally {
      fs.rmSync(batch, { recursive: true, force: true });
    }
  }
  const mix = availableTiming(scene, dir, options);
  if (!mix.complete) throw new Error('Missing speech after preparing the score.');
  const { spans, seconds: position } = mix;
  const subtitles = options.captions === 'none' ? '' : subtitlesFor(mix.cues);
  let audio = null;
  if (cues.length) {
    audio = path.join(options.work ?? dir, 'narration.wav');
    const temporary = path.join(options.work ?? dir, 'mix-' + randomUUID() + '.wav');
    // Append one voice at a time. Thousands of cues use one open recording and one program track.
    const rate = film.sequence.sampleRate,
      bytesPerSample = 4;
    const pcm = temporary + '.pcm';
    const fd = fs.openSync(pcm, 'wx'),
      silence = Buffer.alloc(rate * bytesPerSample);
    try {
      for (const cue of mix.cues) {
        let gap = Math.round(cue.at * rate) * bytesPerSample - fs.fstatSync(fd).size;
        if (gap < 0) throw new Error('Voice cues overlap at ' + cue.at);
        while (gap > 0) gap -= fs.writeSync(fd, silence, 0, Math.min(gap, silence.length));
        execFileSync('ffmpeg', ['-v', 'error', '-i', cue.file, '-ar', String(rate), '-ac', '1', '-f', 's32le', 'pipe:1'], {
          stdio: ['ignore', fd, 'pipe']
        });
      }
    } finally {
      fs.closeSync(fd);
    }
    try {
      // The voice is compressed, measured, then lifted by one gain for the whole track, its true peak within the policy's.
      const d = settings.audio.dynamics;
      const squeeze =
        'acompressor=threshold=' + (10 ** (d.thresholdDb / 20)).toFixed(4) + ':ratio=' + d.ratio + ':attack=' + d.attackMs + ':release=' + d.releaseMs;
      const target = 'I=' + film.export.loudnessLufs + ':TP=' + settings.audio.peakDb + ':LRA=' + settings.audio.rangeLu;
      const raw = ['-f', 's32le', '-ar', String(rate), '-ac', '1', '-i', pcm];
      const probe = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...raw, '-af', squeeze + ',loudnorm=' + target + ':print_format=json', '-f', 'null', '-'], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024
      });
      const m = JSON.parse(/\{[^{}]*"input_i"[^{}]*\}/.exec(probe.stderr)?.[0] ?? 'null');
      if (probe.status !== 0 || !m) throw new Error('Could not measure the narration loudness.');
      const normalize =
        squeeze +
        ',loudnorm=' + target +
        ':measured_I=' + m.input_i + ':measured_TP=' + m.input_tp + ':measured_LRA=' + m.input_lra +
        ':measured_thresh=' + m.input_thresh + ':offset=' + m.target_offset + ':linear=true';
      command('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-f',
        's32le',
        '-ar',
        String(rate),
        '-ac',
        '1',
        '-i',
        pcm,
        '-af',
        normalize + ',apad,atrim=duration=' + position,
        '-ar',
        String(rate),
        '-c:a',
        'pcm_s24le',
        temporary
      ]);
    } finally {
      fs.rmSync(pcm, { force: true });
    }
    fs.renameSync(temporary, audio);
  }
  return { spans, seconds: position, audio, subtitles, cues: mix.cues };
}

// Mix the retained scene recordings under the narration after its final spans are known.
// A silent narration edition may still carry the sounds of its world.
export function mixSceneEffects(plan, mix, work) {
  if (!plan.cuePlan && !plan.scene.effects?.length) return mix;
  const rate = film.sequence.sampleRate;
  const stem = path.join(work, 'effects.f32');
  const program = path.join(work, 'program.wav');
  const { cuePlan, layer, scene } = plan;
  const cueAudio = cuePlan && {
    clock: base => globalThis.SFXCues.wrap(base, scene, { types: layer.catalog }, cuePlan),
    firings: path => globalThis.SFXCues.firings(path, scene, layer.catalog, cuePlan),
    bytes: (id, clip) => layer.sound[id] ? soundBytes(layer.sound[id]) : cueBytes(path.basename(clip.file, '.wav'))
  };
  writeEffectStem(stem, { ...plan, cueAudio }, mix, rate);
  const inputs = ['-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', stem];
  if (mix.audio) inputs.push('-i', mix.audio);
  const filters = mix.audio ? ['amix=inputs=2:normalize=0:duration=first'] : [];
  const peak = 10 ** (settings.audio.peakDb / 20);
  filters.push('alimiter=limit=' + peak + ':level=false:latency=true');
  command('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(','), '-ar', String(rate), '-c:a', 'pcm_s24le', program]);
  return { ...mix, audio: program };
}

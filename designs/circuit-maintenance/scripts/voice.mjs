// @ts-check
/**
 * A scene's narration: every step's line spoken by the narrator the repository's films use (data/voice.json names the film settings, read
 * where they are kept), one WAV for each distinct line, kept in the folder named (throwaway, never the design's) under a name made of its words,
 * voice and pace, so a line is spoken once. The speaking is scripts/speak.py (Kokoro, through uv). scripts/record.mjs --voice paces each step
 * to its line and lays the lines under the picture. A line is spoken only once it reads as speech (scripts/speech.mjs, the production policy's speech rules): a
 * scene with a finding is refused, with its findings.
 *
 *   node designs/circuit-maintenance/scripts/voice.mjs <dir> [--only compose,…]   speak each step's line not spoken yet; print each line's seconds
 *   node designs/circuit-maintenance/scripts/voice.mjs <dir> --only compose --reel <file.wav> [--steps 1-9]   and lay those lines end to end,
 *     spaced as the recording spaces them, into one file to listen to
 *   import { voiced } from './voice.mjs';   const lines = voiced('compose', dir);   // [{ id, say, spoken, file, seconds }], one per step, in order
 *   import { narration } from './voice.mjs'; // what the narration uses: { voice, pace, gap, rate, lufs, peak, range, dynamics, lead }
 *   import { mastered } from './voice.mjs';  mastered(rawWav, outWav)   // the track at the film's loudness: { lufs, peak, range } after
 */
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, readJson } from './bundle.mjs';
import { findingsOf, said, stepsOf } from './speech.mjs';

const V = readJson('data/voice.json');
const film = JSON.parse(fs.readFileSync(path.join(ROOT, V.film), 'utf8'));
const who = film.voices[V.narrator];
const policy = JSON.parse(fs.readFileSync(path.join(ROOT, V.policy), 'utf8'));

/** The film settings and production policy the narration uses, its voice's dynamics among them. */
export const narration = { voice: V.voices[who.natural], pace: who.pace ?? 1, gap: film.dialogue.gapSeconds, rate: film.sequence.sampleRate, lufs: film.export.loudnessLufs, peak: policy.audio.peakDb, range: policy.audio.rangeLu, dynamics: policy.audio.dynamics, lead: V.lead };
if (!narration.voice) throw new Error(`data/voice.json: no Kokoro voice for ${who.natural}`);

/** A WAV's length in seconds. @param {string} file */
const secondsOf = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());

/**
 * A scene's lines, each spoken once into dir. @param {string} id @param {string} dir
 * @returns {{ id: string, say: string, spoken: string, file: string, seconds: number }[]}
 */
export function voiced(id, dir) {
  const found = findingsOf(id);
  if (found.length) throw new Error(`${id}: its narration does not read as speech yet (the production policy's speech rules)\n  ${found.join('\n  ')}`);
  fs.mkdirSync(dir, { recursive: true });
  const lines = stepsOf(id).map((/** @type {any} */ b) => {
    const spoken = said(b.say);
    const name = createHash('sha256').update(JSON.stringify([spoken, narration.voice, narration.pace])).digest('hex').slice(0, 24);
    return { id: b.id, say: b.say, spoken, file: path.join(dir, `${name}.wav`) };
  });
  const fresh = [...new Map(lines.filter((l) => !fs.existsSync(l.file)).map((l) => [l.file, l])).values()];
  if (fresh.length) {
    console.error(`Speaking ${fresh.length} lines of ${id} as ${narration.voice}.`);
    const jobs = fresh.map((l) => JSON.stringify({ text: l.spoken, path: l.file, voice: narration.voice, speed: narration.pace })).join('\n');
    const out = execFileSync('uv', ['run', '--quiet', path.join(DESIGN, 'scripts/speak.py')], { input: `${jobs}\n`, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['pipe', 'pipe', 'inherit'] });
    const failed = out.trim().split('\n').filter((s) => s.startsWith('{')).map((s) => JSON.parse(s)).filter((a) => a.error);
    if (failed.length) throw new Error(`speak.py could not speak: ${failed.map((a) => `${a.path}: ${a.error}`).join('; ')}`);
  }
  return lines.map((l) => {
    if (!fs.existsSync(l.file)) throw new Error(`no speech for ${id} ${l.id}`);
    return { ...l, seconds: secondsOf(l.file) };
  });
}

/**
 * A narration track brought to the film's loudness: the voice compressed (data/voice.json dynamics), measured, then lifted by one gain for the
 * whole track, its peaks within the production policy's. Returns what the track measures after.
 * @param {string} raw a WAV of the lines in place @param {string} out the WAV written
 * @returns {{ lufs: number, peak: number, range: number }}
 */
export function mastered(raw, out) {
  const d = narration.dynamics;
  const squeeze = `acompressor=threshold=${(10 ** (d.thresholdDb / 20)).toFixed(4)}:ratio=${d.ratio}:attack=${d.attackMs}:release=${d.releaseMs}`;
  const target = `I=${narration.lufs}:TP=${narration.peak}:LRA=${narration.range}`;
  const json = (/** @type {string[]} */ args) => JSON.parse(/\{[^{}]*"input_i"[^{}]*\}/.exec(spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).stderr)?.[0] ?? '{}');
  const m = json(['-i', raw, '-af', `${squeeze},loudnorm=${target}:print_format=json`, '-f', 'null', '-']);
  if (m.input_i === undefined) throw new Error(`could not measure ${raw}`);
  const a = json(['-y', '-i', raw, '-af', `${squeeze},loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true:print_format=json,aresample=${narration.rate}`, '-c:a', 'pcm_s24le', out]);
  return { lufs: Number(a.output_i), peak: Number(a.output_tp), range: Number(a.output_lra) };
}

/**
 * Lines end to end, each after the lead and before the gap a recording holds its step for, at the film's loudness, into one WAV.
 * @param {{ file: string }[]} lines @param {string} file
 */
function reelOf(lines, file) {
  const pad = (/** @type {number} */ s) => ['-f', 'lavfi', '-t', s.toFixed(3), '-i', `anullsrc=r=${narration.rate}:cl=mono`];
  const inputs = lines.flatMap((l) => [...pad(narration.lead), '-i', l.file, ...pad(narration.gap)]);
  const n = lines.length * 3;
  const each = Array.from({ length: n }, (_, i) => `[${i}:a]aresample=${narration.rate},aformat=channel_layouts=mono[a${i}]`).join(';');
  const all = Array.from({ length: n }, (_, i) => `[a${i}]`).join('');
  const raw = `${file}.raw.wav`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${each};${all}concat=n=${n}:v=0:a=1[out]`, '-map', '[out]', '-c:a', 'pcm_s24le', raw]);
  try { return mastered(raw, file); } finally { fs.rmSync(raw, { force: true }); }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const option = (/** @type {string} */ name) => { const at = args.indexOf(name); return at >= 0 ? args.splice(at, 2)[1] : undefined; };
  const only = option('--only')?.split(',') ?? readJson('data/story.json').scenes;
  const reel = option('--reel');
  const [from, to] = (option('--steps') ?? '1-9999').split('-').map(Number);
  const dir = args[0];
  if (!dir || (reel && only.length !== 1)) {
    console.error('usage: node designs/circuit-maintenance/scripts/voice.mjs <dir> [--only compose,…] [--reel <file.wav> --only <scene> [--steps 1-9]]');
    process.exit(2);
  }
  for (const id of only) {
    const lines = voiced(id, path.resolve(dir));
    console.log(`${id}: ${lines.length} lines, ${lines.reduce((a, l) => a + l.seconds, 0).toFixed(1)} s spoken`);
    for (const l of lines) console.log(`  ${l.seconds.toFixed(1).padStart(5)} s  ${l.id}`);
    if (reel) {
      const picked = lines.slice(from - 1, to);
      const after = reelOf(picked, path.resolve(reel));
      console.log(`${reel}: steps ${from} to ${from + picked.length - 1}, end to end, ${after.lufs} LUFS, peak ${after.peak} dBTP, range ${after.range} LU`);
    }
  }
}

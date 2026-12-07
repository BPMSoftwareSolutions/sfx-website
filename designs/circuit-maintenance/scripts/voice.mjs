// @ts-check
/**
 * A scene's narration: every step's caption spoken by the narrator the repository's films use (data/voice.json names the film settings, read
 * where they are kept), one WAV for each distinct line, kept in the folder named (throwaway, never the design's) under a name made of its words,
 * voice and pace, so a line is spoken once. The speaking is scripts/speak.py (Kokoro, through uv). scripts/record.mjs --voice paces each step
 * to its line and lays the lines under the picture.
 *
 *   node designs/circuit-maintenance/scripts/voice.mjs <dir> [--only compose,…]   speak each step's line not spoken yet; print each line's seconds
 *   import { voiced } from './voice.mjs';   const lines = voiced('compose', dir);   // [{ id, say, spoken, file, seconds }], one per step, in order
 *   import { narration } from './voice.mjs'; // the film settings the narration uses: { voice, pace, gap, rate, lufs, lead }
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, readJson } from './bundle.mjs';

const V = readJson('data/voice.json');
const film = JSON.parse(fs.readFileSync(path.join(ROOT, V.film), 'utf8'));
const who = film.voices[V.narrator];

/** The film settings the narration uses. */
export const narration = { voice: V.voices[who.natural], pace: who.pace ?? 1, gap: film.dialogue.gapSeconds, rate: film.sequence.sampleRate, lufs: film.export.loudnessLufs, lead: V.lead };
if (!narration.voice) throw new Error(`data/voice.json: no Kokoro voice for ${who.natural}`);

/** A caption as the narrator says it: its written forms (data/voice.json says), identifiers and capitals spoken. @param {string} s */
export function spokenOf(s) {
  let t = String(s);
  for (const x of V.says) t = t.replace(new RegExp(`(?<![A-Za-z0-9])${x.write.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![A-Za-z0-9])`, 'g'), x.say);
  t = t.replace(/\b[A-Z]+(?:_[A-Z]+)+\b/g, (w) => w.toLowerCase().replace(/_/g, ' '));
  t = t.replace(/\b[a-z][a-z0-9]*(?:-[a-z0-9]+)+\b/g, (w) => w.replace(/-/g, ' '));
  return t.replace(/[‹›]/g, '');
}

/** Every step of a scene, in order. @param {string} id */
const stepsOf = (id) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);
/** A WAV's length in seconds. @param {string} file */
const secondsOf = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());

/**
 * A scene's lines, each spoken once into dir. @param {string} id @param {string} dir
 * @returns {{ id: string, say: string, spoken: string, file: string, seconds: number }[]}
 */
export function voiced(id, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const lines = stepsOf(id).map((/** @type {any} */ b) => {
    const spoken = spokenOf(b.say);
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

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--only');
  const only = at >= 0 ? args.splice(at, 2)[1].split(',') : readJson('data/story.json').scenes;
  const dir = args[0];
  if (!dir) { console.error('usage: node designs/circuit-maintenance/scripts/voice.mjs <dir> [--only compose,…]'); process.exit(2); }
  for (const id of only) {
    const lines = voiced(id, path.resolve(dir));
    console.log(`${id}: ${lines.length} lines, ${lines.reduce((a, l) => a + l.seconds, 0).toFixed(1)} s spoken`);
    for (const l of lines) console.log(`  ${l.seconds.toFixed(1).padStart(5)} s  ${l.id}`);
  }
}

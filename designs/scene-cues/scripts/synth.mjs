// @ts-check
/**
 * Makes this design's sound clips from their recipes (data/sound-recipes.json), the same bytes every run.
 *
 *   node designs/scene-cues/scripts/synth.mjs            render every recipe; write data/sound/<sha256>.wav and data/sound.json;
 *                                                         remove any WAV in data/sound that no recipe makes
 *   node designs/scene-cues/scripts/synth.mjs --check    write nothing; say whether every clip, its file and data/sound.json match
 *                                                         the recipes (exit 1 if not)
 *   node designs/scene-cues/scripts/synth.mjs --measure  print each clip's peak, its loudness (RMS) over a few slices of time, its zero
 *                                                         crossings per second and when it peaks, so a clip can be judged without hearing it
 *
 * A recipe is layers (a source, an optional filter, an envelope, a start, a gain) summed on one timeline of whole samples, faded at both
 * ends and normalised to its peak (contracts/sound-recipes.draft.schema.json). Every number is in the recipes; the tool holds only the
 * sound-making arithmetic. The WAV is what the scene layer reads (designs/scene-layer/scripts/layer.mjs soundBytes): RIFF/WAVE, a 16 byte
 * fmt chunk, PCM, mono, 16-bit, the data chunk at byte 36 and 44 bytes of header, so (bytes - 44) / (2 * rate) is the clip's seconds.
 *
 *   import { render, wavOf, make, recipeDigest } from './synth.mjs';
 *   render(recipe, rate) -> Float32Array     the samples, -1..1
 *   wavOf(samples, rate) -> Buffer           the clip's bytes
 *   make(D) -> { clips, files }              clips as data/sound.json holds them; files: { <sha256>: Buffer }
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DESIGN, hold, load } from './design.mjs';

const SOUND_DIR = path.join(DESIGN, 'data', 'sound');
const SOUND_FILE = path.join(DESIGN, 'data', 'sound.json');
const sha256 = (/** @type {Buffer | string} */ x) => createHash('sha256').update(x).digest('hex');

/** @typedef {number | { from: number, to: number, curve: 'linear' | 'exp' }} Sweep */

/** A seeded generator of numbers in [0, 1). @param {number} seed */
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A sweep's value at progress p (0 to 1) of the layer. @param {Sweep} s @param {number} p */
const swept = (s, p) => typeof s === 'number' ? s : s.curve === 'exp' ? s.from * Math.pow(s.to / s.from, p) : s.from + (s.to - s.from) * p;

/** An envelope's level t seconds into the layer. @param {any} env @param {number} t */
function level(env, t) {
  if (env.points) {
    /** @type {number[][]} */
    const pts = env.points;
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) { const [t0, v0] = pts[i - 1], [t1, v1] = pts[i]; return t1 === t0 ? v1 : v0 + (v1 - v0) * (t - t0) / (t1 - t0); }
    }
    return pts[pts.length - 1][1];
  }
  return t < env.attack ? t / env.attack : Math.pow(10, -3 * (t - env.attack) / env.decay);
}

/**
 * A source's samples: white, pink (Kellet) or brown (leaky sum) noise, a tone whose pitch sweeps, or sharp impulses.
 * @param {any} source @param {number} n @param {number} rate @param {() => number} rng
 */
function sourceOf(source, n, rate, rng) {
  const out = new Float32Array(n);
  if (source.kind === 'noise') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, brown = 0;
    for (let i = 0; i < n; i++) {
      const w = rng() * 2 - 1;
      if (source.color === 'white') out[i] = w;
      else if (source.color === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.22; b6 = w * 0.115926;
      } else { brown = (brown + 0.02 * w) / 1.02; out[i] = brown * 3.5; }
    }
  } else if (source.kind === 'tone') {
    let phase = 0;
    for (let i = 0; i < n; i++) {
      phase = (phase + swept(source.freq, i / n) / rate) % 1;
      out[i] = source.wave === 'sine' ? Math.sin(2 * Math.PI * phase)
        : source.wave === 'triangle' ? (phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase)
          : source.wave === 'square' ? (phase < 0.5 ? 1 : -1) : 2 * phase - 1;
    }
  } else {
    const chance = source.density / rate, fall = Math.exp(-Math.log(1000) / (source.decay * rate));
    let burst = 0;
    for (let i = 0; i < n; i++) {
      if (rng() < chance) burst += (rng() < 0.5 ? -1 : 1) * (1 - source.spread * rng());
      out[i] = burst * (rng() * 2 - 1);
      burst *= fall;
    }
  }
  return out;
}

/** Passes of a state-variable filter (cutoff sweeping across the samples), in place. @param {Float32Array} x @param {any} f @param {number} rate */
function filtered(x, f, rate) {
  const n = x.length, k = 1 / f.q;
  for (let pass = 0; pass < f.passes; pass++) {
    let ic1 = 0, ic2 = 0;
    for (let i = 0; i < n; i++) {
      const g = Math.tan(Math.PI * Math.min(swept(f.cutoff, i / n), rate * 0.49) / rate);
      const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
      const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      x[i] = f.type === 'lowpass' ? v2 : f.type === 'bandpass' ? k * v1 : x[i] - k * v1 - v2;
    }
  }
  return x;
}

/**
 * A recipe's samples (-1 to 1): its layers summed, faded at both ends, normalised to its peak.
 * @param {any} recipe @param {number} rate
 */
export function render(recipe, rate) {
  const total = Math.round(recipe.seconds * rate);
  const mix = new Float64Array(total);
  recipe.layers.forEach((/** @type {any} */ layer, /** @type {number} */ index) => {
    const n = Math.round(layer.seconds * rate), from = Math.round(layer.start * rate);
    const rng = random(layer.seed ?? ((recipe.seed + Math.imul(index + 1, 2654435761)) >>> 0));
    const x = sourceOf(layer.source, n, rate, rng);
    if (layer.filter) filtered(x, layer.filter, rate);
    for (let i = 0; i < n && from + i < total; i++) mix[from + i] += x[i] * level(layer.envelope, i / rate) * layer.gain;
  });
  const fadeIn = Math.round(recipe.fade.in * rate), fadeOut = Math.round(recipe.fade.out * rate);
  let peak = 0;
  for (let i = 0; i < total; i++) {
    if (i < fadeIn) mix[i] *= i / fadeIn;
    if (total - 1 - i < fadeOut) mix[i] *= (total - 1 - i) / fadeOut;
    peak = Math.max(peak, Math.abs(mix[i]));
  }
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) out[i] = peak ? mix[i] * recipe.peak / peak : 0;
  return out;
}

/** The WAV bytes of samples: mono, 16-bit PCM, a 44 byte header. @param {Float32Array} samples @param {number} rate */
export function wavOf(samples, rate) {
  const bytes = Buffer.alloc(44 + samples.length * 2);
  bytes.write('RIFF', 0, 'ascii'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8, 'ascii');
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36, 'ascii'); bytes.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => bytes.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s * 32767))), 44 + i * 2));
  return bytes;
}

/** The digest of a recipe as it renders (its sample rate with it). @param {any} recipe @param {number} rate */
export const recipeDigest = (recipe, rate) => sha256(JSON.stringify({ rate, recipe }));

/**
 * Every recipe rendered: the clips as data/sound.json holds them, and the files by digest.
 * @param {{ recipes: any }} D @returns {{ clips: Record<string, any>, files: Record<string, Buffer> }}
 */
export function make(D) {
  const { rate, recipes } = D.recipes;
  /** @type {Record<string, any>} */
  const clips = {};
  /** @type {Record<string, Buffer>} */
  const files = {};
  for (const [id, recipe] of Object.entries(recipes)) {
    const r = /** @type {any} */ (recipe);
    const total = Math.round(r.seconds * rate);
    if (total / rate !== r.seconds) throw new Error(`${id}: ${r.seconds} seconds is not a whole number of samples at ${rate} Hz`);
    const bytes = wavOf(render(r, rate), rate), digest = sha256(bytes);
    files[digest] = bytes;
    clips[id] = { sha256: digest, seconds: r.seconds, description: r.description, recipe: { id, sha256: recipeDigest(r, rate) } };
  }
  return { clips, files };
}

/** @param {Float32Array} x @param {number} a @param {number} b */
function slice(x, a, b) {
  let sum = 0, crossings = 0;
  for (let i = a; i < b; i++) { sum += x[i] * x[i]; if (i > a && (x[i] >= 0) !== (x[i - 1] >= 0)) crossings++; }
  return { rms: Math.sqrt(sum / Math.max(1, b - a)), crossings };
}

/** What a clip's samples measure: peak, its moment, RMS and zero crossings per second over slices of its length. @param {Float32Array} x @param {number} rate @param {number} slices */
export function measure(x, rate, slices) {
  let peak = 0, at = 0;
  x.forEach((s, i) => { if (Math.abs(s) > peak) { peak = Math.abs(s); at = i; } });
  const cuts = Array.from({ length: slices + 1 }, (_, i) => Math.round(i * x.length / slices));
  const parts = cuts.slice(1).map((end, i) => slice(x, cuts[i], end));
  return {
    peak, peakDb: 20 * Math.log10(peak || 1e-9), peakAt: at / rate,
    rms: parts.map((p) => p.rms), rmsDb: parts.map((p) => 20 * Math.log10(p.rms || 1e-9)),
    zcr: slice(x, 0, x.length).crossings / (x.length / rate),
    zcrSlices: parts.map((p, i) => p.crossings / ((cuts[i + 1] - cuts[i]) / rate)),
  };
}

/** Samples of a WAV this tool wrote. @param {Buffer} bytes */
const samplesOf = (bytes) => Float32Array.from({ length: (bytes.length - 44) / 2 }, (_, i) => bytes.readInt16LE(44 + i * 2) / 32767);

/** Writes the files and data/sound.json; removes WAVs no recipe makes. @param {ReturnType<typeof make>} made */
function write(made) {
  fs.mkdirSync(SOUND_DIR, { recursive: true });
  for (const [digest, bytes] of Object.entries(made.files)) fs.writeFileSync(path.join(SOUND_DIR, `${digest}.wav`), bytes);
  for (const f of fs.readdirSync(SOUND_DIR)) if (f.endsWith('.wav') && !made.files[f.slice(0, -4)]) fs.rmSync(path.join(SOUND_DIR, f));
  fs.writeFileSync(SOUND_FILE, JSON.stringify({ $schema: '../contracts/sound.draft.schema.json', clips: made.clips }, null, 2) + '\n');
}

/** What differs between the recipes and what is kept. @param {ReturnType<typeof load>} D @param {ReturnType<typeof make>} made */
export function differences(D, made) {
  /** @type {string[]} */
  const found = [];
  const kept = D.sound?.clips ?? {};
  for (const id of Object.keys(made.clips)) {
    const want = made.clips[id], have = kept[id];
    if (!have) { found.push(`${id}: not in data/sound.json`); continue; }
    if (JSON.stringify(have) !== JSON.stringify(want)) found.push(`${id}: data/sound.json differs from what its recipe makes (${have.sha256.slice(0, 8)} vs ${want.sha256.slice(0, 8)})`);
    const file = path.join(SOUND_DIR, `${want.sha256}.wav`);
    if (!fs.existsSync(file) || !made.files[want.sha256].equals(fs.readFileSync(file))) found.push(`${id}: data/sound/${want.sha256}.wav is missing or is not what its recipe makes`);
  }
  for (const id of Object.keys(kept)) if (!made.clips[id]) found.push(`${id}: in data/sound.json but no recipe makes it`);
  if (fs.existsSync(SOUND_DIR)) for (const f of fs.readdirSync(SOUND_DIR)) if (!made.files[f.replace(/\.wav$/, '')] || !f.endsWith('.wav')) found.push(`data/sound/${f}: no recipe makes it`);
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const D = load();
  if (!D.recipes) { console.error('data/sound-recipes.json: missing'); process.exit(1); }
  const broken = hold('sound-recipes', D.recipes, 'data/sound-recipes.json');
  if (broken.length) { console.error(broken.join('\n')); process.exit(1); }
  const made = make(D), mode = process.argv[2];
  if (mode === '--check') {
    const found = differences(D, made);
    found.push(...hold('sound', D.sound, 'data/sound.json'));
    if (found.length) { console.log(`${found.length} found:\n  ${found.join('\n  ')}`); process.exit(1); }
    console.log(`every clip matches its recipe (${Object.keys(made.clips).length} clips)`);
  } else if (mode === '--measure') {
    const f = (/** @type {number[]} */ a, /** @type {number} */ d) => a.map((v) => v.toFixed(d)).join(' ');
    for (const [id, clip] of Object.entries(made.clips)) {
      const m = measure(samplesOf(made.files[clip.sha256]), D.recipes.rate, D.recipes.measure.slices);
      console.log(`${id}  ${clip.seconds}s  peak ${m.peak.toFixed(3)} (${m.peakDb.toFixed(1)} dB) at ${m.peakAt.toFixed(3)}s  zero crossings ${m.zcr.toFixed(0)}/s`);
      console.log(`  rms     ${f(m.rms, 3)}`);
      console.log(`  rms dB  ${f(m.rmsDb, 1)}`);
      console.log(`  zcr/s   ${f(m.zcrSlices, 0)}`);
    }
  } else if (mode === undefined) {
    write(made);
    console.log(`${Object.keys(made.clips).length} clips written to data/sound (${Object.values(made.files).reduce((n, b) => n + b.length, 0)} bytes)`);
  } else { console.error(`unknown option ${mode}`); process.exit(1); }
}

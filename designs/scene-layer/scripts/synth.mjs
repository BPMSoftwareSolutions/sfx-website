// @ts-check
/**
 * Synthesizes the scene layer's room-tone and device clips: deterministic mono 16-bit PCM WAVs at 16 kHz (the format data/sound.json's other clips
 * keep), each written once as data/sound/<sha256>.wav and entered in data/sound.json under its id with its digest, its exact length and what it is.
 * Running it again writes the same bytes; clips it does not make are left as they are. No randomness but a seeded generator, no samples, no network.
 *
 *   node designs/scene-layer/scripts/synth.mjs            write every clip below and update data/sound.json
 *   node designs/scene-layer/scripts/synth.mjs --check    say whether each clip's file and entry already match, and write nothing
 *
 * Each clip is a pure function of time. To add one, add a recipe; its id, length and description go into the catalog as written here.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, '..', 'data');
const RATE = 16000;
const check = process.argv.includes('--check');

/** A seeded generator (mulberry32), so a clip's noise is the same on every run. @param {number} seed */
const seeded = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** A two-pole resonator: noise in, a ringing band out. @param {number} hz @param {number} q */
const resonator = (hz, q) => { const w = (2 * Math.PI * hz) / RATE, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r; let y1 = 0, y2 = 0; return (/** @type {number} */ x) => { const y = (1 - r) * x + a1 * y1 + a2 * y2; y2 = y1; y1 = y; return y; }; };
/** A one-pole low-pass. @param {number} hz */
const lowpass = (hz) => { const a = Math.exp((-2 * Math.PI * hz) / RATE); let y = 0; return (/** @type {number} */ x) => (y = (1 - a) * x + a * y); };

/** @typedef {{ id: string, seconds: number, description: string, make: (n: number) => Float64Array }} Recipe */
/** @type {Recipe[]} */
const RECIPES = [
  {
    id: 'keyboard-taps', seconds: 1.2,
    description: 'Mechanical keyboard: eight key strikes, each a short switch click over a low keycap thock.',
    make(n) {
      const out = new Float64Array(n), rnd = seeded(41), click = resonator(2600, 4), tick = resonator(4200, 6);
      const strikes = [0.02, 0.17, 0.29, 0.46, 0.58, 0.73, 0.88, 1.03];
      for (let i = 0; i < n; i++) {
        const t = i / RATE; let x = 0, k = 0;
        for (const s of strikes) { const d = t - s; if (d >= 0 && d < 0.09) { const v = 0.75 + 0.25 * Math.sin(s * 37); x += v * Math.exp(-d / 0.0012) * (rnd() * 2 - 1); k += v * 0.35 * Math.exp(-d / 0.008) * Math.sin(2 * Math.PI * 160 * d); } }
        out[i] = 3.2 * click(x) + 1.4 * tick(x * 0.4) + k;
      }
      return out;
    },
  },
  {
    id: 'phone-ring', seconds: 1.6,
    description: 'A desk phone ringing twice: 440 and 480 hertz together, warbling at 20 hertz.',
    make(n) {
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / RATE, ring = (a, b) => (t >= a && t < b ? Math.min(1, (t - a) / 0.01, (b - t) / 0.02) : 0), env = ring(0, 0.55) + ring(0.75, 1.3);
        const warble = 0.5 + 0.5 * Math.tanh(6 * Math.sin(2 * Math.PI * 20 * t));
        out[i] = env * warble * (Math.sin(2 * Math.PI * 440 * t) + Math.sin(2 * Math.PI * 480 * t)) * 0.5;
      }
      return out;
    },
  },
  {
    id: 'hvac-hum', seconds: 2,
    description: 'Air handling: a soft low rush of moving air with a faint mains hum, seamless when looped.',
    make(n) {
      const rnd = seeded(7), lp = lowpass(260), lp2 = lowpass(900), fade = Math.round(0.25 * RATE), raw = new Float64Array(n + fade);
      let brown = 0;
      for (let i = 0; i < raw.length; i++) { brown = 0.985 * brown + 0.06 * (rnd() * 2 - 1); const t = i / RATE; raw[i] = 1.6 * lp(brown) + 0.25 * lp2(rnd() * 2 - 1) + 0.05 * Math.sin(2 * Math.PI * 120 * t) + 0.02 * Math.sin(2 * Math.PI * 240 * t); }
      // The tail past the clip's end is faded into its start, so the loop has no seam.
      const out = raw.slice(0, n);
      for (let i = 0; i < fade; i++) { const a = i / fade; out[i] = out[i] * a + raw[n + i] * (1 - a); }
      return out;
    },
  },
  {
    id: 'notify-chime', seconds: 0.6,
    description: 'A quiet two-note notification chime, a review or a message arriving.',
    make(n) {
      const out = new Float64Array(n), note = (/** @type {number} */ t, /** @type {number} */ at, /** @type {number} */ hz) => { const d = t - at; return d < 0 ? 0 : Math.min(1, d / 0.004) * Math.exp(-d / 0.16) * (Math.sin(2 * Math.PI * hz * d) + 0.18 * Math.sin(4 * Math.PI * hz * d)); };
      for (let i = 0; i < n; i++) { const t = i / RATE; out[i] = note(t, 0, 1046.5) + 0.9 * note(t, 0.12, 1568); }
      return out;
    },
  },
  {
    id: 'link-drop', seconds: 0.5,
    description: 'A network link dropping: a short burst of crackle that cuts to silence.',
    make(n) {
      const out = new Float64Array(n), rnd = seeded(19), band = resonator(1800, 2);
      let gate = 1;
      for (let i = 0; i < n; i++) {
        const t = i / RATE; if (i % 160 === 0) gate = rnd() < 0.55 ? 1 : 0.15;
        out[i] = t < 0.26 ? 2.4 * band(rnd() * 2 - 1) * gate * Math.exp(-t / 0.12) : 0;
      }
      return out;
    },
  },
];

/** The WAV bytes of samples, peak-normalized. @param {Float64Array} x @param {number} peak */
function wav(x, peak) {
  const max = x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9), data = Buffer.alloc(x.length * 2);
  x.forEach((v, i) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round((v / max) * peak * 32767))), i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8, 'ascii'); head.write('fmt ', 12, 'ascii');
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36, 'ascii'); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

const PEAK = { 'keyboard-taps': 0.62, 'phone-ring': 0.5, 'hvac-hum': 0.32, 'notify-chime': 0.45, 'link-drop': 0.5 };
const catalogFile = path.join(DATA, 'sound.json'), catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
let stale = 0;
for (const r of RECIPES) {
  const bytes = wav(r.make(Math.round(r.seconds * RATE)), /** @type {Record<string, number>} */ (PEAK)[r.id]);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex'), file = path.join(DATA, 'sound', `${sha256}.wav`);
  const entry = { sha256, seconds: r.seconds, description: r.description }, same = JSON.stringify(catalog.clips[r.id]) === JSON.stringify(entry) && fs.existsSync(file);
  if (!same) stale++;
  console.log(`${r.id}: ${same ? 'holds' : check ? 'differs' : 'written'} · ${r.seconds} s · ${bytes.length} bytes · ${sha256}`);
  if (check || same) continue;
  if (!fs.existsSync(file)) fs.writeFileSync(file, bytes);
  catalog.clips[r.id] = entry;
}
if (!check) fs.writeFileSync(catalogFile, JSON.stringify(catalog, null, 2) + '\n');
process.exit(check && stale ? 1 : 0);

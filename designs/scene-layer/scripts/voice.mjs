// @ts-check
/**
 * Speaks the scenes' lines: every line of every scene that holds its checks, in the voice it is said in (scripts/layer.mjs linesOf: its own, else its
 * speaker's), with FilmCraft (data/layer.json voice.filmcraft, the release the business world's film speaks with), into the layer's voice folder
 * (data/layer.json voice.dir, never committed), and lists the clips there (clips.json, contracts/voice.draft.schema.json). A clip is named by its words,
 * voice, pitch and pace (layer.mjs clipFile), so a clip whose line is unchanged is kept, a line two scenes say alike is one clip, and a clip no scene
 * says any more is removed (once every scene holds its checks: while one is left out, its clips are kept). Each line is spoken in its voice's natural voice where FilmCraft's natural voices are installed, else in its built-in one
 * (--voices basic: always the built-in). FilmCraft speaks them all in one run, so its natural voices load once (about 9 seconds a line after that).
 * Each clip is also measured for how open a mouth saying it is, moment by moment (its open: data/layer.json voice.open), so a speaker's mouth closes
 * through the pauses at commas and periods; that is measured again every time, from the clips as they are, in under a second.
 *
 *   FILMCRAFT_CLI=<filmcraft-cli> node designs/scene-layer/scripts/voice.mjs [--voices basic]
 *
 * Each of FilmCraft's answers is held to what was asked (it answered, in the voice asked, with a length, and the clip is there) and the list to its
 * contract before anything is written. Then check.mjs says how many of each scene's lines are spoken; a scene's page plays them, and its time makes room
 * for each (scripts/timeline.js).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, loadLayer, linesOf, clipFile, holdClips, problems } from './layer.mjs';

const args = process.argv.slice(2);
const basic = args.includes('--voices') && args[args.indexOf('--voices') + 1] === 'basic';
const L = loadLayer(), V = L.layer.voice, cli = process.env[V.filmcraft.cliEnv];
if (!cli || !fs.existsSync(cli)) {
  console.error(`Set ${V.filmcraft.cliEnv} to FilmCraft ${V.filmcraft.version}'s filmcraft-cli (${V.filmcraft.release}).`);
  process.exit(2);
}
const dir = path.join(DESIGN, V.dir), listName = `${V.dir}/clips.json`;
/** One FilmCraft command and its JSON answer. @param {string} id @param {Record<string, unknown>} params */
const exec = (id, params) => JSON.parse(execFileSync(cli, ['exec', id, JSON.stringify(params)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
const installed = new Set(exec('tts.voices', {}).voices.filter((/** @type {any} */ v) => v.installed).map((/** @type {any} */ v) => v.id));

// Every line said by a scene that holds its checks (what the clip list itself breaks aside: this writes it again), in the voice it is said in; a scene
// that does not is said, and left until it does.
/** @type {Map<string, { file: string, text: string, voice: string, pitch: string, pace: number, seconds: number }>} */
const wanted = new Map();
let lines = 0, scenes = 0, left = 0;
for (const id of Object.keys(L.scenes)) {
  const found = problems(L, id).filter((f) => !f.startsWith(listName));
  if (found.length) { left += 1; console.log(`left ${id}: ${found.length} findings (node designs/scene-layer/scripts/check.mjs)`); continue; }
  const said = linesOf(L, L.scenes[id]).filter((l) => l.voice);
  if (said.length) scenes += 1;
  for (const l of said) {
    const v = /** @type {NonNullable<typeof l.voice>} */ (l.voice), voice = !basic && installed.has(v.natural) ? v.natural : v.basic, file = clipFile(l.text, voice, v.pitch, v.pace);
    lines += 1;
    if (!wanted.has(file)) wanted.set(file, { file, text: l.text, voice, pitch: v.pitch, pace: v.pace, seconds: 0 });
  }
}
// The clips spoken before, as their list says, read as it is: a list an older contract held still names its clips, and they are kept, not spoken again.
const listFile = path.join(dir, 'clips.json'), was = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : null;
const before = new Map((Array.isArray(was?.clips) ? was.clips : []).filter((/** @type {any} */ c) => typeof c?.file === 'string' && c.seconds > 0).map((/** @type {any} */ c) => [c.file, c]));
const fresh = [...wanted.values()].filter((c) => !(before.has(c.file) && fs.existsSync(path.join(dir, c.file))));
for (const c of wanted.values()) if (!fresh.includes(c)) c.seconds = /** @type {any} */ (before.get(c.file)).seconds;

/**
 * How open a mouth saying a clip is, moment by moment (data/layer.json voice.open: so many moments a second), measured from the WAV FilmCraft wrote:
 * each moment's loudness (the root mean square of its samples, the channels mixed) against the clip's reference loudness (the one that share of its
 * moments are quieter than); a moment under the gate is a pause and shut, and the mouth opens at once and closes over a few moments (release), so it
 * does not snap shut between syllables and is shut through a comma's or a period's pause.
 * @param {string} file @returns {number[]}
 */
const openOf = (file) => {
  const O = V.open, b = fs.readFileSync(file);
  /** @type {{ format: number, channels: number, rate: number, bits: number } | null} */
  let fmt = null, at = 0, size = 0;
  for (let o = 12; o + 8 <= b.length;) {
    const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === 'fmt ') fmt = { format: b.readUInt16LE(o + 8), channels: b.readUInt16LE(o + 10), rate: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) };
    if (id === 'data') { at = o + 8; size = Math.min(n, b.length - at); }
    o += 8 + n + (n % 2);
  }
  if (!fmt || !size || !((fmt.format === 3 && fmt.bits === 32) || (fmt.format === 1 && fmt.bits === 16))) throw new Error(`${file}: not a WAV of 32-bit float or 16-bit samples`);
  const step = fmt.bits / 8, count = Math.floor(size / step / fmt.channels), sample = (/** @type {number} */ i) => {
    let s = 0;
    for (let c = 0; c < fmt.channels; c++) { const p = at + (i * fmt.channels + c) * step; s += fmt.format === 3 ? b.readFloatLE(p) : b.readInt16LE(p) / 32768; }
    return s / fmt.channels;
  };
  const per = Math.max(1, Math.round(fmt.rate / O.rate)), loud = [];
  for (let f = 0; f * per < count; f++) {
    let e = 0, k = 0;
    for (let i = f * per; i < Math.min(count, (f + 1) * per); i++, k++) { const s = sample(i); e += s * s; }
    loud.push(Math.sqrt(e / k));
  }
  const ref = [...loud].sort((a, z) => a - z)[Math.floor(O.reference * (loud.length - 1))] || 1;
  let open = 0;
  return loud.map((l) => { const raw = l / ref < O.gate ? 0 : Math.min(1, l / ref); open = Math.max(raw, open * O.release); return Math.round(open * 100) / 100; });
};

// The lines not spoken yet, all in one FilmCraft run, each answer held to what was asked.
fs.mkdirSync(dir, { recursive: true });
if (fresh.length) {
  console.log(`speaking ${fresh.length} lines with FilmCraft ${V.filmcraft.version}`);
  const script = fresh.map((c) => JSON.stringify({ id: 'tts.preview', params: { text: c.text, voice: c.voice, pitch: c.pitch, pace: c.pace, path: path.join(dir, c.file) } })).join('\n');
  const out = execFileSync(cli, ['run', '-'], { input: `${script}\n`, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  const answers = new Map(out.split('\n').filter((s) => s.trim().startsWith('{')).map((s) => JSON.parse(s)).map((a) => [a.line, a]));
  const wrong = [];
  fresh.forEach((c, k) => {
    const a = answers.get(k + 1), r = a?.result;
    if (!a?.ok || r?.voice !== c.voice || !(r?.seconds > 0) || !fs.existsSync(path.join(dir, c.file))) wrong.push(`"${c.text.slice(0, 48)}" in ${c.voice}: ${a ? JSON.stringify(a.error ?? r) : 'no answer'}`);
    else c.seconds = Math.round(r.seconds * 1000) / 1000;
  });
  if (wrong.length) { console.error(`FilmCraft did not speak ${wrong.length} lines as asked:\n  ${wrong.join('\n  ')}`); process.exit(1); }
}

// The list, every clip with how open a mouth saying it is (measured again each time, from the clips as they are, under the layer's voice.open), held
// to its contract. A clip no scene says any more goes, once every scene has been read: while one is left out, its clips may yet be wanted, and the list
// keeps them.
const stay = left ? [...before.values()].filter((c) => !wanted.has(c.file) && fs.existsSync(path.join(dir, c.file))) : [];
const clips = [...wanted.values(), ...stay.map((c) => ({ file: c.file, text: c.text, voice: c.voice, pitch: c.pitch, pace: c.pace, seconds: c.seconds }))]
  .sort((a, b) => a.file.localeCompare(b.file)).map((c) => ({ ...c, open: openOf(path.join(dir, c.file)) }));
const list = { $schema: '../contracts/voice.draft.schema.json', generatedBy: 'designs/scene-layer/scripts/voice.mjs', filmcraft: V.filmcraft.version, clips };
const held = holdClips(list, listName);
if (held.length) { console.error(`${listName}: ${held.length} found\n  ${held.join('\n  ')}`); process.exit(1); }
let removed = 0;
if (!left) for (const n of fs.readdirSync(dir)) if (n !== 'clips.json' && !wanted.has(n)) { fs.rmSync(path.join(dir, n)); removed += 1; }
fs.writeFileSync(listFile, `${JSON.stringify(list, null, 1)}\n`);
const natural = clips.filter((c) => installed.has(c.voice) && !c.voice.startsWith('basic-')).length;
console.log(`voices: ${lines} lines in ${scenes} scenes, ${clips.length} clips (${fresh.length} spoken now, ${clips.length - fresh.length} kept, ${removed} removed), ${natural} in natural voices; ${listName}`);

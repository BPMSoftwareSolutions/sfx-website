// @ts-check
/**
 * Speaks the scenes' lines: every line of every scene that holds its checks, in the voice it is said in (scripts/layer.mjs linesOf: its own, else its
 * speaker's), with FilmCraft (data/layer.json voice.filmcraft, the release the business world's film speaks with), into the layer's voice folder
 * (data/layer.json voice.dir, never committed), and lists the clips there (clips.json, contracts/voice.draft.schema.json). A clip is named by its words,
 * voice, pitch and pace (layer.mjs clipFile), so a clip whose line is unchanged is kept, a line two scenes say alike is one clip, and a clip no scene
 * says any more is removed. Each line is spoken in its voice's natural voice where FilmCraft's natural voices are installed, else in its built-in one
 * (--voices basic: always the built-in). FilmCraft speaks them all in one run, so its natural voices load once (about 3 seconds a line after that).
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

// Every line said by a scene that holds its checks, in the voice it is said in; a scene that does not is said, and left until it does.
/** @type {Map<string, { file: string, text: string, voice: string, pitch: string, pace: number, seconds: number }>} */
const wanted = new Map();
let lines = 0, scenes = 0;
for (const id of Object.keys(L.scenes)) {
  const found = problems(L, id);
  if (found.length) { console.log(`left ${id}: ${found.length} findings (node designs/scene-layer/scripts/check.mjs)`); continue; }
  const said = linesOf(L, L.scenes[id]).filter((l) => l.voice);
  if (said.length) scenes += 1;
  for (const l of said) {
    const v = /** @type {NonNullable<typeof l.voice>} */ (l.voice), voice = !basic && installed.has(v.natural) ? v.natural : v.basic, file = clipFile(l.text, voice, v.pitch, v.pace);
    lines += 1;
    if (!wanted.has(file)) wanted.set(file, { file, text: l.text, voice, pitch: v.pitch, pace: v.pace, seconds: 0 });
  }
}
const before = new Map(L.clips.map((c) => [c.file, c]));
const fresh = [...wanted.values()].filter((c) => !(before.has(c.file) && fs.existsSync(path.join(dir, c.file))));
for (const c of wanted.values()) if (!fresh.includes(c)) c.seconds = /** @type {any} */ (before.get(c.file)).seconds;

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

// The list, held to its contract; then the clips no scene says any more go.
const clips = [...wanted.values()].sort((a, b) => a.file.localeCompare(b.file));
const list = { $schema: '../contracts/voice.draft.schema.json', generatedBy: 'designs/scene-layer/scripts/voice.mjs', filmcraft: V.filmcraft.version, clips };
const held = holdClips(list, listName);
if (held.length) { console.error(`${listName}: ${held.length} found\n  ${held.join('\n  ')}`); process.exit(1); }
let removed = 0;
for (const n of fs.readdirSync(dir)) if (n !== 'clips.json' && !wanted.has(n)) { fs.rmSync(path.join(dir, n)); removed += 1; }
fs.writeFileSync(path.join(dir, 'clips.json'), `${JSON.stringify(list, null, 1)}\n`);
const natural = clips.filter((c) => installed.has(c.voice) && !c.voice.startsWith('basic-')).length;
console.log(`voices: ${lines} lines in ${scenes} scenes, ${clips.length} clips (${fresh.length} spoken now, ${clips.length - fresh.length} kept, ${removed} removed), ${natural} in natural voices; ${listName}`);

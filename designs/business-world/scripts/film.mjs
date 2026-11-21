// The episode's voices and the film a person downloads: FilmCraft (github.com/storytold/filmcraft) speaks every line and assembles the film
// from this design's data.
//
//   node designs/business-world/scripts/film.mjs --voice [--voices basic]      speak every line once, then report how each beat fits; no film
//   node designs/business-world/scripts/film.mjs [--footage <folder>] [--voices basic] [--download-voices]   the film
//
// FilmCraft's CLI is found through the environment variable data/film.json names (FILMCRAFT_CLI): a release's filmcraft-cli.exe or a
// build's target/release/filmcraft-cli.
//
// The voices: every line of every beat is spoken once, in its speaker's voice (data/film.json voices: FilmCraft's natural voice when it is
// installed, else its built-in one; --voices basic always takes the built-in ones; --download-voices fetches the natural ones once, about
// 335 MB), into designs/business-world/<stage.voice.dir>/<episode>/, with the list of clips beside it (contracts/voice.draft.schema.json).
// A clip whose words, voice, pitch and pace are unchanged is kept. The studio's pages play these clips as each line begins
// (scripts/voice.js), and the film is assembled from the same clips, so a line sounds the same everywhere. Both folders are kept out of git.
//
// The film: --footage is the folder the YouTube edition recorded into, beat-<n>-<id>.mp4 or .webm for each beat and soundtrack.wav. A beat
// with no footage gets a slate that says so, and with no soundtrack there is no music, so the film can be made before anything is recorded.
// What goes in, from the data: a title card; each beat's footage at its time; the SLI and debrief cards over their beats; every line's
// clip on the dialogue track, one after another, never two at once; every line as a caption (who says it, then the words) while it is said,
// burned in and kept as a sidecar for YouTube; the soundtrack under the dialogue; an end card; then the export preset, loudness and file
// name of data/film.json. Everything is written into designs/business-world/<film.workdir>/.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DESIGN, loadWorld, resolved, timeline } from './world.mjs';

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const W = loadWorld();
const F = W.film;
const cli = process.env[F.filmcraft.cliEnv];
if (!cli || !existsSync(cli)) {
  console.error(`Set ${F.filmcraft.cliEnv} to filmcraft-cli ${F.filmcraft.version} (${F.filmcraft.release}).`);
  process.exit(2);
}
const E = resolved(W.episode);
const T = timeline(W.episode, W.stage);
const cast = resolved(W.cast);
const stage = resolved(W.stage);
const footage = opt('--footage') ? resolve(opt('--footage')) : null;
const work = join(DESIGN, F.workdir);
const project = join(work, `${E.id}.fcproj`);
const TICKS = 254016000000;
const ticks = (s) => Math.round(s * TICKS);
const speakerName = (id) => (cast.characters.find((c) => c.id === id)?.name ?? stage.speakers[id].label);

/** Run one FilmCraft command and return its JSON answer: on the film's project, or (bare) on none. Optional steps report and carry on. */
function exec(id, params = {}, { first = false, optional = false, bare = false } = {}) {
  const pairs = Object.entries(params).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`);
  const argv = bare ? ['exec', id, ...pairs] : first ? ['exec', id, ...pairs, '--save-as', project] : ['--project', project, '--save', 'exec', id, ...pairs];
  try {
    return JSON.parse(execFileSync(cli, argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) || '{}');
  } catch (err) {
    const why = `${id}: ${(err.stderr || err.stdout || err.message).toString().trim().split('\n').slice(-3).join(' ')}`;
    if (optional) { console.log(`  skipped ${why}`); return null; }
    throw new Error(why);
  }
}

/* ---------------------------------------------------------------- the voices: every line spoken once */
const V = W.stage.voice;
const listFile = join(DESIGN, V.dir, `${E.id}.json`);
const clipsDir = join(DESIGN, V.dir, E.id);
function speak(natural) {
  if (args.includes('--download-voices')) exec('tts.downloadVoices', { wait: true }, { bare: true });
  const installed = new Set(exec('tts.voices', {}, { bare: true }).voices.filter((v) => v.installed).map((v) => v.id));
  const before = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : null;
  const kept = new Map((before ? before.lines : []).map((l) => [`${l.beat}|${l.k}`, l]));
  mkdirSync(clipsDir, { recursive: true });
  const lines = [];
  let spoke = 0;
  E.beats.forEach((b, i) => b.lines.forEach((l, k) => {
    const v = F.voices[l.speaker], voice = natural && installed.has(v.natural) ? v.natural : v.basic;
    const old = kept.get(`${b.id}|${k}`), file = `${V.dir}/${E.id}/${String(i + 1).padStart(2, '0')}-${b.id}-${k + 1}.wav`;
    const same = old && old.file === file && old.text === l.text && old.voice === voice && old.pitch === v.pitch && old.pace === v.pace && existsSync(join(DESIGN, file));
    const seconds = same ? old.seconds : exec('tts.preview', { text: l.text, voice, pitch: v.pitch, pace: v.pace, path: join(DESIGN, file) }, { bare: true }).seconds;
    if (!same) spoke += 1;
    lines.push({ beat: b.id, k, speaker: l.speaker, voice, pitch: v.pitch, pace: v.pace, text: l.text, file, seconds: Math.round(seconds * 1000) / 1000 });
  }));
  const used = new Set(lines.map((l) => l.file.split('/').pop()));
  for (const f of readdirSync(clipsDir)) if (!used.has(f)) rmSync(join(clipsDir, f));
  const list = { $schema: '../contracts/voice.draft.schema.json', v: 1, designStatus: 'DRAFT_NOT_ADMITTED', generatedBy: 'designs/business-world/scripts/film.mjs --voice', episode: E.id, filmcraft: F.filmcraft.version, natural: lines.some((l) => l.voice === F.voices[l.speaker].natural), lines };
  writeFileSync(listFile, `${JSON.stringify(list, null, 2)}\n`);
  console.log(`voices: ${lines.length} lines, ${spoke} spoken now and ${lines.length - spoke} kept, ${list.natural ? 'natural' : 'built-in'} voices`);
  // How each beat fits: its lines, each starting at its time or after the one before it, all said before the beat ends.
  for (const [i, b] of E.beats.entries()) {
    let free = 0;
    for (const l of lines.filter((x) => x.beat === b.id)) free = Math.max(b.lines[l.k].at, free) + l.seconds + F.dialogue.gapSeconds;
    if (free - F.dialogue.gapSeconds > b.seconds) console.log(`  ${String(i + 1).padStart(2)} ${b.id}: its lines need ${Math.ceil(free)} s, the beat is ${b.seconds} s`);
  }
  return list;
}
const voices = speak(opt('--voices') !== 'basic');
if (args.includes('--voice') || args.includes('--speech')) process.exit(0);

/* ---------------------------------------------------------------- the film */
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

/** A design token as FilmCraft takes a colour: #rrggbb, with alpha #rrggbbaa. */
function colour({ token, alpha }) {
  const t = W.tokens.tokens.find((x) => x.name === token);
  if (!t || !/^#[0-9a-f]{6}$/i.test(t.value)) throw new Error(`token ${token} is not a #rrggbb colour`);
  return alpha === undefined ? t.value : `${t.value}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
}

const { width, height, fps, sampleRate } = F.sequence;
const C = F.cards;
const title = W.broadcast.titleCard.seconds;
const end = W.broadcast.debriefCard.seconds;
const storyAt = (s) => title + s;
const filmSeconds = title + T.seconds + end;
const words = resolved(W.words).words;

console.log(`FilmCraft ${F.filmcraft.version}: ${E.title}, ${T.beats.length} beats, ${filmSeconds} s`);
exec('file.newSequence', { name: E.title, width, height, fps, sampleRate }, { first: true });

/** A text layer on a graphic clip (a new graphic when clip is absent), placed in a box on the frame and styled from the data. */
function text(at, seconds, said, { clip, top, h, size, ink, align = 'center', left = C.margin, w = width - 2 * C.margin }) {
  const made = exec('graphics.newText', { text: said, position: [left, top], box: [w, h], size, font: C.font, seconds, time: ticks(at), ...(clip ? { clip } : {}) });
  exec('graphics.set', { clip: made.clip, layer: made.layer, props: { font: C.font, size, fill_color: colour(ink), align } });
  return made.clip;
}
/** A full-frame card: a matte and its lines of text. */
function card(at, seconds, lines) {
  const matte = exec('file.newColorMatte', { color: colour(C.background), seconds });
  exec('timeline.place', { item: matte.item, track: F.tracks.footage, seconds: at, duration: { seconds } });
  let clip;
  for (const l of lines) clip = text(at, seconds, l.words, { ...l, clip });
}
const imported = (path, imageSequence = false) => { const r = exec('file.import', { paths: [path], ...(imageSequence ? { imageSequence: true } : {}) }); return r.items?.[0] ?? r.item; };

// The title card.
card(0, title, [
  { words: E.title, top: 300, h: 150, size: C.title, ink: C.ink },
  { words: E.logline, top: 480, h: 180, size: C.body, ink: C.ink },
  { words: `${E.teaches.lesson} · ${E.teaches.title}`, top: 720, h: 60, size: C.small, ink: C.accent },
  { words: E.label, top: 930, h: 60, size: C.small, ink: C.muted },
]);

// The beats: recorded footage where there is some, a slate where there is none.
const recorded = footage && existsSync(footage) ? readdirSync(footage) : [];
const clips = [];
for (const [i, b] of E.beats.entries()) {
  const at = storyAt(T.beats[i].start);
  const name = W.broadcast.footage.file.replace('{n}', String(i + 1)).replace('{id}', b.id);
  // A beat's footage is a recording (beat-<n>-<id>.mp4 or .webm, from the YouTube edition) or a folder of frames (beat-<n>-<id>/, from footage.mjs).
  const file = recorded.find((f) => f === `${name}.mp4` || f === `${name}.webm`);
  const frames = recorded.includes(name) && statSync(join(footage, name)).isDirectory() ? readdirSync(join(footage, name)).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort() : [];
  if (file || frames.length) {
    const item = file ? imported(join(footage, file)) : imported(join(footage, name, frames[0]), true);
    const placed = exec('timeline.place', { item, track: F.tracks.footage, seconds: at, duration: { seconds: b.seconds }, audio: false });
    clips.push(placed.clips[0]);
    console.log(`  beat ${i + 1} ${b.id}: ${file || `${frames.length} frames`}`);
  } else {
    const matte = exec('file.newColorMatte', { color: colour(F.slate.background), seconds: b.seconds });
    const placed = exec('timeline.place', { item: matte.item, track: F.tracks.footage, seconds: at, duration: { seconds: b.seconds } });
    clips.push(placed.clips[0]);
    const slate = text(at, b.seconds, b.title, { top: 420, h: 120, size: C.title * 0.75, ink: C.ink });
    text(at, b.seconds, resolved(F.slate.says), { clip: slate, top: 600, h: 60, size: C.small, ink: C.muted });
    console.log(`  beat ${i + 1} ${b.id}: slate (no footage)`);
  }
  if (b.card === 'sli') {
    const sli = E.cards.sli;
    const box = text(at + 1, b.seconds - 1, sli.title, { top: 90, h: 60, size: C.small, ink: C.accent });
    text(at + 1, b.seconds - 1, `${sli.top}\n—\n${sli.bottom}`, { clip: box, top: 150, h: 220, size: C.body * 0.8, ink: C.ink });
    text(at + 1, b.seconds - 1, sli.policy, { clip: box, top: 380, h: 80, size: C.small, ink: C.muted });
  }
}
for (const clip of clips.slice(1)) exec('sequence.applyVideoTransition', { clip, effect: F.transition.effect, frames: F.transition.frames, edge: 'in', align: 'center' }, { optional: true });

// The end card: what the learner can now defend, the proof it rests on, and what comes next.
const D = E.cards.debrief;
card(title + T.seconds, end, [
  { words: D.title, top: 140, h: 90, size: C.title * 0.7, ink: C.ink },
  { words: D.demonstrate, top: 270, h: 200, size: C.body, ink: C.ink },
  { words: D.proof.map((p) => `${p.name}: ${p.text}`).join('\n'), top: 500, h: 260, size: C.small, ink: C.muted },
  { words: `${words.broadcast.next}: ${D.next.lesson} · ${D.next.title}. ${D.next.says}`, top: 860, h: 120, size: C.small, ink: C.accent },
]);

// The dialogue: each line's clip, one after another, never two at once. A line starts at its time in the data, or as soon as the line before
// it has been said; its caption shows while it is said (at least as long as it takes to read).
const R = F.captions.readingSeconds;
let free = 0;
const said = [], dialogue = [];
for (const [i, b] of E.beats.entries()) {
  for (const [k, l] of b.lines.entries()) {
    const clip = voices.lines.find((x) => x.beat === b.id && x.k === k);
    const start = Math.max(storyAt(T.beats[i].start + l.at), free);
    dialogue.push(...exec('timeline.place', { item: imported(join(DESIGN, clip.file)), track: F.tracks.dialogue, seconds: start }).clips);
    free = start + clip.seconds + F.dialogue.gapSeconds;
    said.push({ ...l, beat: b.id, start, seconds: clip.seconds, beatEnd: storyAt(T.beats[i].end), read: Math.min(R.max, Math.max(R.min, l.text.split(/\s+/).length * R.perWord)) });
  }
}
// The lines are dialogue, so the music can duck under them.
exec('essentialSound.setType', { clips: dialogue, type: 'dialogue' }, { optional: true });
const late = said.filter((l) => l.start + l.seconds > l.beatEnd + 0.01);
console.log(`  ${said.length} lines placed (${voices.natural ? 'natural' : 'built-in'} voices); ${late.length} run past their beat`);
for (const l of late) console.log(`    ${l.beat}: ${speakerName(l.speaker)} "${l.text.slice(0, 48)}…" ends ${(l.start + l.seconds - l.beatEnd).toFixed(1)} s after the beat`);

// Captions: every line, who says it, while it is said; burned in by the export and kept as a sidecar.
const stamp = (s) => { const ms = Math.round(s * 1000); const p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
const srt = said.map((l, i) => {
  const stop = Math.min(l.start + Math.max(l.seconds, l.read), said[i + 1] ? said[i + 1].start - 0.05 : filmSeconds);
  return `${i + 1}\n${stamp(l.start)} --> ${stamp(stop)}\n${F.captions.speaker ? `${speakerName(l.speaker)}: ${l.text}` : l.text}\n`;
}).join('\n');
const srtFile = join(work, `${E.id}.srt`);
writeFileSync(srtFile, srt);
const track = exec('captions.import', { path: srtFile, name: E.title }).track;
const K = F.captions;
exec('captions.setStyle', { track, font: K.font, fontStyle: K.fontStyle, size: K.size, color: colour(K.color), background: K.background, backgroundColor: colour(K.backgroundColor), anchor: K.anchor, margin: K.margin }, { optional: true });

// The soundtrack the YouTube edition rendered, under the dialogue.
const wav = footage ? join(footage, W.broadcast.soundtrack.wav.file) : null;
if (wav && existsSync(wav)) {
  const placed = exec('timeline.place', { item: imported(wav), track: F.tracks.music, seconds: 0, duration: { seconds: filmSeconds } });
  exec('clip.audioGain', { clips: placed.clips, mode: 'set', db: F.music.gainDb }, { optional: true });
  exec('essentialSound.setType', { clips: placed.clips, type: 'music' }, { optional: true });
  if (F.music.duck) exec('essentialSound.generateDucking', { clips: placed.clips }, { optional: true });
  console.log('  soundtrack placed');
} else console.log('  no soundtrack.wav in the footage folder: no music');

// The film.
const out = join(work, F.export.file);
const X = F.export;
exec('file.exportMedia', { path: out, preset: X.preset, burnCaptions: X.burnCaptions, captionSidecar: X.captionSidecar, loudnessLufs: X.loudnessLufs, wait: true });
console.log(`made ${out}`);

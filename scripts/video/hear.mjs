// Hear a line as a film's narrator says it: each line given to the voice as the producer gives it (speech.mjs said, the policy's says), spoken by
// FilmCraft in the narrator's voice (src/content/learning-world-film.json), and written back by whisper.cpp. A spoken form is listened to this way
// before it is added to the policy's says: "AI" comes back as "I", "A I" as "AI".
//
//   WHISPER_CLI=<whisper-cli> WHISPER_MODEL=<ggml-base.en.bin> node scripts/video/hear.mjs [--as-written] "<line>" ["<line>" ...]
//
// --as-written gives the voice each line exactly as written, without the policy's says. Prints each line, what the voice was given and what was
// heard. Writes only into a temporary folder, removed when it ends. whisper.cpp builds from source with cmake
// (https://github.com/ggml-org/whisper.cpp, models/download-ggml-model.sh base.en for the model).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cliOf, loadSuite } from '../../designs/craft-suite/scripts/suite.mjs';
import { said } from './speech.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const asWritten = args.includes('--as-written');
const lines = args.filter((a) => a !== '--as-written');
const { WHISPER_CLI: whisper, WHISPER_MODEL: model } = process.env;
if (!lines.length || !whisper || !model || !fs.existsSync(whisper) || !fs.existsSync(model)) {
  console.error('Set WHISPER_CLI and WHISPER_MODEL to whisper.cpp\'s whisper-cli and a model, and give at least one line.');
  process.exit(2);
}

const film = JSON.parse(fs.readFileSync(path.resolve(here, '../../src/content/learning-world-film.json'), 'utf8'));
const v = film.voices.narrator;
const run = (bin, a, o = {}) => execFileSync(bin, a, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...o });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hear-'));
try {
  const given = lines.map((l) => (asWritten ? l : said(l)));
  const clip = (i) => path.join(dir, 'line-' + i + '.wav');
  const jobs = given.map((text, i) =>
    JSON.stringify({ id: 'tts.preview', params: { text, path: clip(i), voice: v.natural, pitch: v.pitch ?? 'default', pace: v.pace ?? 1 } })
  );
  const answers = run(cliOf(loadSuite(), 'filmcraft'), ['run', '-'], { input: jobs.join('\n') + '\n' })
    .trim()
    .split('\n')
    .filter((l) => l.trim().startsWith('{'))
    .map((l) => JSON.parse(l));
  let failed = 0;
  given.forEach((text, i) => {
    const answer = answers.find((a) => a.line === i + 1);
    if (!answer?.ok || !fs.existsSync(clip(i))) {
      failed++;
      console.log(lines[i] + '\n  FilmCraft did not speak it: ' + (answer?.error ?? 'no answer'));
      return;
    }
    const mono = clip(i).replace(/\.wav$/, '.16k.wav');
    run('ffmpeg', ['-v', 'error', '-y', '-i', clip(i), '-ac', '1', '-ar', '16000', mono]);
    const heard = run(whisper, ['-m', model, '-f', mono, '-nt', '-np'], { stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\s+/g, ' ').trim();
    console.log(lines[i] + '\n  given: ' + text + '\n  heard: ' + heard);
  });
  process.exitCode = failed ? 1 : 0;
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

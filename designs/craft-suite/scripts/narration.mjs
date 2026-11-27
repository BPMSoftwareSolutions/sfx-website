// Prepare once per source. The retained WAV is the only track imported into the picture.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN } from './suite.mjs';

export const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export function checked(kind, value) {
  const validator = new Ajv2020().compile(readJson(path.join(DESIGN, 'contracts', kind + '.draft.schema.json')));
  if (!validator(value)) throw Error(JSON.stringify(validator.errors));
  return value;
}

export async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export function metadata(file) {
  return JSON.parse(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file],
      { encoding: 'utf8' },
    ),
  );
}

function alignedWords(full, duration) {
  const words = [];
  for (const segment of full.transcription) {
    let word;
    for (const token of segment.tokens) {
      if (token.text.startsWith('[_') || !token.text.trim()) continue;
      if (token.t_dtw < 0 || token.t_dtw_start < 0)
        throw Error('Word alignment requires whisper.cpp DTW timestamps');
      const end = Math.min(duration, token.t_dtw / 100);
      if (!word || /^\s/.test(token.text)) {
        // DTW sometimes assigns the preceding silence to the next word.
        const start = Math.min(end, Math.max(token.t_dtw_start / 100, end - 0.55));
        word = { word: token.text.trim(), start, end };
        words.push(word);
      } else {
        word.word += token.text;
        if (/[\p{L}\p{N}]/u.test(token.text)) word.end = Math.max(word.end, end);
      }
    }
  }
  return words;
}

async function prepare(source, destination, cachedAlignment) {
  const folder = path.dirname(destination);
  fs.mkdirSync(folder, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(folder, '.align-'));
  try {
    const audio = path.basename(destination, '.json') + '.wav';
    const wav = path.join(scratch, audio);
    execFileSync('ffmpeg', [
      '-nostdin',
      '-v',
      'error',
      '-i',
      source,
      '-map',
      '0:a:0',
      '-af',
      'loudnorm=I=-18:TP=-1.5:LRA=11',
      '-ar',
      '48000',
      '-c:a',
      'pcm_s16le',
      wav,
    ]);
    let alignment = cachedAlignment;
    if (!alignment) {
      const local = path.join(os.homedir(), '.local', 'share', 'craft-narration');
      const model = process.env.WHISPER_MODEL || path.join(local, 'models', 'base.en.bin');
      const localCli = path.join(local, 'bin', 'whisper-cli');
      const cli = process.env.WHISPER_CLI || (fs.existsSync(localCli) ? localCli : 'whisper-cli');
      if (!fs.existsSync(model))
        throw Error('Set WHISPER_MODEL to the local base.en model, or supply its aligned JSON');
      const mono = path.join(scratch, 'mono.wav'),
        prefix = path.join(scratch, 'speech');
      execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', mono]);
      execFileSync(
        cli,
        ['-m', model, '-l', 'en', '-ng', '-nfa', '-dtw', 'base.en', '-ojf', '-f', mono, '-of', prefix],
        { stdio: 'inherit' },
      );
      alignment = prefix + '.json';
    }
    const duration = Number(metadata(wav).format.duration);
    const record = checked('narrated-recording', {
      audio,
      sha256: await digest(wav),
      duration,
      words: alignedWords(readJson(alignment), duration),
    });
    const manifest = path.join(scratch, 'record.json');
    fs.writeFileSync(manifest, JSON.stringify(record) + '\n');
    // A new source always gets its own path. Concurrent invocations cannot replace another track.
    fs.linkSync(wav, path.join(folder, audio));
    try {
      fs.linkSync(manifest, destination);
    } catch (err) {
      fs.unlinkSync(path.join(folder, audio));
      throw err;
    }
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url))) {
  const [source, destination, aligned] = process.argv.slice(2);
  if (!source || !destination)
    throw Error('Usage: node narration.mjs recording.mov output.json [aligned-whisper.json]');
  await prepare(path.resolve(source), path.resolve(destination), aligned);
}

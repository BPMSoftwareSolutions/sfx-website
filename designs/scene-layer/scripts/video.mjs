// Compatibility entry point: node designs/scene-layer/scripts/video.mjs <scene-id> <output.mp4> [--work <dir>] [--narration-in-progress]
// New editions and automation use npm run video -- render <production>. Both commands use the same renderer and delivery checks.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { checked, here, json, resolveEdition } from '../../../scripts/video/plan.mjs';
import { availableTiming } from '../../../scripts/video/narration.mjs';
import { produce } from '../../../scripts/video/produce.mjs';
import { packageMovie, verifyMovie } from '../../../scripts/video/media.mjs';
import { loadLayer } from './layer.mjs';

const profileId = 'youtube-1440p';
export function writeMovie({ out, elementary, narration, scene, work }) {
  const profile = json(path.join(here, 'profiles', profileId + '.json'));
  const stage = fs.mkdtempSync(path.join(path.dirname(out), '.movie-'));
  try {
    const movie = path.join(stage, 'movie.mp4');
    const chapters = packageMovie({ out: movie, elementary, mix: narration, scene, work, profile, layer: loadLayer() });
    verifyMovie(movie, profile, Math.ceil(narration.seconds * profile.fps), narration.audio, chapters);
    if (narration.subtitles) fs.writeFileSync(out.slice(0, -4) + '.en.srt', narration.subtitles);
    fs.renameSync(movie, out);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
async function main() {
  const {
    positionals: [id, file],
    values
  } = parseArgs({
    allowPositionals: true,
    options: { work: { type: 'string' }, 'narration-in-progress': { type: 'boolean' } }
  });
  if (!file || path.extname(file).toLowerCase() !== '.mp4' || (values['narration-in-progress'] && !values.work))
    throw new Error('Expected scene id, new MP4 name and optional workspace.');
  const out = path.resolve(file),
    srt = out.slice(0, -4) + '.en.srt';
  if (fs.existsSync(out) || fs.existsSync(srt)) throw new Error('Choose a fresh output name.');
  const edition = { id: 'full-film', profile: profileId, narration: { mode: 'spoken' }, captions: 'srt' };
  const production = checked('production', { version: 1, id, scene: id, editions: [edition] }, id);
  const plan = resolveEdition(production, edition);
  const work = values.work ? path.resolve(values.work) : fs.mkdtempSync(path.join(os.tmpdir(), 'scene-film-'));
  try {
    if (values['narration-in-progress']) {
      const deadline = Date.now() + 15 * 60 * 1000;
      while (!availableTiming(plan.scene, work).complete) {
        if (Date.now() > deadline) throw new Error('External narration did not finish. Resume with the same --work folder.');
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    const delivery = await produce(plan, { work, speechDir: work, out: path.join(work, 'deliveries') });
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const captions = path.join(delivery, edition.id + '.srt');
    if (fs.existsSync(captions)) fs.copyFileSync(captions, srt, fs.constants.COPYFILE_EXCL);
    fs.copyFileSync(path.join(delivery, edition.id + '.mp4'), out, fs.constants.COPYFILE_EXCL);
    console.log(out);
  } finally {
    if (!values.work) fs.rmSync(work, { recursive: true, force: true });
  }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await main();

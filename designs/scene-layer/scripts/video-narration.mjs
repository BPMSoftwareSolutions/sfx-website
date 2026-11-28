// Compatibility entry point: node designs/scene-layer/scripts/video-narration.mjs <scene-id> <work-dir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { prepareNarration, sceneData } from '../../../scripts/video/narration.mjs';
export { prepareNarration, sceneData, availableTiming } from '../../../scripts/video/narration.mjs';
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [id, dir] = process.argv.slice(2);
  const mix = prepareNarration(sceneData(id), path.resolve(dir));
  console.log('Narration timeline: ' + mix.seconds.toFixed(3) + ' seconds.');
}

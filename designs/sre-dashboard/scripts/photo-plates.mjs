/**
 * Package the design's card-size AVIF photographs as one external stylesheet. The workspace preview
 * serves design stylesheets directly. Each workspace names a plate by id.
 *
 *   node designs/sre-dashboard/scripts/photo-plates.mjs checkout.avif settlement.avif > designs/sre-dashboard/styles/photo-plates.css
 */
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';

for (const file of process.argv.slice(2)) {
  const id = basename(file, extname(file));
  const image = readFileSync(file);
  if (!/^[a-z][a-z0-9-]*$/.test(id) || image.toString('ascii', 4, 12) !== 'ftypavif') {
    throw new Error(`Expected an AVIF photograph with a lowercase plate id: ${file}`);
  }
  console.log(`[data-photo="${id}"] { background-image: url("data:image/avif;base64,${image.toString('base64')}"); }`);
}

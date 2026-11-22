// @ts-check
/**
 * Writes the scene layer's pages, exactly as scripts/pages.mjs builds them from the data: scenes/<id>.html with scenes/scene-data-<id>.js for every
 * scene that holds its checks, and index.html, the review page. A scene that breaks its checks is not drawn: what was found is printed and the command
 * exits 1. The pages open over file:// from this checkout; a design never ships. check.mjs finds any page on disk that this would not write.
 *
 *   node designs/scene-layer/scripts/render.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, loadLayer } from './layer.mjs';
import { buildPages } from './pages.mjs';

const L = loadLayer();
const { files, drawn, refused } = buildPages(L);
fs.mkdirSync(path.join(DESIGN, 'scenes'), { recursive: true });
for (const [file, text] of files) fs.writeFileSync(path.join(DESIGN, file), text);
for (const id of drawn) {
  const s = L.scenes[id];
  console.log(`wrote designs/scene-layer/scenes/${id}.html: ${s.things.length} things, ${(s.links ?? []).length} links, ${s.tracks.length} tracks, ${(s.chapters ?? []).length} chapters, ${(s.choices ?? []).length} choices, ${(s.series ?? []).length} series; ${Buffer.byteLength(files.get(`scenes/scene-data-${id}.js`) ?? '')} bytes of data`);
}
for (const r of refused) console.log(`${r.id}: not drawn, ${r.found.length} found\n  ${r.found.join('\n  ')}`);
console.log(`wrote designs/scene-layer/index.html: ${drawn.length} scenes`);
process.exit(refused.length ? 1 : 0);

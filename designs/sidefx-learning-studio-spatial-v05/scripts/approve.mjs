// Records the owner's approval of the spatial view's first pages by digest (docs/testing.md rule 9; docs/sdlc.md,
// "A heavy visual is tried on two pages first"). The owner's look at those pages is the expensive verification; this
// record is what every other page is then checked against, by computation, with no browser and no look.
//
//   node designs/sidefx-learning-studio-spatial-v05/scripts/approve.mjs <page.html> [<page.html> ...]
//
// Writes ../verified.json: the pages the owner approved (as rendered in screens/), the contracts that drive the scene
// (the view data, the visual representation and its data) and the renderer the browser runs (this design's scripts
// and generated styles, and the app's figure markup, styles and script), each by path and SHA-256. scripts/render.mjs
// is not in the renderer: what it produces for the scene is held by the view-data contract and by the generated files
// listed here. A changed contract or renderer file no longer matches this record, and the approval is due again.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(design, '../..');
const pages = process.argv.slice(2);
if (!pages.length) {
  console.error('Name the approved pages, as files in screens/ (for example course-spring-bootcamp.html).');
  process.exit(2);
}

const DESIGN = relative(root, design).replaceAll('\\', '/');
const CONTRACTS = [
  `${DESIGN}/contracts/spatial-view.draft.schema.json`,
  `${DESIGN}/contracts/spatial-objects.draft.schema.json`,
  `${DESIGN}/data/spatial-objects.json`,
  `${DESIGN}/contracts/spatial-object-types.draft.schema.json`,
  `${DESIGN}/contracts/spatial-scene.draft.schema.json`,
  // The vocabulary: every family's objects. A scene (data/scenes) is one visual's data and is never digested.
  ...readdirSync(join(design, 'data/objects')).sort().map((file) => `${DESIGN}/data/objects/${file}`),
];
const RENDERER = [
  `${DESIGN}/scripts/spatial.js`,
  `${DESIGN}/scripts/spatial-renderer.js`,
  `${DESIGN}/scripts/spatial.css`,
  `${DESIGN}/screens/spatial-theme.css`,
  `${DESIGN}/screens/spatial-objects.js`,
  'src/lib/learning-diagram.js',
  'src/views/workbench/learning.js',
  'public/css/workbench-learning.css',
  'public/js/workbench.js',
];

const digest = (path) => {
  const file = join(root, path);
  if (!existsSync(file)) throw new Error(`${path} does not exist`);
  return { path, sha256: createHash('sha256').update(readFileSync(file)).digest('hex') };
};

const record = {
  $schema: './contracts/verified.draft.schema.json',
  approvedBy: 'owner',
  // The owner's calendar day, in local time.
  approvedOn: ((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date()),
  how: 'The owner tried the pages in a browser and approved the visuals. Every other page is checked against this record by computation.',
  pages: pages.map((p) => digest(`${DESIGN}/screens/${p}`)),
  contracts: CONTRACTS.map(digest),
  renderer: RENDERER.map(digest),
};
writeFileSync(join(design, 'verified.json'), JSON.stringify(record, null, 2) + '\n');
console.log(`Recorded the approval of ${pages.join(', ')}: ${CONTRACTS.length} contract files and ${RENDERER.length} renderer files by SHA-256, in verified.json.`);

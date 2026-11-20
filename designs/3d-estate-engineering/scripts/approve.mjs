// Records the owner's approval of the 3D estate engineering trial pages by digest (docs/testing.md rule 9; docs/sdlc.md,
// "A heavy visual is tried on two pages first"). Run only by the owner, after trying the pages.
//
//   node designs/3d-estate-engineering/scripts/approve.mjs <page.html> [<page.html> ...]
//
// Writes ../verified.json (contracts/verified.draft.schema.json): the pages approved (as rendered in screens/), the contracts
// and data that drive the scene, and the renderer the browser runs, each by path and SHA-256. The two lists are
// scripts/approval.mjs's, the same ones render.mjs and check.mjs hold the design to.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTRACTS, DESIGN, RENDERER, design, digest } from './approval.mjs';

const pages = process.argv.slice(2);
if (!pages.length) {
  console.error('Name the approved pages, as files in screens/ (for example compose-estate.html).');
  process.exit(2);
}
const record = {
  $schema: './contracts/verified.draft.schema.json',
  approvedBy: 'owner',
  approvedOn: ((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date()),
  how: 'The owner tried the pages in a browser and approved the visuals. Every other page is checked against this record by computation.',
  pages: pages.map((p) => digest(`${DESIGN}/screens/${p}`)),
  contracts: CONTRACTS.map(digest),
  renderer: RENDERER.map(digest),
};
writeFileSync(join(design, 'verified.json'), `${JSON.stringify(record, null, 2)}\n`);
console.log(`Recorded the approval of ${pages.join(', ')}: ${CONTRACTS.length} contract files and ${RENDERER.length} renderer files by SHA-256, in verified.json.`);

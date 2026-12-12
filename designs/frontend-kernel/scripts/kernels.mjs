// @ts-check
/**
 * The kernels this design's circuits stand over their providers, written once into data/kernels.json: circuit maintenance's runtime kernels
 * and profiles as its data/kernels.json keeps them, with the frontend kernel (data/kernel.json `kernel`) among them and every host
 * provider (data/kernel.json `hosts`) profiled onto it, pinned by the digest of js/hosts.js. The pages draw every circuit with it, and the
 * integration plan's coverage map (docs/integration/plans/frontend-kernel.json) holds every provider to the kernel it names.
 *
 *   node designs/frontend-kernel/scripts/kernels.mjs           → data/kernels.json
 *   import { kernelsDoc } from './kernels.mjs'                 kernelsDoc() → the document the tool writes (check.mjs holds the file to it)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../circuit-maintenance/js/declaration.js';
import { DESIGN, DESIGNS, read, mine } from './compose.mjs';

const FROM = { kernels: 'circuit-maintenance/data/kernels.json', kernel: 'frontend-kernel/data/kernel.json', hosts: 'frontend-kernel/js/hosts.js' };

export function kernelsDoc() {
  const cm = read(FROM.kernels), K = mine('data/kernel.json');
  const digest = sha256(fs.readFileSync(path.join(DESIGNS, FROM.hosts), 'utf8').replace(/\r\n/g, '\n'));
  const id = K.kernel.id;
  const hosts = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { kernel: id, host: h.id, profile: `${id}/${h.id}`, entry: `${FROM.hosts}#${h.id}`, digest }]));
  const clash = Object.keys(hosts).filter((h) => h in cm.profiles);
  if (clash.length) throw new Error(`circuit maintenance already profiles ${clash.join(', ')}`);
  return {
    $schema: '../contracts/kernels.draft.schema.json',
    about: `Circuit maintenance's runtime kernels and profiles, with the frontend kernel (${K.kernel.word}) among them and each of its ${K.hosts.length} host providers profiled onto it. Written by scripts/kernels.mjs; never edited by hand.`,
    from: FROM,
    art: cm.art,
    kernels: [...cm.kernels, K.kernel],
    profiles: { ...cm.profiles, ...hosts },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const doc = kernelsDoc();
  fs.writeFileSync(path.join(DESIGN, 'data/kernels.json'), JSON.stringify(doc, null, 2) + '\n');
  console.log(`data/kernels.json: ${doc.kernels.length} kernels, ${Object.keys(doc.profiles).length} profiles`);
}

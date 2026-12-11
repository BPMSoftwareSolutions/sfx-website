// node designs/capability-foundation/scripts/blueprints.mjs [--check]
// Run the sibling's unmodified SELECT-only capture with its output directory
// bound here. Its reader resolves every source against the original repo.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url)),
  sibling = path.resolve(root, '../circuit-maintenance/scripts');
const lifecycle = JSON.parse(fs.readFileSync(path.join(root, 'data/lifecycle.json')));
const named = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const ids = [...lifecycle.foundations.flatMap((f) => f.providers), ...(lifecycle.nested ?? [])]
  .filter(
    (x) =>
      x.where === 'estate' &&
      x.standing === 'served' &&
      !fs.existsSync(path.resolve(sibling, '../data/circuits', x.capability + '.json')),
  )
  .map((x) => x.capability)
  .filter((id) => !named.length || named.includes(id));
if (!ids.length) throw Error('No estate providers');
const temp = fs.mkdtempSync(path.resolve(root, '../.capture-')),
  dir = path.join(temp, 'scripts');
fs.mkdirSync(dir);
fs.mkdirSync(path.join(root, 'data/circuits'), { recursive: true });
fs.mkdirSync(path.join(temp, 'data'));
const capture = path.join(dir, 'capture.mjs'),
  adapter = path.join(dir, 'circuit-of.mjs');
try {
  fs.copyFileSync(path.join(sibling, 'capture.mjs'), capture);
  fs.writeFileSync(
    adapter,
    'export {read,circuitOf} from ' +
      JSON.stringify(pathToFileURL(path.join(sibling, 'circuit-of.mjs')).href) +
      ';export const DESIGN=' +
      JSON.stringify(root),
  );
  const run = spawnSync(
    process.execPath,
    [capture, ...ids, ...process.argv.slice(2).filter((x) => x.startsWith('--'))],
    { stdio: 'inherit' },
  );
  if (run.status !== 0) throw Error('Capture failed');
} finally {
  for (const f of [capture, adapter]) if (fs.existsSync(f)) fs.unlinkSync(f);
  fs.rmdirSync(dir);
  fs.rmdirSync(path.join(temp, 'data'));
  fs.rmdirSync(temp);
}

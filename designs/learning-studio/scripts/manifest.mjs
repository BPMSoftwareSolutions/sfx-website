// Refreshes FILE-MANIFEST.json: each listed file's bytes and sha256 as they are on disk, and the sfx-website snapshot
// the package was built on (git HEAD). Prints the files whose pins changed, and any listed file that no longer exists.
//
//   node designs/learning-studio/scripts/manifest.mjs           rewrite the pins
//   node designs/learning-studio/scripts/manifest.mjs --check   report stale pins and exit non-zero; write nothing
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../..');
const file = join(here, '../FILE-MANIFEST.json');
const check = process.argv.includes('--check');
const manifest = JSON.parse(readFileSync(file, 'utf8'));
const changed = [];
const missing = [];
for (const entry of manifest.files) {
  const path = join(repo, entry.path);
  if (!existsSync(path)) { missing.push(entry.path); continue; }
  const bytes = readFileSync(path);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (entry.bytes !== bytes.length || entry.sha256 !== sha256) {
    changed.push(entry.path);
    Object.assign(entry, { bytes: bytes.length, sha256 });
  }
}
const head = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (manifest.sourceSnapshots['sfx-website'] !== head) changed.push(`sourceSnapshots.sfx-website -> ${head}`);
manifest.sourceSnapshots['sfx-website'] = head;
for (const p of changed) console.log((check ? 'stale: ' : 'pinned: ') + p);
for (const p of missing) console.log('missing: ' + p);
if (check) process.exitCode = changed.length || missing.length ? 1 : 0;
else {
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${changed.length} pins refreshed, ${missing.length} listed files missing`);
}

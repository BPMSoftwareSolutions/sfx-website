// Records the spatial reveal package as it was delivered (2026-11-19) and keeps only what the repository did not
// already hold (AGENTS.md rule 13: by reference, never a copy).
//
//   node designs/sidefx-learning-studio-spatial-v05/scripts/handoff.mjs           report only: what each file is
//   node designs/sidefx-learning-studio-spatial-v05/scripts/handoff.mjs --apply   write handoff/MANIFEST.json, move the
//                                                                                 files the repository does not hold into
//                                                                                 handoff/, remove the ones it holds
//   node designs/sidefx-learning-studio-spatial-v05/scripts/handoff.mjs --check   hold: handoff/'s files still have the
//                                                                                 bytes MANIFEST.json records
//
// A delivered file is "held" when the repository already has its exact bytes: a tracked file at HEAD with the same git
// blob, or the same blob at a commit of the sibling design it was copied from (designs/learning-studio, or
// designs/sidefx-learning-studio-enterprise-v04 for curriculum-v04/). A held file is removed and its record names where
// the bytes are; nothing is lost. Every other file moves unchanged into handoff/, keeping its relative path.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(design, '../..');
const handoff = join(design, 'handoff');
const manifestPath = join(handoff, 'MANIFEST.json');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const blob = (bytes) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');

if (process.argv.includes('--check')) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const problems = manifest.files.filter((f) => f.kept).filter((f) => {
    const p = join(handoff, f.path);
    return !existsSync(p) || sha256(readFileSync(p)) !== f.sha256;
  });
  if (problems.length) {
    console.error('Held: handoff/ differs from MANIFEST.json:\n' + problems.map((f) => '  ' + f.path).join('\n'));
    process.exit(1);
  }
  console.log(`handoff/ holds the ${manifest.files.filter((f) => f.kept).length} kept files as delivered.`);
  process.exit(0);
}

/** Every delivered file, by path relative to the design folder (this tool and handoff/ excluded). */
function delivered(dir = design) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    const rel = relative(design, p).replaceAll('\\', '/');
    if (rel === 'handoff' || rel === 'scripts/handoff.mjs') return [];
    return statSync(p).isDirectory() ? delivered(p) : [rel];
  }).sort();
}

// Tracked files at HEAD, by blob.
const atHead = new Map();
for (const line of git('ls-files', '-s').split('\n')) {
  const m = line.match(/^\d+ ([0-9a-f]{40}) \d\t(.+)$/);
  if (m && !atHead.has(m[1])) atHead.set(m[1], m[2]);
}

/** The sibling path a delivered file was copied from. */
const sibling = (rel) => (rel.startsWith('curriculum-v04/')
  ? 'designs/sidefx-learning-studio-enterprise-v04/' + rel.slice('curriculum-v04/'.length)
  : 'designs/learning-studio/' + rel);

/** The first commit (newest first) whose sibling path has this blob. */
function inHistory(rel, id) {
  const path = sibling(rel);
  const commits = git('log', '--format=%h', '--', path).split('\n').filter(Boolean);
  for (const c of commits) {
    try {
      if (git('rev-parse', `${c}:${path}`) === id) return { commit: c, path };
    } catch { /* the path did not exist at that commit */ }
  }
  return null;
}

const files = delivered().map((rel) => {
  const bytes = readFileSync(join(design, rel));
  const id = blob(bytes);
  const record = { path: rel, bytes: bytes.length, sha256: sha256(bytes) };
  if (atHead.has(id)) return { ...record, heldAt: { commit: 'HEAD', path: atHead.get(id) } };
  const past = inHistory(rel, id);
  return past ? { ...record, heldAt: past } : { ...record, kept: true };
});

for (const f of files) console.log(`${f.kept ? 'keep  ' : 'held  '} ${f.path}${f.heldAt ? `  = ${f.heldAt.commit}:${f.heldAt.path}` : ''}`);
const held = files.filter((f) => !f.kept);
console.log(`\n${files.length} delivered files: ${files.length - held.length} kept in handoff/, ${held.length} already held by the repository (${held.reduce((n, f) => n + f.bytes, 0)} bytes not kept twice).`);

if (process.argv.includes('--apply')) {
  if (existsSync(manifestPath)) throw new Error('handoff/MANIFEST.json exists: the package was already recorded.');
  for (const f of files) {
    const from = join(design, f.path);
    if (f.kept) {
      const to = join(handoff, f.path);
      mkdirSync(dirname(to), { recursive: true });
      renameSync(from, to);
    } else rmSync(from);
  }
  // Remove the folders the move emptied.
  for (const dir of ['curriculum-v04', 'contracts', 'scripts']) {
    const p = join(design, dir);
    const empty = (d) => readdirSync(d).every((n) => statSync(join(d, n)).isDirectory() && empty(join(d, n)));
    if (existsSync(p) && empty(p)) rmSync(p, { recursive: true });
  }
  writeFileSync(manifestPath, JSON.stringify({
    $comment: 'The spatial reveal package as delivered on 2026-11-19 (a ZIP extracted into this folder). Kept files are in handoff/ unchanged; a held file was removed because the repository already has its exact bytes at heldAt. scripts/handoff.mjs wrote this and checks it (--check).',
    delivered: '2026-11-19',
    files,
  }, null, 2) + '\n');
  console.log('Wrote handoff/MANIFEST.json.');
}

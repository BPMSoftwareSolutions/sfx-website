// Plan timing basis (planning stage, read-only, local): the five consumer reference manifests of plan section 1,
// computed from the pinned commit's blobs and from the working tree, compared with the pinned values, and timed.
// Manifest: sort forward-slash repository-relative paths; [{path, digest: 'sha256:' + SHA-256(exact bytes)}];
// SHA-256 of the UTF-8 JSON.stringify of that array.
//   node reference-manifests.mjs [commit]     prints one JSON document
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';

const commit = process.argv[2] ?? 'c7986f5ba1a439222a1e135b385600140a9c27f9';
const PINNED = {
  foundation: '45356cfdbbbf5232ab19fdb818142cc4877b02e7eeb1fbd0acaf77a036aa449d',
  contracts: '33febd1d1ae4ebdcc85373032e2f0f22913f856b3b5f86b1bf3debea7c2fc49f',
  corpus: '811018a78390bbe9d8aedff7c693c6b9323914c2a2e550b265d1b4516a436189',
  helpers: '4480ede3d60d5b7dedfb1d4e8df719917678d91b763a9d5f2bf4dd094ad93cfb',
  policy: 'af75055986d613b351ab919b9e9088a58956d4ad0f5504c3f979eb403f76ec0b',
};
const GROUPS = {
  foundation: (p) => ['authoring.js', 'authoring-flight.js', 'authoring-evidence.js', 'authoring-profile.js', 'authoring-projection.js', 'json-schema.js'].some((f) => p === `src/lib/${f}`),
  contracts: (p) => /^contracts\/workbench\/authoring[^/]*\.schema\.json$/.test(p) || p.startsWith('contracts/workbench/authoring/') || p.startsWith('contracts/workbench/flight/') || /^contracts\/observed\/authoring[^/]*\.schema\.json$/.test(p),
  corpus: (p) => /^test\/fixtures\/authoring[^/]*\//.test(p) || /^test\/fixtures\/authoring[^/]*$/.test(p),
  helpers: (p) => p === 'test/helpers/authoring-flight.js' || p === 'test/helpers/authoring-measure.js',
  policy: (p) => p === 'src/policy/workbench.json' || p === 'src/policy/authoring-evaluation.json',
};
const git = (args, opts = {}) => execFileSync('git', args, { maxBuffer: 1 << 28, ...opts });
const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const manifest = (entries) => sha(Buffer.from(JSON.stringify(entries.map(([path, bytes]) => ({ path, digest: `sha256:${sha(bytes)}` }))), 'utf8'));

const startedAt = new Date().toISOString();
const t0 = performance.now();
const head = git(['rev-parse', 'HEAD']).toString().trim();
const tree = git(['ls-tree', '-r', '--name-only', commit]).toString().split('\n').filter(Boolean).sort();
const work = git(['ls-files']).toString().split('\n').filter(Boolean).sort();
const out = {};
for (const [name, member] of Object.entries(GROUPS)) {
  const pinnedPaths = tree.filter(member);
  const blob = manifest(pinnedPaths.map((p) => [p, git(['show', `${commit}:${p}`])]));
  const workPaths = work.filter(member);
  const worktree = manifest(workPaths.map((p) => [p, fs.readFileSync(p)]));
  const changed = git(['diff', '--name-only', commit, '--', ...new Set([...pinnedPaths, ...workPaths])]).toString().split('\n').filter(Boolean);
  out[name] = { pinned: PINNED[name], files: pinnedPaths.length, atCommit: blob, atCommitMatches: blob === PINNED[name], workingTreeFiles: workPaths.length, workingTree: worktree, workingTreeMatches: worktree === PINNED[name], changedSinceCommit: changed };
}
const elapsedMs = Math.round(performance.now() - t0);
console.log(JSON.stringify({ commit, head, startedAt, endedAt: new Date().toISOString(), elapsedMs, groups: out }, null, 1));

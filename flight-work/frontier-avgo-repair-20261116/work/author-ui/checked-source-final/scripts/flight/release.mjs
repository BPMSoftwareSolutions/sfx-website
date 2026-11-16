#!/usr/bin/env node
// @ts-check
/**
 * The flight foundation's release document (contracts/flight/release v1) for one commit, from its committed bytes (never
 * the working tree): the foundation pin; every flight contract ($id, path, SHA-256); the release entry point and every
 * module it loads (its relative import closure, path and SHA-256); the case corpus (files and canonical digest); and the
 * composition context the entry point is given (size bound, evaluation time bound, evaluation profile pin). The estate
 * retains it and declares the same release; anyone can recompute it from the commit.
 *
 *   node scripts/flight/release.mjs [commit]     prints the release document as canonical JSON (default HEAD)
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { canonicalDigest, canonicalJson } from '../../src/lib/authoring.js';
import { validators } from '../../src/generated/flight.js';

const checks = /** @type {Record<string, (v: unknown) => boolean>} */ (validators);
const git = (/** @type {string[]} */ args) => execFileSync('git', args, { maxBuffer: 256 * 1024 * 1024 });
const commit = git(['rev-parse', '--verify', `${process.argv[2] ?? 'HEAD'}^{commit}`]).toString('utf8').trim();
const bytes = (/** @type {string} */ p) => git(['show', `${commit}:${p}`]);
const sha = (/** @type {Buffer} */ b) => crypto.createHash('sha256').update(b).digest('hex');
const json = (/** @type {string} */ p) => JSON.parse(bytes(p).toString('utf8'));
const list = (/** @type {string} */ dir) => git(['ls-tree', '--name-only', `${commit}:${dir}`]).toString('utf8').split('\n').filter(Boolean).sort();

const foundation = json('contracts/flight/foundation.schema.json').$defs.foundation.const;
const contracts = [...list('contracts/flight').map((n) => `contracts/flight/${n}`), 'contracts/observed/flight-foundation.schema.json']
  .map((p) => ({ id: json(p).$id, path: p, sha256: sha(bytes(p)) }));

const entry = { module: 'src/lib/flight-release.js', export: 'composeRequest' };
/** @type {{path: string, sha256: string}[]} */
const modules = [];
for (const queue = [entry.module], seen = new Set(); queue.length;) {
  const p = /** @type {string} */ (queue.shift());
  if (seen.has(p)) continue;
  seen.add(p);
  const b = bytes(p);
  modules.push({ path: p, sha256: sha(b) });
  for (const m of b.toString('utf8').matchAll(/^import\s[^;]*?from\s+['"](\.{1,2}\/[^'"]+)['"]/gm)) queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(p), m[1])));
}
modules.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

const dir = 'test/fixtures/flight-missions';
const files = list(dir).filter((n) => n.endsWith('.json')).map((n) => ({ path: `${dir}/${n}`, sha256: sha(bytes(`${dir}/${n}`)) }));
const workbench = json('src/policy/workbench.json');
const { $schema, ...profile } = json('src/policy/authoring-evaluation.json');

const release = {
  contractId: 'flight-foundation-release.v1',
  foundation: { id: foundation.id, version: foundation.version, digest: canonicalDigest(foundation) },
  commit, contracts, entry, modules,
  corpus: { dir, files, digest: canonicalDigest(files) },
  context: { maxBytes: workbench.authoring.delivery.admissionMaxBytes, evaluationMs: workbench.authoring.evaluationMs, evaluationProfile: { profileId: profile.profileId, version: profile.version, digest: canonicalDigest(profile) } },
};
if (!checks.release(release)) {
  console.error(`the release document violates flight/release v1: ${JSON.stringify(/** @type {any} */ (checks.release).errors)}`);
  process.exit(1);
}
console.log(canonicalJson(release));

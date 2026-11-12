#!/usr/bin/env node
// @ts-check
/**
 * Owner bootstrap step 1, its last item (docs/gcp-integration/first-plan-2026-11-11.md, "Owner bootstrap"): the
 * infrastructure account's key, stored with `store-credential`. Run by the owner, signed in to both gcloud and
 * the SideFX CLI (`sfx login`).
 *
 *   node scripts/gcp-integration/bootstrap/store-infrastructure-key.mjs [--reference <name>] [--sentinel-first]
 *
 * The key never appears on screen, in a log, in the repository or in a record. It is created into a private
 * temporary directory, read once, sent to the CLI on stdin as `store-credential`'s secret, and the file is
 * removed. If the store does not answer CREDENTIAL_STORED, the new key is deleted in Google Cloud, so no key
 * exists that the vault does not hold.
 *
 * --sentinel-first: before the key, store a random marker (not a credential) under a throwaway reference, read
 * that run's retained evidence back, and stop if the marker appears anywhere in it (credential rule 5,
 * non-disclosure is proven).
 *
 * The record (docs/gcp-integration/records/<date>-infrastructure-key-<time>.json) keeps the run ids, the receipts
 * (which carry no secret), the key's id and the account: never the key.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const config = JSON.parse(fs.readFileSync(path.join(HERE, 'step-1.config.json'), 'utf8'));
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const REFERENCE = arg('--reference') ?? `gcp-${config.project}-infrastructure`;
const SENTINEL_FIRST = process.argv.includes('--sentinel-first');
const SA = `${config.infrastructureAccount.id}@${config.project}.iam.gserviceaccount.com`;
const GCLOUD = process.env.GCLOUD || path.join(process.env.LOCALAPPDATA ?? '', 'Google', 'Cloud SDK', 'google-cloud-sdk', 'bin', 'gcloud.cmd');
const startedAt = new Date().toISOString();

/** Run a command line through the shell (Windows .cmd launchers), stdin optional. @param {string} line @param {string} [input] */
const sh = (line, input) =>
  os.platform() === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { input, encoding: 'utf8', windowsVerbatimArguments: true, maxBuffer: 256 * 1024 * 1024 })
    : spawnSync('sh', ['-c', line], { input, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const gcloud = (/** @type {string} */ args) => sh(`"${GCLOUD}" ${args}`);

/** One store-credential run: the receipt (never a secret) and the run id. @param {string} referenceName @param {string} secret @param {string} scope */
function store(referenceName, secret, scope) {
  const r = sh('sfx-api capability observe store-credential --input=- --input-type json --json', JSON.stringify({ contractId: 'store-credential-request.v1', payload: { referenceName, secret, scope } }));
  const runId = /Run ([0-9a-f-]{36})/.exec(r.stderr ?? '')?.[1] ?? null;
  let receipt = null;
  try {
    receipt = JSON.parse(r.stdout);
  } catch {
    receipt = null;
  }
  // Belt and braces: a receipt that echoed the secret is never printed or kept.
  if (receipt && JSON.stringify(receipt).includes(secret)) receipt = { echoedSecret: true };
  return { runId, receipt, exit: r.status };
}

const record = { record: 'infrastructure-key', account: SA, reference: REFERENCE, startedAt, steps: /** @type {any[]} */ ([]) };
function finish(/** @type {number} */ code) {
  record.endedAt = new Date().toISOString();
  const dir = path.join(ROOT, 'docs', 'gcp-integration', 'records');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${startedAt.slice(0, 10)}-infrastructure-key-${startedAt.slice(11, 19).replace(/:/g, '')}Z.json`);
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`record: ${path.relative(ROOT, file)}`);
  process.exit(code);
}

// ------------------------------------------------------------------ the sentinel, first (optional)
if (SENTINEL_FIRST) {
  const marker = `SFX-SENTINEL-${crypto.randomBytes(12).toString('hex')}`;
  const s = store(`sentinel-${REFERENCE}`, marker, 'non-disclosure check (not a credential)');
  const evidence = s.runId ? sh(`sfx-api run ${s.runId} --json --events`) : null;
  const text = `${evidence?.stdout ?? ''}${evidence?.stderr ?? ''}`;
  const hits = text.split(marker).length - 1;
  record.steps.push({ step: 'sentinel', runId: s.runId, disposition: s.receipt?.disposition ?? null, evidenceChars: (evidence?.stdout ?? '').length, markerFound: hits });
  console.log(`sentinel: run ${s.runId}, ${s.receipt?.disposition ?? 'no receipt'}; the marker appears ${hits} time(s) in the run's retained evidence`);
  if (s.receipt?.disposition !== 'CREDENTIAL_STORED' || hits > 0 || !evidence?.stdout) {
    console.log('stopped: the vault path is not proven non-disclosing, so the key was not created.');
    finish(2);
  }
}

// ------------------------------------------------------------------ the key: created, stored, removed from disk
const existing = gcloud(`iam service-accounts keys list --iam-account=${SA} --managed-by=user --format=json`);
let userKeys = [];
try {
  userKeys = JSON.parse(existing.stdout);
} catch {
  userKeys = [];
}
record.steps.push({ step: 'existing user-managed keys', count: userKeys.length });
if (userKeys.length) console.log(`note: ${SA} already has ${userKeys.length} user-managed key(s); a key's private part cannot be read again, so a new one is made.`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-key-'));
const keyFile = path.join(tmp, 'key.json');
let keyId = null;
try {
  const made = gcloud(`iam service-accounts keys create "${keyFile}" --iam-account=${SA} --key-file-type=json`);
  if (made.status !== 0 || !fs.existsSync(keyFile)) {
    record.steps.push({ step: 'key created', result: 'failed' });
    console.log('the key could not be created (is gcloud signed in as the owner?)');
    finish(1);
  }
  const secret = fs.readFileSync(keyFile, 'utf8');
  keyId = JSON.parse(secret).private_key_id ?? null;
  record.steps.push({ step: 'key created', result: 'created', keyId });
  const s = store(REFERENCE, secret, `Google Cloud: ${SA}, the infrastructure identity of ${config.project}`);
  record.steps.push({ step: 'stored', runId: s.runId, receipt: s.receipt });
  console.log(`stored: run ${s.runId}, ${s.receipt?.disposition ?? 'no receipt'}, reference ${s.receipt?.referenceName ?? REFERENCE}, entry ${s.receipt?.entryId ?? '-'}`);
  if (s.receipt?.disposition !== 'CREDENTIAL_STORED') {
    const del = keyId ? gcloud(`iam service-accounts keys delete ${keyId} --iam-account=${SA} --quiet`) : { status: 1 };
    record.steps.push({ step: 'key deleted (not stored)', result: del.status === 0 ? 'deleted' : 'failed' });
    console.log(`the vault did not take it; the new key was ${del.status === 0 ? 'deleted' : 'NOT deleted: delete it by hand'} (${keyId}).`);
    finish(2);
  }
} finally {
  if (fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(4096));
  fs.rmSync(tmp, { recursive: true, force: true });
}
finish(0);

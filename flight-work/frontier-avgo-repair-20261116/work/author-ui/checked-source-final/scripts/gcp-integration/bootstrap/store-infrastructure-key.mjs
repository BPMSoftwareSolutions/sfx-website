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
 *
 * Contracts (../contracts.mjs): step-1.config.json (gcp-integration/bootstrap-step-1-config) and the request this run will
 * send (gcp-integration/store-credential-request) are validated before anything is made; every request again before
 * it is sent; every answer against gcp-integration/store-credential-receipt before it is read (one that violates it
 * is no receipt, so the new key is deleted); the record against gcp-integration/infrastructure-key-record before it is written.
 * The vault reference is infra/gcp-integration/environment.json's (--reference overrides it), and step-1.config.json must
 * name the project, region and state bucket that file names; the output bound is scripts/gcp-integration/limits.json's.
 * gcloud's answers are validated by their contracts before any member is read: the account's key list
 * (gcloud-service-account-keys) and the key file (gcloud-service-account-key-file: its key id only, never the key). One
 * that violates its contract is never used: its step records `failed` with the contract's verdict, never a value.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractId, readContracted, refuseUnless, verdict, violations } from '../contracts.mjs';
import { readEnvironment, readLimits, refuseOtherEnvironment } from '../config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const config = readContracted(path.join(HERE, 'step-1.config.json'), 'bootstrap-step-1-config', 'scripts/gcp-integration/bootstrap/step-1.config.json', 'no key is made');
const environment = readEnvironment('no key is made');
refuseOtherEnvironment({ project: config.project, region: config.region, stateBucket: config.stateBucket.name }, environment, 'scripts/gcp-integration/bootstrap/step-1.config.json', 'no key is made');
const limits = readLimits('no key is made');
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const REFERENCE = arg('--reference') ?? environment.credentialReference;
const SENTINEL_FIRST = process.argv.includes('--sentinel-first');
const SA = `${config.infrastructureAccount.id}@${config.project}.iam.gserviceaccount.com`;
const SCOPE = `Google Cloud: ${SA}, the infrastructure identity of ${config.project}`;
const SENTINEL_REFERENCE = `sentinel-${REFERENCE}`;
const SENTINEL_SCOPE = 'non-disclosure check (not a credential)';
const GCLOUD = process.env.GCLOUD || path.join(process.env.LOCALAPPDATA ?? '', 'Google', 'Cloud SDK', 'google-cloud-sdk', 'bin', 'gcloud.cmd');
const RUN = /Run ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/;
const startedAt = new Date().toISOString();

/** The store-credential input (contract gcp-integration/store-credential-request). @param {string} referenceName @param {string} secret @param {string} scope */
const request = (referenceName, secret, scope) => ({ contractId: 'store-credential-request.v1', payload: { referenceName, secret, scope } });

// Before anything is made: the requests this run will send satisfy their contract (the secret's place held by a
// stand-in, since the key does not exist yet), so a bad --reference stops here, not after a key was created.
refuseUnless('store-credential-request', request(REFERENCE, '<the key>', SCOPE), 'The store-credential request for the key', 'no key is made');
if (SENTINEL_FIRST) refuseUnless('store-credential-request', request(SENTINEL_REFERENCE, '<the marker>', SENTINEL_SCOPE), 'The store-credential request for the sentinel', 'nothing is stored and no key is made');

/** Run a command line through the shell (Windows .cmd launchers), stdin optional. @param {string} line @param {string} [input] */
const sh = (line, input) =>
  os.platform() === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { input, encoding: 'utf8', windowsVerbatimArguments: true, maxBuffer: limits.processOutputBytes })
    : spawnSync('sh', ['-c', line], { input, encoding: 'utf8', maxBuffer: limits.processOutputBytes });
const gcloud = (/** @type {string} */ args) => sh(`"${GCLOUD}" ${args}`);

/** One store-credential run: the receipt (never a secret) and the run id. @param {string} referenceName @param {string} secret @param {string} scope */
function store(referenceName, secret, scope) {
  const body = request(referenceName, secret, scope);
  const refused = violations('store-credential-request', body);
  if (refused.length) {
    console.log(`the store-credential request violates ${contractId('store-credential-request')}; nothing was sent:\n  ${refused.join('\n  ')}`);
    return { runId: null, receipt: null, exit: null };
  }
  const r = sh('sfx-api capability observe store-credential --input=- --input-type json --json', JSON.stringify(body));
  const runId = RUN.exec(r.stderr ?? '')?.[1] ?? null;
  let receipt = null;
  try {
    receipt = JSON.parse(r.stdout);
  } catch {
    receipt = null;
  }
  // Belt and braces: a receipt that echoed the secret is never printed or kept.
  if (receipt && JSON.stringify(receipt).includes(secret)) receipt = { echoedSecret: true };
  else if (receipt !== null) {
    const broken = violations('store-credential-receipt', receipt);
    if (broken.length) {
      console.log(`the store-credential answer violates ${contractId('store-credential-receipt')}, so it is no receipt:\n  ${broken.join('\n  ')}`);
      receipt = null;
    }
  }
  return { runId, receipt, exit: r.status };
}

const record = { record: 'infrastructure-key', account: SA, reference: REFERENCE, startedAt, steps: /** @type {any[]} */ ([]) };
/** Removes the key file, if one was made; finish() runs it, because process.exit skips a pending finally. */
let wipe = () => {};
function finish(/** @type {number} */ code) {
  wipe();
  record.endedAt = new Date().toISOString();
  const broken = violations('infrastructure-key-record', record);
  if (broken.length) {
    console.log(`the record violates ${contractId('infrastructure-key-record')}, so it is not written (the steps above are as printed):\n  ${broken.join('\n  ')}`);
    process.exit(1);
  }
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
  const s = store(SENTINEL_REFERENCE, marker, SENTINEL_SCOPE);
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
/** @type {any} */
let listed = null;
try { listed = existing.status === 0 ? JSON.parse(existing.stdout) : null; } catch { listed = null; }
const listBroken = existing.status !== 0 ? "the account's user-managed keys could not be listed" : verdict('gcloud-service-account-keys', listed);
if (listBroken) {
  // The count only informs the owner; a key is still made, and the list is never partly used.
  record.steps.push({ step: 'existing user-managed keys', result: 'failed', detail: listBroken });
  console.log(`note: ${listBroken}`);
} else {
  record.steps.push({ step: 'existing user-managed keys', count: listed.length });
  if (listed.length) console.log(`note: ${SA} already has ${listed.length} user-managed key(s); a key's private part cannot be read again, so a new one is made.`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-key-'));
const keyFile = path.join(tmp, 'key.json');
wipe = () => {
  if (fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(4096));
  fs.rmSync(tmp, { recursive: true, force: true });
};
let keyId = null;
try {
  const made = gcloud(`iam service-accounts keys create "${keyFile}" --iam-account=${SA} --key-file-type=json`);
  if (made.status !== 0 || !fs.existsSync(keyFile)) {
    record.steps.push({ step: 'key created', result: 'failed' });
    console.log('the key could not be created (is gcloud signed in as the owner?)');
    finish(1);
  }
  const secret = fs.readFileSync(keyFile, 'utf8');
  /** @type {any} */
  let keyDoc = null;
  try { keyDoc = JSON.parse(secret); } catch { keyDoc = null; }
  // Only the key's id is read, after the file is validated; the key itself is only ever sent to the vault.
  const keyBroken = verdict('gcloud-service-account-key-file', keyDoc);
  if (keyBroken) {
    record.steps.push({ step: 'key created', result: 'failed', detail: `the key file: ${keyBroken}` });
    record.steps.push({ step: 'key deleted (not stored)', result: 'failed' });
    console.log(`the key file gcloud wrote violates its contract, so it is not stored, and the key cannot be named to delete it: delete ${SA}'s newest user-managed key by hand (gcloud iam service-accounts keys list --iam-account=${SA} --managed-by=user).`);
    finish(2);
  }
  keyId = keyDoc.private_key_id;
  record.steps.push({ step: 'key created', result: 'created', keyId });
  const s = store(REFERENCE, secret, SCOPE);
  record.steps.push({ step: 'stored', runId: s.runId, receipt: s.receipt });
  console.log(`stored: run ${s.runId}, ${s.receipt?.disposition ?? 'no receipt'}, reference ${s.receipt?.referenceName ?? REFERENCE}, entry ${s.receipt?.entryId ?? '-'}`);
  if (s.receipt?.disposition !== 'CREDENTIAL_STORED') {
    const del = keyId ? gcloud(`iam service-accounts keys delete ${keyId} --iam-account=${SA} --quiet`) : { status: 1 };
    record.steps.push({ step: 'key deleted (not stored)', result: del.status === 0 ? 'deleted' : 'failed' });
    console.log(`the vault did not take it; the new key was ${del.status === 0 ? 'deleted' : 'NOT deleted: delete it by hand'} (${keyId}).`);
    finish(2);
  }
} finally {
  wipe();
}
finish(0);

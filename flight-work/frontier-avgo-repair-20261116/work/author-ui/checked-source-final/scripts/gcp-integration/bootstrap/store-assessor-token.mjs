#!/usr/bin/env node
// @ts-check
/**
 * Owner bootstrap step 2, its last item (docs/gcp-integration/first-plan-2026-11-11.md, "Owner bootstrap"): the
 * assessor's token, stored with `store-credential` under the reference step-2.config.json names. Run by the owner,
 * signed in to both gcloud and the SideFX CLI (`sfx login`), after owner-bootstrap-step-2.mjs --execute.
 *
 *   node scripts/gcp-integration/bootstrap/store-assessor-token.mjs [--sentinel-first]
 *
 * The token never appears on screen, in a log, in the repository or in a record. It is read once from the token
 * Secret through the cluster's DNS-based endpoint (with the owner's Google access token, held in memory), sent to the
 * CLI on stdin as `store-credential`'s secret, and dropped. If the store does not answer CREDENTIAL_STORED, the token
 * Secret is deleted, which invalidates the token, so no assessor token exists that the vault does not hold
 * (owner-bootstrap-step-2.mjs --execute makes a new one).
 *
 * --sentinel-first: before the token, store a random marker (not a credential) under a throwaway reference, read that
 * run's retained evidence back, and stop if the marker appears anywhere in it (credential rule 5).
 *
 * The record (docs/gcp-integration/records/<date>-assessor-token-<time>Z.json) keeps the run ids, the receipts (which
 * carry no secret), the ServiceAccount and the reference: never the token.
 *
 * Contracts (../contracts.mjs): step-2.config.json (gcp-integration/bootstrap-step-2-config) and the requests this run
 * will send (gcp-integration/store-credential-request) are validated before anything is read; every request again
 * before it is sent; every answer against gcp-integration/store-credential-receipt before it is read (one that violates
 * it is no receipt, so the token Secret is deleted); the record against gcp-integration/assessor-token-record before it
 * is written. The configuration must name the project and region infra/gcp-integration/environment.json names, and the
 * output bound is scripts/gcp-integration/limits.json's. Every answer is validated by its contract before any member of
 * it is read: the cluster (gcloud-cluster), the owner's access token (gcloud-access-token) and the token Secret
 * (k8s-token-secret: only that it is a service-account token Secret, that its token is present and well-formed, and its
 * uid). An answer that violates its contract is never used: the token read records `failed` with the contract's
 * verdict, which names places and rules, never a value.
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
const config = readContracted(path.join(HERE, 'step-2.config.json'), 'bootstrap-step-2-config', 'scripts/gcp-integration/bootstrap/step-2.config.json', 'the token is not read');
refuseOtherEnvironment({ project: config.project, region: config.region }, readEnvironment('the token is not read'), 'scripts/gcp-integration/bootstrap/step-2.config.json', 'the token is not read');
const limits = readLimits('the token is not read');
const SENTINEL_FIRST = process.argv.includes('--sentinel-first');
const REFERENCE = config.assessor.credentialReference;
const ACCOUNT = `system:serviceaccount:${config.namespace}:${config.assessor.serviceAccount}`;
const SCOPE = `Kubernetes: ${ACCOUNT}, a read role in namespace ${config.namespace} of ${config.cluster} (${config.project}); for http-exchange to the DNS-based endpoint`;
const SENTINEL_REFERENCE = `sentinel-${REFERENCE}`;
const SENTINEL_SCOPE = 'non-disclosure check (not a credential)';
const GCLOUD = process.env.GCLOUD || path.join(process.env.LOCALAPPDATA ?? '', 'Google', 'Cloud SDK', 'google-cloud-sdk', 'bin', 'gcloud.cmd');
const RUN = /Run ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/;
const startedAt = new Date().toISOString();

/** The store-credential input (contract gcp-integration/store-credential-request). @param {string} referenceName @param {string} secret @param {string} scope */
const request = (referenceName, secret, scope) => ({ contractId: 'store-credential-request.v1', payload: { referenceName, secret, scope } });

// Before anything is read: the requests this run will send satisfy their contract (the secret's place held by a
// stand-in), so a reference the vault or a plan could not use stops here, before the token leaves its Secret.
refuseUnless('store-credential-request', request(REFERENCE, '<the token>', SCOPE), 'The store-credential request for the token', 'the token is not read');
if (SENTINEL_FIRST) refuseUnless('store-credential-request', request(SENTINEL_REFERENCE, '<the marker>', SENTINEL_SCOPE), 'The store-credential request for the sentinel', 'nothing is stored and the token is not read');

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

const record = { record: 'assessor-token', account: ACCOUNT, cluster: `projects/${config.project}/locations/${config.region}/clusters/${config.cluster}`, reference: REFERENCE, startedAt, steps: /** @type {any[]} */ ([]) };
function finish(/** @type {number} */ code) {
  /** @type {any} */ (record).endedAt = new Date().toISOString();
  const broken = violations('assessor-token-record', record);
  if (broken.length) {
    console.log(`the record violates ${contractId('assessor-token-record')}, so it is not written (the steps above are as printed):\n  ${broken.join('\n  ')}`);
    process.exit(1);
  }
  const dir = path.join(ROOT, 'docs', 'gcp-integration', 'records');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${startedAt.slice(0, 10)}-assessor-token-${startedAt.slice(11, 19).replace(/:/g, '')}Z.json`);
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
    console.log('stopped: the vault path is not proven non-disclosing, so the token was not read.');
    finish(2);
  }
}

// ------------------------------------------------------------------ the token: read once, stored, dropped
/** A failed token read: recorded with why (never a value), and the run ends. @param {'blocked'|'failed'} result @param {string} detail */
const unread = (result, detail) => {
  record.steps.push({ step: 'token read', result, detail });
  console.log(detail);
  finish(1);
};
const described = gcloud(`container clusters describe ${config.cluster} --location=${config.region} --project=${config.project} --format=json`);
/** @type {any} */
let cluster = null;
try { cluster = described.status === 0 ? JSON.parse(described.stdout ?? '') : null; } catch { cluster = null; }
if (cluster === null) unread('blocked', 'the cluster could not be read (is gcloud signed in as the owner?)');
const clusterBroken = verdict('gcloud-cluster', cluster);
if (clusterBroken) unread('failed', `the cluster: ${clusterBroken}`);
const endpoint = cluster.controlPlaneEndpointsConfig.dnsEndpointConfig.endpoint;
const tokenRun = gcloud('auth print-access-token');
const accessToken = (tokenRun.stdout ?? '').trim();
if (tokenRun.status !== 0 || !accessToken) unread('blocked', 'no Google access token could be had (is gcloud signed in as the owner?)');
const accessBroken = verdict('gcloud-access-token', accessToken);
if (accessBroken) unread('failed', `the owner's access token: ${accessBroken}`);
const secretPath = `/api/v1/namespaces/${config.namespace}/secrets/${config.assessor.tokenSecret}`;
const res = await fetch(`https://${endpoint}${secretPath}`, { headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' }, redirect: 'error' });
/** @type {any} */
let body = null;
if (res.status === 200) {
  try { body = await res.json(); } catch { body = null; }
}
if (res.status !== 200) unread('failed', `the token Secret answered ${res.status}: run owner-bootstrap-step-2.mjs --execute first`);
const secretBroken = verdict('k8s-token-secret', body);
if (secretBroken) unread('failed', `the token Secret: ${secretBroken}`);
let token = Buffer.from(body.data.token, 'base64').toString('utf8');
record.steps.push({ step: 'token read', result: 'read', secret: `${config.namespace}/${config.assessor.tokenSecret}`, uid: body.metadata?.uid ?? null });
const s = store(REFERENCE, token, SCOPE);
token = '';
record.steps.push({ step: 'stored', runId: s.runId, receipt: s.receipt });
console.log(`stored: run ${s.runId}, ${s.receipt?.disposition ?? 'no receipt'}, reference ${s.receipt?.referenceName ?? REFERENCE}, entry ${s.receipt?.entryId ?? '-'}`);
if (s.receipt?.disposition !== 'CREDENTIAL_STORED') {
  const del = await fetch(`https://${endpoint}${secretPath}`, { method: 'DELETE', headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' }, redirect: 'error' });
  record.steps.push({ step: 'token Secret deleted (not stored)', result: del.status === 200 || del.status === 202 ? 'deleted' : `failed ${del.status}` });
  console.log(`the vault did not take it; the token Secret was ${del.status === 200 || del.status === 202 ? 'deleted, so the token is invalid' : 'NOT deleted: delete it by hand'}.`);
  finish(2);
}
finish(0);

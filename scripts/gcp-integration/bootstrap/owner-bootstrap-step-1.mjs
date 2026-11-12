#!/usr/bin/env node
// @ts-check
/**
 * Owner bootstrap, step 1 (docs/gcp-integration/first-plan-2026-11-11.md, "Owner bootstrap"): what has to exist
 * before the first infrastructure plan, because it creates what the declared route then uses. Run with the
 * owner's own Google identity (`gcloud auth login`); nothing here is declared in the estate.
 *
 *   1. the project, readable by the signed-in owner
 *   2. billing: the project linked to the owner's billing account
 *   3. the services the bootstrap and the environment profile need
 *   4. a budget alert on the project
 *   5. the protected OpenTofu state bucket
 *   6. the infrastructure service account, with roles that cover only the environment profile
 *
 * Every step inspects first and reuses what already meets the requirement; it acts only when something is
 * missing, then reads the resource back and keeps the SHA-256 of that read as the step's evidence. A step is
 * recorded `verified` only from the read-back, never from a command having been submitted. A blocker stops the
 * steps that depend on it and is recorded with what the owner must do; independent steps continue.
 *
 *   node scripts/gcp-integration/bootstrap/owner-bootstrap-step-1.mjs            inspect only (the default)
 *   node scripts/gcp-integration/bootstrap/owner-bootstrap-step-1.mjs --execute  inspect, act, verify, record
 *
 * Environment: SFX_GCP_BILLING_ACCOUNT (the billing account id, never written to the repository: the record
 * keeps its SHA-256 only); GCLOUD (optional path to gcloud). The record goes to
 * docs/gcp-integration/records/<date>-owner-bootstrap-step-1.{json,md}. The service account's key is NOT made
 * here: it enters the vault through `store-credential` (store-infrastructure-key.mjs), or is replaced by
 * federation when the estate can present a federated identity.
 *
 * Contracts (../contracts.mjs): step-1.config.json is validated against gcp-integration/bootstrap-step-1-config before
 * anything runs, and must name the project, region and state bucket infra/gcp-integration/environment.json names; the
 * waits and the output bound come from scripts/gcp-integration/limits.json (gcp-integration/limits). Every gcloud
 * answer is validated by its contract (gcp-integration/gcloud-*) before any member of it is read: an answer that
 * violates it is never partly used, and its step records `failed` with the contract's verdict. The record is validated
 * against gcp-integration/bootstrap-step-1-record before it, or its Markdown, is written.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractId, readContracted, verdict, violations } from '../contracts.mjs';
import { readEnvironment, readLimits, refuseOtherEnvironment } from '../config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const NOTHING = 'nothing is inspected or changed';
const config = readContracted(path.join(HERE, 'step-1.config.json'), 'bootstrap-step-1-config', 'scripts/gcp-integration/bootstrap/step-1.config.json', NOTHING);
const environment = readEnvironment(NOTHING);
refuseOtherEnvironment({ project: config.project, region: config.region, stateBucket: config.stateBucket.name }, environment, 'scripts/gcp-integration/bootstrap/step-1.config.json', NOTHING);
const limits = readLimits(NOTHING);
const EXECUTE = process.argv.includes('--execute');
const BILLING = (process.env.SFX_GCP_BILLING_ACCOUNT ?? '').trim();
const GCLOUD = process.env.GCLOUD || path.join(process.env.LOCALAPPDATA ?? '', 'Google', 'Cloud SDK', 'google-cloud-sdk', 'bin', 'gcloud.cmd');
const startedAt = new Date().toISOString();

/** SHA-256 of a value's canonical JSON (sorted keys). @param {unknown} v */
const digestOf = (v) => `sha256:${crypto.createHash('sha256').update(canonical(v)).digest('hex')}`;
/** @param {unknown} v @returns {string} */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(/** @type {any} */ (v)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
/** Text with the billing account id removed, for anything printed or recorded. @param {string} s */
const redact = (s) => (BILLING ? s.split(BILLING).join('<billing account>') : s);

/**
 * Run gcloud. Arguments are this file's own values, never input from elsewhere.
 * @param {string[]} args
 * @returns {{status: number, out: string, err: string, json: any}}
 */
function gcloud(args) {
  const quote = (/** @type {string} */ a) => (/[\s"&|<>^(),;=]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a);
  const line = `"${GCLOUD}" ${args.map(quote).join(' ')}`;
  const res = os.platform() === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { encoding: 'utf8', windowsVerbatimArguments: true, maxBuffer: limits.processOutputBytes })
    : spawnSync(GCLOUD, args, { encoding: 'utf8', maxBuffer: limits.processOutputBytes });
  let json = null;
  try {
    json = res.stdout && res.stdout.trim() ? JSON.parse(res.stdout) : null;
  } catch {
    json = null;
  }
  return { status: res.status ?? 1, out: res.stdout ?? '', err: redact((res.stderr ?? '').trim()), json };
}

/**
 * A gcloud command that succeeded, its answer validated by its contract (gcp-integration/<name>) before any member is
 * read: `broken` is the contract's verdict when the answer violates it, and then no member of it may be used.
 * @param {string} name  @param {{status: number, out: string, err: string, json: any}} r
 * @returns {{status: number, out: string, err: string, json: any, broken: string}}
 */
const answer = (name, r) => ({ ...r, broken: r.status === 0 ? verdict(name, r.json) : '' });

/** @typedef {{step: string, result: 'reused'|'created'|'updated'|'linked'|'enabled'|'granted'|'would-create'|'would-change'|'blocked'|'failed', resource: string, evidence?: string, detail?: string, blocker?: {what: string, ownerAction: string}}} Op */
/** @type {Op[]} */
const ops = [];
/** @param {Op} op */
function record(op) {
  ops.push(op);
  const mark = op.result === 'blocked' || op.result === 'failed' ? '✗' : op.result.startsWith('would') ? '…' : '✓';
  console.log(`${mark} ${op.step}: ${op.result} ${op.resource}${op.evidence ? ` (${op.evidence.slice(0, 19)}…)` : ''}${op.detail ? ` — ${op.detail}` : ''}`);
  if (op.blocker) console.log(`   blocker: ${op.blocker.what}\n   owner action: ${op.blocker.ownerAction}`);
}
const lastError = (/** @type {{err: string}} */ r) => r.err.split('\n').filter(Boolean).slice(-1)[0] ?? 'no output';

/// ------------------------------------------------------------------ 0. who is signed in
const who = answer('gcloud-auth-list', gcloud(['auth', 'list', '--filter=status:ACTIVE', '--format=json']));
if (who.broken) {
  record({ step: 'identity', result: 'failed', resource: 'gcloud', detail: who.broken });
  finish();
}
const account = who.status === 0 ? who.json[0]?.account : undefined;
if (!account) {
  record({ step: 'identity', result: 'blocked', resource: 'gcloud', blocker: { what: 'No Google identity is signed in to gcloud on this machine.', ownerAction: 'Run `gcloud auth login` and sign in with the account that owns the project and the billing account.' } });
  finish();
}
record({ step: 'identity', result: 'reused', resource: 'the signed-in owner account', evidence: digestOf(account) });

// ------------------------------------------------------------------ 1. the project
const P = config.project;
const proj = answer('gcloud-project', gcloud(['projects', 'describe', P, '--format=json']));
if (proj.broken) {
  record({ step: 'project', result: 'failed', resource: `projects/${P}`, detail: proj.broken });
  finish();
}
if (proj.status !== 0 || proj.json.lifecycleState !== 'ACTIVE') {
  record({ step: 'project', result: 'blocked', resource: `projects/${P}`, detail: lastError(proj), blocker: { what: `The project ${P} is not readable by the signed-in account, or not active.`, ownerAction: `Grant the signed-in account roles/owner on ${P} (or create the project), then run this again.` } });
  finish();
}
const NUMBER = String(proj.json.projectNumber);
record({ step: 'project', result: 'reused', resource: `projects/${P} (number ${NUMBER})`, evidence: digestOf(proj.json) });

// ------------------------------------------------------------------ 2. billing
let billingOk = false;
if (!BILLING) {
  record({ step: 'billing', result: 'blocked', resource: 'billing account', blocker: { what: 'SFX_GCP_BILLING_ACCOUNT is not set.', ownerAction: 'Set SFX_GCP_BILLING_ACCOUNT to the billing account id for this run.' } });
} else {
  const acct = answer('gcloud-billing-account', gcloud(['billing', 'accounts', 'describe', BILLING, '--format=json']));
  if (acct.broken) record({ step: 'billing', result: 'failed', resource: 'the billing account', detail: acct.broken });
  else if (acct.status !== 0 || acct.json.open !== true) {
    record({ step: 'billing', result: 'blocked', resource: 'the billing account', detail: lastError(acct), blocker: { what: 'The billing account is not readable by the signed-in account, or is closed.', ownerAction: 'Give the signed-in account Billing Account User (or Administrator) on the billing account.' } });
  } else {
    const link = () => answer('gcloud-billing-project', gcloud(['billing', 'projects', 'describe', P, '--format=json']));
    let linked = link();
    const isLinked = (/** @type {{status: number, json: any, broken: string}} */ l) => l.status === 0 && !l.broken && l.json.billingEnabled === true && l.json.billingAccountName === `billingAccounts/${BILLING}`;
    if (linked.broken) record({ step: 'billing', result: 'failed', resource: `projects/${P}`, detail: linked.broken });
    else if (isLinked(linked)) {
      billingOk = true;
      record({ step: 'billing', result: 'reused', resource: `projects/${P} → the supplied billing account (${digestOf(BILLING).slice(0, 19)}…)`, evidence: digestOf(linked.json) });
    } else if (!EXECUTE) {
      record({ step: 'billing', result: 'would-change', resource: `projects/${P}`, detail: linked.status === 0 && linked.json.billingEnabled ? 'linked to another billing account' : 'no billing account linked' });
    } else {
      const r = gcloud(['billing', 'projects', 'link', P, `--billing-account=${BILLING}`, '--format=json']);
      linked = link();
      if (linked.broken) record({ step: 'billing', result: 'failed', resource: `projects/${P}`, detail: linked.broken });
      else if (r.status === 0 && isLinked(linked)) {
        billingOk = true;
        record({ step: 'billing', result: 'linked', resource: `projects/${P} → the supplied billing account`, evidence: digestOf(linked.json) });
      } else record({ step: 'billing', result: 'failed', resource: `projects/${P}`, detail: lastError(r), blocker: { what: 'Linking the project to the billing account failed.', ownerAction: 'Make the signed-in account Billing Account User on the billing account and Project Billing Manager (or owner) on the project.' } });
    }
  }
}

// ------------------------------------------------------------------ 3. services
/** The enabled services, from an answer that holds its contract; otherwise why they cannot be had. @returns {{names?: Set<string>, why: string}} */
const listEnabled = () => {
  const r = answer('gcloud-services', gcloud(['services', 'list', '--enabled', `--project=${P}`, '--format=json']));
  if (r.status !== 0) return { why: 'could not list the enabled services' };
  if (r.broken) return { why: r.broken };
  return { names: new Set(r.json.map((/** @type {any} */ s) => String(s.config?.name ?? s.name).replace(/^projects\/[^/]+\/services\//, ''))), why: '' };
};
let enabled = listEnabled();
const wanted = /** @type {string[]} */ (config.services);
if (!enabled.names) record({ step: 'services', result: 'failed', resource: `projects/${P}`, detail: enabled.why });
else {
  const names = enabled.names;
  const missing = wanted.filter((s) => !names.has(s));
  if (!missing.length) record({ step: 'services', result: 'reused', resource: wanted.join(', '), evidence: digestOf([...names].filter((s) => wanted.includes(s)).sort()) });
  else if (!billingOk && missing.some((s) => ['compute.googleapis.com', 'container.googleapis.com'].includes(s))) {
    record({ step: 'services', result: EXECUTE ? 'blocked' : 'would-change', resource: missing.join(', '), detail: 'Compute Engine and GKE need billing on the project first' });
  } else if (!EXECUTE) record({ step: 'services', result: 'would-change', resource: missing.join(', ') });
  else {
    const r = gcloud(['services', 'enable', ...missing, `--project=${P}`]);
    enabled = listEnabled();
    const after = enabled.names;
    const still = after ? wanted.filter((s) => !after.has(s)) : wanted;
    if (r.status === 0 && after && !still.length) record({ step: 'services', result: 'enabled', resource: missing.join(', '), evidence: digestOf([...after].filter((s) => wanted.includes(s)).sort()) });
    else record({ step: 'services', result: 'failed', resource: still.join(', '), detail: after ? lastError(r) : enabled.why });
  }
}

// ------------------------------------------------------------------ 4. the budget alert
if (BILLING && billingOk) {
  const b = config.budget;
  const list = () => answer('gcloud-budgets', gcloud(['billing', 'budgets', 'list', `--billing-account=${BILLING}`, `--billing-project=${P}`, '--format=json']));
  const matches = (/** @type {any} */ x) =>
    (x.budgetFilter?.projects ?? []).includes(`projects/${NUMBER}`) && String(x.amount?.specifiedAmount?.units ?? '') === String(b.amount);
  let budgets = list();
  if (budgets.status !== 0) record({ step: 'budget', result: 'failed', resource: 'budgets', detail: lastError(budgets) });
  else if (budgets.broken) record({ step: 'budget', result: 'failed', resource: 'budgets', detail: budgets.broken });
  else {
    const found = budgets.json.find(matches);
    if (found) record({ step: 'budget', result: 'reused', resource: `${found.displayName ?? b.displayName} (${b.amount}, ${found.amount?.specifiedAmount?.currencyCode ?? 'account currency'})`, evidence: digestOf(found) });
    else if (!EXECUTE) record({ step: 'budget', result: 'would-create', resource: `${b.displayName}: ${b.amount} on projects/${P}` });
    else {
      const args = ['billing', 'budgets', 'create', `--billing-account=${BILLING}`, `--billing-project=${P}`, `--display-name=${b.displayName}`, `--budget-amount=${b.amount}`, `--filter-projects=projects/${P}`];
      for (const t of b.thresholds) args.push(`--threshold-rule=percent=${t}`);
      args.push(`--threshold-rule=percent=${b.forecastThreshold},basis=forecasted-spend`, '--format=json');
      const r = gcloud(args);
      budgets = list();
      const made = budgets.status === 0 && !budgets.broken ? budgets.json.find(matches) : undefined;
      if (r.status === 0 && made) record({ step: 'budget', result: 'created', resource: `${made.displayName ?? b.displayName} (${b.amount} ${made.amount?.specifiedAmount?.currencyCode ?? ''})`.trim(), evidence: digestOf(made) });
      else record({ step: 'budget', result: 'failed', resource: b.displayName, detail: budgets.broken || lastError(r) });
    }
  }
} else record({ step: 'budget', result: 'blocked', resource: 'budget alert', detail: 'waits for billing' });

// ------------------------------------------------------------------ 5. the state bucket
const B = config.stateBucket;
const bucketUrl = `gs://${B.name}`;
const describeBucket = () => answer('gcloud-bucket', gcloud(['storage', 'buckets', 'describe', bucketUrl, '--raw', '--format=json']));
let bucketOk = false;
let bucket = describeBucket();
const protectedEnough = (/** @type {any} */ j) => j?.iamConfiguration?.uniformBucketLevelAccess?.enabled === true && j?.iamConfiguration?.publicAccessPrevention === 'enforced' && j?.versioning?.enabled === true;
if (bucket.broken) {
  record({ step: 'state bucket', result: 'failed', resource: bucketUrl, detail: bucket.broken });
} else if (bucket.status === 0 && String(bucket.json.projectNumber) !== NUMBER) {
  record({ step: 'state bucket', result: 'blocked', resource: bucketUrl, blocker: { what: `The bucket name ${B.name} belongs to another project. Bucket names are global.`, ownerAction: `Choose another state bucket name (for example ${P}-tofu-state) and update step-1.config.json and infra/gcp-integration/environment.json.` } });
} else if (bucket.status !== 0 && /403|does not have storage\.buckets\.get/i.test(bucket.err)) {
  record({ step: 'state bucket', result: 'blocked', resource: bucketUrl, detail: lastError(bucket), blocker: { what: `The bucket name ${B.name} exists and is not readable by the signed-in account: it is most likely another project's.`, ownerAction: 'Choose another state bucket name and update step-1.config.json and infra/gcp-integration/environment.json, or grant access if it is yours.' } });
} else {
  /** @type {'reused'|'created'|'updated'} */
  let action = 'reused';
  let usable = true;
  if (bucket.status !== 0) {
    if (!EXECUTE) {
      record({ step: 'state bucket', result: 'would-create', resource: `${bucketUrl} in ${config.region}`, detail: 'uniform access, public access prevented, versioned' });
      usable = false;
    } else {
      const r = gcloud(['storage', 'buckets', 'create', bucketUrl, `--project=${P}`, `--location=${config.region}`, `--default-storage-class=${B.storageClass}`, '--uniform-bucket-level-access', '--public-access-prevention']);
      bucket = describeBucket();
      if (r.status !== 0 || bucket.status !== 0 || bucket.broken) {
        record({ step: 'state bucket', result: 'failed', resource: bucketUrl, detail: bucket.broken || lastError(r) });
        usable = false;
      } else action = 'created';
    }
  }
  if (usable && String(bucket.json?.projectNumber) === NUMBER) {
    if (!protectedEnough(bucket.json) || action === 'created') {
      if (!EXECUTE) record({ step: 'state bucket', result: 'would-change', resource: bucketUrl, detail: 'uniform access, public access prevention or versioning missing' });
      else {
        // Versioning and the noncurrent-version rule, with uniform access and public access prevention reasserted.
        const lifecycle = path.join(os.tmpdir(), `sfx-state-lifecycle-${process.pid}.json`);
        fs.writeFileSync(lifecycle, JSON.stringify({ rule: [{ action: { type: 'Delete' }, condition: { isLive: false, numNewerVersions: B.keepNoncurrentVersions } }] }));
        const r = gcloud(['storage', 'buckets', 'update', bucketUrl, '--uniform-bucket-level-access', '--public-access-prevention', '--versioning', `--lifecycle-file=${lifecycle}`]);
        fs.rmSync(lifecycle, { force: true });
        if (r.status !== 0) record({ step: 'state bucket protection', result: 'failed', resource: bucketUrl, detail: lastError(r) });
        else if (action === 'reused') action = 'updated';
        bucket = describeBucket();
      }
    }
    if (bucket.broken) record({ step: 'state bucket', result: 'failed', resource: bucketUrl, detail: bucket.broken });
    else if (bucket.status === 0 && protectedEnough(bucket.json)) {
      bucketOk = true;
      record({ step: 'state bucket', result: action, resource: `${bucketUrl} (${bucket.json.location}, uniform access, public access prevented, versioned)`, evidence: digestOf(bucket.json) });
    } else if (EXECUTE) record({ step: 'state bucket', result: 'failed', resource: bucketUrl, detail: 'read back without its protections' });
  }
}

// ------------------------------------------------------------------ 6. the infrastructure account and its roles
const A = config.infrastructureAccount;
const SA = `${A.id}@${P}.iam.gserviceaccount.com`;
const describeSa = () => answer('gcloud-service-account', gcloud(['iam', 'service-accounts', 'describe', SA, `--project=${P}`, '--format=json']));
let sa = describeSa();
if (sa.broken) record({ step: 'infrastructure account', result: 'failed', resource: SA, detail: sa.broken });
else if (sa.status !== 0) {
  if (!EXECUTE) record({ step: 'infrastructure account', result: 'would-create', resource: SA });
  else {
    const r = gcloud(['iam', 'service-accounts', 'create', A.id, `--project=${P}`, `--display-name=${A.displayName}`, `--description=${A.description}`, '--format=json']);
    // IAM is eventually consistent: a new account can read back as missing for a while (limits.json iamReadBack).
    for (let i = 0; i < limits.iamReadBack.attempts && (sa = describeSa()).status !== 0; i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, limits.iamReadBack.intervalSeconds * 1000);
    if (sa.broken) record({ step: 'infrastructure account', result: 'failed', resource: SA, detail: sa.broken });
    else if (r.status === 0 && sa.status === 0) record({ step: 'infrastructure account', result: 'created', resource: SA, evidence: digestOf(sa.json) });
    else record({ step: 'infrastructure account', result: 'failed', resource: SA, detail: lastError(r) });
  }
} else record({ step: 'infrastructure account', result: 'reused', resource: SA, evidence: digestOf(sa.json) });

if (sa.status === 0 && !sa.broken) {
  const member = `serviceAccount:${SA}`;
  /** Does a policy answer that holds its contract bind the role to the account, without a condition? @param {{status: number, json: any, broken: string}} pol @param {string} role */
  const holds = (pol, role) => pol.status === 0 && !pol.broken && (pol.json.bindings ?? []).some((/** @type {any} */ x) => x.role === role && !x.condition && (x.members ?? []).includes(member));
  /** The SHA-256 of the role's bindings, as evidence. @param {{json: any}} pol @param {string} role */
  const bound = (pol, role) => digestOf((pol.json.bindings ?? []).filter((/** @type {any} */ x) => x.role === role));
  const policy = () => answer('gcloud-iam-policy', gcloud(['projects', 'get-iam-policy', P, '--format=json']));
  let pol = policy();
  for (const role of A.projectRoles) {
    if (pol.broken) record({ step: `role ${role}`, result: 'failed', resource: `${SA} on projects/${P}`, detail: pol.broken });
    else if (holds(pol, role)) record({ step: `role ${role}`, result: 'reused', resource: `${SA} on projects/${P}` });
    else if (!EXECUTE) record({ step: `role ${role}`, result: 'would-change', resource: `${SA} on projects/${P}` });
    else {
      const r = gcloud(['projects', 'add-iam-policy-binding', P, `--member=${member}`, `--role=${role}`, '--condition=None', '--format=json']);
      pol = policy();
      if (pol.broken) record({ step: `role ${role}`, result: 'failed', resource: SA, detail: pol.broken });
      else if (r.status === 0 && holds(pol, role)) record({ step: `role ${role}`, result: 'granted', resource: `${SA} on projects/${P}`, evidence: bound(pol, role) });
      else record({ step: `role ${role}`, result: 'failed', resource: SA, detail: lastError(r) });
    }
  }
  if (bucketOk) {
    const bpol = () => answer('gcloud-iam-policy', gcloud(['storage', 'buckets', 'get-iam-policy', bucketUrl, '--format=json']));
    let bp = bpol();
    for (const role of A.bucketRoles) {
      if (bp.broken) record({ step: `bucket role ${role}`, result: 'failed', resource: `${SA} on ${bucketUrl}`, detail: bp.broken });
      else if (holds(bp, role)) record({ step: `bucket role ${role}`, result: 'reused', resource: `${SA} on ${bucketUrl}` });
      else if (!EXECUTE) record({ step: `bucket role ${role}`, result: 'would-change', resource: `${SA} on ${bucketUrl}` });
      else {
        const r = gcloud(['storage', 'buckets', 'add-iam-policy-binding', bucketUrl, `--member=${member}`, `--role=${role}`, '--format=json']);
        bp = bpol();
        if (bp.broken) record({ step: `bucket role ${role}`, result: 'failed', resource: bucketUrl, detail: bp.broken });
        else if (r.status === 0 && holds(bp, role)) record({ step: `bucket role ${role}`, result: 'granted', resource: `${SA} on ${bucketUrl}`, evidence: bound(bp, role) });
        else record({ step: `bucket role ${role}`, result: 'failed', resource: bucketUrl, detail: lastError(r) });
      }
    }
  } else record({ step: 'bucket roles', result: 'blocked', resource: bucketUrl, detail: 'waits for the state bucket' });
  if (A.actAsComputeDefault) {
    const compute = `${NUMBER}-compute@developer.gserviceaccount.com`;
    const cpol = () => answer('gcloud-iam-policy', gcloud(['iam', 'service-accounts', 'get-iam-policy', compute, `--project=${P}`, '--format=json']));
    let cp = cpol();
    if (cp.broken) record({ step: 'act as the Compute default account', result: 'failed', resource: compute, detail: cp.broken });
    else if (cp.status !== 0) record({ step: 'act as the Compute default account', result: EXECUTE ? 'blocked' : 'would-change', resource: compute, detail: 'the account appears once Compute Engine is enabled' });
    else if (holds(cp, 'roles/iam.serviceAccountUser')) record({ step: 'act as the Compute default account', result: 'reused', resource: `${SA} on ${compute}` });
    else if (!EXECUTE) record({ step: 'act as the Compute default account', result: 'would-change', resource: `${SA} on ${compute}` });
    else {
      const r = gcloud(['iam', 'service-accounts', 'add-iam-policy-binding', compute, `--project=${P}`, `--member=${member}`, '--role=roles/iam.serviceAccountUser', '--format=json']);
      cp = cpol();
      if (cp.broken) record({ step: 'act as the Compute default account', result: 'failed', resource: compute, detail: cp.broken });
      else if (r.status === 0 && holds(cp, 'roles/iam.serviceAccountUser')) record({ step: 'act as the Compute default account', result: 'granted', resource: `${SA} on ${compute}`, evidence: digestOf(cp.json.bindings) });
      else record({ step: 'act as the Compute default account', result: 'failed', resource: compute, detail: lastError(r) });
    }
  }
}

finish();

/** The Google Cloud SDK's version, from an answer that holds its contract (gcp-integration/gcloud-version), or null. */
function sdkVersion() {
  const v = answer('gcloud-version', gcloud(['version', '--format=json']));
  return v.status === 0 && !v.broken ? v.json['Google Cloud SDK'] ?? null : null;
}

/** Write the record and exit: non-zero when anything was blocked or failed. */
function finish() {
  const endedAt = new Date().toISOString();
  const dir = path.join(ROOT, 'docs', 'gcp-integration', 'records');
  const day = startedAt.slice(0, 10);
  const base = path.join(dir, `${day}-owner-bootstrap-step-1${EXECUTE ? '' : '-inspection'}-${startedAt.slice(11, 19).replace(/:/g, '')}Z`);
  const bad = ops.filter((o) => o.result === 'blocked' || o.result === 'failed');
  const doc = {
    record: 'owner-bootstrap-step-1',
    mode: EXECUTE ? 'execute' : 'inspect',
    project: config.project,
    region: config.region,
    billingAccount: BILLING ? digestOf(BILLING) : null,
    startedAt,
    endedAt,
    gcloud: sdkVersion(),
    outcome: bad.length ? 'INCOMPLETE' : EXECUTE ? 'COMPLETED' : 'INSPECTED',
    operations: ops,
  };
  const broken = violations('bootstrap-step-1-record', doc);
  if (broken.length) {
    console.error(`\nThe record violates ${contractId('bootstrap-step-1-record')}, so neither it nor its Markdown is written (the steps above are as printed):\n  ${broken.join('\n  ')}`);
    process.exit(1);
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${base}.json`, `${JSON.stringify(doc, null, 2)}\n`);
  const md = [
    `# Owner bootstrap, step 1: ${doc.outcome.toLowerCase()} (${day})`,
    '',
    `Project \`${doc.project}\`, region \`${doc.region}\`. Mode: ${doc.mode}. ${startedAt} to ${endedAt}, gcloud ${doc.gcloud ?? 'unknown'}. The billing account is recorded by its SHA-256 only. Each evidence value is the SHA-256 of the resource as read back after the step (canonical JSON).`,
    '',
    '| Step | Result | Resource | Evidence | Detail |',
    '| --- | --- | --- | --- | --- |',
    ...ops.map((o) => `| ${o.step} | ${o.result} | ${o.resource.replace(/\|/g, '\\|')} | ${o.evidence ? `\`${o.evidence}\`` : ''} | ${(o.detail ?? '').replace(/\|/g, '\\|')}${o.blocker ? ` **Blocker:** ${o.blocker.what} **Owner action:** ${o.blocker.ownerAction}` : ''} |`),
    '',
  ].join('\n');
  fs.writeFileSync(`${base}.md`, md);
  console.log(`\n${doc.outcome}: ${path.relative(ROOT, base)}.{json,md}`);
  process.exit(bad.length ? 2 : 0);
}

#!/usr/bin/env node
// @ts-check
/**
 * Qualification of the GCP OpenTofu path before its first call (credential rule 5: non-disclosure is proven). Run by
 * the owner, signed in to the SideFX CLI, after build flight F2 closed. Every call is a governed capability run as the
 * owner; nothing here holds or prints a credential.
 *
 *   node scripts/gcp-integration/capabilities/qualify-non-disclosure.mjs
 *
 * Q1  store-credential: a random marker (not a credential) under a throwaway reference.
 * Q2  plan-gcp-infrastructure with that reference and probe/non-disclosure.tf (no backend, nothing created): expect
 *     PLAN_FAILED, then read the run's retained evidence and count the marker in the outcome, the CLI output and the
 *     evidence. Expect 0. "[GOOGLE_CREDENTIALS]" in the outcome means the provider echoed the value and the
 *     redaction replaced it.
 * Q3  plan-gcp-infrastructure with a configuration that sets a provider credentials attribute: expect a refusal at
 *     admission (the not-pattern of gcp-infrastructure-plan-request.v1). If it runs instead, the guard is not enforced;
 *     the plan fails harmlessly and the record says so.
 * Q4  apply-gcp-infrastructure-plan on the probe workspace with a digest that is not its saved plan's: expect a failure
 *     before anything is applied, and no infrastructure-apply.v1 outcome; the marker is counted again.
 *
 * The record (docs/gcp-integration/records/<date>-opentofu-non-disclosure-<time>.json) keeps run ids, dispositions and
 * counts, and the marker's SHA-256 only.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const startedAt = new Date().toISOString();
const marker = `SFX-SENTINEL-${crypto.randomBytes(12).toString('hex')}`;
const reference = `sentinel-gcp-opentofu-${startedAt.slice(0, 10).replace(/-/g, '')}`;
const workspace = 'gcp-non-disclosure-probe';

const sh = (line, input) =>
  os.platform() === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { input, encoding: 'utf8', windowsVerbatimArguments: true, maxBuffer: 256 * 1024 * 1024 })
    : spawnSync('sh', ['-c', line], { input, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
/** One governed run as the owner; the input goes on stdin. */
const observe = (capability, input) => {
  const r = sh(`sfx-api capability observe ${capability} --input=- --input-type json --json --timeout 1800`, JSON.stringify(input));
  const runId = /Run ([0-9a-f-]{36})/.exec(r.stderr ?? '')?.[1] ?? null;
  let outcome = null;
  try { outcome = JSON.parse(r.stdout); } catch { outcome = null; }
  return { runId, exit: r.status, outcome, text: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const evidence = (runId) => (runId ? sh(`sfx-api run ${runId} --json --events`) : null);
const count = (text) => (text ?? '').split(marker).length - 1;
const sweep = (run) => {
  const e = evidence(run.runId);
  return { runId: run.runId, cliOutputHits: count(run.text), evidenceChars: (e?.stdout ?? '').length, evidenceHits: count(`${e?.stdout ?? ''}${e?.stderr ?? ''}`) };
};

const record = { record: 'opentofu-non-disclosure', reference, markerSha256: crypto.createHash('sha256').update(marker).digest('hex'), workspace, startedAt, steps: /** @type {any[]} */ ([]) };
const finish = (code) => {
  record.endedAt = new Date().toISOString();
  const dir = path.join(ROOT, 'docs', 'gcp-integration', 'records');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${startedAt.slice(0, 10)}-opentofu-non-disclosure-${startedAt.slice(11, 19).replace(/:/g, '')}Z.json`);
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`record: ${path.relative(ROOT, file)}`);
  process.exit(code);
};

// Q1
const stored = observe('store-credential', { contractId: 'store-credential-request.v1', payload: { referenceName: reference, secret: marker, scope: 'non-disclosure check of the GCP OpenTofu path (not a credential)' } });
record.steps.push({ step: 'Q1 store sentinel', runId: stored.runId, disposition: stored.outcome?.disposition ?? null, ...sweep(stored) });
console.log(`Q1 ${stored.outcome?.disposition ?? 'no receipt'} (run ${stored.runId})`);
if (stored.outcome?.disposition !== 'CREDENTIAL_STORED') finish(2);

// Q2
const probe = fs.readFileSync(path.join(HERE, 'probe', 'non-disclosure.tf'), 'utf8').replace(/\r\n/g, '\n');
const planned = observe('plan-gcp-infrastructure', { workspace, configuration: probe, credentialReference: reference });
const q2 = { step: 'Q2 plan with the sentinel', status: planned.outcome?.status ?? null, redactionExercised: JSON.stringify(planned.outcome ?? {}).includes('[GOOGLE_CREDENTIALS]'), ...sweep(planned) };
record.steps.push(q2);
console.log(`Q2 ${q2.status} (run ${q2.runId}); marker in CLI output ${q2.cliOutputHits}, in retained evidence ${q2.evidenceHits} of ${q2.evidenceChars} characters; redaction exercised: ${q2.redactionExercised}`);

// Q3
const guarded = observe('plan-gcp-infrastructure', { workspace, configuration: `${probe}\n# Q3\nprovider "google" {\n  alias       = "q3"\n  credentials = "not-a-credential"\n}\n`, credentialReference: reference });
const q3 = { step: 'Q3 credentials attribute in the configuration', refusedAtAdmission: !['PLANNED', 'PLAN_FAILED'].includes(guarded.outcome?.status), status: guarded.outcome?.status ?? null, runId: guarded.runId, exit: guarded.exit, detail: guarded.text.slice(0, 400), ...sweep(guarded) };
record.steps.push(q3);
console.log(`Q3 ${q3.refusedAtAdmission ? 'refused at admission' : `ran (${q3.status}): the not-pattern is not enforced`}`);

// Q4
const refused = observe('apply-gcp-infrastructure-plan', { workspace, planDigest: `${'A'.repeat(43)}=`, credentialReference: reference });
const q4 = { step: 'Q4 apply with a digest that is not the saved plan', outcomeContract: refused.outcome?.contractId ?? null, status: refused.outcome?.status ?? null, refusedBeforeApply: refused.outcome?.contractId !== 'infrastructure-apply.v1', detail: refused.outcome ? null : refused.text.slice(0, 400), ...sweep(refused) };
record.steps.push(q4);
console.log(`Q4 ${q4.refusedBeforeApply ? 'refused before apply' : `NOT refused (${q4.status})`} (run ${q4.runId}); marker hits ${q4.cliOutputHits + q4.evidenceHits}`);

const hits = record.steps.reduce((n, s) => n + (s.cliOutputHits ?? 0) + (s.evidenceHits ?? 0), 0);
record.verdict = hits === 0 && q2.status === 'PLAN_FAILED' && q4.refusedBeforeApply ? 'NON_DISCLOSURE_QUALIFIED' : 'NOT_QUALIFIED';
console.log(`verdict ${record.verdict}${hits ? `: the marker appeared ${hits} time(s); do not run F3` : ''}`);
finish(record.verdict === 'NON_DISCLOSURE_QUALIFIED' ? 0 : 2);

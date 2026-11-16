// Estate flight revision 5: the foundation declared through the estate's existing flight capabilities and authoring path.
// Every request is built here, in memory, and bound in the plan by its input digest.
//   node requests.mjs digests                  print every request's canonical input digest (nothing is called)
//   node requests.mjs <step>                   apply that step's requests in order, one attempt each; stop at the first unmet
//     steps: declare-release, hold-review, prove-primary-flight, qualify-review
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { canonicalDigest, canonicalJson } from '../../../../src/lib/authoring.js';

const repo = new URL('../../../../', import.meta.url);
const here = (f) => new URL(f, import.meta.url);
const P = '565de6d4-ebcd-408b-9359-04d21dc62183';
const OWNER_STATEMENT = process.env.OWNER_STATEMENT ?? '';
const sha = (t) => `sha256:${crypto.createHash('sha256').update(t, 'utf8').digest('hex')}`;
const verify = (kind) => ({ verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: kind, includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } });

// The release document and its record.
const release = JSON.parse(execFileSync(process.execPath, ['scripts/flight/release.mjs', '5111a03'], { cwd: repo, encoding: 'utf8' }));
const releaseRecord = { contractId: 'declared-change.v1', changeKind: 'content-artifact-change', payload: { contractId: 'content-artifact-change.v1', artifactKind: `flight-foundation-release:${release.foundation.id}:v${release.foundation.version}`, text: canonicalJson(release), ...verify('content-artifact-change') } };

// The review revision through engineering-change.
const sql = fs.readFileSync(here('review_flight_plan_step.sql'), 'utf8').replace(/\r\n/g, '\n');
const note = 'flight frontier-flight-foundation-estate-20261115 rev 5: analysis.review_flight_plan_step holds foundation-pinned plans to the declared release';
const retainSource = { contractId: 'declared-change.v1', changeKind: 'content-artifact-change', payload: { contractId: 'content-artifact-change.v1', artifactKind: 'engineering-source:analysis.review_flight_plan_step', text: sql, ...verify('content-artifact-change') } };
const engineering = (mode) => ({ contractId: 'declared-change.v1', changeKind: 'engineering-change', payload: { contractId: 'engineering-change.v1', sourceDigest: sha(sql), mode, note, ...verify('engineering-change') } });
const readDefinition = { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: "SELECT (SELECT OBJECT_DEFINITION(OBJECT_ID(N'analysis.review_flight_plan_step')) AS source FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;" };
const reference = { principalId: P, agentId: 'authoring-release-checks-20261115' };

// The primary proof: the DR tool's composition of the primary proof mission (the foundation's normative composer).
const composed = JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', 'flight-work/frontier-flight-foundation-estate-20261115/work/declare-estate-composer/primary-proof-mission.json'], { cwd: repo, encoding: 'utf8' }).stdout);
const x = composed.execution;

// Two tampered projections of the primary plan, each under its own qualification identities with its own promise.
const tamper = (id, mutate) => {
  const steps = JSON.parse(x.record.stepsJson);
  steps[0].promiseId = id;
  mutate(steps);
  const promise = { ...x.promise, promiseId: id };
  const record = { principalId: P, agentId: id, objective: x.record.objective, stepsJson: JSON.stringify(steps) };
  return { id, promiseChange: { ...x.promiseChange, payload: { ...x.promiseChange.payload, artifactKind: `flight-promise:${id}`, text: canonicalJson(promise) } }, record, recordDigest: sha(`${record.objective}\u0000${record.stepsJson}`).slice(7) };
};
const routeCase = tamper('frontier-flight-foundation-qualify-route-20261115', (s) => { s[2].waitWhen = { path: '$.value', equals: [] }; });
const pinCase = tamper('frontier-flight-foundation-qualify-pin-20261115', (s) => { s[0].foundation.digest = `sha256:${'0'.repeat(64)}`; });

export const digests = {
  release: canonicalDigest(release), releaseRecord: canonicalDigest(releaseRecord),
  sqlSource: sha(sql), retainSource: canonicalDigest(retainSource), preflight: canonicalDigest(engineering('preflight')), commit: canonicalDigest(engineering('commit')), readDefinition: canonicalDigest(readDefinition),
  primary: { planDigest: composed.plan.digest, recordDigest: x.recordDigest, promiseChange: canonicalDigest(x.promiseChange), record: canonicalDigest(x.record) },
  routeCase: { promiseChange: canonicalDigest(routeCase.promiseChange), record: canonicalDigest(routeCase.record), recordDigest: routeCase.recordDigest },
  pinCase: { promiseChange: canonicalDigest(pinCase.promiseChange), record: canonicalDigest(pinCase.record), recordDigest: pinCase.recordDigest },
};

const step = process.argv[2];
if (step === 'digests') { console.log(JSON.stringify(digests, null, 1)); process.exit(0); }
const { observe } = await import('../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs');
const call = async (label, capability, input, accept, opts) => {
  const r = await observe(capability, input, opts ?? { timeout: 300 });
  const met = r.exitCode === 0 && accept(r.output);
  console.log(JSON.stringify({ step: label, runId: r.runId, exitCode: r.exitCode, met, output: r.output, error: r.error || undefined }).slice(0, 900));
  if (!met) process.exit(1);
  return r.output;
};
const findings = (o) => JSON.stringify((o?.findings ?? []).map((f) => f.code).sort());

if (step === 'declare-release') {
  await call('retain-release', 'apply-declared-change', releaseRecord, (o) => o?.disposition === 'COMMITTED');
} else if (step === 'hold-review') {
  const before = await call('reference-before', 'review-flight-plan', reference, (o) => !!o?.verdict, { timeout: 120 });
  await call('retain-source', 'apply-declared-change', retainSource, (o) => o?.disposition === 'COMMITTED');
  await call('preflight', 'apply-declared-change', engineering('preflight'), (o) => o?.disposition === 'COMMITTED' || o?.disposition === 'PREFLIGHT_PASSED' || o?.disposition === 'ADMITTED');
  await call('commit', 'apply-declared-change', engineering('commit'), (o) => o?.disposition === 'COMMITTED');
  // Storage writes CREATE OR ALTER PROCEDURE as CREATE   PROCEDURE: the read-back compares the text after the first line.
  const body = (t) => t.slice(t.indexOf('\n'));
  await call('read-back', 'sql-database-reader', readDefinition, (o) => body((o?.value?.source ?? '').replace(/\r\n/g, '\n').trim()) === body(sql.trim()), { timeout: 120 });
  await call('reference-after', 'review-flight-plan', reference, (o) => o?.verdict === before.verdict && findings(o) === findings(before), { timeout: 120 });
} else if (step === 'prove-primary-flight') {
  const who = { principalId: P, agentId: x.record.agentId };
  const promiseId = composed.plan.mission.promiseId;
  await call('retain-promise', 'apply-declared-change', x.promiseChange, (o) => o?.disposition === 'COMMITTED');
  const rec = await call('record', 'record-flight-plan', x.record, (o) => o?.planDigest === x.recordDigest);
  await call('read-back', 'read-flight-plan', who, (o) => o?.planDigest === x.recordDigest && o?.stepsJson === x.record.stepsJson, { timeout: 120 });
  await call('review', 'review-flight-plan', { ...who, promiseId }, (o) => o?.verdict === 'CONFORMANT', { timeout: 120 });
  await call('approve', 'approve-flight-plan', { ...who, planDigest: x.recordDigest, ownerStatement: OWNER_STATEMENT }, () => !!OWNER_STATEMENT);
  await call('clearance', 'resolve-flight-clearance', { ...who, promiseId }, (o) => o?.status === 'CLEARED', { timeout: 120 });
  await call('fly', 'fly-flight-plan', { ...who, promiseId, planRevision: rec.planRevision }, (o) => o?.status === 'COMPLETE', { timeout: 900 });
  await call('closure', 'read-flight-closure', { promiseId }, (o) => o?.verdict === 'PROMISE_CLOSED', { timeout: 120 });
} else if (step === 'qualify-review') {
  await call('draft-review', 'review-flight-plan', { principalId: P, agentId: 'frontier-compose-draft-20261115', promiseId: 'compose-draft-20261115' }, (o) => o?.verdict === 'CONFORMANT', { timeout: 120 });
  for (const [c, code] of [[routeCase, 'ROUTE_NOT_PERMITTED'], [pinCase, 'FOUNDATION_UNDECLARED']]) {
    await call(`${c.id}:promise`, 'apply-declared-change', c.promiseChange, (o) => o?.disposition === 'COMMITTED');
    await call(`${c.id}:record`, 'record-flight-plan', c.record, (o) => o?.planDigest === c.recordDigest);
    await call(`${c.id}:review`, 'review-flight-plan', { principalId: P, agentId: c.id, promiseId: c.id }, (o) => o?.verdict === 'NOT_CONFORMANT' && (o?.findings ?? []).some((f) => f.code === code), { timeout: 120 });
  }
}

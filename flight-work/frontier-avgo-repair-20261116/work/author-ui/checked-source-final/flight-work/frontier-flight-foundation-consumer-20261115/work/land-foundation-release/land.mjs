// Step 6 (land-foundation-release) of flight frontier-flight-foundation-consumer-20261115 revision 2: one consolidated
// local-work evidence record for the revision (its events by step), every run this executor made for it attached (eight
// at a time), the release document of the pushed commit with its canonical digest, the recording completed with the actual
// results and deviations, and one bounded read-back. Takes the run IDs the steps printed as one JSON argument; writes
// nothing to disk.
//   node land.mjs '{"commit":"…","ciRun":"…","health":{…},"runs":{"stepId":["…"]},"events":{"stepId":[…]},"proof":{…},"draft":{…}}'
import { execFileSync } from 'node:child_process';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { retainLocalWork } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/local-evidence.mjs';
import { canonicalDigest } from '../../../../src/lib/authoring.js';

const repo = new URL('../../../../', import.meta.url);
const P = '565de6d4-ebcd-408b-9359-04d21dc62183';
const flight = { agentId: 'frontier-flight-foundation-consumer-20261115', flightRecordingId: 'd015b918-2ab0-4b7b-ba7d-845eda58cf4b', planRevision: 2, planDigest: '2bc97bddffe210bf3a6ec484da6aa69000e82332a7671f8a8ac0f49f158382e6' };
const a = JSON.parse(process.argv[2]);

const release = JSON.parse(execFileSync(process.execPath, ['scripts/flight/release.mjs', a.commit], { cwd: repo, encoding: 'utf8' }));
const releaseDigest = canonicalDigest(release);
console.log(JSON.stringify({ step: 'release', commit: release.commit, foundation: release.foundation, releaseDigest, contracts: release.contracts.length, modules: release.modules.length, corpus: release.corpus.digest }));

const events = Object.entries(a.events).flatMap(([stepId, list]) => list.map((e) => ({ stepId, ...e })));
const runs = [...new Set(Object.values(a.runs).flat())];
const local = await retainLocalWork({ flight, stepId: 'revision-2', title: 'Revision 2: close revision 1, foundation version 2, requalify, prove, land', events, output: { contractId: 'frontier-step-result.v1', release: { commit: release.commit, digest: releaseDigest }, steps: Object.keys(a.events) }, attachRuns: runs, startedAt: a.startedAt });
console.log(JSON.stringify({ step: 'evidence', ...local }));
if (!local.verified) process.exit(1);

const landing = {
  contractId: 'frontier-flight-landing.v1',
  flight: { agentId: flight.agentId, planRevision: 2, planDigest: flight.planDigest, flightRecordingId: flight.flightRecordingId, approval: { run: '1be877ee-fc19-9f7f-a2e7-ba4b5a22e5aa', ownerStatement: 'Proceed.' } },
  disposition: a.disposition,
  release: { document: release, digest: releaseDigest },
  deployment: { commit: a.commit, ciRun: a.ciRun, health: a.health },
  proof: a.proof,
  downstream: a.draft,
  evidence: { localWork: local.runId, attachedRuns: local.attached },
  deviations: a.deviations,
  unanswered: a.unanswered,
};
const done = await observe('complete-flight-recording', { principalId: P, flightRecordingId: flight.flightRecordingId, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ step: 'complete', runId: done.runId, exitCode: done.exitCode, status: done.output?.status ?? done.output, error: done.error || undefined }).slice(0, 600));
if (done.exitCode !== 0) process.exit(1);
const back = await observe('read-flight-recording', { principalId: P, flightRecordingId: flight.flightRecordingId }, { timeout: 120 });
console.log(JSON.stringify({ step: 'read-back', runId: back.runId, exitCode: back.exitCode, answered: back.exitCode === 0, status: back.output?.status ?? back.output?.state ?? null }).slice(0, 600));

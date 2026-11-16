// Estate flight revision 3, step 1 (pin-revision): approve and begin revision 3 with the owner's statement, close revision
// 2 with its actual results (its runs attached eight at a time), and recompute the release digest. One attempt per call.
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { retainLocalWork } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/local-evidence.mjs';
import { canonicalDigest } from '../../../../src/lib/authoring.js';

const P = '565de6d4-ebcd-408b-9359-04d21dc62183', A = 'frontier-flight-foundation-estate-20261115';
const D3 = 'b62b4e1f5f28a8ddcadc94cabf848522a9fd85a4aa252f43410b2d971179d251';
const R2 = { agentId: A, flightRecordingId: '07ae5372-9b04-4ce3-b127-e0564468bfe2', planRevision: 2, planDigest: '1bac96ab8ad54d5adf22c50edcafac50e22583b6004bd356bd7a76edad56f41d' };
const repo = new URL('../../../../', import.meta.url);

const approve = await observe('approve-flight-plan', { principalId: P, agentId: A, planDigest: D3, ownerStatement: 'approved' });
console.log(JSON.stringify({ step: 'approve', runId: approve.runId, exitCode: approve.exitCode, planRevision: approve.output?.planRevision, statement: approve.output?.approval?.ownerStatement }));
if (approve.exitCode !== 0) process.exit(1);
const rec = crypto.randomUUID();
const begin = await observe('begin-flight-recording', { principalId: P, agentId: A, flightRecordingId: rec });
console.log(JSON.stringify({ step: 'begin', runId: begin.runId, exitCode: begin.exitCode, flightRecordingId: rec, status: begin.output?.status }));
if (begin.exitCode !== 0) process.exit(1);

const release = JSON.parse(execFileSync(process.execPath, ['scripts/flight/release.mjs', '5111a03'], { cwd: repo, encoding: 'utf8' }));
console.log(JSON.stringify({ step: 'release', digest: canonicalDigest(release), equal: canonicalDigest(release) === 'sha256:35090585dd0e62279fc130b39cfdab7f99282ed4e9322602e810dd78559faf2e' }));

const runs2 = ['ea7454b4-01c4-16ca-8a8d-e77b75fc8389', 'b54377dc-300c-b0ca-8ea3-5afd3f9ad33e', 'eba55d9b-3d23-095b-1014-dcd2017f43de', '45d2cdff-7eaf-d4d1-bbab-b3f89d612c31', '575f2272-e549-f47a-e454-96481ab413df', '1d8d44ca-29eb-a42f-2f8e-09b87ca92360', '551c3482-12d0-d23d-5ebe-7e1712b9f9cd', 'd66b1cb1-53ea-003c-0e25-a4581cd1221c', '51520222-6f8e-84ac-fc07-a03797c6944e', '15fc156b-92f6-3f51-d597-0d9f2d62c68d'];
const local = await retainLocalWork({ flight: R2, stepId: 'pin-release-and-binding', title: 'Revision 2 step 1: release pinned, the Node binding mechanics discovered; superseded by revision 3', startedAt: '2026-11-15T19:53:57Z',
  events: [
    { at: '2026-11-15T19:54:30Z', kind: 'estate.calls', runs: runs2.slice(2, 6), result: 'approved with the owner statement; recording begun; npm-semver and compose-flight-plan have no capability document (documentInstalled false)' },
    { at: '2026-11-15T19:56:00Z', kind: 'local.compute', result: 'release document of 5111a03: sha256:35090585dd0e62279fc130b39cfdab7f99282ed4e9322602e810dd78559faf2e' },
    { at: '2026-11-15T19:58:00Z', kind: 'estate.calls', runs: runs2.slice(6), result: 'binding pattern: DEPENDENCY + mechanic + PROVIDER (sda-provider-profile.v2) + runner entry and overlay + capability DSL; the API runs capabilities on the C# kernel today (probe language csharp), a Node-only provider answers PROVIDER_LANGUAGE_UNAVAILABLE; the Node runner entry shape' },
    { at: '2026-11-15T20:00:00Z', kind: 'interrupted', result: 'a three-read runtime-selection query was stopped by the owner while running; its runs, if admitted, were not read' },
    { at: '2026-11-15T20:07:06Z', kind: 'finding', result: 'step 2 of revision 2 was not deterministic (module resolution and Node delivery unknown at planning); its discoveries are bound in revision 3 (run 49778d76) with every step 2 request by input digest' },
  ],
  output: { contractId: 'frontier-step-result.v1', stepId: 'pin-release-and-binding', acceptance: 'MET (release, binding pattern and target availability by run ID)' }, attachRuns: runs2 });
console.log(JSON.stringify({ step: 'retain-revision-2', runId: local.runId, verified: local.verified, attached: local.attached }));
const landing = { contractId: 'frontier-flight-landing.v1', flight: R2, disposition: 'SUPERSEDED_PARTIAL', supersededBy: { planRevision: 3, planDigest: D3, recordRun: '49778d76-0089-3f7e-0808-bebad19f672d', approvalRun: approve.runId, ownerStatement: 'approved', flightRecordingId: rec },
  steps: [{ stepId: 'pin-release-and-binding', state: 'MET', evidence: local.runId }, ...['declare-estate-composer', 'prove-primary-flight', 'qualify-conformance', 'hold-review-to-foundation', 'land-estate-declaration'].map((stepId) => ({ stepId, state: 'NOT_RUN' }))],
  reason: 'Step 2 was not deterministic: it named the module invocation port and Node delivery without the mechanics, which step 1 discovered. Revision 3 binds the discoveries and every step 2 request by input digest. Nothing was declared under revision 2.',
  claims: 'No declaration, composition or proof flight is claimed for revision 2.' };
const done = await observe('complete-flight-recording', { principalId: P, flightRecordingId: R2.flightRecordingId, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ step: 'complete-revision-2', runId: done.runId, exitCode: done.exitCode, status: done.output?.status }));

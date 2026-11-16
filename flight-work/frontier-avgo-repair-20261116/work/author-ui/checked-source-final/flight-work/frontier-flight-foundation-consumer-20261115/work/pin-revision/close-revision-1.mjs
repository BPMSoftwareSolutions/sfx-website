// Revision 2 step 1.2 (pin-revision): close revision 1 of flight frontier-flight-foundation-consumer-20261115 with its
// actual results. Retains revision 1's step 6 account (the deployment) on its recording, completes that recording as
// superseded by revision 2 with what ran and what did not, and reads it back. Prints one JSON line per call.
import { spawnSync } from 'node:child_process';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { foundationPin } from '../../../../src/lib/flight.js';

const repo = new URL('../../../../', import.meta.url);
const P = '565de6d4-ebcd-408b-9359-04d21dc62183';
const rec = '6687dc95-899a-43db-b555-43058ecf86f6';

const retained = spawnSync(process.execPath, ['flight-work/frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/step-evidence.mjs', 'flight-work/frontier-flight-foundation-consumer-20261115/work/deploy-and-prove-dr/account-revision-1.json'], { cwd: repo, encoding: 'utf8' });
const step6 = JSON.parse(retained.stdout.trim().split('\n').pop());
console.log(JSON.stringify({ step: 'retain-step-6', ...step6 }));
if (!step6.verified) process.exit(1);

const landing = {
  contractId: 'frontier-flight-landing.v1',
  flight: { agentId: 'frontier-flight-foundation-consumer-20261115', planRevision: 1, planDigest: '6dce6b0887326093f5960efc50b10f869938153aafef8880061c7ae7ab945b5b', flightRecordingId: rec },
  disposition: 'SUPERSEDED_PARTIAL',
  supersededBy: { planRevision: 2, planDigest: '2bc97bddffe210bf3a6ec484da6aa69000e82332a7671f8a8ac0f49f158382e6', recordRun: '346458dd-291e-e481-c2bb-145478709e11', approvalRun: '1be877ee-fc19-9f7f-a2e7-ba4b5a22e5aa', ownerStatement: 'Proceed.', flightRecordingId: 'd015b918-2ab0-4b7b-ba7d-845eda58cf4b' },
  reason: 'Before any plan pinned foundation version 1, comparing the deployed release with the estate declaration plan found gaps the estate would inherit: no contract for the composition answer or the release document; the closed mission contract as the composer input (six refusal codes unreachable for an estate composer); an unpinned size bound and schema evaluator; serialization text that does not state the implemented key order; Frontier actions without input and output contracts; no record digest or promise retention request in the projection. Revision 2 closes them as foundation version 2.',
  steps: [
    { stepId: 'pin-inputs', state: 'MET', evidence: 'local-caf37df7-ed35-42c5-85b8-50f94cbb2f58' },
    { stepId: 'establish-policy', state: 'MET', evidence: 'local-db8d05f7-20cd-4a35-83ab-3b09d38d8680' },
    { stepId: 'contracts-first', state: 'MET', evidence: 'local-5190401e-78cf-48e8-9459-c8660905a8d6' },
    { stepId: 'implement-composer', state: 'MET', evidence: 'local-365a57d5-c757-4ec1-aaf1-fb051850f6d1' },
    { stepId: 'qualify', state: 'MET', evidence: 'local-d747baac-3ed4-4d9a-9200-694c39c06dc0' },
    { stepId: 'deploy-and-prove-dr', state: 'PARTIAL', met: ['6.1: commit 65520fe pushed; CI/CD 43748191390 success; /healthz build 65520fe979ce; /healthz/ready azure-table'], notRun: ['6.2 DR proof flight', '6.3 composition-draft revision 2'], evidence: step6.runId },
    { stepId: 'land-foundation-release', state: 'NOT_RUN' },
  ],
  release: { commit: '65520fe979ce897d33b6ce5859ada253534b4244', foundation: foundationPin, status: 'deployed; never pinned by a recorded plan or declared; superseded by foundation version 2 (revision 2)' },
  deviations: [
    'D1 (contracts-first): the header-plus-steps projection has its own contract flight/executor-plan v1 beside flight/execution v1.',
    'D2 (qualify): the local npm install cannot start (npm-cli.js missing); npm run typecheck was run as its script, tsc -p ., directly.',
    'D3 (establish-policy, corrected in qualify): the acceptance was first checked for alternate plan-read paths only; four flight-step route prescriptions in docs/authoring-flight-foundation.md were then aligned with the policy.',
    'D4 (deploy-and-prove-dr): the docs/testing.md registration was made in the release commit instead of step 7.',
    'D5 (implement-composer): the projection differs from the plan text: the header foundation member also carries class, bindings and subject, and the promise obligations are the mission obligations with the covering steps {stepId, expect} as evidence, not the foundation step obligations plus the mission outputs.',
  ],
  claims: 'No DR proof flight, downstream record or landed release is claimed for revision 1.',
};
const done = await observe('complete-flight-recording', { principalId: P, flightRecordingId: rec, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ step: 'complete', runId: done.runId, exitCode: done.exitCode, output: done.output, error: done.error || undefined }).slice(0, 800));
if (done.exitCode !== 0) process.exit(1);
const back = await observe('read-flight-recording', { principalId: P, flightRecordingId: rec }, { timeout: 120 });
const o = back.output ?? {};
console.log(JSON.stringify({ step: 'read-back', runId: back.runId, exitCode: back.exitCode, keys: Object.keys(o), status: o.status ?? o.state, completedAt: o.completedAt ?? o.completed_at, responseMatches: (o.frontierResponse ?? o.frontier_response) === JSON.stringify(landing) }).slice(0, 800));

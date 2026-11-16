// Estate flight revision 5, step 6: complete the recording with the actual results, each by run ID (one call).
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const commit = process.argv[2];
const landing = {
  contractId: 'frontier-flight-landing.v1',
  flight: { agentId: 'frontier-flight-foundation-estate-20261115', planRevision: 5, planDigest: '83d067d71585c3be44c7873681f01bf7fafae12cb40e4924b19ed8de78cb3cc5', flightRecordingId: '1ddc8c3f-6ec5-45ac-817d-9bfed36b2dce', approval: { run: 'ae3fb5cb-09bb-fd4b-9dbd-0f695ed41b44', ownerStatement: 'approve' } },
  disposition: 'LANDED',
  release: { artifactKind: 'flight-foundation-release:sidefx-flight-foundation:v2', contentDigest: 'sha256:35090585dd0e62279fc130b39cfdab7f99282ed4e9322602e810dd78559faf2e', run: '6d961cba-66ea-2862-e6da-5b6947f36d59' },
  steps: [
    { stepId: 'pin-revision', state: 'MET', runs: ['b3b4e1a6-12cb-0eb3-4c67-ede51cab0741', 'bb035ba4-77be-5bb4-9761-750e2098bc7c', 'ae3fb5cb-09bb-fd4b-9dbd-0f695ed41b44', 'a2f1a376-b889-a7a8-ddc5-c16bad2e84af'], note: 'revision 5 recorded, read back, approved ("approve"), recording begun; release digest equal' },
    { stepId: 'declare-release', state: 'MET', runs: ['6d961cba-66ea-2862-e6da-5b6947f36d59'], note: 'release document retained, COMMITTED (content sha256:35090585)' },
    { stepId: 'hold-review-to-foundation', state: 'MET', runs: ['4ae978fa-af7e-3cba-7dbd-ef024de50ef8', '152e605e-b838-4883-5e9f-ea94e7d64261', '9178464e-6180-357b-b32b-69dbaf80a0d5', '6b493a3a-66fe-e7f0-8efe-10848f40d787', 'c7c0eff7-d2a6-4079-b8bd-8a7ae6fb98c6', 'a8a99ad7-42ba-e046-0970-fcde26626d64', '3bdf0382-5bec-bf48-74aa-1430abcf9b67'],
      note: 'reference plan CONFORMANT before (4ae978fa); source retained (f42857de); engineering-change preflight APPLIED_AND_ROLLED_BACK and commit APPLIED; the installed body equals the source (a8a99ad7; storage writes CREATE OR ALTER as CREATE); reference plan CONFORMANT, no findings, after (3bdf0382)' },
    { stepId: 'prove-primary-flight', state: 'MET', runs: ['526a3c9a-0a12-b8ea-6016-33dd80da6288', 'a07b74b1-71ef-e92e-5c45-6388a4120cfc', 'dcefd50e-e01a-9ede-0901-68ac4e703b62', '6151ed01-779a-c810-676a-2f993eeff670', '996c094e-a3b6-b774-6195-f2b904a5193d', 'd9d1dd89-8577-3382-3841-f51944100bee', '4825f6e9-7639-7f0b-283d-a584d0f47f9d', 'b5dc9fe9-99ca-1688-05c2-0bffe6866792'],
      note: 'frontier-flight-foundation-primary-proof-20261115: recorded at bab8173a, read back byte-identical, review CONFORMANT under the foundation-held review, clearance CLEARED, fly COMPLETE, closure PROMISE_CLOSED 2/2' },
    { stepId: 'qualify-review', state: 'MET', runs: ['536662c6-74c5-53e6-175b-77e266c9e4ec', '9cabbdd3-ae23-5155-90c1-9116a46c2ad9', '6282cc7e-878c-fae3-6272-277ecd4dff77', '55c008a8-69d3-8148-212e-71fd2538e7f9', '122179dc-9f54-0712-9a98-26e1b4c9cf02', 'a27f3d0a-ef41-23c5-57b4-844f86b1c916', '94cd30a6-0119-4a7c-5b26-fe2f7dcea382'],
      note: 'composition-draft revision 2 CONFORMANT (Frontier steps reviewed by their action pin); route case NOT_CONFORMANT ROUTE_NOT_PERMITTED (read-dsl-pin waitWhen); pin case NOT_CONFORMANT FOUNDATION_UNDECLARED' },
    { stepId: 'land-estate-declaration', state: 'MET', commit, note: 'working files committed and pushed; this completion' },
  ],
  deviations: [
    'D1: the scripted read-back compared the full text and answered false (c7c0eff7) because storage writes CREATE OR ALTER PROCEDURE as CREATE   PROCEDURE; the body comparison (a8a99ad7) equals the source, and the script now compares the body',
    'D2: the reference after-review ran as its own call (3bdf0382) after a script patch did not apply; its result is the planned acceptance',
    'D3: evidence is referenced by run ID in this landing; no per-run attachment, at the owner direction to run no expensive processes',
  ],
  result: 'The flight foundation release v2 is declared in the estate; the existing review-flight-plan holds foundation-pinned plans to it; a foundation-composed plan was reviewed CONFORMANT and flown to COMPLETE by the existing estate flight capabilities.',
};
const done = await observe('complete-flight-recording', { principalId: '565de6d4-ebcd-408b-9359-04d21dc62183', flightRecordingId: landing.flight.flightRecordingId, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ step: 'complete', runId: done.runId, exitCode: done.exitCode, status: done.output?.status }));

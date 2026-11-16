// Close both foundation flights with one completion call each (no attach loops, no read-back): the consumer flight
// revision 2 LANDED with its release document, and the estate flight revision 4 STOPPED at the owner's direction. Each
// landing references its runs by ID.
import { execFileSync } from 'node:child_process';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { canonicalDigest } from '../../../../src/lib/authoring.js';

const P = '565de6d4-ebcd-408b-9359-04d21dc62183';
const repo = new URL('../../../../', import.meta.url);
const release = JSON.parse(execFileSync(process.execPath, ['scripts/flight/release.mjs', '5111a03'], { cwd: repo, encoding: 'utf8' }));

const consumer = {
  contractId: 'frontier-flight-landing.v1',
  flight: { agentId: 'frontier-flight-foundation-consumer-20261115', planRevision: 2, planDigest: '2bc97bddffe210bf3a6ec484da6aa69000e82332a7671f8a8ac0f49f158382e6', flightRecordingId: 'd015b918-2ab0-4b7b-ba7d-845eda58cf4b', approval: { run: '1be877ee-fc19-9f7f-a2e7-ba4b5a22e5aa', ownerStatement: 'Proceed.' } },
  disposition: 'LANDED',
  release: { document: release, digest: canonicalDigest(release) },
  deployment: { commit: '5111a03552b28bd4e7b1468c56ed5b12c8c89bb9', ciRun: '43754546280', ci: 'success', healthz: { build: '5111a03552b2' }, ready: { store: 'azure-table' } },
  steps: [
    { stepId: 'pin-revision', state: 'MET', runs: ['346458dd-291e-e481-c2bb-145478709e11', 'ada8d753-907e-c7a4-1702-bda51acf2f44', '53ea8271-8c6d-9abf-f8c4-d6362c005650', '1be877ee-fc19-9f7f-a2e7-ba4b5a22e5aa', '072195c8-cfaf-70b7-91cc-397fed5749e7', 'c175cb18-2488-7bfc-cd9f-841c08df45d6'], note: 'revision 1 completed SUPERSEDED_PARTIAL; its read-back 0f6d0a05 never answered' },
    { stepId: 'revise-contracts', state: 'MET', note: 'flight contracts v2; composition-request, composition, release v1; response v4; version gate against 65520fe passed' },
    { stepId: 'revise-composer', state: 'MET', note: 'Frontier contracts; unavailable answer; recordDigest and promiseChange; release entry point; DR and release tools' },
    { stepId: 'requalify', state: 'MET', note: '17 flight cases and 21 authoring-flight cases meet every fact; tests 706/706; generate, typecheck, compat, diff-check 0' },
    { stepId: 'deploy-and-prove-dr', state: 'MET', runs: ['d8934c26-aed2-6a7f-4394-47a7d2a44109', '3abf5153-d66c-7316-55ec-34402bc8064e', '12ac6031-50d2-c9f8-31d5-8234e321e97e', '998d198a-d46f-176f-9743-d0b34f79693f', 'a34fd60e-e4ae-dc5e-2f1a-5a53e9bfb902', 'aa1a6818-99e9-621c-70ee-fb06a2cd6cde', '4c354a29-238a-5f7b-923a-b517c87e5478', '7ddd6ce0-32ed-ac2c-6490-429ead10f894', '62523f74-0e4d-62e0-bba4-35b03ada9b06', '47a21613-47de-e3ea-18b2-1a2997141b7a', '011ead04-9173-b915-20cc-7d841ae3b0f2', '76072957-2fb0-5ecf-41c9-7aa95470c7b9'],
      note: 'DR proof flight COMPLETE (fly 4c354a29), PROMISE_CLOSED 2/2 (closure 7ddd6ce0), review CONFORMANT, clearance CLEARED; composition-draft revision 2 recorded at adbecde9, review NOT_CONFORMANT (four STEP_CAPABILITY_UNKNOWN on Frontier steps); commit 5111a03 pushed, CI 43754546280 success, healthz 5111a03552b2, ready azure-table' },
    { stepId: 'land-foundation-release', state: 'MET', note: 'release document of 5111a03 retained in this landing with its canonical digest; no working files of this flight remained to push' },
  ],
  deviations: [
    'D1: a schema judge that cannot finish answers unavailable, never a refusal (owner inspection); the revision 2 text said refused',
    'D2: one release entry point (src/lib/flight-release.js composeRequest), the vocabulary judge moved to src/lib (owner inspection)',
    'D3: the proofs ran before the single push; one push instead of two',
    'D4: the local npm install cannot start; typecheck run as tsc -p . directly',
    'D5: evidence is referenced by run ID in this landing; per-run attachment and the read-back were not run, at the owner direction to run no expensive processes',
  ],
};
const estate = {
  contractId: 'frontier-flight-landing.v1',
  flight: { agentId: 'frontier-flight-foundation-estate-20261115', planRevision: 4, planDigest: '920eae3f57a1492016ecafe3c8590eeab183797f47a5bcc833aa56b1c1dcd6be', flightRecordingId: '5e82930b-bff9-403c-88b5-f453e8054ad4', approval: { run: '20815a8f-b564-78bf-3cfb-1db2b704d514', ownerStatement: 'approved.' } },
  disposition: 'STOPPED',
  steps: [
    { stepId: 'pin-revision', state: 'MET', runs: ['20815a8f-b564-78bf-3cfb-1db2b704d514', '1ceea6d6-b835-ab5c-782a-43e189cf482d', '6ef3b35e-c982-0ef3-87d7-393c4412c949'], note: 'revision 3 completed SUPERSEDED_PARTIAL; release digest equal' },
    { stepId: 'declare-estate-composer', state: 'STOPPED', runs: ['76e4b213-f88d-f0de-0775-69f45ff5ddd0', '09732ea0-e868-1066-cc2d-0fde16a5b639', '428dad65-7325-d931-86e1-fa4598ab78d8', 'e308e603-e18a-e30b-10fb-50e370b727e4', 'c5e2ba4f-5265-1d9b-08d8-5b067df938f2', '37ad4983-651f-3627-bb94-e43a129284c8', '225e0a85-a8ec-c161-f0f2-d73f44f8bdf4', '42f9822f-665c-9ef2-a42e-d6bb32c0cabb', '7cdb8dfe-dc44-63b1-99d7-6c503d129af3'],
      note: 'requests 1-8 met (the C# declarations committed); request 9 failed: node could not be started on the C# kernel (CELL_EXECUTION_FAILED, run 7cdb8dfe)' },
    ...['prove-primary-flight', 'qualify-conformance', 'hold-review-to-foundation', 'land-estate-declaration'].map((stepId) => ({ stepId, state: 'NOT_RUN' })),
  ],
  reason: 'Stopped at the owner direction: the existing, authored estate flight capabilities are the primary path and already fly foundation-composed plans (DR proof COMPLETE, PROMISE_CLOSED). No new estate composer, binding or runtime is built.',
  leftInEstate: 'unused: DEPENDENCY sfx-flight-foundation, mechanics compose-flight-plan-port.v1 and compose-flight-plan-csharp-port.v1, PROVIDERs sfx-flight-foundation-compose and sfx-flight-foundation-compose-csharp with their runner entries, capability compose-flight-plan',
  claims: 'No estate composition, primary proof flight or review revision is claimed.',
};
const [a, b] = await Promise.all([
  observe('complete-flight-recording', { principalId: P, flightRecordingId: consumer.flight.flightRecordingId, frontierResponse: JSON.stringify(consumer) }),
  observe('complete-flight-recording', { principalId: P, flightRecordingId: estate.flight.flightRecordingId, frontierResponse: JSON.stringify(estate) }),
]);
console.log(JSON.stringify({ consumer: { runId: a.runId, exitCode: a.exitCode, status: a.output?.status, releaseDigest: consumer.release.digest }, estate: { runId: b.runId, exitCode: b.exitCode, status: b.output?.status } }));

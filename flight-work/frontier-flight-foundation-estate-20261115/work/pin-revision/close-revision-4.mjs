// Estate flight revision 4: closed as stopped at the owner's direction ("we already have flight capabilities working and
// authored in the estate. You're approach is blocking us. Stop it"). Its runs are attached eight at a time and the
// recording is completed with the actual results. One attempt per call.
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { retainLocalWork } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/local-evidence.mjs';

const P = '565de6d4-ebcd-408b-9359-04d21dc62183';
const R4 = { agentId: 'frontier-flight-foundation-estate-20261115', flightRecordingId: '5e82930b-bff9-403c-88b5-f453e8054ad4', planRevision: 4, planDigest: '920eae3f57a1492016ecafe3c8590eeab183797f47a5bcc833aa56b1c1dcd6be' };
const planning = ['9bc8110f-4e94-5c02-8497-749c5017645b', '7c443f2c-352a-87ee-45f9-d0ee2b6fec70', '0c0cadc9-44da-db67-1fb5-86c311b5f91f', 'e596a9f3-db51-13ae-f670-c4073fed97a1', '92cc728c-53e8-0313-08b3-2d832d339b0e', '0ebdcdf2-5a06-a0e7-0c41-5e04cb76d575', '8d67e5c4-58a8-d65b-6086-5ffa7d85dde3'];
const open = ['20815a8f-b564-78bf-3cfb-1db2b704d514', '1ceea6d6-b835-ab5c-782a-43e189cf482d', '6ef3b35e-c982-0ef3-87d7-393c4412c949'];
const declared = ['76e4b213-f88d-f0de-0775-69f45ff5ddd0', '09732ea0-e868-1066-cc2d-0fde16a5b639', '428dad65-7325-d931-86e1-fa4598ab78d8', 'e308e603-e18a-e30b-10fb-50e370b727e4', 'c5e2ba4f-5265-1d9b-08d8-5b067df938f2', '37ad4983-651f-3627-bb94-e43a129284c8', '225e0a85-a8ec-c161-f0f2-d73f44f8bdf4', '42f9822f-665c-9ef2-a42e-d6bb32c0cabb'];
const local = await retainLocalWork({ flight: R4, stepId: 'declare-estate-composer', title: 'Revision 4: the C# declarations committed; the composition could not start node on the kernel; stopped at the owner direction', startedAt: '2026-11-15T20:28:10Z',
  events: [
    { at: '2026-11-15T20:28:10Z', kind: 'estate.calls', runs: planning, result: 'planning reads (opentofu-cli acquire, existing node-from-C# programs) and revision 4 recorded and read back' },
    { at: '2026-11-15T20:31:00Z', kind: 'estate.calls', runs: open, result: 'revision 4 approved ("approved."), recording begun; revision 3 completed SUPERSEDED_PARTIAL; release digest equal' },
    { at: '2026-11-15T20:33:00Z', kind: 'estate.calls', runs: declared, result: 'the eight C# requests met at their planned input digests: DEPENDENCY with the csharp program, mechanic compose-flight-plan-csharp-port.v1, PROVIDER sfx-flight-foundation-compose-csharp, runner entry and overlay, DSL 17fcffa5 compiled, compose-flight-plan document sha256:b450223d, variants, read back' },
    { at: '2026-11-15T20:35:00Z', kind: 'estate.call', runs: ['7cdb8dfe-dc44-63b1-99d7-6c503d129af3'], state: 'failed', result: "request 9: CELL_EXECUTION_FAILED: An error occurred trying to start process 'node' with working directory '/opt/sfx/kernel/244e0129...'. No such file or directory" },
    { at: '2026-11-15T20:45:00Z', kind: 'owner', result: 'the owner stopped the approach: the existing, authored estate flight capabilities are the primary path; no new estate composer, binding or runtime' },
  ],
  output: { contractId: 'frontier-step-result.v1', stepId: 'declare-estate-composer', acceptance: 'NOT MET: requests 1-8 met; request 9 failed (node not on the C# kernel PATH); stopped at the owner direction' }, attachRuns: [...planning, ...open, ...declared, '7cdb8dfe-dc44-63b1-99d7-6c503d129af3'] });
console.log(JSON.stringify({ step: 'retain-revision-4', runId: local.runId, verified: local.verified, attached: local.attached }));
const landing = { contractId: 'frontier-flight-landing.v1', flight: R4, disposition: 'STOPPED',
  steps: [{ stepId: 'pin-revision', state: 'MET' }, { stepId: 'declare-estate-composer', state: 'STOPPED', met: ['requests 1-8: the C# declarations committed at their planned digests'], actual: "request 9: node could not be started on the C# kernel (CELL_EXECUTION_FAILED, run 7cdb8dfe)", evidence: local.runId },
    ...['prove-primary-flight', 'qualify-conformance', 'hold-review-to-foundation', 'land-estate-declaration'].map((stepId) => ({ stepId, state: 'NOT_RUN' }))],
  reason: 'The owner stopped the approach: the existing, authored estate flight capabilities are the primary path, and they already fly foundation-composed plans (DR proof frontier-flight-foundation-dr-proof-20261115 COMPLETE, PROMISE_CLOSED). No new estate composer, binding or runtime is built.',
  leftInEstate: 'unused: DEPENDENCY sfx-flight-foundation, mechanics compose-flight-plan-port.v1 and compose-flight-plan-csharp-port.v1, PROVIDERs sfx-flight-foundation-compose and sfx-flight-foundation-compose-csharp with their runner entries, capability compose-flight-plan',
  claims: 'No estate composition, primary proof flight or review revision is claimed.' };
const done = await observe('complete-flight-recording', { principalId: P, flightRecordingId: R4.flightRecordingId, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ step: 'complete-revision-4', runId: done.runId, exitCode: done.exitCode, status: done.output?.status }));

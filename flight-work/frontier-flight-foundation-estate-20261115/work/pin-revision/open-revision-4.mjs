// Estate flight revision 4, step 1 (pin-revision): approve and begin revision 4 with the owner's statement, close
// revision 3 with its actual results (its runs attached eight at a time), and recompute the release digest.
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { retainLocalWork } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/local-evidence.mjs';
import { canonicalDigest } from '../../../../src/lib/authoring.js';

const P = '565de6d4-ebcd-408b-9359-04d21dc62183', A = 'frontier-flight-foundation-estate-20261115';
const D4 = '920eae3f57a1492016ecafe3c8590eeab183797f47a5bcc833aa56b1c1dcd6be';
const R3 = { agentId: A, flightRecordingId: '80d5556d-66e9-4a5a-90ba-3ddd4435e2cb', planRevision: 3, planDigest: 'b62b4e1f5f28a8ddcadc94cabf848522a9fd85a4aa252f43410b2d971179d251' };
const repo = new URL('../../../../', import.meta.url);

const approve = await observe('approve-flight-plan', { principalId: P, agentId: A, planDigest: D4, ownerStatement: 'approved.' });
console.log(JSON.stringify({ step: 'approve', runId: approve.runId, exitCode: approve.exitCode, planRevision: approve.output?.planRevision, statement: approve.output?.approval?.ownerStatement }));
if (approve.exitCode !== 0) process.exit(1);
const rec = crypto.randomUUID();
const begin = await observe('begin-flight-recording', { principalId: P, agentId: A, flightRecordingId: rec });
console.log(JSON.stringify({ step: 'begin', runId: begin.runId, exitCode: begin.exitCode, flightRecordingId: rec, status: begin.output?.status }));
if (begin.exitCode !== 0) process.exit(1);
const release = JSON.parse(execFileSync(process.execPath, ['scripts/flight/release.mjs', '5111a03'], { cwd: repo, encoding: 'utf8' }));
const equal = canonicalDigest(release) === 'sha256:35090585dd0e62279fc130b39cfdab7f99282ed4e9322602e810dd78559faf2e';
console.log(JSON.stringify({ step: 'release', digest: canonicalDigest(release), equal }));
if (!equal) process.exit(1);

const declared = ['0439c156-c1b7-8556-e1cb-fb1cab2dd2f4', '9ce96fde-9d61-cde1-64e6-5e6b048e2686', '357d3425-08da-a012-aca6-28741c273be0', '763fdb43-abd6-3a86-b9c3-f14ab92e9585', '9810ffb6-d9cb-a021-dde4-f2ca9eeeaf13', '773b2ef8-9485-264b-c9ca-7c662eebdce9', '3046d13b-e974-a8eb-bd26-93a355a33cd3', '06a1bac1-71c9-a1f2-2818-a5372094c2ac'];
const runs3 = ['49778d76-0089-3f7e-0808-bebad19f672d', 'd3968940-7185-581a-ab3c-305c233876a0', 'b92aee47-5600-e062-13da-25927305d266', '58d6027e-9a81-1d6c-1936-f975269da533', 'ad09f492-a588-ee65-89c3-a59a5127dfd9', ...declared, '3fa28fa8-08dc-b3bd-56a5-7dad55a8d05d'];
const local = await retainLocalWork({ flight: R3, stepId: 'declare-estate-composer', title: 'Revision 3: revision 2 closed; the Node declarations committed; the first composition answered on the C# kernel', startedAt: '2026-11-15T20:07:06Z',
  events: [
    { at: '2026-11-15T20:12:00Z', kind: 'estate.calls', runs: runs3.slice(0, 5), result: 'revision 3 recorded and approved ("approved"); recording begun; revision 2 retained (local-9d403639) and completed SUPERSEDED_PARTIAL; release digest equal' },
    { at: '2026-11-15T20:13:00Z', kind: 'local.check', result: 'the eight step 2 requests rebuilt by build.mjs equal the plan input digests' },
    { at: '2026-11-15T20:14:00Z', kind: 'estate.calls', runs: declared, result: 'the eight Node declarations committed at their planned digests: DEPENDENCY 3c659ecf, mechanic compose-flight-plan-port.v1, PROVIDER 8cefdae7, runner entry and overlay, DSL 9850a464 compiled, compose-flight-plan document sha256:86511ba4, variants, read back' },
    { at: '2026-11-15T20:15:00Z', kind: 'estate.call', runs: ['3fa28fa8-08dc-b3bd-56a5-7dad55a8d05d'], state: 'refused', result: "request 9: PROVIDER_LANGUAGE_UNAVAILABLE: 'sfx-flight-foundation-compose' is declared for 'node', not 'csharp'. The owner directed: Declare it through C#." },
  ],
  output: { contractId: 'frontier-step-result.v1', stepId: 'declare-estate-composer', acceptance: 'NOT MET: requests 1-8 met; request 9 answered the runtime refusal PROVIDER_LANGUAGE_UNAVAILABLE' }, attachRuns: runs3 });
console.log(JSON.stringify({ step: 'retain-revision-3', runId: local.runId, verified: local.verified, attached: local.attached }));
const landing = { contractId: 'frontier-flight-landing.v1', flight: R3, disposition: 'SUPERSEDED_PARTIAL', supersededBy: { planRevision: 4, planDigest: D4, recordRun: '0ebdcdf2-5a06-a0e7-0c41-5e04cb76d575', approvalRun: approve.runId, ownerStatement: 'approved.', flightRecordingId: rec },
  steps: [{ stepId: 'pin-revision', state: 'MET' }, { stepId: 'declare-estate-composer', state: 'STOPPED', met: ['requests 1-8: the Node declarations committed at their planned digests'], actual: "request 9 answered PROVIDER_LANGUAGE_UNAVAILABLE ('declared for node, not csharp'), run 3fa28fa8", evidence: local.runId },
    ...['prove-primary-flight', 'qualify-conformance', 'hold-review-to-foundation', 'land-estate-declaration'].map((stepId) => ({ stepId, state: 'NOT_RUN' }))],
  reason: 'The API runs capabilities on the C# kernel; the Node profile is declared through to the profile schema boundary. The owner directed the declaration through C#, which revision 4 binds by input digest.',
  claims: 'No composition by the estate, proof flight or review revision is claimed for revision 3.' };
const done = await observe('complete-flight-recording', { principalId: P, flightRecordingId: R3.flightRecordingId, frontierResponse: JSON.stringify(landing) });
console.log(JSON.stringify({ step: 'complete-revision-3', runId: done.runId, exitCode: done.exitCode, status: done.output?.status }));

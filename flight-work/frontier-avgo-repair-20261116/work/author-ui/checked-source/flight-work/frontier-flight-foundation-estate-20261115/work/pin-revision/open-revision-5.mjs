// Estate flight revision 5, step 1 (pin-revision): approve with the owner's statement, begin the recording, and
// recompute the release digest. One attempt per call.
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import { canonicalDigest } from '../../../../src/lib/authoring.js';

const P = '565de6d4-ebcd-408b-9359-04d21dc62183', A = 'frontier-flight-foundation-estate-20261115';
const D5 = '83d067d71585c3be44c7873681f01bf7fafae12cb40e4924b19ed8de78cb3cc5';
const repo = new URL('../../../../', import.meta.url);
const approve = await observe('approve-flight-plan', { principalId: P, agentId: A, planDigest: D5, ownerStatement: 'approve' });
console.log(JSON.stringify({ step: 'approve', runId: approve.runId, exitCode: approve.exitCode, planRevision: approve.output?.planRevision }));
if (approve.exitCode !== 0 || approve.output?.planRevision !== 5) process.exit(1);
const rec = crypto.randomUUID();
const begin = await observe('begin-flight-recording', { principalId: P, agentId: A, flightRecordingId: rec });
console.log(JSON.stringify({ step: 'begin', runId: begin.runId, exitCode: begin.exitCode, flightRecordingId: rec, status: begin.output?.status }));
if (begin.exitCode !== 0) process.exit(1);
const release = JSON.parse(execFileSync(process.execPath, ['scripts/flight/release.mjs', '5111a03'], { cwd: repo, encoding: 'utf8' }));
const equal = canonicalDigest(release) === 'sha256:35090585dd0e62279fc130b39cfdab7f99282ed4e9322602e810dd78559faf2e';
console.log(JSON.stringify({ step: 'release', equal }));
if (!equal) process.exit(1);

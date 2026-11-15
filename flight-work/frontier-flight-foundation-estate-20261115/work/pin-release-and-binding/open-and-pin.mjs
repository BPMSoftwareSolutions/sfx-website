// Estate flight revision 2, step 1 (pin-release-and-binding): approve the verified revision, begin its recording, and
// read the Node module binding pattern concurrently (one bounded attempt each). Prints one JSON line per call.
import crypto from 'node:crypto';
import { observe, runOutput } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const P = '565de6d4-ebcd-408b-9359-04d21dc62183', A = 'frontier-flight-foundation-estate-20261115';
const D = '1bac96ab8ad54d5adf22c50edcafac50e22583b6004bd356bd7a76edad56f41d';
const approve = await observe('approve-flight-plan', { principalId: P, agentId: A, planDigest: D, ownerStatement: "let's get the happy path achieved through the estate" });
console.log(JSON.stringify({ step: 'approve', runId: approve.runId, exitCode: approve.exitCode, statement: approve.output?.approval?.ownerStatement }));
const rec = crypto.randomUUID();
const begin = await observe('begin-flight-recording', { principalId: P, agentId: A, flightRecordingId: rec });
console.log(JSON.stringify({ step: 'begin', runId: begin.runId, exitCode: begin.exitCode, flightRecordingId: rec, status: begin.output?.status }));
const declaration = (id) => observe('read-declared-capability-document', { capabilityId: id, namespaceId: 'sidefx:capabilities' }, { timeout: 120 });
const [semver, target, port, provider] = await Promise.all([declaration('npm-semver'), declaration('compose-flight-plan'), runOutput('a5575e17-af4b-19ce-d222-5c5c112c85d0'), runOutput('cf986952-a1b2-270e-65e7-e67e1bbec5a9')]);
console.log(JSON.stringify({ step: 'npm-semver', runId: semver.runId, exitCode: semver.exitCode, documentDigest: semver.output?.documentDigest, document: semver.output?.document }));
console.log(JSON.stringify({ step: 'compose-flight-plan', runId: target.runId, exitCode: target.exitCode, declared: target.exitCode === 0, error: target.error?.slice(0, 300) }));
console.log(JSON.stringify({ step: 'port-run', runId: 'a5575e17-af4b-19ce-d222-5c5c112c85d0', exitCode: port.exitCode, output: port.output ?? port.text.slice(0, 4000) }));
console.log(JSON.stringify({ step: 'provider-run', runId: 'cf986952-a1b2-270e-65e7-e67e1bbec5a9', exitCode: provider.exitCode, output: provider.output ?? provider.text.slice(0, 4000) }));

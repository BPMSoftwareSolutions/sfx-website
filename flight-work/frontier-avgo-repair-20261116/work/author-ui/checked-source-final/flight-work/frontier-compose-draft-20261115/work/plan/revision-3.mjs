// Flight frontier-compose-draft-20261115, planning: revision 3, the successor of revision 2 after a discovery made before
// revision 2 was approved: grant-store-access's script split the role name on Windows (az answered "unrecognized
// arguments: Blob Data Contributor"). Revision 3 is revision 2's mission (test/fixtures/flight-missions/composition-draft.json)
// with that one script pin moved to the corrected script; nothing else changes. Builds the mission
// (work/plan/mission-revision-3.json), composes it with the release's DR tool and, unless --dry, records it, reads it back
// and reviews it through the existing flight capabilities (one attempt each; the first unmet acceptance stops), then
// writes the review document from the same mission.
//   node revision-3.mjs [--dry]
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const repo = new URL('../../../../', import.meta.url);
const sha = (/** @type {string | Buffer} */ b) => crypto.createHash('sha256').update(b).digest('hex');
const REVISION_2 = { digest: 'adbecde9331dc2dc8038b52e6ac66fa10034aa42b37ed512eb1b1b5c93451515', grantScript: 'sha256:186c619a0319552de18eb8c2bbb0ef945638301e600d7496c82bdd2acb7875aa' };
const MISSION_FILE = 'flight-work/frontier-compose-draft-20261115/work/plan/mission-revision-3.json';

/** One line per check or call; stop on the first unmet acceptance. */
function line(/** @type {string} */ step, /** @type {any} */ r, /** @type {boolean} */ met, /** @type {object} */ detail) {
  console.log(JSON.stringify({ step, runId: r?.runId ?? null, exitCode: r?.exitCode ?? null, met, ...detail }));
  if (!met) { console.log(JSON.stringify({ stopped: step, output: r?.output ?? null, error: r?.error ?? null })); process.exit(1); }
}

// 1. The mission: revision 2's, with grant-store-access at the digest of its script on disk; every other pin must still hold.
const mission = structuredClone(JSON.parse(fs.readFileSync(new URL('test/fixtures/flight-missions/composition-draft.json', repo), 'utf8')).mission);
const grant = mission.steps.find((/** @type {any} */ s) => s.stepId === 'grant-store-access');
grant.action.scriptDigest = `sha256:${sha(fs.readFileSync(new URL(grant.action.script, repo)))}`;
const pinsHold = mission.steps.every((/** @type {any} */ s) => `sha256:${sha(fs.readFileSync(new URL(s.action.script, repo)))}` === s.action.scriptDigest);
line('mission', null, pinsHold && grant.action.scriptDigest !== REVISION_2.grantScript, { grantScript: grant.action.scriptDigest, pinsHold });
fs.writeFileSync(new URL(MISSION_FILE, repo), `${JSON.stringify(mission, null, 2)}\n`);

// 2. Compose revision 3, and revision 2 beside it: revision 2 must compose to its recorded digest and carry the same promise.
const compose = (/** @type {string} */ file) => JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', file], { cwd: repo, encoding: 'utf8' }).stdout);
const answer = compose(MISSION_FILE);
const before = compose('test/fixtures/flight-missions/composition-draft.json');
const x = answer.execution;
line('compose', null, answer.disposition === 'composed' && sha(`${x.record.objective}\u0000${x.record.stepsJson}`) === x.recordDigest,
  { disposition: answer.disposition, foundation: answer.plan?.foundation, planDigest: answer.plan?.digest, recordDigest: x?.recordDigest });
const samePromise = JSON.stringify(before.execution.promiseChange) === JSON.stringify(x.promiseChange);
line('revision-2-basis', null, before.execution.recordDigest === REVISION_2.digest && samePromise, { revision2Digest: before.execution.recordDigest, samePromise });
if (process.argv.includes('--dry')) process.exit(0);

// 3. Record, read back, review. The promise is revision 2's, already retained, so it is not retained again.
const who = { principalId: x.record.principalId, agentId: x.record.agentId };
const recorded = await observe('record-flight-plan', x.record);
line('record', recorded, recorded.exitCode === 0 && recorded.output?.planDigest === x.recordDigest && recorded.output?.planRevision === 3, { planRevision: recorded.output?.planRevision, planDigest: recorded.output?.planDigest });
const back = await observe('read-flight-plan', who, { timeout: 120 });
const b = back.output ?? {};
line('read-back', back, back.exitCode === 0 && b.planRevision === 3 && b.planDigest === x.recordDigest && b.stepsJson === x.record.stepsJson && sha(`${b.objective}\u0000${b.stepsJson}`) === x.recordDigest,
  { planRevision: b.planRevision, planDigest: b.planDigest, bytesIdentical: b.stepsJson === x.record.stepsJson });
const review = await observe('review-flight-plan', { ...who, promiseId: mission.promiseId }, { timeout: 120 });
line('review', review, review.exitCode === 0 && typeof review.output?.verdict === 'string', { verdict: review.output?.verdict, findingCount: review.output?.findingCount, findings: review.output?.findings });

// 4. The review document, generated from the same mission and these runs.
const m = answer.plan.mission;
const cell = (/** @type {unknown} */ v) => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const code = (/** @type {unknown} */ v) => `\`${cell(typeof v === 'string' ? v : JSON.stringify(v))}\``;
const findings = (review.output.findings ?? []).map((/** @type {any} */ f) => `| ${code(f.subject ?? f.stepId ?? '')} | ${code(f.code ?? f.findingCode ?? '')} | ${cell(f.detail ?? f.message ?? JSON.stringify(f))} |`);
const doc = `# Composition draft flight — review

**Status: revision 3 recorded, composed by the flight foundation v${answer.plan.foundation.version}. Estate review: ${review.output.verdict} (${findings.length} findings). Execution awaits the owner's authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | \`${m.agentId}\` |
| Principal | \`${m.principalId}\` |
| Promise | \`${m.promiseId}\` |
| Recorded revision | **3** (record run \`${recorded.runId}\`; read back in \`${back.runId}\`) |
| Recorded digest | \`${x.recordDigest}\` (SHA-256 of \`objective + NUL + stepsJson\`; equal to the composer's \`execution.recordDigest\`) |
| Composition | Mission \`${MISSION_FILE}\`, built by \`work/plan/revision-3.mjs\`, composed by \`scripts/flight/compose.mjs\`; foundation \`${answer.plan.foundation.id}\` v${answer.plan.foundation.version} \`${answer.plan.foundation.digest}\`; plan \`${answer.plan.digest}\` |
| Review | run \`${review.runId}\` |
| Receipts, evidence and transactional data | \`sfx-identity-database\` |

Revision 3 is composed, not written: the estate retains its projection (\`stepsJson\`) at the digest above, and this document is generated from the same mission.

## Revision 3

Revision 3 supersedes revision 2 (digest \`${REVISION_2.digest}\`), which was never approved or flown. It changes one pin: \`grant-store-access\` runs its script at \`${grant.action.scriptDigest}\` instead of \`${REVISION_2.grantScript}\`. Everything else is revision 2's mission (\`test/fixtures/flight-missions/composition-draft.json\`), and the promise is unchanged.

Discovered before revision 2 was approved (2026-11-15):

- **The role name was split.** On Windows, \`az\` is \`az.cmd\`. Node runs it through \`cmd.exe\`, which gets the arguments joined by spaces and unquoted. A read-only \`az role assignment list\` with revision 2's argument passing answered \`unrecognized arguments: Blob Data Contributor\` (exit 2). The corrected script quotes each value on Windows, and the same passing answered the list (\`[]\`).
- **The executor held no blob data role.** Owner on the subscription and User Access Administrator at the root are management roles; neither reads blobs. The account allows public network access with no IP rules, and shared-key access is off, so an Entra data role is the only gate.
- **Role propagation.** A new assignment can take minutes to reach the data plane, and \`prove-store-access\` runs right after \`grant-store-access\` with no wait. The assignment is therefore made before the flight opens, by the owner (the executor's tool policy refused it). Step 1 then answers the existing assignment as it stands, and step 2 lists with a role that has already propagated.

## Objective

${m.objective}

## Steps

| Step | Executor and action | Input | Acceptance | Establishes |
|---|---|---|---|---|
${m.steps.map((/** @type {any} */ s) => `| ${code(s.stepId)} (after ${s.dependsOn.length ? s.dependsOn.map(code).join(', ') : 'none'}) | ${s.executor}: ${code(s.action.script)} at ${code(s.action.scriptDigest.slice(0, 19) + '…')}, input ${code(s.action.input.id)}, output ${code(s.action.output.id)} | ${code(s.input)} | ${code(s.acceptance.path)} equals ${code(s.acceptance.equals)} | ${s.establishes.map(code).join(', ')} |`).join('\n')}

## Obligations

${m.obligations.map((/** @type {any} */ o) => `- ${code(o.obligationId)}: ${o.statement}`).join('\n')}

## Outputs

${(m.outputs ?? []).map((/** @type {any} */ o) => `- ${code(o.name)} from ${code(o.fromStep)} ${code(o.path)}, for ${(o.consumers ?? []).join('; ')}`).join('\n')}

## Constraints

${(m.constraints ?? []).map((/** @type {string} */ c) => `- ${c}`).join('\n')}

## Estate review of revision 3

Verdict **${review.output.verdict}**.

${findings.length ? `| Step | Code | Detail |\n|---|---|---|\n${findings.join('\n')}` : 'No findings.'}
`;
fs.writeFileSync(new URL('flight-work/frontier-compose-draft-20261115/flight-plan-review.md', repo), doc);
console.log(JSON.stringify({ step: 'review-document', chars: doc.length }));

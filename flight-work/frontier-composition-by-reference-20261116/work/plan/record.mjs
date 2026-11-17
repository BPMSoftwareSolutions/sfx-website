// Flight frontier-composition-by-reference-20261116, planning: compose work/plan/mission.json with the release's DR tool,
// retain its promise, record the plan, read it back and review it through the existing flight capabilities (one attempt
// each; the first unmet acceptance stops), then write the review document from the same mission, with the pages the
// flight lands (owner, 2026-11-15: every delivery says what can be observed).
//   node record.mjs [--dry]
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const repo = new URL('../../../../', import.meta.url);
const FLIGHT = 'frontier-composition-by-reference-20261116';
const MISSION_FILE = `flight-work/${FLIGHT}/work/plan/mission.json`;
const SITE = 'https://www.sidefx.io';
const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
function line(step, r, met, detail) {
  console.log(JSON.stringify({ step, runId: r?.runId ?? null, exitCode: r?.exitCode ?? null, met, ...detail }));
  if (!met) { console.log(JSON.stringify({ stopped: step, output: r?.output ?? null, error: r?.error ?? null })); process.exit(1); }
}

// The flight's earlier revisions and what the recorded one changes (prior.md beside this script, kept with the plan).
const PRIOR = fs.existsSync(new URL('prior.md', import.meta.url)) ? fs.readFileSync(new URL('prior.md', import.meta.url), 'utf8').trim() : '';
const answer = JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', MISSION_FILE], { cwd: repo, encoding: 'utf8' }).stdout);
const x = answer.execution;
line('compose', null, answer.disposition === 'composed' && sha(`${x.record.objective}\u0000${x.record.stepsJson}`) === x.recordDigest,
  { disposition: answer.disposition, diagnostics: answer.diagnostics, foundation: answer.plan?.foundation, planDigest: answer.plan?.digest, recordDigest: x?.recordDigest });
if (process.argv.includes('--dry')) process.exit(0);

const m = answer.plan.mission;
const who = { principalId: x.record.principalId, agentId: x.record.agentId };
const promise = await observe('apply-declared-change', x.promiseChange);
line('retain-promise', promise, promise.exitCode === 0 && promise.output?.disposition === 'COMMITTED', { artifactKind: x.promiseChange.payload.artifactKind, disposition: promise.output?.disposition });
const recorded = await observe('record-flight-plan', x.record);
line('record', recorded, recorded.exitCode === 0 && recorded.output?.planDigest === x.recordDigest, { planRevision: recorded.output?.planRevision, planDigest: recorded.output?.planDigest });
const back = await observe('read-flight-plan', who, { timeout: 120 });
const b = back.output ?? {};
line('read-back', back, back.exitCode === 0 && b.planDigest === x.recordDigest && b.stepsJson === x.record.stepsJson && sha(`${b.objective}\u0000${b.stepsJson}`) === x.recordDigest,
  { planRevision: b.planRevision, planDigest: b.planDigest, bytesIdentical: b.stepsJson === x.record.stepsJson });
const review = await observe('review-flight-plan', { ...who, promiseId: m.promiseId }, { timeout: 120 });
line('review', review, review.exitCode === 0 && typeof review.output?.verdict === 'string', { verdict: review.output?.verdict, findingCount: review.output?.findingCount, findings: review.output?.findings });

const cell = (v) => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const code = (v) => `\`${cell(typeof v === 'string' ? v : JSON.stringify(v))}\``;
const findings = (review.output.findings ?? []).map((f) => `| ${code(f.subject ?? f.stepId ?? '')} | ${code(f.code ?? f.findingCode ?? '')} | ${cell(f.detail ?? f.message ?? JSON.stringify(f))} |`);
const commit = m.steps[0].input.commit;
const doc = `# Composition is by reference: the violation recorded and the policy set — review

**Status: revision ${b.planRevision} recorded, composed by the flight foundation v${answer.plan.foundation.version}. Estate review: ${review.output.verdict} (${findings.length} findings). Execution awaits the owner’s authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | \`${m.agentId}\` |
| Principal | \`${m.principalId}\` |
| Promise | \`${m.promiseId}\` (retained in run \`${promise.runId}\`) |
| Recorded revision | **${b.planRevision}** (record run \`${recorded.runId}\`; read back in \`${back.runId}\`) |
| Recorded digest | \`${x.recordDigest}\` (SHA-256 of \`objective + NUL + stepsJson\`) |
| Composition | Mission \`${MISSION_FILE}\`, built by \`work/plan/mission.mjs\`, composed by \`scripts/flight/compose.mjs\`; foundation \`${answer.plan.foundation.id}\` v${answer.plan.foundation.version}; plan \`${answer.plan.digest}\` |
| The change it lands | Commit \`${commit}\` and the commits before it that are not on the origin’s main: ${spawnSync('git', ['log', '--reverse', '--format=`%h` (%s)', `origin/main..${commit}`], { cwd: repo, encoding: 'utf8' }).stdout.trim().split('\n').join('; ')}. The push also carries this revision’s plan commit |
| Review | run \`${review.runId}\` |
| Receipts, evidence and transactional data | \`sfx-identity-database\` |

## What it lands

Documents, contract annotations and module header comments. No behavior of the site changes, no contract version moves, and no check is added, removed or weakened. The correction of the violation is not part of this flight.

- **The decision:** \`docs/composition-by-reference.md\`. Your definition of composition in your words, the violation in the order it entered with its measured cost, rules CE1 to CE8, the enforcement contract as specified (not built), what is in production and what is held, and the five conditions that close it.
- **The model:** \`docs/architecture.md\`. A note at the top, a Ring 0 rule in section 3, two classification rows, and in 7.6 the new examples of a violation and the statement that an approved plan does not decide a departure it did not name as one.
- **The rules agents read:** \`AGENTS.md\` (a Read first entry and rule 13) and \`README.md\` (architecture rule 10).
- **The audit:** \`docs/consumer-stability-audit.md\`, finding F09.
- **The plans and the design that built the copying path:** a banner on \`docs/compose-orchestration-plan.md\`, on the import and promotion section of \`docs/capability-composer-plan.md\`, and on \`designs/compose-orchestration/index.html\`; a note at the top of \`docs/testing.md\` that the composition observations hold the copying path to its own behavior.
- **Where the violation lives:** the annotations of \`compose/promotion-defs\`, \`compose/promotion-request\` and \`compose/run-capture\`, and the headers of \`compose-promotion.js\`, \`compose-derive.js\`, \`composition-run-capture.js\` and \`composition-derive.js\`, each saying what it is and not to extend it.

## Before this plan was recorded

The record was written at the owner’s request before this plan existed: local work only, and no estate call. It is the pinned commit; this plan lands it. The push also carries, in history only, the producer fix that was built earlier the same day and held (\`3d09cb9\`, its plan \`5f355d7\`) and the revert that takes both out of the tree (\`7ccf5c5\`). Flight \`frontier-derive-producer-20261116\`, revision 1, stays recorded in the estate, unapproved.

## Objective

${m.objective}

## Steps

| Step | Purpose | Input | Acceptance | Establishes |
|---|---|---|---|---|
${m.steps.map((s) => `| ${code(s.stepId)} (after ${s.dependsOn.length ? s.dependsOn.map(code).join(', ') : 'none'}) | ${cell(s.purpose)} | ${code(s.input)}${s.bind ? ` + ${s.bind.map((bd) => `${bd.target} from ${bd.fromStep} ${bd.path}`).join(', ')}` : ''} | ${code(s.acceptance.path)} equals ${code(s.acceptance.equals)} | ${s.establishes.map(code).join(', ')} |`).join('\n')}

Every step runs \`${m.steps[0].action.script}\` at \`${m.steps[0].action.scriptDigest}\`.

## Obligations

${m.obligations.map((o) => `- ${code(o.obligationId)}: ${o.statement}`).join('\n')}

## Constraints

${(m.constraints ?? []).map((c) => `- ${c}`).join('\n')}

## Estate review of revision ${b.planRevision}

Verdict **${review.output.verdict}**.

${findings.length ? `| Step | Code | Detail |\n|---|---|---|\n${findings.join('\n')}` : 'No findings.'}
${PRIOR ? `\n${PRIOR}\n` : ''}`;
fs.writeFileSync(new URL(`flight-work/${FLIGHT}/flight-plan-review.md`, repo), doc);
console.log(JSON.stringify({ step: 'review-document', chars: doc.length }));

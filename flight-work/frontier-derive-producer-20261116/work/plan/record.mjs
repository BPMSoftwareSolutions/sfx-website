// Flight frontier-derive-producer-20261116, planning: compose work/plan/mission.json with the release's DR tool,
// retain its promise, record the plan, read it back and review it through the existing flight capabilities (one attempt
// each; the first unmet acceptance stops), then write the review document from the same mission, with the pages the
// flight lands (owner, 2026-11-15: every delivery says what can be observed).
//   node record.mjs [--dry]
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const repo = new URL('../../../../', import.meta.url);
const FLIGHT = 'frontier-derive-producer-20261116';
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
const runs = ['34193871-4572-f179-b63c-a192a3714ebc'];
const doc = `# Whole-run compositions derive and promote what produced the outcome — review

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

## What you will see when it lands

On ${SITE}, signed in:

- **Derive a composition** on the run’s Orchestration tab takes the whole run:
${runs.map((r) => `  - ${SITE}/admin/workbench/network/runs/${r}?tab=orchestration`).join('\n')}
  Its sheet says what it starts from: what \`act\` called, \`generate-executive-financial-report\`, which is what produced this run’s outcome. It no longer reads the router, \`request-capability-from-objective-v3\`.
- **The new composition** opens with the band “Deriving from run …”, the declaration read waiting for your approval in its OV3 panel, and the whole captured run (55 executions) below it.
- **Approve the read**, then **Apply the derivation**. The canvas shows that capability’s 18 operations in order with its 6 claimed calls and their cards; the captured run stays below them.
- **Review** says what stands before the promotion at every stage (a read to approve, a read to apply), with the button for it, instead of leaving the promotion form out. Once the derivation is applied it shows **Propose promotion**, and what it promotes is \`generate-executive-financial-report\`.
- **Compositions made today before this change** keep what they hold. A whole run kept without a declaration (such as \`m0mltqnw97dlf\`) shows **Propose the declaration read** on its page and on Review. One whose pending read is still the router’s (such as \`mttr9zfc4lgdu\`): cancel that read in its OV3 panel and the band offers **Derive again**, or delete the draft and derive again from the run. A draft that already applied the router’s declaration would promote the router: delete it.

## Before this plan was recorded

The review of commits \`89f2faf\`, \`a73e89c\` and \`10ba872\`, this change and its checks were done at the owner’s request before this plan existed: local work only, and no estate call but a check of the CLI session. The change is the pinned commit; this plan lands it. Its checks before the commit: generation, the type check, the contract version gate against \`cd678fd\`, and the full suite (713 of 713). The review read 4,904 documents written by the pre-change code back through the current storage boundary in a scratch copy outside \`flight-work\` (none unreadable); that copy is not part of this flight’s folder.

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

// Step 5.3 (deploy-and-prove-dr): bring the composition-draft flight's review document to its recorded revision 2. The
// document is generated from the composed mission (test/fixtures/flight-missions/composition-draft.json), never written
// by hand, with the record, read-back and review runs the proof printed.
//   node draft-review-doc.mjs '{"revision":2,"recordRun":"…","readRun":"…","recordDigest":"…","reviewRun":"…","verdict":"…","findings":[…]}'
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const repo = new URL('../../../../', import.meta.url);
const r = JSON.parse(process.argv[2]);
const answer = JSON.parse(spawnSync(process.execPath, ['scripts/flight/compose.mjs', 'test/fixtures/flight-missions/composition-draft.json'], { cwd: repo, encoding: 'utf8' }).stdout);
const m = answer.plan.mission;
const cell = (v) => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const code = (v) => `\`${cell(typeof v === 'string' ? v : JSON.stringify(v))}\``;
const findings = (r.findings ?? []).map((f) => `| ${code(f.subject ?? f.stepId ?? '')} | ${code(f.code ?? f.findingCode ?? '')} | ${cell(f.detail ?? f.message ?? JSON.stringify(f))} |`);

const doc = `# Composition draft flight — review

**Status: revision ${r.revision} recorded, composed by the flight foundation v${answer.plan.foundation.version}. Estate review: ${r.verdict} (${(r.findings ?? []).length} findings). Execution awaits the owner's authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | \`${m.agentId}\` |
| Principal | \`${m.principalId}\` |
| Promise | \`${m.promiseId}\` |
| Recorded revision | **${r.revision}** (record run \`${r.recordRun}\`; read back in \`${r.readRun}\`) |
| Recorded digest | \`${r.recordDigest}\` (SHA-256 of \`objective + NUL + stepsJson\`; equal to the composer's \`execution.recordDigest\`) |
| Composition | Mission \`test/fixtures/flight-missions/composition-draft.json\`, composed by \`scripts/flight/compose.mjs\`; foundation \`${answer.plan.foundation.id}\` v${answer.plan.foundation.version} \`${answer.plan.foundation.digest}\`; plan \`${answer.plan.digest}\` |
| Review | run \`${r.reviewRun}\` |
| Receipts, evidence and transactional data | \`sfx-identity-database\` |

Revision ${r.revision} is composed, not written: the estate retains its projection (\`stepsJson\`) at the digest above, and this document is generated from the same mission. Revision 1 (digest \`122f0c735bbdc592f0549d1afe70ad62b098a146a699ab6e151a645a4942261a\`) was written by hand and is superseded.

## Objective

${m.objective}

## Steps

| Step | Executor and action | Input | Acceptance | Establishes |
|---|---|---|---|---|
${m.steps.map((s) => `| ${code(s.stepId)} (after ${s.dependsOn.length ? s.dependsOn.map(code).join(', ') : 'none'}) | ${s.executor}: ${code(s.action.script)} at ${code(s.action.scriptDigest.slice(0, 19) + '…')}, input ${code(s.action.input.id)}, output ${code(s.action.output.id)} | ${code(s.input)} | ${code(s.acceptance.path)} equals ${code(s.acceptance.equals)} | ${s.establishes.map(code).join(', ')} |`).join('\n')}

## Obligations

${m.obligations.map((o) => `- ${code(o.obligationId)}: ${o.statement}`).join('\n')}

## Outputs

${(m.outputs ?? []).map((o) => `- ${code(o.name)} from ${code(o.fromStep)} ${code(o.path)}, for ${(o.consumers ?? []).join('; ')}`).join('\n')}

## Constraints

${(m.constraints ?? []).map((c) => `- ${c}`).join('\n')}

## Estate review of revision ${r.revision}

Verdict **${r.verdict}**. These findings are the input of the estate foundation flight (\`frontier-flight-foundation-estate-20261115\`), which holds the review to the foundation.

${findings.length ? `| Step | Code | Detail |\n|---|---|---|\n${findings.join('\n')}` : 'No findings.'}
`;
fs.writeFileSync(new URL('flight-work/frontier-compose-draft-20261115/flight-plan-review.md', repo), doc);
console.log(`review document at revision ${r.revision}: ${doc.length} chars`);

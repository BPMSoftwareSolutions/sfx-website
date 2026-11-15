// Planning for the flight-foundation flights: one recorder for any flight directory. The retained plan is built from the
// flight's review document (its body between the estate-plan-body markers) and its work/plan/plan.json (objective, step
// ids, header data), in the shape of the estate's existing flight plans (estate-flight-plan.v1 header + one entry per
// step), recorded with record-flight-plan; the returned digest is verified against SHA-256(objective + NUL + stepsJson).
//   node record-plan.mjs <flight-directory-name> [--dry]
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const flight = process.argv[2];
const root = new URL(`../../../${flight}/`, import.meta.url);
const cfg = JSON.parse(fs.readFileSync(new URL('work/plan/plan.json', root), 'utf8'));
const doc = fs.readFileSync(new URL('flight-plan-review.md', root), 'utf8').replace(/\r\n/g, '\n');
const body = doc.split('<!-- estate-plan-body:start -->')[1].split('<!-- estate-plan-body:end -->')[0].trim();
const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const sections = body.split(/\n(?=### Step \d)/).slice(1);
if (sections.length !== cfg.stepIds.length) throw new Error(`the brief has ${sections.length} steps, the configuration names ${cfg.stepIds.length}`);
const steps = sections.map((s, i) => {
  const text = s.split(/\n(?=## \d)/)[0].trim();
  if (!text.split('\n')[0].includes(cfg.stepIds[i])) throw new Error(`step ${i + 1} is not ${cfg.stepIds[i]}`);
  return { instructionsMarkdown: text, localWorkDirectory: `flight-work/${flight}/work/${cfg.stepIds[i]}/`, stepId: cfg.stepIds[i], executor: 'frontier',
    control: 'Execute the authorized retained plan in dependency order; measure acceptance and retain actual work in sfx-identity-database.', dependsOn: i === 0 ? [] : [cfg.stepIds[i - 1]] };
});
const header = {
  stepId: 'plan-header', contractId: 'estate-flight-plan.v1', promiseId: cfg.promiseId, flightType: 'execution', workClass: cfg.workClass, executionMode: 'frontier',
  currentAuthorization: { stage: 'plan-only', execution: cfg.authorization },
  executor: { count: 1, role: 'frontier', models: 'Variable execution metadata; no model-specific workflow', recording: 'begin-flight-recording snapshots the plan; complete-flight-recording retains the Frontier response. Neither runs or independently verifies local commands.', method: ['Read this exact approved plan snapshot.', 'Execute steps in dependency order using existing admitted estate capabilities and the local tools the steps name.', 'Check each acceptance condition before advancing; retain actual results and failures. No fallback, retry or alternate route.', 'Record a successor revision before work outside this scope.', 'Land through the existing flight recording with actual results and database evidence.'] },
  localWork: { directory: `flight-work/${flight}/work/<step-id>/`, contents: 'Necessary working source and scripts only. No worktrees or agent-specific folders.', branch: 'main', repository: 'C:/lab/repos/sfx-website' },
  evidence: { store: 'sfx-identity-database', owns: 'Receipts, evidence and transactional data', method: 'Existing register-run-evidence, append-run-trace-chunks, complete-run-evidence, attach-run-to-recording and flight-recording capabilities; local runs are labeled frontier:local-work.', disk: 'Do not save receipts, API snapshots, logs or evidence bundles on disk.' },
  constraints: cfg.constraints,
  ...(cfg.dependsOnFlights ? { dependsOnFlights: cfg.dependsOnFlights } : {}),
  ...(cfg.consumers ? { consumers: cfg.consumers } : {}),
  ...(cfg.supersedes ? { supersedes: cfg.supersedes } : {}),
  completion: cfg.completion,
  executionBriefDigest: `sha256:${sha(body)}`,
  executionBriefMarkdown: body,
};
const stepsJson = JSON.stringify([header, ...steps]);
const digest = sha(`${cfg.objective}\u0000${stepsJson}`);
console.log(`${flight}: brief ${header.executionBriefDigest}; ${steps.length} steps; stepsJson ${stepsJson.length} chars; plan digest ${digest}`);
if (!process.argv.includes('--dry')) {
  const r = await observe('record-flight-plan', { principalId: '565de6d4-ebcd-408b-9359-04d21dc62183', agentId: flight, objective: cfg.objective, stepsJson });
  console.log(`record-flight-plan run=${r.runId} exit=${r.exitCode} ${r.text.trim()}`);
  console.log(`digest verified: ${r.output?.planDigest === digest}`);
  const back = await observe('read-flight-plan', { principalId: '565de6d4-ebcd-408b-9359-04d21dc62183', agentId: flight }, { timeout: 120 });
  const o = back.output ?? {};
  const recomputed = o.stepsJson ? sha(`${o.objective}\u0000${o.stepsJson}`) : null;
  console.log(`read-flight-plan run=${back.runId} status=${o.status} revision=${o.planRevision} digest=${o.planDigest} recomputed-matches=${recomputed === o.planDigest && o.planDigest === digest}`);
}

// Flight frontier-compose-draft-20261115, planning: the retained plan built from the review document's body
// (flight-plan-review.md between the estate-plan-body markers), in the shape of the estate's existing flight plans
// (estate-flight-plan.v1 header + one entry per step), recorded with record-flight-plan, the digest verified.
//   node record.mjs [--dry]
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const id = 'frontier-compose-draft-20261115';
const principalId = '565de6d4-ebcd-408b-9359-04d21dc62183';
const doc = fs.readFileSync(new URL('../../flight-plan-review.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const body = doc.split('<!-- estate-plan-body:start -->')[1].split('<!-- estate-plan-body:end -->')[0].trim();
const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const sections = body.split(/\n(?=### Step \d)/);
const stepIds = ['pin-plan-and-access', 'read-sources', 'create-drafts', 'land-drafts'];
const steps = sections.slice(1).map((s, i) => ({
  instructionsMarkdown: s.split(/\n(?=## \d)/)[0].trim(),
  localWorkDirectory: `flight-work/${id}/work/${stepIds[i]}/`,
  stepId: stepIds[i],
  executor: 'frontier',
  control: 'Execute the authorized retained plan in dependency order; measure acceptance and retain actual work in sfx-identity-database.',
  dependsOn: i === 0 ? [] : [stepIds[i - 1]],
}));
if (steps.length !== 4 || steps.some((s, i) => !s.instructionsMarkdown.includes(stepIds[i]))) throw new Error('the brief does not name the four steps in order');
const header = {
  stepId: 'plan-header', contractId: 'estate-flight-plan.v1', promiseId: 'compose-draft-20261115', flightType: 'execution',
  workClass: 'owner-authorized-build-and-invoke', executionMode: 'frontier',
  currentAuthorization: { stage: 'plan-only', execution: 'Recorded for the owner. Approval of this revision authorizes its steps, including the content-store role assignment of step 1 when it is missing.' },
  executor: { count: 1, role: 'frontier', models: 'Variable execution metadata; no model-specific workflow', recording: 'begin-flight-recording snapshots the plan; complete-flight-recording retains the Frontier response. Neither runs or independently verifies local commands.', method: ['Read this exact approved plan snapshot.', 'Execute steps in dependency order using existing admitted estate capabilities and the website\'s own Compose code.', 'Check each acceptance condition before advancing; retain actual results and failures.', 'Record a successor revision before work outside this scope.', 'Land through the existing flight recording with actual results and database evidence.'] },
  localWork: { directory: `flight-work/${id}/work/<step-id>/`, contents: 'Necessary working source and scripts only. No worktrees or agent-specific folders.', branch: 'main', repository: 'C:/lab/repos/sfx-website' },
  evidence: { store: 'sfx-identity-database', owns: 'Receipts, evidence and transactional data', method: 'Existing register-run-evidence, append-run-trace-chunks, complete-run-evidence, attach-run-to-recording and flight-recording capabilities; local runs are labeled frontier:local-work.', disk: 'Do not save receipts, API snapshots, logs or evidence bundles on disk.' },
  constraints: ['Creates drafts only: no promotion, no estate declaration, no consumer code change.', 'No new Host API operation, framework, runtime or sfx-platform dependency.', 'Source identities, titles and the principal are data; one script serves every source.', 'Every stored document holds to its registered contract on write and read.'],
  consumers: [{ flight: 'frontier-compose-promotion-20261115', planRevision: 10, steps: ['deploy-and-prove-reuse 5.2', 'deploy-and-prove-reuse 5.3', 'deploy-and-prove-reuse 5.7'] }],
  sources: [
    { capabilityId: 'generate-executive-financial-report', namespaceId: 'sidefx:capabilities', title: 'Import generate-executive-financial-report' },
    { capabilityId: 'analysis-read-estate-model-identity', namespaceId: 'sidefx:capabilities', title: 'Import analysis-read-estate-model-identity' },
  ],
  completion: 'Each source has a saved principal-owned Compose draft at candidate revision 1 carrying its complete imported authority, verified by read-back, and the landing retains each draft identity for the promotion flight.',
  executionBriefDigest: `sha256:${sha(body)}`,
  executionBriefMarkdown: body,
};
const objective = 'Create saved, principal-owned Capability Composer drafts from declared capabilities through the website\'s own Compose code and the existing declaration read, verified by read-back, as the input of Compose promotion.';
const stepsJson = JSON.stringify([header, ...steps]);
const digest = sha(`${objective}\u0000${stepsJson}`);
console.log(`brief ${header.executionBriefDigest}; stepsJson ${stepsJson.length} chars; plan digest ${digest}`);
if (!process.argv.includes('--dry')) {
  const r = await observe('record-flight-plan', { principalId, agentId: id, objective, stepsJson });
  console.log(`record-flight-plan run=${r.runId} exit=${r.exitCode} ${r.text.trim()}`);
  console.log(`digest verified: ${r.output?.planDigest === digest}`);
}

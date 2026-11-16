// Compose-ready mission data for the owner's one AVGO rerun; this script performs no estate calls.
// Root supplies successful repair/readback run references before opening the composed plan.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const base = JSON.parse(fs.readFileSync(new URL('read-mission.json', import.meta.url), 'utf8'));
const dir = 'flight-work/frontier-avgo-repair-20261116/work/';
const config = JSON.parse(fs.readFileSync(process.argv[2] ?? dir + 'prove/proof-input.json', 'utf8'));
const sha = bytes => `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`;
const snapshot = (id, schema) => { const schemaText = JSON.stringify(schema); return { id, revision: '1', schemaText, digest: sha(schemaText) }; };
const rootAuthorityPath = dir + 'source/request-capability-from-objective-v3.authority.json';
const artifactAuthorityPath = dir + 'source/read-retained-artifact.authority.json';
const acceptancePolicyPath = dir + 'closure-v2/acceptance-policy.json';
const script = dir + 'prove/fly-proof.mjs';
const uiRoot = dir + 'author-ui/checked-source-final';
const filesUnder = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const file = path.posix.join(directory, entry.name);
  return entry.isDirectory() ? filesUnder(file) : [file];
});
const paths = [script, dir + 'prove/read-proof.mjs', dir + 'prove/report-proof.mjs',
  dir + 'author-ui/render-readback.mjs', rootAuthorityPath, artifactAuthorityPath, acceptancePolicyPath,
  ...config.sourcePaths, ...filesUnder(uiRoot + '/src'), ...filesUnder(uiRoot + '/contracts'),
  ...filesUnder(uiRoot + '/public/css')];
const sourcePins = [...new Set(paths)].sort().map(file => ({ path: file, digest: sha(fs.readFileSync(file)) }));
const pinPath = dir + 'prove/source-pins.json';
fs.writeFileSync(pinPath, JSON.stringify(sourcePins, null, 2) + '\n');
const input = { caseId: 'avgo-report', proofAgentId: 'frontier-avgo-proof-20261116',
  objective: 'Generate the executive financial report for AVGO.', ticker: 'AVGO', modules: ['financial-data', 'statistics'],
  requestTemplate: config.requestTemplate,
  requireReport: true, requireUi: true, objectiveTimeoutSeconds: 600, retentionChunkLimit: 921600,
  rootAuthorityPath, artifactAuthorityPath, acceptancePolicyPath, artifactDigestInput: 'contentDigest',
  reportLedgerPolicy: config.reportLedgerPolicy, sourcePinsPath: pinPath,
  pins: [{ path: pinPath, digest: sha(fs.readFileSync(pinPath)) }] };
const schema = { type: 'object', additionalProperties: false, required: Object.keys(input), properties: {
  caseId: { const: input.caseId }, proofAgentId: { const: input.proofAgentId }, objective: { const: input.objective },
  ticker: { const: input.ticker }, modules: { const: input.modules }, requireReport: { const: true }, requireUi: { const: true },
  requestTemplate: { const: input.requestTemplate },
  objectiveTimeoutSeconds: { const: 600 }, retentionChunkLimit: { const: 921600 },
  rootAuthorityPath: { const: rootAuthorityPath }, artifactAuthorityPath: { const: artifactAuthorityPath },
  acceptancePolicyPath: { const: acceptancePolicyPath }, artifactDigestInput: { const: 'contentDigest' },
  reportLedgerPolicy: { const: config.reportLedgerPolicy }, sourcePinsPath: { const: pinPath }, pins: { const: input.pins },
} };
const outputSchema = { type: 'object', required: ['ok', 'caseId', 'stage', 'runs'], properties: {
  ok: { type: 'boolean' }, caseId: { const: input.caseId }, stage: { type: 'string' }, runs: { type: 'array', items: { type: 'string' } },
  parent: { type: 'object' }, finance: { type: 'array' }, report: { type: 'object' }, ui: { type: 'object' }, evidence: { type: 'object' },
} };
const obligations = [
  { obligationId: 'actual-avgo-report', statement: 'A fresh ordinary natural AVGO objective generates exactly one report; its retained artifact bytes independently match its retained and delivered readback digest.' },
  { obligationId: 'nested-finance-success', statement: 'The same report execution contains the financial-data and statistics FETCHED ledger entries, HTTP2xx and response hashes, matched to the two nested successful finance executions with no finance failures or repeated fetches.' },
  { obligationId: 'objective-closed', statement: 'The original input returns FULFILLED and ANSWERED with committed retention, no continuation, failed/deviated calls or repeats. Record its entry and verification kind. Structured acceptance must bind the admitted revision and all required assessments; atomic completion does not qualify that repaired branch.' },
  { obligationId: 'truthful-ui-status', statement: 'The repaired actual readback renderer shows completed execution, fulfilled/answered parent and the actual final child contract/status from verified API answers. The report generation is proved independently; missing declared prose remains absent.' },
];
const mission = { ...base, agentId: input.proofAgentId, promiseId: 'avgo-proof-20261116',
  objective: 'Rerun the requested AVGO report once and verify its nested finance successes, root objective closure, retained/delivered report bytes, and correct status in the repaired UI readback.',
  inputs: { ownerRequest: base.inputs.ownerRequest, parentFlight: 'frontier-avgo-repair-20261116',
    originalRunId: '9e2ea824-c8ca-2d37-6972-c5b6352600f3', originalEntryEvidence: config.originalEntryEvidence ?? null,
    prerequisiteRepairEvidence: config.prerequisiteRepairEvidence ?? [], sourcePins: { path: pinPath, digest: sha(fs.readFileSync(pinPath)), files: sourcePins.length },
    uiProofScope: 'Actual retained run rendered by repaired local source; this does not claim deployment or production conversation persistence.' },
  obligations,
  steps: [{ stepId: 'prove-avgo', purpose: 'Run the one requested AVGO objective and retain its complete actual proof and repaired UI rendering.',
    dependsOn: [], executor: 'frontier',
    action: { script, scriptDigest: sha(fs.readFileSync(script)), cwd: 'C:/lab/repos/sfx-website',
      input: snapshot('avgo-proof-step-input.v1', schema), output: snapshot('avgo-proof-step-output.v1', outputSchema) },
    input, acceptance: { path: '$.ok', equals: true }, establishes: obligations.map(o => o.obligationId) }],
  constraints: ['One ordinary natural AVGO request; no additional objectives, scope grants, synthetic entry contracts, retries or fallback routes.',
    'Root must pin successful exact repair install/readback evidence before opening this mission.',
    'All subsequent estate operations are the declared read-only proof and existing identity-evidence retention; no capability or provider mutation.',
    'A complete event trace proves observation coverage, not retained outcome payload coverage. Report proof uses its independently read artifact and deterministic ledger, never assumes suppressed payloads exist.',
    'Stop at unmet acceptance and retain the actual failure. No report prose, credentials or tokens on stdout or disk.',
    'UI is actual retained readback through repaired source. This flight performs no push, deployment, production conversation write, or extra user testing workflow.'],
};
fs.writeFileSync(new URL('proof-mission.json', import.meta.url), JSON.stringify(mission, null, 2) + '\n');
console.log(JSON.stringify({ agentId: mission.agentId, scriptDigest: mission.steps[0].action.scriptDigest,
  sourceFiles: sourcePins.length, prerequisiteRepairEvidence: mission.inputs.prerequisiteRepairEvidence,
  readyToOpen: mission.inputs.prerequisiteRepairEvidence.length > 0 }));

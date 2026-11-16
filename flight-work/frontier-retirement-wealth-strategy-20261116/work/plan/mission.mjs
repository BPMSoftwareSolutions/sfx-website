// Mission data for the owner's requested research strategy document; composed by the existing flight foundation.
import fs from 'node:fs';
import crypto from 'node:crypto';
const FLIGHT = 'frontier-retirement-wealth-strategy-20261116';
const ROOT = new URL('../../../../', import.meta.url);
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const snapshot = (id, schema) => { const schemaText = JSON.stringify(schema); return { id, revision: '1', schemaText, digest: `sha256:${sha(schemaText)}` }; };
const script = `flight-work/${FLIGHT}/work/land/materialize.mjs`;
const mission = {
  contractId: 'flight-mission.v2', class: 'general',
  principalId: '565de6d4-ebcd-408b-9359-04d21dc62183', agentId: FLIGHT, promiseId: 'retirement-wealth-strategy-20261116', workClass: 'owner-authorized-documentation',
  objective: 'Materialize and verify the researched retirement and private wealth engineering workshop implementation strategy in the repository and link it from README. Record actual research provenance and deviations. No runtime implementation, push or deployment.',
  inputs: { request: 'Let\'s do the research and create durable document of the implementation strategy we can use to build this powerful education workshop.', researchScope: 'Official vendor integration documentation, simulation and cloud cost approaches, curriculum and staged flight-based delivery; research and drafting are performed by Codex tools as supplemental work and retained explicitly, not claimed as Node-script execution.' },
  obligations: [{ obligationId: 'document-materialized', statement: 'The requested strategy is written byte-identically from its draft, linked from README, and its local links and diff observations are reported truthfully.' }],
  steps: [{
    stepId: 'materialize-strategy', purpose: 'Write the researched draft as the durable strategy, add its README link and observe document equality, relative links and git diff whitespace.', dependsOn: [], executor: 'frontier',
    action: { script, scriptDigest: `sha256:${sha(fs.readFileSync(new URL(script, ROOT)))}`, cwd: 'C:/lab/repos/sfx-website',
      input: snapshot('workshop-document-paths.v1', { type: 'object', additionalProperties: false, required: ['draft', 'document', 'readme'], properties: { draft: { const: `flight-work/${FLIGHT}/work/draft/strategy.md` }, document: { const: 'docs/retirement-wealth-workshop-strategy.md' }, readme: { const: 'README.md' } } }),
      output: snapshot('workshop-document-observation.v1', { type: 'object', required: ['ok', 'document', 'readmeLinked', 'relativeLinks', 'diffCheck', 'scope'], properties: { ok: { type: 'boolean' }, document: { type: 'object', required: ['path', 'sha256', 'bytes'], properties: { path: { const: 'docs/retirement-wealth-workshop-strategy.md' }, sha256: { type: 'string', pattern: '^[0-9a-f]{64}$' }, bytes: { type: 'integer', minimum: 1 } } }, readmeLinked: { type: 'boolean' }, relativeLinks: { type: 'object' }, diffCheck: { type: 'object' }, scope: { type: 'string' } } }) },
    input: { draft: `flight-work/${FLIGHT}/work/draft/strategy.md`, document: 'docs/retirement-wealth-workshop-strategy.md', readme: 'README.md' }, acceptance: { path: '$.ok', equals: true }, establishes: ['document-materialized']
  }],
  outputs: [{ name: 'strategy-document', fromStep: 'materialize-strategy', path: '$.document', consumers: ['The owner and future workshop implementation flights'] }],
  constraints: [ 'No push, deployment, cloud provisioning, paid service purchase or runtime change.', 'Research and draft authoring through model tools are supplemental executor work; preserve their actual provenance and this execution-contract limitation as deviations.', 'Earlier discovery and preparation remain unplanned bootstrap deviations, never retroactively asserted to be planned execution.', 'Use existing estate recording and evidence operations; no new framework, Host API operation or alternate repository.' ]
};
fs.writeFileSync(new URL('mission.json', import.meta.url), `${JSON.stringify(mission, null, 2)}\n`);
console.log(JSON.stringify({ mission: `flight-work/${FLIGHT}/work/plan/mission.json`, actionDigest: mission.steps[0].action.scriptDigest }));

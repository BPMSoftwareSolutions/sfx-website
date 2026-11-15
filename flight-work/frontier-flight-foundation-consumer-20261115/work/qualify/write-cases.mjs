// Step 5 (qualify): the flight foundation case corpus (test/fixtures/flight-missions), written from the estate pins read
// by read-pins.mjs (pins.json), the composition-draft flight's pinned scripts, and an authoring case composed by the
// rebased authoring composer. Each refusal case is one mutation of the proof mission. Re-runnable.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { composeAuthoringFlight } from '../../../../src/lib/authoring-flight.js';
import { vocabularyOf } from '../../../../src/server/workbench/authoring.js';
import { evaluateDeclared } from '../../../../src/lib/json-schema.js';
import { evaluationProfile } from '../../../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';
import { canonicalJson } from '../../../../src/lib/composition.js';

const root = new URL('../../../../', import.meta.url);
const out = new URL('test/fixtures/flight-missions/', root);
const owner = '565de6d4-ebcd-408b-9359-04d21dc62183';
// The estate pins as the committed DR proof case holds them (read by read-pins.mjs in revision 1, run 696bc7e1).
const pinned = JSON.parse(fs.readFileSync(new URL('test/fixtures/flight-missions/estate-read-pinned-declaration.json', root), 'utf8')).mission.steps;
const fileDigest = (rel) => `sha256:${crypto.createHash('sha256').update(fs.readFileSync(new URL(rel, root))).digest('hex')}`;
const estate = (id) => structuredClone(pinned.find((x) => x.action.capability.id === id).action);
// A local contract snapshot of a Frontier script's input or output: canonical schema text pinned by its digest.
const snap = (id, schema) => { const schemaText = canonicalJson({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema }); return { id, revision: '1', digest: `sha256:${crypto.createHash('sha256').update(schemaText, 'utf8').digest('hex')}`, schemaText }; };
const write = (c) => fs.writeFileSync(new URL(`${c.caseId}.json`, out), `${JSON.stringify(c, null, 2)}\n`);
fs.mkdirSync(out, { recursive: true });

// The DR and primary proof mission: estate steps only, read only, each held to its pinned digest.
const proof = {
  contractId: 'flight-mission.v2', class: 'general', principalId: owner,
  agentId: 'frontier-flight-foundation-dr-proof-20261115', promiseId: 'flight-foundation-dr-proof-20261115', workClass: 'flight-foundation-proof',
  objective: 'Read the declaration of generate-executive-financial-report and its retained DSL pin, each held to the digest the promotion flight pinned.',
  obligations: [
    { obligationId: 'source-declaration-pinned', statement: 'The installed declaration answers its pinned document digest.' },
    { obligationId: 'source-dsl-pinned', statement: 'The retained DSL answers its pinned content digest.' },
  ],
  steps: [
    { stepId: 'read-declaration', purpose: 'Read the installed declaration and hold its document digest.', dependsOn: [], executor: 'estate', action: estate('read-declared-capability-document'),
      input: { capabilityId: 'generate-executive-financial-report', namespaceId: 'sidefx:capabilities' },
      acceptance: { path: '$.documentDigest', equals: 'sha256:d175f47dce28d15ecfad476209a76f134c030e399daaa17e019e5509a701cad4' }, establishes: ['source-declaration-pinned'] },
    { stepId: 'read-dsl-pin', purpose: 'Read the retained DSL source pin by its content digest.', dependsOn: ['read-declaration'], executor: 'estate', action: estate('sql-database-reader'),
      input: { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: "SELECT (SELECT N'sha256:' + LOWER(CONVERT(varchar(64), s.content_digest, 2)) AS contentDigest, s.byte_length AS byteLength FROM model.capability_dsl_source s WHERE s.content_digest = 0x447b92aabfe083e4a05914853000469f133088c2edf0a8127d7e7f9704c4d7e6 FOR JSON PATH) AS value;" },
      acceptance: { path: '$.value[0].contentDigest', equals: 'sha256:447b92aabfe083e4a05914853000469f133088c2edf0a8127d7e7f9704c4d7e6' }, establishes: ['source-dsl-pinned'] },
  ],
  outputs: [{ name: 'source-declaration', fromStep: 'read-declaration', path: '$.documentDigest' }],
  constraints: ['Read only: the flight writes nothing but its own evidence.'],
};
write({ caseId: 'estate-read-pinned-declaration', description: 'Estate steps only, read only: the DR proof flight (consumer-composed, flown by fly-flight-plan) and the primary proof flight.', mission: proof, expect: { disposition: 'composed' } });

// The composition-draft flight (frontier-compose-draft-20261115) as mission data: its revision 2.
const draft = (rel) => `flight-work/frontier-compose-draft-20261115/work/create-draft/${rel}`;
const str = { type: 'string', minLength: 1 };
const contractsOf = {
  'grant-store-access.mjs': [
    { type: 'object', additionalProperties: false, required: ['assignee', 'role', 'scope'], properties: { assignee: str, role: str, scope: { type: 'string', pattern: '^/subscriptions/' } } },
    { type: 'object', additionalProperties: false, required: ['assignment', 'role', 'scope'], properties: { assignment: str, role: str, scope: str } },
  ],
  'prove-store-access.mjs': [
    { type: 'object', additionalProperties: false, required: ['blobEndpoint', 'container', 'principalKey'], properties: { blobEndpoint: { type: 'string', pattern: '^https://' }, container: str, principalKey: { type: 'string', pattern: '^p[0-9a-f]{32}$' } } },
    { type: 'object', additionalProperties: false, required: ['listing', 'compositions'], properties: { listing: { const: 'ok' }, compositions: { type: 'integer', minimum: 0 } } },
  ],
  'compose-draft.mjs': [
    { type: 'object', additionalProperties: false, required: ['caseId'], properties: { caseId: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' } } },
    { type: 'object', required: ['caseId', 'state', 'runs'], properties: { caseId: str, state: str, runs: { type: 'object' }, draft: { type: 'object', required: ['compositionId'], properties: { compositionId: str } } } },
  ],
};
const frontier = (rel) => { const name = rel.replace(/.mjs$/, ''); const [i, o] = contractsOf[rel]; return { script: draft(rel), scriptDigest: fileDigest(draft(rel)), cwd: 'C:/lab/repos/sfx-website', input: snap(`${name}-input.v1`, i), output: snap(`${name}-output.v1`, o) }; };
const scope = '/subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24/blobServices/default/containers/content';
const draftMission = {
  contractId: 'flight-mission.v2', class: 'general', principalId: owner,
  agentId: 'frontier-compose-draft-20261115', promiseId: 'compose-draft-20261115', workClass: 'owner-authorized-build-and-invoke',
  objective: 'Create saved, principal-owned Capability Composer drafts from declared capabilities through the website\'s own Compose code and the existing declaration read, verified by read-back, as the input of Compose promotion.',
  obligations: [
    { obligationId: 'store-access-granted', statement: 'The executor holds Storage Blob Data Contributor on the live content container.' },
    { obligationId: 'store-access-proven', statement: 'The executor lists the principal\'s compositions in the live content store.' },
    { obligationId: 'financial-draft-created', statement: 'A saved draft carries the complete imported authority of generate-executive-financial-report, verified by read-back.' },
    { obligationId: 'unrelated-draft-created', statement: 'A saved draft carries the complete imported authority of analysis-read-estate-model-identity, verified by read-back.' },
  ],
  steps: [
    { stepId: 'grant-store-access', purpose: 'Assign the executor\'s data role on the live content container.', dependsOn: [], executor: 'frontier', action: frontier('grant-store-access.mjs'),
      input: { assignee: 'sjones@bpmsoftwaresolutions.com', role: 'Storage Blob Data Contributor', scope }, acceptance: { path: '$.scope', equals: scope }, establishes: ['store-access-granted'] },
    { stepId: 'prove-store-access', purpose: 'List the principal\'s compositions in the live content store.', dependsOn: ['grant-store-access'], executor: 'frontier', action: frontier('prove-store-access.mjs'),
      input: { blobEndpoint: 'https://sfxweb878efc24.blob.core.windows.net', container: 'content', principalKey: 'p565de6d4ebcd408b935904d21dc62183' }, acceptance: { path: '$.listing', equals: 'ok' }, establishes: ['store-access-proven'] },
    { stepId: 'create-draft-financial', purpose: 'Import generate-executive-financial-report into a saved draft and verify it by read-back.', dependsOn: ['prove-store-access'], executor: 'frontier', action: frontier('compose-draft.mjs'),
      input: { caseId: 'generate-executive-financial-report' }, acceptance: { path: '$.state', equals: 'DRAFT_CREATED' }, establishes: ['financial-draft-created'] },
    { stepId: 'create-draft-unrelated', purpose: 'Import analysis-read-estate-model-identity into a saved draft and verify it by read-back.', dependsOn: ['prove-store-access'], executor: 'frontier', action: frontier('compose-draft.mjs'),
      input: { caseId: 'analysis-read-estate-model-identity' }, acceptance: { path: '$.state', equals: 'DRAFT_CREATED' }, establishes: ['unrelated-draft-created'] },
  ],
  outputs: [
    { name: 'financial-draft', fromStep: 'create-draft-financial', path: '$.draft', consumers: ['frontier-compose-promotion-20261115 deploy-and-prove-reuse 5.2'] },
    { name: 'unrelated-draft', fromStep: 'create-draft-unrelated', path: '$.draft', consumers: ['frontier-compose-promotion-20261115 deploy-and-prove-reuse 5.7'] },
  ],
  constraints: ['Creates drafts only: no promotion, no estate declaration, no consumer code change.'],
};
write({ caseId: 'composition-draft', description: 'The composition-draft flight as mission data (its revision 2): Frontier steps with pinned scripts and their input and output contracts.', mission: draftMission, expect: { disposition: 'composed' } });
{
  const m = structuredClone(draftMission);
  m.steps[2].input = { caseId: 'Not A Case' };
  write({ caseId: 'refuse-step-input-invalid-frontier', description: 'A Frontier step whose literal input its pinned input contract refuses.', mission: m, expect: { disposition: 'refused', code: 'STEP_INPUT_INVALID' } });
}

// The authoring class: an existing authoring case composed by the rebased authoring composer.
const a = JSON.parse(fs.readFileSync(new URL('test/fixtures/authoring-flight-cases/typed-acceptance-and-bindings.json', root), 'utf8'));
const policy = workbenchPolicy.authoring;
const judges = { vocabulary: vocabularyOf, evaluate: (schema, values) => evaluateDeclared(schema, values, { profile: evaluationProfile, timeoutMs: policy.evaluationMs }) };
const authored = composeAuthoringFlight(a.request, { principalId: a.principalId, judges, projection: policy.projection, maxBytes: policy.delivery.admissionMaxBytes });
if (authored.disposition !== 'composed') throw new Error(`authoring case did not compose: ${JSON.stringify(authored)}`);
write({ caseId: 'authoring-class', description: 'The authoring class: the eight stages of an existing authoring case, as its rebased composer expresses them.', mission: authored.flight.mission, expect: { disposition: 'composed' } });

// One refusal case per code: a single mutation of the proof mission.
const refusal = (code, description, mutate) => { const m = structuredClone(proof); mutate(m); write({ caseId: `refuse-${code.toLowerCase().replace(/_/g, '-')}`, description, mission: m, expect: { disposition: 'refused', code } }); };
refusal('MISSION_INVALID', 'A mission without its objective.', (m) => { delete m.objective; });
refusal('STEP_DUPLICATE', 'Two steps share one id.', (m) => { m.steps[1].stepId = 'read-declaration'; m.steps[1].dependsOn = []; });
refusal('DEPENDENCY_CYCLE', 'A step depends on a step listed after it.', (m) => { m.steps[0].dependsOn = ['read-dsl-pin']; });
refusal('BINDING_FORWARD', 'A binding consumes a step the step does not depend on.', (m) => { m.steps[1].dependsOn = []; m.steps[1].bind = [{ fromStep: 'read-declaration', path: '$.capabilityId', target: 'statement', valueType: 'string' }]; });
refusal('BINDING_UNKNOWN_OUTPUT', 'A binding consumes a step the mission does not declare.', (m) => { m.steps[1].bind = [{ fromStep: 'nowhere', path: '$.value', target: 'statement', valueType: 'string' }]; });
refusal('STEP_ACTION_UNPINNED', 'An input contract snapshot whose text does not answer its digest.', (m) => { m.steps[0].action.input.digest = `sha256:${'0'.repeat(64)}`; });
refusal('STEP_INPUT_UNTYPED', 'A step input that is not a JSON object.', (m) => { m.steps[0].input = 'generate-executive-financial-report'; });
refusal('STEP_INPUT_INVALID', 'A literal input its pinned contract refuses.', (m) => { m.steps[1].input = { resultColumn: 'value' }; });
refusal('STEP_ACCEPTANCE_MISSING', 'A step without acceptance.', (m) => { delete m.steps[0].acceptance; });
refusal('EXECUTOR_UNSUPPORTED', 'A step executor the foundation does not declare.', (m) => { m.steps[0].executor = 'shell'; });
refusal('ROUTE_NOT_PERMITTED', 'A step declaring a recovery route.', (m) => { m.steps[1].recover = { capabilityId: 'read-declared-capability-document', input: {} }; });
refusal('ENVELOPE_OVERRIDE', 'A mission declaring its own close.', (m) => { m.close = []; });
refusal('CLASS_STAGE_MISSING', 'An authoring-class mission without the authoring stages.', (m) => { m.class = 'authoring'; });
console.log(`${fs.readdirSync(out).length} cases written`);

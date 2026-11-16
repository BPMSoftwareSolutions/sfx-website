// Local mission authoring only.
import fs from 'node:fs';
import crypto from 'node:crypto';
const base=JSON.parse(fs.readFileSync('flight-work/frontier-avgo-repair-20261116/work/plan/read-mission.json','utf8'));
const dir='flight-work/frontier-avgo-delivery-20261116/work/acceptance-question-v2/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const paths=[dir+'qualify.mjs',dir+'evidence-read.sql',dir+'acceptance-policy.json',dir+'claim-source.json',dir+'qualification-input.json',
 'flight-work/frontier-avgo-repair-20261116/work/closure-v2/acceptance-policy.json',
 'flight-work/frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs',
 'flight-work/frontier-avgo-repair-20261116/work/source/ask-system-one.authority.json'];
const input={...JSON.parse(fs.readFileSync(dir+'qualification-input.json','utf8')),pins:paths.map(path=>({path,digest:sha(fs.readFileSync(path))}))};
const schema={type:'object',additionalProperties:false,required:Object.keys(input),properties:Object.fromEntries(Object.entries(input).map(([k,v])=>[k,{const:v}]))};
const mission={...base,agentId:'frontier-avgo-acceptance-question-v2-20261116',promiseId:'avgo-acceptance-question-v2-20261116',
 objective:'Qualify one prompt-only clarification of existing typed objective acceptance against the exact retained AVGO report and negative controls. Preserve unchanged requirements, full actual evidence, deterministic checks, Choice schema and both0.9 gates. No runtime installation, new report, continuation or deployment.',
 inputs:{ownerRequest:base.inputs.ownerRequest,parentFlight:'frontier-avgo-delivery-20261116',failedRunId:input.sourceRunId,
  candidatePolicyDigest:sha(fs.readFileSync(dir+'acceptance-policy.json')),scope:'One existing helper read and at most two existing ask-system-one evaluations; qualification only.'},
 obligations:[{obligationId:'qualify-question',statement:'The clarified question establishes both exact original requirements at unchanged0.9 confidence/probability thresholds, refuses wrong-subject and independently-audited/no-findings requirements, and refuses claim-only completion evidence.'}],
 steps:[{stepId:'qualify-question',purpose:'Read exact retained turn3 evidence, then evaluate actual-body and claim-only controls through existing typed inference.',dependsOn:[],executor:'frontier',
  action:{script:dir+'qualify.mjs',scriptDigest:sha(fs.readFileSync(dir+'qualify.mjs')),cwd:'C:/lab/repos/sfx-website',
   input:snap('avgo-acceptance-question-input.v1',schema),output:snap('avgo-acceptance-question-output.v1',{type:'object',required:['ok','qualificationOnly','outputs','runs','runtimeInstalled','objectiveFulfillmentClaim'],
    properties:{ok:{type:'boolean'},qualificationOnly:{const:true},outputs:{type:'array'},runs:{type:'array'},runtimeInstalled:{const:false},objectiveFulfillmentClaim:{const:false}}})},
  input,acceptance:{path:'$.ok',equals:true},establishes:['qualify-question']}],
 constraints:['One sql-database-reader call executes only the pinned existing helper evidence phase for exact failed-run turn3 identity.',
  'At most two ask-system-one calls use the unchanged actual state or explicitly marked claim-only counterfactual derived from actual turn8. No production decide or fulfillment commit.',
  'Preserve all existing deterministic checks, original requirements, full actual output, Choice choices, minimumConfidence0.9 and selected probability0.9.',
  'Wrong-subject and independent audit requirements are negative qualification controls only; they never replace the admitted objective.',
  'Stop at any failed qualification. Do not change runtime, retry inference, regenerate a report, resume an objective, change consumer code or deploy.',
  'Keep raw read/request/answer evidence and source identities for identity-database landing; print compact metrics and answer judgments without report contents.']};
fs.writeFileSync(dir+'mission.json',JSON.stringify(mission,null,2)+'\n');
console.log(JSON.stringify({agentId:mission.agentId,scriptDigest:mission.steps[0].action.scriptDigest,pins:input.pins.length}));

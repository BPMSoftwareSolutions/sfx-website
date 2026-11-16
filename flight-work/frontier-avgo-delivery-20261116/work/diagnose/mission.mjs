import fs from 'node:fs';
import crypto from 'node:crypto';
const base=JSON.parse(fs.readFileSync('flight-work/frontier-avgo-repair-20261116/work/plan/read-mission.json','utf8'));
const dir='flight-work/frontier-avgo-delivery-20261116/work/diagnose/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const paths=[dir+'read.mjs',dir+'read.sql','scripts/records/cli-session.mjs','src/sfx-api/client.js','src/sfx-api/events.js',
 'src/policy/sfx-api.json','src/generated/sfx-api.js','contracts/external/sfx-api/event.schema.json','contracts/external/sfx-api/events.schema.json',
 'flight-work/frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs',
 'flight-work/frontier-avgo-repair-20261116/work/closure/analysis.objective_outcome_contract_v1.original.sql'];
const input={runId:'519e707b-30de-51ab-71c1-597184021f3c',conversationId:'3053961e-50de-4755-9230-85757392f8ff',
 failedProofRetentionRunId:'e552462c-7288-62b6-a05a-e160f91519ba',sqlPath:dir+'read.sql',outputPrefix:dir+'actual-',
 pins:paths.map(path=>({path,digest:sha(fs.readFileSync(path))}))};
const schema={type:'object',additionalProperties:false,required:Object.keys(input),properties:Object.fromEntries(Object.entries(input).map(([k,v])=>[k,{const:v}]))};
const mission={...base,agentId:'frontier-avgo-delivery-diagnose-20261116',promiseId:'avgo-delivery-diagnose-20261116',
 objective:'Diagnose the single failed post-install AVGO run from its complete retained GET evidence, all32 retained turns, exact controller revision and read-only outcome binding assessments; recover the failed proof evidence identity. No new report, inference or resume.',
 inputs:{ownerRequest:base.inputs.ownerRequest,parentFlight:'frontier-avgo-delivery-20261116',failedRunId:input.runId,
  expectedInstalledControllerRevision:'sha256:be54af1b400355976b719416b5504eaebe44bf48b4e14e47985595bb87db4e74',scope:'Estate-only read diagnosis; no deployment or consumer changes.'},
 obligations:[{obligationId:'diagnose',statement:'Complete actual run capture and digest-verified retained turns establish executed controller revision, bridge prerequisites, stored outcome/verification evidence and current bind/assess reasons, without new inference or effects.'}],
 steps:[{stepId:'read-diagnosis',purpose:'Read only this AVGO run, its proof-retention receipt, stored turn frontier and current exact binding state.',dependsOn:[],executor:'frontier',
  action:{script:dir+'read.mjs',scriptDigest:sha(fs.readFileSync(dir+'read.mjs')),cwd:'C:/lab/repos/sfx-website',
   input:snap('avgo-diagnostic-input.v1',schema),output:snap('avgo-diagnostic-output.v1',{type:'object',required:['ok','outputs','runs'],properties:{ok:{type:'boolean'},outputs:{type:'array'},runs:{type:'array'}}})},
  input,acceptance:{path:'$.ok',equals:true},establishes:['diagnose']}],
 constraints:['GET-only reads for the two explicit run identities; one admitted sql-database-reader request with the pinned read-only statement.',
  'SQL invokes only the existing bind/assess phases confirmed read-only; no inference, decide, mutation, report generation or continuation.',
  'Keep complete source in the diagnosis work directory; print only diagnosis metadata, never report prose or credentials.',
  'Stop on unmet read/integrity acceptance. Do not retry a report, change a capability or deploy consumer code.']};
fs.writeFileSync(dir+'mission.json',JSON.stringify(mission,null,2)+'\n');
console.log(JSON.stringify({agentId:mission.agentId,scriptDigest:mission.steps[0].action.scriptDigest,pins:input.pins.length}));

// Compose a new qualification plan; preserve the previous failed oracle and all its files.
import fs from 'node:fs';
import crypto from 'node:crypto';
const dir='flight-work/frontier-avgo-delivery-20261116/work/acceptance-gate/';
const prior='flight-work/frontier-avgo-delivery-20261116/work/acceptance-question-v2/';
const candidate='flight-work/frontier-avgo-delivery-20261116/work/acceptance-question/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const provenance=JSON.parse(fs.readFileSync(dir+'provenance.json','utf8'));
const sourceDelta=JSON.parse(fs.readFileSync(candidate+'source-delta.json','utf8'));
const paths=[dir+'qualify.mjs',dir+'request.json',dir+'read-only-decide.sql',dir+'cases.json',dir+'provenance.json',dir+'build.mjs',
 ...provenance.sources.map(s=>s.path),candidate+'acceptance-policy.json',candidate+'source-delta.json',sourceDelta.candidateSource.path,sourceDelta.originalSource.path,
 'flight-work/frontier-avgo-repair-20261116/work/closure-v2/acceptance-policy.json',
 'flight-work/frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs'];
const input={requestPath:dir+'request.json',casesPath:dir+'cases.json',provenancePath:dir+'provenance.json',priorSummaryPath:prior+'actual-summary.json',
 outputPrefix:dir+'actual-',policyDigest:provenance.candidatePromptPolicyDigest,candidateSource:sourceDelta.candidateSource,
 pins:[...new Set(paths)].map(path=>({path,digest:sha(fs.readFileSync(path))}))};
const schema={type:'object',additionalProperties:false,required:Object.keys(input),properties:Object.fromEntries(Object.entries(input).map(([k,v])=>[k,{const:v}]))};
const base=JSON.parse(fs.readFileSync('flight-work/frontier-avgo-repair-20261116/work/plan/read-mission.json','utf8'));
const mission={...base,agentId:'frontier-avgo-acceptance-gate-20261116',promiseId:'avgo-acceptance-gate-20261116',
 objective:'Qualify the unchanged deterministic acceptance gate using already captured candidate-prompt answers and explicitly synthetic current-policy contexts. Preserve the prior raw-choice qualification failure; make no new inference, installation, report or real objective closure.',
 inputs:{ownerRequest:base.inputs.ownerRequest,parentFlight:'frontier-avgo-delivery-20261116',previousQualification:{planDigest:'eb99a7e4a237a84775773c321f6a54001656fa044f4ef1a6d907fb024aac10dc',ok:false,code:'CLAIM_ONLY_FALSE_POSITIVE'},
  candidateSource:sourceDelta,qualificationProvenance:provenance,scope:'One sql-database-reader request invokes only the existing read-only helper decide phase for five explicit fixtures; no inference or mutations.'},
 obligations:[{obligationId:'gate-qualified',statement:'Both original positive answers pass the unchanged production gate; wrong-subject, audit, claim-only whole result and isolated low-confidence ESTABLISHED label all remain UNVERIFIED.'}],
 steps:[{stepId:'qualify-gate',purpose:'Evaluate exact retained answers through the existing deterministic helper, with current-policy qualification contexts and unchanged thresholds.',dependsOn:[],executor:'frontier',
  action:{script:dir+'qualify.mjs',scriptDigest:sha(fs.readFileSync(dir+'qualify.mjs')),cwd:'C:/lab/repos/sfx-website',
   input:snap('avgo-acceptance-gate-input.v1',schema),output:snap('avgo-acceptance-gate-output.v1',{type:'object',required:['ok','qualificationOnly','productionClosureClaim','policyDigest','runs','outputs'],properties:{ok:{type:'boolean'},qualificationOnly:{const:true},productionClosureClaim:{const:false},policyDigest:{const:input.policyDigest},runs:{type:'array'},outputs:{type:'array'}}})},
  input,acceptance:{path:'$.ok',equals:true},establishes:['gate-qualified']}],
 constraints:['Preserve the previous failed qualification as failed; this is a distinct declared qualification of the actual contract gate, not a rewritten outcome.',
  'Use the exact captured answers, confidences and probabilities. No new JEV calls, answer retries or threshold changes.',
  'Contexts are explicitly qualification fixtures; current policy replaces candidate-prompt policy only to exercise unchanged installed decision mechanics. Do not claim production replay or objective closure.',
  'One SQL reader call only. Helper decide emits a result without inference, persistence, continuation or fulfillment commit.',
  'Stop on any failed case; retain actual results and source provenance for identity landing.',
  'No helper installation, new report, consumer change or deployment occurs in this flight.']};
fs.writeFileSync(dir+'mission.json',JSON.stringify(mission,null,2)+'\n');
console.log(JSON.stringify({agentId:mission.agentId,scriptDigest:mission.steps[0].action.scriptDigest,pins:input.pins.length,requests:1}));

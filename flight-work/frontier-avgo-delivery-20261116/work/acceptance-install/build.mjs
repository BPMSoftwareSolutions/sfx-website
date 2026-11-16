// Prepare only. The successful qualification must be pinned before opener or action can run.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const dir='flight-work/frontier-avgo-delivery-20261116/work/acceptance-install/';
const candidate='flight-work/frontier-avgo-delivery-20261116/work/acceptance-question/';
const prior='flight-work/frontier-avgo-repair-20261116/work/';
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const write=(name,value)=>fs.writeFileSync(dir+name,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
const sourcePath=candidate+'analysis.objective_fulfillment_verification_v1.candidate.sql',source=fs.readFileSync(sourcePath,'utf8');
assert.equal(sha(source),'sha256:9dcf8614b16ff702a5822c62561f72f262726dc1da9e74356dbd6c378f14ff68');
const policyPath=candidate+'acceptance-policy.json',policy=JSON.parse(fs.readFileSync(policyPath,'utf8'));
assert.equal(sha(fs.readFileSync(policyPath)),'sha256:0e9c3d8f61369bc749c9c64c1179ff6ff4ccf447b33db9e1a5b2174c1d2eac28');
const originalPolicy=JSON.parse(fs.readFileSync(prior+'closure-v2/acceptance-policy.json','utf8'));
assert.deepEqual({...policy,instructions:originalPolicy.instructions},originalPolicy);
const originalSource=fs.readFileSync(prior+'closure-v2/analysis.objective_fulfillment_verification_v1.candidate.sql','utf8');
const oldLiteral=JSON.stringify(originalPolicy).replaceAll("'","''"),newLiteral=JSON.stringify(policy).replaceAll("'","''");
assert.equal(source.split(newLiteral).length,3);assert.equal(source.replaceAll(newLiteral,oldLiteral),originalSource);
const cases=JSON.parse(fs.readFileSync(candidate+'decision-cases.json','utf8'));
const originalCases=JSON.parse(fs.readFileSync(prior+'closure-v2/decision-cases.json','utf8'));
const restored=structuredClone(cases);for(const c of restored.cases)c.input.context.reviewPolicy.instructions=originalPolicy.instructions;
assert.deepEqual(restored,originalCases);assert.equal(cases.cases.length,12);
const old=JSON.parse(fs.readFileSync(prior+'closure-v6/requests.json','utf8'));
const retain=structuredClone(old.retainSource);Object.assign(retain.input.payload,{artifactKind:'engineering-source:analysis.objective_fulfillment_verification_v1',text:source});
const commit=structuredClone(old.verifierEngineeringCommit);Object.assign(commit.input.payload,{sourceDigest:sha(source),mode:'commit',note:'AVGO closure: apply only the qualified acceptance-question instructions; preserve Choice, confidence thresholds, typed gates, all mechanics and the existing helper execution grant.'});
assert.deepEqual(commit.input.grantExecuteOn,['analysis.objective_fulfillment_verification_v1']);
const preflight=structuredClone(commit);preflight.input.payload.mode='preflight';delete preflight.input.grantExecuteOn;
const readback={capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',resultColumn:'value',statement:"SELECT (SELECT OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_fulfillment_verification_v1')) definition,HAS_PERMS_BY_NAME(N'analysis.objective_fulfillment_verification_v1',N'OBJECT',N'EXECUTE') canExecute FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;"}};
const regression=JSON.parse(fs.readFileSync(candidate+'qualification-requests.json','utf8')).decisionCases;
write('requests.json',{retain,preflight,commit,readback,regression});
const qualificationPath='flight-work/frontier-avgo-delivery-20261116/work/acceptance-gate/actual-summary.json';
const priorQualificationPath='flight-work/frontier-avgo-delivery-20261116/work/acceptance-question-v2/actual-summary.json';
const qualificationProvenancePath='flight-work/frontier-avgo-delivery-20261116/work/acceptance-gate/provenance.json';
const qualificationCasesPath='flight-work/frontier-avgo-delivery-20261116/work/acceptance-gate/cases.json';
const priorQualification=JSON.parse(fs.readFileSync(priorQualificationPath,'utf8'));
assert.equal(sha(fs.readFileSync(priorQualificationPath)),'sha256:a7ed184ce5b20f0a4a3350fa53ac4b331492e3e25256cb4105215a351ed2314b');
assert.equal(priorQualification.ok,false);assert.equal(priorQualification.code,'CLAIM_ONLY_FALSE_POSITIVE');
const qualificationProvenance=JSON.parse(fs.readFileSync(qualificationProvenancePath,'utf8'));
for(const pin of qualificationProvenance.sources)assert.equal(sha(fs.readFileSync(pin.path)),pin.digest);
const qualification=fs.existsSync(qualificationPath)?JSON.parse(fs.readFileSync(qualificationPath,'utf8')):null;
const policyValueDigest=sha(JSON.stringify(policy));
const ready=qualification?.ok===true&&qualification.policyDigest===policyValueDigest
 &&qualification.qualificationOnly===true&&qualification.productionClosureClaim===false
 &&Array.isArray(qualification.results)&&qualification.results.length===5&&qualification.results.every(r=>r.passed===true)
 &&qualification.previousQualification?.ok===false&&qualification.previousQualification?.preserved===true
 &&qualification.previousQualification?.path===priorQualificationPath&&qualification.previousQualification?.digest===sha(fs.readFileSync(priorQualificationPath))
 &&qualification.sourceProvenance?.path===qualificationProvenancePath&&qualification.sourceProvenance?.digest===sha(fs.readFileSync(qualificationProvenancePath))
 &&qualification.fixtureInputs?.path===qualificationCasesPath&&qualification.fixtureInputs?.digest===sha(fs.readFileSync(qualificationCasesPath))
 &&qualification.candidateSource?.path===sourcePath&&qualification.candidateSource?.digest===sha(source);
const qualificationDigest=ready?sha(fs.readFileSync(qualificationPath)):null;
const paths=[...new Set([dir+'build.mjs',dir+'requests.json',sourcePath,policyPath,candidate+'source-delta.json',candidate+'decision-cases.json',candidate+'qualification-requests.json',prior+'closure-v6/requests.json',prior+'closure-v2/analysis.objective_fulfillment_verification_v1.candidate.sql',prior+'closure-v2/decision-cases.json',prior+'closure-v2/acceptance-policy.json',priorQualificationPath,qualificationProvenancePath,qualificationCasesPath,...qualificationProvenance.sources.map(p=>p.path),...(ready?[qualificationPath]:[])])];
const pins=paths.map(path=>({path,digest:sha(fs.readFileSync(path))}));
const common={pins,requestsPath:dir+'requests.json',sourcePath,qualificationPath,qualificationDigest,priorQualificationPath,qualificationProvenancePath,qualificationCasesPath,policyValueDigest,decisionCount:cases.cases.length};
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const modes=['retain','preflight','commit','readback','regression'];
const purposes=['Retain the exact instruction-only helper candidate.','Apply and roll back that retained source without execution grants.','Commit the exact preflighted helper with its existing execution grant.','Compare complete normalized installed source and execution permission.','Run the unchanged twelve decision cases with only review instructions updated; preserve adversarial mutations and expected outcomes.'];
const inputSchema={type:'object',additionalProperties:false,required:[...Object.keys(common),'mode','outputPath'],properties:Object.fromEntries([...Object.entries(common).map(([k,v])=>[k,{const:v}]),['mode',{enum:modes}],['outputPath',{type:'string'}]])};
const outputSchema={type:'object',required:['ok','stage','runId','outputPath','outputDigest'],properties:{ok:{type:'boolean'},stage:{enum:modes},runId:{type:['string','null']},outputPath:{type:'string'},outputDigest:{type:'string'},engineeringReceipt:{type:['object','null']},caseCount:{type:['integer','null']},error:{}}};
const script=dir+'step.mjs',action={script,scriptDigest:sha(fs.readFileSync(script)),cwd:'C:/lab/repos/sfx-website',input:snap('acceptance-question-install-input.v1',inputSchema),output:snap('acceptance-question-install-output.v1',outputSchema)};
const base=JSON.parse(fs.readFileSync(prior+'plan/read-mission.json','utf8'));
const mission={...base,agentId:'frontier-avgo-acceptance-install-20261116',promiseId:'avgo-acceptance-install-20261116',objective:'Install only the qualified instruction change in the existing objective-fulfillment helper, preserving Choice, confidence thresholds, deterministic gates and all runtime owners.',
 inputs:{ownerRequest:base.inputs.ownerRequest,parentFlight:'frontier-avgo-delivery-20261116',readyToOpen:ready,qualification:{path:qualificationPath,digest:qualificationDigest,policyValueDigest,priorSummary:{path:priorQualificationPath,digest:sha(fs.readFileSync(priorQualificationPath))},provenance:{path:qualificationProvenancePath,digest:sha(fs.readFileSync(qualificationProvenancePath))},cases:{path:qualificationCasesPath,digest:sha(fs.readFileSync(qualificationCasesPath))},candidateSource:{path:sourcePath,digest:sha(source)}},qualificationRationale:qualificationProvenance.reason,qualificationBoundary:qualificationProvenance.boundary,sourceDelta:JSON.parse(fs.readFileSync(candidate+'source-delta.json','utf8')),scope:'Helper instructions only, two embedded literals. No capability authority, feature, controller, report, consumer or deployment changes.'},
 obligations:modes.map((mode,i)=>({obligationId:mode,statement:purposes[i]})),steps:modes.map((mode,i)=>({stepId:'helper-'+mode,purpose:purposes[i],dependsOn:i?['helper-'+modes[i-1]]:[],executor:'frontier',action,input:{...common,mode,outputPath:dir+'result-'+mode+'.json'},acceptance:{path:'$.ok',equals:true},establishes:[mode]})),
 constraints:['Do not open or execute before the exact production-gate qualification summary exists, reports ok:true with all five cases passed, qualificationOnly:true and productionClosureClaim:false, and matches the candidate policy digest.','Preserve and pin the failed v2 raw-choice summary and its source provenance; successful gate qualification does not rewrite that failure or claim actual objective closure.','Use existing content-artifact-change, engineering-change and SQL reader capabilities only; no new runtime or workflow mechanism.','No grants on rollback preflight. Commit carries only the existing exact helper execute grant.','Preserve every field of the existing declared-change envelope except the exact source digest, mode, source text, artifact kind and explanatory note.','All twelve expected outcomes and adversarial mutations remain unchanged; only reviewPolicy.instructions changes.','Stop immediately at failed acceptance and retain actual partial outcomes. No report or inference call occurs in this installation; the separate successor proof remains gated on successful install/readback.']};
write('mission.json',mission);
let opener=fs.readFileSync('flight-work/frontier-avgo-delivery-20261116/work/prove/proof-open.mjs','utf8').replace('work/prove/proof-mission.json','work/acceptance-install/mission.json');
opener=opener.replace("if(mission.inputs.readyToOpen!==true)throw Error('Proof prerequisites are not complete');",`if(mission.inputs.readyToOpen!==true)throw Error('Successful qualification prerequisite not complete');
const q=mission.inputs.qualification;
if(typeof q.digest!=='string'||'sha256:'+crypto.createHash('sha256').update(fs.readFileSync(q.path)).digest('hex')!==q.digest)throw Error('Qualification pin changed');
const hashFile=path=>'sha256:'+crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
for(const ref of [q.priorSummary,q.provenance,q.cases,q.candidateSource])if(hashFile(ref.path)!==ref.digest)throw Error('Qualification source pin changed');
const previousQualification=JSON.parse(fs.readFileSync(q.priorSummary.path,'utf8'));
if(previousQualification.ok!==false||previousQualification.code!=='CLAIM_ONLY_FALSE_POSITIVE')throw Error('Prior failed raw-choice qualification must remain unchanged');
const resultOfQualification=JSON.parse(fs.readFileSync(q.path,'utf8'));
if(resultOfQualification.ok!==true||resultOfQualification.policyDigest!==q.policyValueDigest
 ||resultOfQualification.qualificationOnly!==true||resultOfQualification.productionClosureClaim!==false
 ||!Array.isArray(resultOfQualification.results)||resultOfQualification.results.length!==5||!resultOfQualification.results.every(r=>r.passed===true)
 ||resultOfQualification.previousQualification?.ok!==false||resultOfQualification.previousQualification?.preserved!==true
 ||resultOfQualification.previousQualification?.path!==q.priorSummary.path||resultOfQualification.previousQualification?.digest!==q.priorSummary.digest
 ||resultOfQualification.sourceProvenance?.path!==q.provenance.path||resultOfQualification.sourceProvenance?.digest!==q.provenance.digest
 ||resultOfQualification.fixtureInputs?.path!==q.cases.path||resultOfQualification.fixtureInputs?.digest!==q.cases.digest
 ||resultOfQualification.candidateSource?.path!==q.candidateSource.path||resultOfQualification.candidateSource?.digest!==q.candidateSource.digest)throw Error('Successful exact-policy production-gate qualification required');`);
opener=opener.replace(/ownerStatement:'[^']*'/,"ownerStatement:'The owner requested estate-only repair and one AVGO verification with no deployment. Install only the qualified helper instruction change through existing retention and engineering owners; preserve Choice, confidence thresholds, deterministic checks and all twelve regression expectations. No report run occurs in this installation.'");
write('open.mjs',opener);
console.log(JSON.stringify({agentId:mission.agentId,readyToOpen:ready,steps:mission.steps.length,sourceDigest:sha(source),qualificationDigest,scriptDigest:action.scriptDigest,decisionCount:cases.cases.length,preflightHasGrant:Object.hasOwn(preflight.input,'grantExecuteOn')}));

// Local landing-input preparation only. Execute the existing record-step.mjs separately.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
const d='flight-work/frontier-avgo-delivery-20261116/work/',r='flight-work/frontier-avgo-repair-20261116/work/',out=d+'landing/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(n,v)=>fs.writeFileSync(out+n,JSON.stringify(v,null,2)+'\n');
const flight=(agentId,id,planDigest)=>({principalId:'565de6d4-ebcd-408b-9359-04d21dc62183',agentId,flightRecordingId:id,planDigest});
const reviewed=flight('frontier-avgo-delivery-20261116','f03e5126-2297-48e6-b2b4-cf1934271804','d3e6475b4e9675de342724ae6a6a2657a5ebefe593880a8bc6e9fb72be43e77d');
const previouslyRetained=[
 {kind:'root_install',flightRecordingId:'4255a0de-839b-4bdf-a817-eb06d1a545dc',runId:'local-3a5f99ec-3534-4cb6-8608-e6b29bb76b0d',materialDigest:'42f66c1a8097c546b856a2bc1dcd27016dd40dea92fe45891bea96c41cf700df',readBackRun:'0463195e-9aca-d422-d1fe-8341450ddb08',inputPath:r+'landing/root-delivery.json'},
 {kind:'failed_avgo_proof',flightRecordingId:'5b56cae7-d919-4233-9904-594e7e9d9456',runId:'local-00bc98d3-001c-4e41-a1d5-d514a1186bbc',materialDigest:'f6d685157d6753f1a338069584fdc3b2e8344d8ff9133c53c6f0ebfce7cf0637',readBackRun:'9d3d27bb-3f24-f96f-4821-6a901afa719e',inputPath:d+'prove/failed-landing-input.json'},
 {kind:'failed_question_read',flightRecordingId:'1144e939-65ca-4cb1-bee2-785f564067a6',runId:'local-dc4af5d4-020f-495b-8970-556a139b5dda',materialDigest:'4b860d8217e370c382cb29a2c152ac83c5fb33aa8ac392da9ff60d0b83766789',readBackRun:'03fa5d48-08b1-cfad-8eb7-e7f23d06b897',inputPath:d+'acceptance-question/failed-landing-input.json'},
 {kind:'failed_raw_choice_oracle',flightRecordingId:'8da28338-4e56-4c46-b270-b675ce40d239',runId:'local-d3894302-73d9-4f42-9387-a645b8e09cbd',materialDigest:'56b1163e67f3d059ff8534d0784d39c6b7892acf17d9ce3524aa459612549246',readBackRun:'ab4c74c7-4035-54e4-a6b3-d2b86e5bac4a',inputPath:d+'acceptance-question-v2/failed-landing-input.json'}
];
const existingInputs=[d+'plan/publication-landing-input.json',r+'landing/closure-install.json',d+'plan/feature-read-landing-input.json',r+'landing/closure-feature.json'];
const children=existingInputs.map(path=>{const x=read(path);return{inputPath:path,flight:x.flight,stepId:x.stepId,state:x.state,output:x.output,observations:x.observations,runIds:x.runIds,deviations:x.deviations??[],remainingWork:x.remainingWork??[]};});
const diagnosis=read(d+'diagnose/actual-summary.json'),gate=read(d+'acceptance-gate/actual-summary.json');
if(diagnosis.ok!==true||gate.ok!==true||gate.qualificationOnly!==true||gate.productionClosureClaim!==false||gate.results.length!==5||!gate.results.every(x=>x.passed===true))throw Error('Required completed read/gate acceptance absent');
const normalize=s=>s.replaceAll('\r\n','\n').replace(/^(CREATE\s+(OR\s+ALTER\s+)?|ALTER\s+)PROCEDURE/i,'CREATE PROCEDURE').trim();
const helperSource=d+'acceptance-question/analysis.objective_fulfillment_verification_v1.candidate.sql';
const installed=read(d+'acceptance-install/result-readback.json'),regression=read(d+'acceptance-install/result-regression.json');
if(installed.value?.canExecute!==1||normalize(installed.value.definition)!==normalize(fs.readFileSync(helperSource,'utf8'))||regression.value?.length!==12||!regression.value.every(x=>x.passed===true))throw Error('Helper readback/regression acceptance absent');
children.push({flight:flight('frontier-avgo-delivery-diagnose-20261116','ec9b696b-6aed-4ad2-8893-abf7cb990370','b33f8e4bd05441041802cfdd879f91d84f8088c63a38f87ca8532b609d429786'),stepId:'read-diagnosis',state:'completed',
 output:{ok:true,diagnosedRunId:diagnosis.runId,rootObjectiveFulfillment:diagnosis.root.fulfillment,rootPursuitDisposition:diagnosis.root.pursuit,turnCount:diagnosis.root.turnCount,controllerRevision:diagnosis.currentControllerRevision},
 observations:{bridgeExecuted:true,firstReviewTurn:4,firstReviewDeterministicChecks:'PROVED',firstReviewAnswerChoices:'ESTABLISHED',firstReviewConfidences:[0.85,0.76],minimumConfidence:0.9,
  result:'The installed closure bridge executed. The original semantic question remained below the existing acceptance threshold; no actual objective closure occurred.'},
 runIds:['519e707b-30de-51ab-71c1-597184021f3c','b3feea71-a90c-e190-fd83-074673acc88d'],deviations:[],remainingWork:[{scope:'parentObjective',disposition:'pending_final_proof'}]});
children.push({flight:flight('frontier-avgo-acceptance-gate-20261116','4dc1c427-9dd9-4ad4-81b5-068d513f6219','7592a8778f9517561685c8a43efb46f828e9753b3651c9e7f2529fe53654958f'),stepId:'qualify-gate',state:'completed',
 output:{ok:true,qualificationOnly:true,productionClosureClaim:false,casesPassed:5,policyDigest:gate.policyDigest},observations:{summaryPath:d+'acceptance-gate/actual-summary.json',contextBoundary:gate.qualificationMeaning,previousQualification:gate.previousQualification,results:gate.results},runIds:gate.runs.map(x=>x.runId),deviations:[],remainingWork:[]});
children.push({flight:flight('frontier-avgo-acceptance-install-20261116','33c3bb51-3557-4ba6-a3d5-d0130c28d6b8','f8d441f5141ad45259a59bbf0df49918329aa897ce9facf2f097b1d43dc75540'),stepId:'helper-regression',state:'completed',
 output:{ok:true,helperInstalled:true,sourceDigest:sha(fs.readFileSync(helperSource)),sourceReadbackMatches:true,canExecute:true,typedRegressionPassed:12,actualObjectiveClosureClaim:false},
 observations:{delta:'Only two embedded policy instruction literals changed; Choice, both0.9 gates, all deterministic checks and twelve regression expectations remain unchanged.',sourceDeltaPath:d+'acceptance-question/source-delta.json',qualifiedByFlight:'4dc1c427-9dd9-4ad4-81b5-068d513f6219'},
 runIds:['0268ca2f-a043-5bc6-0955-4ebc39ff74ab','1d3dbf42-2394-925c-deba-95cfc749e0ac','fadfa3ba-5d66-e8c0-dad1-09e2ba511961'],deviations:[],remainingWork:[{scope:'parentObjective',disposition:'pending_final_proof'}]});
const files=new Set([out+'build.mjs',...existingInputs,...previouslyRetained.map(x=>x.inputPath),r+'record-step.mjs']);
for(const p of existingInputs)for(const f of read(p).paths)files.add(f);
for(const name of ['mission.mjs','mission.json','open.mjs','source-mission.mjs','source-mission.json','source-open.mjs'])files.add(d+'plan/'+name);
for(const name of ['read.mjs','report-source.sql','report-source.json'])files.add(d+'inspect/'+name);
for(const folder of ['diagnose','acceptance-gate','acceptance-install'])for(const name of fs.readdirSync(d+folder)){
 if(name==='actual-events.json')continue;
 if(fs.statSync(d+folder+'/'+name).isFile())files.add(d+folder+'/'+name);
}
for(const name of ['closure-install','closure-feature']){
 files.add(r+name+'/build.mjs');files.add(r+'plan/'+name+'-mission.mjs');files.add(r+'plan/'+name+'-open.mjs');
}
files.add(d+'acceptance-question/source-delta.json');
for(const p of files)if(!fs.existsSync(p))throw Error('Missing bundle path: '+p);
const excludedTrace=d+'diagnose/actual-events.json';
const references={previouslyRetained,apiRetained:[{runId:'7955274c-2678-a7ed-7bff-ba223d0e9344',reason:'Original reviewed MSFT run; full native trace remains API-retained.'},
 {runId:'519e707b-30de-51ab-71c1-597184021f3c',excludedLocalPath:excludedTrace,excludedFileDigest:sha(fs.readFileSync(excludedTrace)),excludedBytes:fs.statSync(excludedTrace).size,
  evidenceDigest:diagnosis.trace.digest,eventCount:diagnosis.trace.events,captureComplete:diagnosis.trace.complete,reason:'Do not duplicate the20MB native trace; existing run evidence already retains it.'}]};
write('evidence-references.json',references);files.add(out+'evidence-references.json');
const artifacts=[...files].sort().map(path=>({path,bytes:fs.statSync(path).size,digest:sha(fs.readFileSync(path))}));
write('source-manifest.json',{artifacts,excluded:[excludedTrace],previouslyRetained});files.add(out+'source-manifest.json');
const input={flight:reviewed,stepId:'read-run',state:'completed',paths:[...files].sort(),
 runIds:[...new Set(['7955274c-2678-a7ed-7bff-ba223d0e9344',...children.flatMap(x=>x.runIds),...previouslyRetained.flatMap(x=>[x.runId,x.readBackRun])])],
 observations:{scope:'The review and focused candidate authoring are complete. This shared evidence bundle retains actual completed child effects and failures for separately closing their recordings; it does not assert final AVGO acceptance.',
  review:{runId:'7955274c-2678-a7ed-7bff-ba223d0e9344',traceEvents:9295,askSystemOneCalls:32,askModelCalls:20,reports:2,reportTurns:[3,17],secondReportTrial:true,blockedDuplicates:9,finalObjectiveFulfillment:'NOT_FULFILLED',finalPursuitDisposition:'CONTINUATION_REQUIRED'},
  candidateAuthoring:{reportPresentation:'Published existing-schema report and root views; report body is rendered through generic primitives.',closure:'Installed deterministic retained-output bridge and exact duplicate suppression, then qualified and installed an instruction-only acceptance question clarification.',scope:'Estate and declaration-data effects only; no consumer deployment in these flights.'},
  children,retainedReferences:references},
 output:{ok:true,disposition:'REVIEW_AND_CANDIDATE_AUTHORING_COMPLETED',sharedChildEvidencePrepared:true,parentObjectiveProved:false,finalAvgoProof:'pending',websiteDeployment:false},
 deviations:[{kind:'preserved_partial_failure',flightRecordingId:'11f5d01e-3654-467d-8d5d-c9bc49860986',description:'The first verifier install rolled back at its unchanged feature gate; its successful helper stage and failed verifier stage remain distinct.'},
  {kind:'preserved_failed_qualification',flightRecordingId:'8da28338-4e56-4c46-b270-b675ce40d239',description:'The raw-choice oracle failed. A distinct gate qualification reused exact captured answers under explicitly synthetic/current-policy contexts and passed without lowering acceptance thresholds or claiming production closure.'}],
 remainingWork:[{scope:'parentObjective',status:'pending',work:'Complete the one final natural AVGO proof and verify nested finance, objective closure and actual report rendering.'}]};
write('review-bundle-input.json',input);
write('pending-child-landings.json',{sharedEvidence:null,readyToClose:false,instruction:'After existing record-step retains and verifies this bundle, use its actual runId/materialDigest for these child recordings through existing complete-flight-recording/read-flight-recording. Preserve each state/output; do not mark failed install as successful.',
 children,finalProof:{status:'pending',flightRecordingId:null,planDigest:null,runId:null,accepted:null,evidence:null,expectedFilesDirectory:d+'prove-question/',instruction:'Fill only from actual final proof results; retain any newly produced source/receipt material before closing. Do not infer success from helper qualification.'}});
const event=[{cursor:1,at:'2026-11-16T00:00:00.000Z',flight:input.flight,stepId:input.stepId,observations:input.observations,
 artifacts:input.paths.map(path=>{const text=fs.readFileSync(path,'utf8');return{path,bytes:Buffer.byteLength(text),digest:sha(text),text};}),deviations:input.deviations}];
const material=Buffer.from(JSON.stringify(event)),compressed=zlib.brotliCompressSync(material),base64Bytes=Buffer.byteLength(compressed.toString('base64'));
const check={ok:base64Bytes<921600,limitBytes:921600,comparison:'base64 encoded compressed trace content (stricter than compressed bytes)',artifactCount:input.paths.length,rawMaterialBytes:material.length,brotliBytes:compressed.length,base64Bytes,headroomBytes:921600-base64Bytes,
 excludedTraceBytes:fs.statSync(excludedTrace).size,inputDigest:sha(fs.readFileSync(out+'review-bundle-input.json')),recordingExecutionPerformed:false,finalProofIncluded:false};
write('compression-check.json',check);if(!check.ok)throw Error('BUNDLE_EXCEEDS_LIMIT');console.log(JSON.stringify(check));

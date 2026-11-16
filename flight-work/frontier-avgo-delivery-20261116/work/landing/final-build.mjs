// Local final landing input only; the existing record-step.mjs performs retention/closure.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
const d='flight-work/frontier-avgo-delivery-20261116/work/',r='flight-work/frontier-avgo-repair-20261116/work/',dir=d+'landing/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(name,v)=>fs.writeFileSync(dir+name,JSON.stringify(v,null,2)+'\n');
const uiPath=d+'ui-readback/actual-summary.json',ui=read(uiPath),failed=read(d+'prove-question/actual-result.json');
if(ui.ok!==true||sha(fs.readFileSync(uiPath))!=='sha256:377c36dfa77a56e2d091ebabca150eb3eb54276e261fee38de580a988c3e5d21')throw Error('SUCCESSFUL_UI_SOURCE_NOT_PINNED');
const wrapper=fs.readFileSync(d+'ui-readback/executor-result.jsonl','utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));
if(!wrapper.some(x=>x.inputValid===true&&x.outputValid===true&&x.accepted===true))throw Error('UI_WRAPPER_ACCEPTANCE_MISSING');
if(failed.accepted!==false||failed.output.stage!=='actual-ui-readback'||failed.output.trace.runId!==ui.runId)throw Error('PRIOR_FAILURE_NOT_PRESERVED');
const core=ui.recoveredObservation;
if(core.ok!==true||core.runId!==ui.runId||core.parent.objectiveFulfillment!=='FULFILLED'||core.parent.pursuitDisposition!=='ANSWERED'||core.parent.structuredBranchExercised!==false)throw Error('EXACT_CORE_SOURCE_MISMATCH');
const previous=read(dir+'evidence-references.json');
const sharedEvidence={runId:'local-112ab14a-9afc-4a79-b93c-2b558add1e76',materialDigest:'7a7b1a81f8cdb1b196b5d50162a23e5f019a74556ec80e5bdd8f43e2cb1599d1',verified:true,readRun:'d992c28c-75d0-cc0f-3897-77db71df6f0f',sourceRecordingId:'f03e5126-2297-48e6-b2b4-cf1934271804'};
const closed=fs.readFileSync(dir+'closure-results.jsonl','utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));
if(closed.length!==16||!closed.every(x=>x.ok===true))throw Error('COMPLETED_CHILD_READBACKS_MISSING');
const nativeReference={runId:ui.runId,trace:core.trace,originalLocalEvidence:failed.output.evidence,reason:'Native run and original proof evidence remain retained; this bundle carries their identities and recovered proof, not duplicate trace bytes.'};
write('final-evidence-references.json',{sharedEvidence,previouslyRetained:previous.previouslyRetained,nativeReference,completedRecordingCalls:closed.map(x=>({callId:x.callId,capability:x.capability,flightRecordingId:x.flightRecordingId,runId:x.runId,ok:x.ok}))});
const oldPaths=new Set(read(dir+'review-bundle-input.json').paths),paths=new Set([dir+'final-build.mjs',dir+'final-evidence-references.json',dir+'closure-calls.json',dir+'closure-results.jsonl',dir+'review-bundle-result.jsonl',dir+'review-bundle-readback.json']);
for(const folder of ['prove-question','ui-readback'])for(const name of fs.readdirSync(d+folder))if(fs.statSync(d+folder+'/'+name).isFile())paths.add(d+folder+'/'+name);
for(const name of ['mission.json','mission.mjs','open.mjs'])paths.add(r+'plan/'+name);
paths.add(r+'inspect/read.mjs');paths.add(r+'source/catalogue.json');
const originalMission=read(r+'plan/mission.json');
for(const cap of originalMission.steps[0].input.capabilities)for(const suffix of ['details.json','scenario.json'])paths.add(r+'source/'+cap+'.'+suffix);
for(const p of oldPaths)paths.delete(p);
const artifacts=[...paths].sort().map(path=>({path,digest:sha(fs.readFileSync(path)),bytes:fs.statSync(path).size}));
write('final-source-manifest.json',{artifacts,excludedPriorBundlePaths:oldPaths.size,excludedNativeTrace:true});paths.add(dir+'final-source-manifest.json');
const finalInput={readyToRecord:true,flight:{principalId:originalMission.principalId,agentId:originalMission.agentId,flightRecordingId:'be06c67f-40bd-47b6-91a9-114c3c15867b',planDigest:'933f572894c7492652f659529af1c819d3d153c237efbec01f68cbbd8fc54bb6'},
 stepId:'inspect',state:'completed',paths:[...paths].sort(),runIds:[],
 observations:{originalPlan:{objective:originalMission.objective,scope:'Revision1 authority capture and candidate authoring; actual mutations/proofs were separately pinned and recorded in successor flights.'},
  fulfillment:{runId:ui.runId,objective:core.objective,parent:core.parent,finance:core.finance,report:core.report,inference:core.inference},
  presentation:{successorRecordingId:'c7edc1e5-b46e-4d7b-96d5-8b2241422a76',accepted:true,actualSummary:{path:uiPath,digest:sha(fs.readFileSync(uiPath))},projection:ui.ui.projection,htmlDigest:ui.ui.htmlDigest,
   browserObservation:{path:d+'ui-readback/browser-observation.json',digest:sha(fs.readFileSync(d+'ui-readback/browser-observation.json')),scope:'Separate parent-observed production browser result; the automated local readback is separately accepted.'},
   adapterChange:'Only the local proof envelope adds required projectId:null; no consumer code or published-view changes in this successor.'},
  boundaries:{entryKind:core.parent.entryKind,liveStructuredBranchQualification:false,structuredBranchEvidence:'Separate retained-answer gate qualification and12 unchanged deterministic cases; the final live AVGO used ATOMIC_TOOL_REQUEST.',semanticDeclaredMeaning:ui.ui.projection.declaredMeaning,newDeploymentInDeliveryRepair:false},
  retainedEvidence:{sharedEvidence,previouslyRetained:previous.previouslyRetained,nativeReference},
  completedChildRecordings:closed.filter(x=>x.capability==='read-flight-recording').map(x=>({flightRecordingId:x.flightRecordingId,readRunId:x.runId,ok:x.ok})),
  originalFailedProof:{flightRecordingId:'7929c351-fbf3-43f6-bac0-0c726931be03',accepted:false,stage:failed.output.stage,code:failed.output.code,evidence:failed.output.evidence,coreObserved:true}},
 output:{ok:true,disposition:'SCOPED_REPAIR_AND_AVGO_VERIFICATION_COMPLETED',runId:ui.runId,objectiveFulfillment:core.parent.objectiveFulfillment,pursuitDisposition:core.parent.pursuitDisposition,
  financeModules:core.finance.map(f=>({module:f.module,status:f.status,httpStatus:f.httpStatus,failureCount:f.failureCount})),reportStatus:core.report.status,reportDigest:core.report.contentDigest,
  independentReportBytesVerified:core.report.independentBytesVerified,uiVerified:true,reportRenderedOnce:true,turnCount:core.parent.turnCount,reportCalls:core.inference.report.invocationCount,
  jevCalls:core.inference.jev.invocationCount,askModelCalls:core.inference.askModel.invocationCount,elapsedMilliseconds:core.inference.elapsedMs,entryKind:core.parent.entryKind,
  structuredBranchLiveQualification:false,newWebsiteDeploymentInDeliveryRepair:false},
 deviations:[{kind:'preserved_failed_proof',flightRecordingId:'7929c351-fbf3-43f6-bac0-0c726931be03',description:'The original proof passed core checks then failed the local UI envelope validation. It remains failed; the separately planned same-run UI successor passed without another report.'},
  {kind:'premature_get_diagnosis',description:read(d+'ui-readback/mission.json').inputs.deviation},
  {kind:'preserved_attachment_failure',runId:'f7a229ec-775e-50d1-3467-44640419cb1e',description:'The earlier shared bundle was retained and verified; a conflicting attachment of an already-owned reference failed. Existing owners were preserved, and closure used shared evidence references. This final bundle uses runIds:[] to avoid reassignment.'}],
 remainingWork:[{scope:'recording_bookkeeping',work:'After this new bundle is retained, close the original failed proof as failed and the accepted UI successor as completed using the prepared claims and this bundle identity.'}]};
write('parent-final-input.json',finalInput);
const failedClaim={flight:{principalId:originalMission.principalId,agentId:'frontier-avgo-delivery-question-proof-20261116',flightRecordingId:'7929c351-fbf3-43f6-bac0-0c726931be03',planDigest:'9994b6cdf7252d4934086bcc9d22a60810dc294ff884e5afcaf1cbe6b8fbe292'},state:'failed',stepId:'prove-avgo',
 output:{ok:false,disposition:'LOCAL_UI_PROOF_ADAPTER_FAILED',runId:ui.runId,stage:failed.output.stage,code:failed.output.code,coreChecksPassed:true,actualObjectiveFulfillment:core.parent.objectiveFulfillment},
 evidence:{finalBundle:null,originalFailure:failed.output.evidence},observations:{nativeReference,actualCore:core,parentBrowserObservation:d+'ui-readback/browser-observation.json'},
 deviations:[{kind:'proof_adapter_contract_error',description:'The local envelope omitted required projectId. The separate UI successor changes only projectId:null and reads the same completed run. The original accepted=false result is unchanged.'}],
 remainingWork:[{scope:'ui_readback',disposition:'completed_in_successor',flightRecordingId:'c7edc1e5-b46e-4d7b-96d5-8b2241422a76'}]};
const uiClaim={flight:{principalId:originalMission.principalId,agentId:'frontier-avgo-ui-readback-20261116',flightRecordingId:'c7edc1e5-b46e-4d7b-96d5-8b2241422a76',planDigest:'95bd5c6b063b243cee9a8a237d2bc75c71808a1fc99ac6e3203333babf85cac7'},state:'completed',stepId:'readback-same-run',
 output:{ok:true,runId:ui.runId,originalProofPreserved:true,uiVerified:true,htmlDigest:ui.ui.htmlDigest,projection:ui.ui.projection,additionalReportsAdmitted:0,consumerChanges:false,websiteDeployment:false},
 evidence:{finalBundle:null,originalFailure:failed.output.evidence},observations:{recoveredCore:core,authorityReadRunId:'6bfa4a19-c029-4da2-a9dc-7e8d6580cef9',chunkReadRunId:'9d52af9a-1946-c254-2105-6f6b60dc75b8',actualSummaryPath:uiPath,browserObservationPath:d+'ui-readback/browser-observation.json'},
 deviations:[{kind:'premature_get_diagnosis',description:read(d+'ui-readback/mission.json').inputs.deviation}],remainingWork:[]};
write('final-child-claims.pending.json',{readyToClose:false,finalBundle:null,instruction:'Once existing record-step retains/verifies the final bundle, insert that exact identity into each claim.evidence.finalBundle, serialize claim as frontierResponse and invoke the existing complete-flight-recording/read-flight-recording pair. No retention or attachments are repeated.',claims:[failedClaim,uiClaim]});
const event=[{cursor:1,at:'2026-11-16T00:00:00.000Z',flight:finalInput.flight,stepId:finalInput.stepId,observations:finalInput.observations,
 artifacts:finalInput.paths.map(path=>{const text=fs.readFileSync(path,'utf8');return{path,bytes:Buffer.byteLength(text),digest:sha(text),text};}),deviations:finalInput.deviations}];
const bytes=Buffer.from(JSON.stringify(event)),compressed=zlib.brotliCompressSync(bytes),base64Bytes=Buffer.byteLength(compressed.toString('base64'));
const check={ok:base64Bytes<921600,limitBytes:921600,rawMaterialBytes:bytes.length,brotliBytes:compressed.length,base64Bytes,artifactCount:finalInput.paths.length,prior98PathsDuplicated:finalInput.paths.filter(p=>oldPaths.has(p)),nativeTraceDuplicated:false,
 inputDigest:sha(fs.readFileSync(dir+'parent-final-input.json')),uiSummaryDigest:sha(fs.readFileSync(uiPath)),readyToRecord:true,runIds:finalInput.runIds};
write('final-compression-check.json',check);if(!check.ok)throw Error('FINAL_BUNDLE_TOO_LARGE');console.log(JSON.stringify(check));

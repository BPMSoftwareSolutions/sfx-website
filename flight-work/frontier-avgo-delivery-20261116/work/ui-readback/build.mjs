// Compose only: a same-run readback successor, never another report admission.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const dir='flight-work/frontier-avgo-delivery-20261116/work/ui-readback/';
const oldPath='flight-work/frontier-avgo-delivery-20261116/work/prove-question/proof-mission.json';
const old=JSON.parse(fs.readFileSync(oldPath,'utf8')),prior=old.steps[0].input;
const failedPath='flight-work/frontier-avgo-delivery-20261116/work/prove-question/actual-result.json',failed=JSON.parse(fs.readFileSync(failedPath,'utf8'));
assert.equal(failed.accepted,false);assert.equal(failed.output.stage,'actual-ui-readback');
assert.equal(failed.output.trace.runId,'f47b064d-9bca-6df5-da07-606b130ac75b');
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const pin=path=>({path,digest:sha(fs.readFileSync(path))});
const sourcePinsPath=prior.sourcePinsPath;
for(const p of JSON.parse(fs.readFileSync(sourcePinsPath,'utf8')))assert.equal(sha(fs.readFileSync(p.path)),p.digest);
const paths=[dir+'build.mjs',dir+'render-readback.mjs',dir+'adapter-delta.json',dir+'diagnose.mjs',dir+'diagnosis.json',dir+'browser-observation.json',failedPath,oldPath,sourcePinsPath];
const authorityRequest=structuredClone(JSON.parse(fs.readFileSync('flight-work/frontier-avgo-repair-20261116/work/closure-feature/requests.json','utf8')).readVerifier);
authorityRequest.input.capabilityId='read-run-trace-chunks';
const input={runId:failed.output.trace.runId,outputDigest:failed.output.trace.outputDigest,principalId:old.principalId,
 evidenceRunId:failed.output.evidence.runId,materialDigest:failed.output.evidence.materialDigest,evidenceReadRunId:failed.output.evidence.readRunId,
 authorityRequest,chunkCapability:'read-run-trace-chunks',chunkRequest:{principalId:old.principalId,runId:failed.output.evidence.runId},
 contentStore:prior.contentStore,publishedViews:prior.publishedViews,modules:prior.modules,
 sourcePinsPath,pins:paths.map(pin),diagnosisPath:dir+'diagnosis.json',browserObservationPath:dir+'browser-observation.json',outputPrefix:dir+'actual-'};
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const script=dir+'readback.mjs';
const mission={...old,agentId:'frontier-avgo-ui-readback-20261116',promiseId:'avgo-ui-readback-20261116',
 objective:'Recover the completed AVGO run proof from retained local evidence and verify the same run through the existing published views with only the local envelope projectId corrected.',
 inputs:{ownerRequest:old.inputs.ownerRequest,parentFlight:old.agentId,readyToOpen:true,runId:input.runId,originalFailedProof:{path:failedPath,digest:sha(fs.readFileSync(failedPath)),accepted:false},
  sourceDelta:JSON.parse(fs.readFileSync(dir+'adapter-delta.json','utf8')),priorDiagnosis:{path:input.diagnosisPath,digest:sha(fs.readFileSync(input.diagnosisPath))},
  browserObservation:{path:input.browserObservationPath,digest:sha(fs.readFileSync(input.browserObservationPath)),scope:'Separate parent-observed production network page; do not relabel as automated readback.'},
  deviation:'A GET-only diagnosis ran before this successor was recorded, following the earlier instruction to diagnose within existing readback scope. Its original script, sanitized result, API digests and timing are preserved separately; this plan does not retroactively authorize it.',
  evidenceRecovery:'Read the existing trace-reader authority, validate exact principal/local-run input against its root contract, then invoke that existing read capability once. No consumer validation bypass or new Host API operation.'},
 obligations:[{obligationId:'recovered',statement:'Recover exactly one actual-objective-proof from the original complete local capture, verify chunk hashes/cursors and bind its actual finance/artifact/fulfilled parent facts to the same final run output.'},{obligationId:'ui',statement:'Current unchanged consumer resolves actual published r2 root/report views and displays the report body exactly once with truthful fulfilled parent; only the local envelope adds required projectId:null.'}],
 steps:[{stepId:'readback-same-run',purpose:'Recover already-retained proof and render only the completed f47 run, retaining sanitized exceptions and separating parent browser evidence.',dependsOn:[],executor:'frontier',
  action:{script,scriptDigest:sha(fs.readFileSync(script)),cwd:'C:/lab/repos/sfx-website',input:snap('same-run-ui-readback-input.v1',{const:input}),output:snap('same-run-ui-readback-output.v1',{type:'object',required:['ok','stage','runId','reads','runs','outputs'],properties:{ok:{type:'boolean'},stage:{type:'string'},runId:{const:input.runId},reads:{type:'array'},runs:{type:'array'},outputs:{type:'array'}}})},
  input,acceptance:{path:'$.ok',equals:true},establishes:['recovered','ui']}],
 constraints:['No new report, objective, continuation, provider change, consumer edit, deployment or production write.','Admit only the existing declared-document and trace-chunk reads named in this input. All other estate access is through existing fixed GET reads and GET-only published-view lookup.','If the actual trace-reader authority cannot validate the exact input, stop before the chunk read; do not invent fields, bypass validators or change the Host API.','Preserve original failed proof and premature diagnostic provenance unchanged.','Retain the successful core proof as originally captured; do not claim its failed UI step succeeded. This successor separately qualifies the local adapter correction.','The renderer candidate differs only by projectId:null. Preserve all assertions, same output digest, actual published r2 identities and one-body requirement.','Keep report prose and credentials out of stdout. Local HTML and recovered observations are working artifacts for the existing identity-evidence recorder.','No inference, retry, fallback or additional testing objective. Stop at unmet acceptance and record the sanitized exception.']};
fs.writeFileSync(dir+'mission.json',JSON.stringify(mission,null,2)+'\n');
let opener=fs.readFileSync('flight-work/frontier-avgo-delivery-20261116/work/prove/proof-open.mjs','utf8').replace('work/prove/proof-mission.json','work/ui-readback/mission.json');
opener=opener.replace(/ownerStatement:'[^']*'/,"ownerStatement:'The owner requested estate-only completion and verified on-screen delivery. This successor reads only the same completed AVGO run and its original retained proof, fixes only the local proof envelope projectId:null, and preserves the original failure. No report admission, production mutation, deployment or consumer change is authorized by this step.'");
fs.writeFileSync(dir+'open.mjs',opener);
console.log(JSON.stringify({agentId:mission.agentId,readyToOpen:true,steps:1,scriptDigest:mission.steps[0].action.scriptDigest,runId:input.runId,reader:authorityRequest.capability,chunkRequest:input.chunkRequest}));

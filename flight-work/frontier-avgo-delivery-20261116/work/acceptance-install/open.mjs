// Prepared opener only. Running it records/opens this exact plan; it does not execute the AVGO proof step.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const missionPath='flight-work/frontier-avgo-delivery-20261116/work/acceptance-install/mission.json';
const mission=JSON.parse(fs.readFileSync(missionPath,'utf8'));
if(mission.inputs.readyToOpen!==true)throw Error('Successful qualification prerequisite not complete');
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
 ||resultOfQualification.candidateSource?.path!==q.candidateSource.path||resultOfQualification.candidateSource?.digest!==q.candidateSource.digest)throw Error('Successful exact-policy production-gate qualification required');
const result=spawnSync(process.execPath,['scripts/flight/compose.mjs',missionPath],{encoding:'utf8',windowsHide:true});
if(result.status!==0)throw Error(result.stderr||result.stdout);
const composed=JSON.parse(result.stdout);
if(composed.disposition!=='composed')throw Error('Proof mission did not compose');
const {execution}=composed,agentId=mission.agentId,who={principalId:execution.record.principalId,agentId},runs=[];
async function call(id,input,accepts){
 const r=await observe(id,input,{timeout:120});runs.push(r.runId);
 const ok=r.exitCode===0&&accepts(r.output);
 console.log(JSON.stringify({capability:id,runId:r.runId,ok,status:r.output?.status??r.output?.disposition}));
 if(!ok)throw Error('Stopped at '+id);return r;
}
await call('apply-declared-change',execution.promiseChange,o=>o?.disposition==='COMMITTED');
await call('record-flight-plan',execution.record,o=>o?.planDigest===execution.recordDigest);
const read=await call('read-flight-plan',who,o=>o?.planDigest===execution.recordDigest&&o.stepsJson===execution.record.stepsJson
 && crypto.createHash('sha256').update(`${o.objective}\u0000${o.stepsJson}`).digest('hex')===execution.recordDigest);
await call('review-flight-plan',{...who,promiseId:mission.promiseId},o=>o?.verdict==='CONFORMANT');
await call('approve-flight-plan',{...who,planDigest:execution.recordDigest,
 ownerStatement:'The owner requested estate-only repair and one AVGO verification with no deployment. Install only the qualified helper instruction change through existing retention and engineering owners; preserve Choice, confidence thresholds, deterministic checks and all twelve regression expectations. No report run occurs in this installation.'},o=>o?.clearanceStatus==='CLEARED');
const flightRecordingId=crypto.randomUUID();
await call('begin-flight-recording',{...who,flightRecordingId},o=>['BEGUN','STARTED','RECORDING'].includes(o?.status));
console.log(JSON.stringify({opened:true,agentId,flightRecordingId,planRevision:read.output.planRevision,planDigest:execution.recordDigest,runs}));

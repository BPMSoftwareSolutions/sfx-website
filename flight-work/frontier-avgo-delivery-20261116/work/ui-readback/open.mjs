// Prepared opener only. Running it records/opens this exact plan; it does not execute the AVGO proof step.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const missionPath='flight-work/frontier-avgo-delivery-20261116/work/ui-readback/mission.json';
const mission=JSON.parse(fs.readFileSync(missionPath,'utf8'));
if(mission.inputs.readyToOpen!==true)throw Error('Proof prerequisites are not complete');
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
 ownerStatement:'The owner requested estate-only completion and verified on-screen delivery. This successor reads only the same completed AVGO run and its original retained proof, fixes only the local proof envelope projectId:null, and preserves the original failure. No report admission, production mutation, deployment or consumer change is authorized by this step.'},o=>o?.clearanceStatus==='CLEARED');
const flightRecordingId=crypto.randomUUID();
await call('begin-flight-recording',{...who,flightRecordingId},o=>['BEGUN','STARTED','RECORDING'].includes(o?.status));
console.log(JSON.stringify({opened:true,agentId,flightRecordingId,planRevision:read.output.planRevision,planDigest:execution.recordDigest,runs}));

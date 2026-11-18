import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const agentId='frontier-promote-restore-20261116';
const result=spawnSync(process.execPath,['scripts/flight/compose.mjs','flight-work/frontier-promote-inquiry-20261116/work/plan/mission.json'],{encoding:'utf8',windowsHide:true});
if(result.status!==0)throw Error(result.stderr||result.stdout);
const composed=JSON.parse(result.stdout);if(composed.disposition!=='composed')throw Error(JSON.stringify(composed));
const {execution}=composed,who={principalId:execution.record.principalId,agentId},runs=[];
async function call(id,input,accepts){const r=await observe(id,input,{timeout:120});runs.push(r.runId);const ok=r.exitCode===0&&accepts(r.output);console.log(JSON.stringify({capability:id,runId:r.runId,ok,status:r.output?.status,...(ok?{}:{output:r.output,error:r.error})}));if(!ok)throw Error('Stopped at '+id);return r;}
await call('apply-declared-change',execution.promiseChange,o=>o?.disposition==='COMMITTED');
await call('record-flight-plan',execution.record,o=>o?.planDigest===execution.recordDigest);
const read=await call('read-flight-plan',who,o=>o?.planDigest===execution.recordDigest&&o.stepsJson===execution.record.stepsJson&&crypto.createHash('sha256').update(`${o.objective}\u0000${o.stepsJson}`).digest('hex')===execution.recordDigest);
await call('review-flight-plan',{...who,promiseId:composed.plan.mission.promiseId},o=>o?.verdict==='CONFORMANT');
await call('approve-flight-plan',{...who,planDigest:execution.recordDigest,ownerStatement:'The owner explicitly requires staying on main and rejects the unilateral promotion restriction. Restore whole-run promotion through the existing governed estate flow, preserving root hierarchy order and bindings. Inspect current contracts/catalogue first; make only required generic source/contracts/UI corrections and applicable managed revision of the existing promotion pipeline. Perform existing observations and supported controlled promotion/reuse proof, commit locally on main and retain actual evidence. No new Host API/runtime, unrelated feature or new restriction; no push unless the owner asks.'},o=>o?.clearanceStatus==='CLEARED');
const flightRecordingId=crypto.randomUUID();await call('begin-flight-recording',{...who,flightRecordingId},o=>['BEGUN','STARTED','RECORDING'].includes(o?.status));
console.log(JSON.stringify({opened:true,agentId,flightRecordingId,planRevision:read.output.planRevision,planDigest:execution.recordDigest,runs}));

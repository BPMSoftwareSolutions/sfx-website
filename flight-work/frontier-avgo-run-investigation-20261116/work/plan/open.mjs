import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const agentId='frontier-avgo-run-investigation-20261116';
const composed=JSON.parse(spawnSync(process.execPath,['scripts/flight/compose.mjs',`flight-work/${agentId}/work/plan/mission.json`],{encoding:'utf8'}).stdout);
if(composed.disposition!=='composed') throw Error(JSON.stringify(composed));
const {execution}=composed; const who={principalId:execution.record.principalId,agentId}; const runs=[];
async function call(id,input,accepts){const r=await observe(id,input,{timeout:120});runs.push(r.runId); const ok=r.exitCode===0&&accepts(r.output); console.log(JSON.stringify({capability:id,runId:r.runId,ok,status:r.output?.status,...(ok?{}:{output:r.output,error:r.error})}));if(!ok)throw Error(`Stopped at ${id}`);return r;}
await call('apply-declared-change',execution.promiseChange,o=>o?.disposition==='COMMITTED');
await call('record-flight-plan',execution.record,o=>o?.planDigest===execution.recordDigest);
const read=await call('read-flight-plan',who,o=>o?.planDigest===execution.recordDigest&&o.stepsJson===execution.record.stepsJson&&crypto.createHash('sha256').update(`${o.objective}\u0000${o.stepsJson}`).digest('hex')===execution.recordDigest);
await call('review-flight-plan',{...who,promiseId:composed.plan.mission.promiseId},o=>o?.verdict==='CONFORMANT');
await call('approve-flight-plan',{...who,planDigest:execution.recordDigest,ownerStatement:'Let us investigate and check why run 9e2ea824-c8ca-2d37-6972-c5b6352600f3 did not complete even though report generation shows complete, and fetch-finance15-module keeps failing. This authorizes investigation and its required evidence recording only.'},o=>o?.clearanceStatus==='CLEARED');
const flightRecordingId=crypto.randomUUID();
await call('begin-flight-recording',{...who,flightRecordingId},o=>['BEGUN','STARTED','RECORDING'].includes(o?.status));
console.log(JSON.stringify({opened:true,agentId,flightRecordingId,planRevision:read.output.planRevision,planDigest:execution.recordDigest,runs}));

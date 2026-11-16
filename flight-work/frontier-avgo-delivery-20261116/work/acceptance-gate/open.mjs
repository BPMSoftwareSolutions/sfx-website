// Prepared opener; not executed by the authoring agent.
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const agentId='frontier-avgo-acceptance-gate-20261116';
const r=spawnSync(process.execPath,['scripts/flight/compose.mjs','flight-work/frontier-avgo-delivery-20261116/work/acceptance-gate/mission.json'],{encoding:'utf8',windowsHide:true});
if(r.status!==0)throw Error(r.stderr||r.stdout);
const composed=JSON.parse(r.stdout);if(composed.disposition!=='composed')throw Error('Gate qualification mission did not compose');
const {execution}=composed,who={principalId:execution.record.principalId,agentId},runs=[];
async function call(id,input,accepts){const a=await observe(id,input,{timeout:120});runs.push(a.runId);const ok=a.exitCode===0&&accepts(a.output);
 console.log(JSON.stringify({capability:id,runId:a.runId,ok,status:a.output?.status??a.output?.disposition}));if(!ok)throw Error('Stopped at '+id);return a;}
await call('apply-declared-change',execution.promiseChange,o=>o?.disposition==='COMMITTED');
await call('record-flight-plan',execution.record,o=>o?.planDigest===execution.recordDigest);
const read=await call('read-flight-plan',who,o=>o?.planDigest===execution.recordDigest&&o.stepsJson===execution.record.stepsJson
 &&crypto.createHash('sha256').update(`${o.objective}\u0000${o.stepsJson}`).digest('hex')===execution.recordDigest);
await call('review-flight-plan',{...who,promiseId:composed.plan.mission.promiseId},o=>o?.verdict==='CONFORMANT');
await call('approve-flight-plan',{...who,planDigest:execution.recordDigest,ownerStatement:'The owner authorized estate-only correction and verification with no deployment. Preserve the prior failed raw-choice qualification and qualify the unchanged deterministic production gate using exact captured answers under explicitly synthetic current-policy contexts. One read-only SQL batch only; no new inference, runtime installation, report, continuation or real objective closure.'},o=>o?.clearanceStatus==='CLEARED');
const flightRecordingId=crypto.randomUUID();await call('begin-flight-recording',{...who,flightRecordingId},o=>['BEGUN','STARTED','RECORDING'].includes(o?.status));
console.log(JSON.stringify({opened:true,agentId,flightRecordingId,planRevision:read.output.planRevision,planDigest:execution.recordDigest,runs}));

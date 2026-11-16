// Prepared opener; not executed by the authoring agent.
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const agentId='frontier-avgo-acceptance-question-v2-20261116';
const r=spawnSync(process.execPath,['scripts/flight/compose.mjs','flight-work/frontier-avgo-delivery-20261116/work/acceptance-question-v2/mission.json'],{encoding:'utf8',windowsHide:true});
if(r.status!==0)throw Error(r.stderr||r.stdout);
const composed=JSON.parse(r.stdout);if(composed.disposition!=='composed')throw Error('Question qualification mission did not compose');
const {execution}=composed,who={principalId:execution.record.principalId,agentId},runs=[];
async function call(id,input,accepts){const a=await observe(id,input,{timeout:120});runs.push(a.runId);const ok=a.exitCode===0&&accepts(a.output);
 console.log(JSON.stringify({capability:id,runId:a.runId,ok,status:a.output?.status??a.output?.disposition}));if(!ok)throw Error('Stopped at '+id);return a;}
await call('apply-declared-change',execution.promiseChange,o=>o?.disposition==='COMMITTED');
await call('record-flight-plan',execution.record,o=>o?.planDigest===execution.recordDigest);
const read=await call('read-flight-plan',who,o=>o?.planDigest===execution.recordDigest&&o.stepsJson===execution.record.stepsJson
 &&crypto.createHash('sha256').update(`${o.objective}\u0000${o.stepsJson}`).digest('hex')===execution.recordDigest);
await call('review-flight-plan',{...who,promiseId:composed.plan.mission.promiseId},o=>o?.verdict==='CONFORMANT');
await call('approve-flight-plan',{...who,planDigest:execution.recordDigest,ownerStatement:'The owner authorized estate-only correction and verification of this AVGO objective, without deployment. The installed bridge ran but semantic acceptance remained uncertain. Qualify only a prompt clarification through one exact retained-evidence read and two bounded typed inference controls, preserving all thresholds and required checks. Do not install the candidate, generate another report or resume the objective in this flight.'},o=>o?.clearanceStatus==='CLEARED');
const flightRecordingId=crypto.randomUUID();await call('begin-flight-recording',{...who,flightRecordingId},o=>['BEGUN','STARTED','RECORDING'].includes(o?.status));
console.log(JSON.stringify({opened:true,agentId,flightRecordingId,planRevision:read.output.planRevision,planDigest:execution.recordDigest,runs}));

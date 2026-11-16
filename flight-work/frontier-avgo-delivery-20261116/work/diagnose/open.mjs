// Prepared opener; this file has not been executed by the authoring agent.
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const agentId='frontier-avgo-delivery-diagnose-20261116';
const r=spawnSync(process.execPath,['scripts/flight/compose.mjs','flight-work/frontier-avgo-delivery-20261116/work/diagnose/mission.json'],{encoding:'utf8',windowsHide:true});
if(r.status!==0)throw Error(r.stderr||r.stdout);
const composed=JSON.parse(r.stdout);if(composed.disposition!=='composed')throw Error('Diagnostic mission did not compose');
const {execution}=composed,who={principalId:execution.record.principalId,agentId},runs=[];
async function call(id,input,accepts){const a=await observe(id,input,{timeout:120});runs.push(a.runId);const ok=a.exitCode===0&&accepts(a.output);
 console.log(JSON.stringify({capability:id,runId:a.runId,ok,status:a.output?.status??a.output?.disposition}));if(!ok)throw Error('Stopped at '+id);return a;}
await call('apply-declared-change',execution.promiseChange,o=>o?.disposition==='COMMITTED');
await call('record-flight-plan',execution.record,o=>o?.planDigest===execution.recordDigest);
const read=await call('read-flight-plan',who,o=>o?.planDigest===execution.recordDigest&&o.stepsJson===execution.record.stepsJson
 &&crypto.createHash('sha256').update(`${o.objective}\u0000${o.stepsJson}`).digest('hex')===execution.recordDigest);
await call('review-flight-plan',{...who,promiseId:composed.plan.mission.promiseId},o=>o?.verdict==='CONFORMANT');
await call('approve-flight-plan',{...who,planDigest:execution.recordDigest,ownerStatement:'The owner authorized fixing and verifying finance, objective closure and report presentation with estate-only changes and no deployment. The AVGO proof did not close, so read only that actual run, its retained turns/current binding evidence and failed proof receipt. Do not run a new report, resume the objective or change any implementation in this diagnostic flight.'},o=>o?.clearanceStatus==='CLEARED');
const flightRecordingId=crypto.randomUUID();await call('begin-flight-recording',{...who,flightRecordingId},o=>['BEGUN','STARTED','RECORDING'].includes(o?.status));
console.log(JSON.stringify({opened:true,agentId,flightRecordingId,planRevision:read.output.planRevision,planDigest:execution.recordDigest,runs}));

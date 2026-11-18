import fs from 'node:fs';
import {observe} from '../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const dir='flight-work/frontier-derive-root-20261116/work/';
const input=JSON.parse(fs.readFileSync(dir+'implementation-landing-input.json'));
const {flight}=input, runId='local-59a39730-5353-4ef1-bfc2-dc409effa0c7';
const calls=['411b8025-8fde-5a3a-56f3-d9c3cf5e9696','db902367-3688-e1d2-4769-8ae7c8a65d5e','485151d6-2951-91dd-5434-40e9caee3919'];
async function call(id,payload,accept){const r=await observe(id,payload,{timeout:120});calls.push(r.runId);const ok=r.exitCode===0&&accept(r.output);console.log(JSON.stringify({capability:id,runId:r.runId,ok,status:r.output?.status,...(!ok?{output:r.output,error:r.error}:{})}));if(!ok)throw Error('Stopped at '+id);return r;}
const completed=await call('complete-run-evidence',{runId,writerId:'frontier',runJson:JSON.stringify({runId,kind:'frontier:local-work',state:'failed',exitCode:1,eventCount:1,executor:'frontier',tool:'Codex',startedAt:'2026-11-16T18:23:21.721Z',endedAt:new Date().toISOString()}),outputJson:JSON.stringify(input.output),latestCursor:1},o=>o?.status==='STORED');
for(const id of [runId,...calls])await call('attach-run-to-recording',{principalId:flight.principalId,runId:id,flightRecordingId:flight.flightRecordingId},o=>o?.status==='ATTACHED');
const read=await call('read-run-evidence',{principalId:flight.principalId,runId},o=>o?.status==='READ'&&o.captureStatus==='complete'&&o.traceComplete===true);
const landing={...input,paths:undefined,state:'failed',evidence:{runId,materialDigest:completed.output.materialDigest,readRunId:read.runId},retentionCorrection:'Original completion rejected stopped as EVIDENCE_COMPLETION_INVALID. Reconciled failed call and registration by read; completed the same local evidence with failed/exitCode1. No duplicate trace or source action.'};
const text=JSON.stringify(landing);
await call('complete-flight-recording',{principalId:flight.principalId,flightRecordingId:flight.flightRecordingId,frontierResponse:text},o=>o?.status==='COMPLETED');
await call('read-flight-recording',{principalId:flight.principalId,flightRecordingId:flight.flightRecordingId},o=>o?.status==='READ'&&JSON.stringify(o).includes(JSON.stringify(text).slice(1,-1)));
console.log(JSON.stringify({landed:true,...landing.evidence}));

// Retain this repair's local source/observations through existing identity evidence and close one completed flight segment.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {observe,session} from '../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const current=await session();if(!current)throw Error('Authenticated session required');
const calls=[];
async function call(capability,payload,accept){const r=await observe(capability,payload,{timeout:120});calls.push(r.runId);const ok=r.exitCode===0&&accept(r.output);console.log(JSON.stringify({capability,runId:r.runId,ok,status:r.output?.status,...(ok?{}:{output:r.output,error:r.error})}));if(!ok)throw Error(`Stopped at ${capability}`);return r;}
const artifacts=input.paths.map(path=>{const text=fs.readFileSync(path,'utf8');return {path,bytes:Buffer.byteLength(text),digest:`sha256:${sha(text)}`,text};});
const events=[{cursor:1,at:new Date().toISOString(),flight:input.flight,stepId:input.stepId,observations:input.observations,artifacts,deviations:input.deviations??[]}];
const runId=`local-${crypto.randomUUID()}`;const writerId='frontier';const principalId=current.principalId;
await call('register-run-evidence',{runId,writerId,principalId,sessionId:current.sessionId,capabilityId:input.flight.agentId,namespaceId:'frontier:local-work'},o=>o?.status==='REGISTERED');
const bytes=zlib.brotliCompressSync(Buffer.from(JSON.stringify(events)));
await call('append-run-trace-chunks',{runId,writerId,chunks:[{firstCursor:1,lastCursor:1,recordCount:1,sha256:sha(bytes),content:bytes.toString('base64')}]},o=>o?.status==='STORED');
const complete=await call('complete-run-evidence',{runId,writerId,runJson:JSON.stringify({runId,kind:'frontier:local-work',state:input.state,exitCode:input.state==='completed'?0:1,eventCount:1,executor:'frontier',tool:'Codex',startedAt:events[0].at,endedAt:new Date().toISOString()}),outputJson:JSON.stringify(input.output),latestCursor:1},o=>o?.status==='STORED');
const ids=[...new Set([runId,...input.runIds,...calls])];
for(let i=0;i<ids.length;i+=6)await Promise.all(ids.slice(i,i+6).map(id=>call('attach-run-to-recording',{principalId,runId:id,flightRecordingId:input.flight.flightRecordingId},o=>o?.status==='ATTACHED')));
const verified=await call('read-run-evidence',{principalId,runId},o=>o?.status==='READ'&&o.captureStatus==='complete'&&o.traceComplete===true&&o.latestCursor===1);
const landing={flight:input.flight,state:input.state,stepId:input.stepId,output:input.output,evidence:{runId,materialDigest:complete.output.materialDigest,verified:true,readRun:verified.runId},artifacts:artifacts.map(({text,...a})=>a),deviations:input.deviations??[],remainingWork:input.remainingWork??[]};
const text=JSON.stringify(landing);
await call('complete-flight-recording',{principalId,flightRecordingId:input.flight.flightRecordingId,frontierResponse:text},o=>o?.status==='COMPLETED');
const read=await call('read-flight-recording',{principalId,flightRecordingId:input.flight.flightRecordingId},o=>o?.status==='READ'&&JSON.stringify(o).includes(JSON.stringify(text).slice(1,-1)));
console.log(JSON.stringify({landed:true,...landing.evidence,readBackRun:read.runId,flight:input.flight}));

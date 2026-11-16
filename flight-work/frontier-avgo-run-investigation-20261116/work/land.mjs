// Truthful investigation landing; stdin carries the findings and supplemental tool provenance.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {observe,session} from '../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const agentId='frontier-avgo-run-investigation-20261116';
const principalId='565de6d4-ebcd-408b-9359-04d21dc62183';
const flightRecordingId='a227c584-0132-4916-a5f2-1bf2e7bc9d22';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const runId=`local-${crypto.randomUUID()}`;const writerId='frontier';const calls=[];
async function call(id,payload,accept){const r=await observe(id,payload,{timeout:120});calls.push(r.runId);const ok=r.exitCode===0&&accept(r.output);console.log(JSON.stringify({capability:id,runId:r.runId,ok,status:r.output?.status,...(ok?{}:{output:r.output,error:r.error})}));if(!ok)throw Error(`Stopped at ${id}`);return r;}
const current=await session();if(!current)throw Error('Session unavailable');
const root=`flight-work/${agentId}/work/`;
const paths=['plan/mission.mjs','plan/mission.json','plan/open.mjs','inspect/inspect.mjs','inspect/execute.mjs','land.mjs'].map(p=>root+p);
const artifacts=paths.map(path=>{const text=fs.readFileSync(path,'utf8');return {path,sha256:sha(text),bytes:Buffer.byteLength(text),text};});
const head=spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).stdout.trim();
const status=spawnSync('git',['status','--short'],{encoding:'utf8',windowsHide:true}).stdout.trim();
const deviations=[
 'Repository discovery, rule reads, scaffold preparation and one failed Node REPL import preceded plan recording. No target run or provider was executed during bootstrap.',
 'Revision 1 was superseded unflown after source inspection found missing logger.debug; the successor pinned the corrected collector before execution.',
 'Collector raw observation was retained and verified in identity evidence. Its console summary changes events to an array and omits sources, so that summary does not satisfy the declared raw-observation output schema. The step is not claimed as a conformant typed execution; the investigation findings are supported by the retained raw observation and supplemental independent reads.',
 'Source tracing, independent agent review, additional existing GET reads, bounded excerpts and syntax checks were supplemental Frontier tool execution within the declared investigation scope. Some initial broad console excerpts were truncated; complete collector observations remain in identity evidence.',
 'No existing target run was resumed or rerun; no runtime/estate capability definition was repaired; no commit, push or deployment was performed.'
];
const events=[{cursor:1,at:new Date().toISOString(),kind:'investigation-findings-and-provenance',...input,artifacts,head,status,deviations}];
await call('register-run-evidence',{runId,principalId,sessionId:current.sessionId,capabilityId:agentId,namespaceId:'frontier:local-work',writerId},o=>o?.status==='REGISTERED');
const bytes=zlib.brotliCompressSync(Buffer.from(JSON.stringify(events)));
await call('append-run-trace-chunks',{runId,writerId,chunks:[{firstCursor:1,lastCursor:1,recordCount:1,sha256:sha(bytes),content:bytes.toString('base64')}]},o=>o?.status==='STORED');
const retained=await call('complete-run-evidence',{runId,writerId,runJson:JSON.stringify({runId,state:'completed',eventCount:1,executor:'frontier',tool:'Codex',startedAt:events[0].at,endedAt:new Date().toISOString()}),outputJson:JSON.stringify({findings:input.findings,disposition:'INVESTIGATION_DELIVERED_WITH_EXECUTION_DEVIATIONS'}),latestCursor:1},o=>o?.status==='STORED');
const attachIds=[...new Set([runId,input.rawEvidence.runId,...input.attachRuns,...calls])];
for(let i=0;i<attachIds.length;i+=8)await Promise.all(attachIds.slice(i,i+8).map(id=>call('attach-run-to-recording',{principalId,runId:id,flightRecordingId},o=>o?.status==='ATTACHED')));
const back=await call('read-run-evidence',{principalId,runId},o=>o?.status==='READ'&&o.captureStatus==='complete'&&o.traceComplete===true&&o.latestCursor===1);
const landing={flight:{agentId,flightRecordingId,planRevision:2,planDigest:'13b1bbd084d8fe69566dd4578aecce5d88435748c91ec5916e49f293132bdb36'},disposition:'INVESTIGATION_DELIVERED_WITH_EXECUTION_DEVIATIONS',steps:[{stepId:'inspect',state:'OUTPUT_CONTRACT_NOT_MET',rawEvidenceCaptured:true,explanation:deviations[2]}],findings:input.findings,repository:{head,committed:false,pushed:false,deployed:false,artifacts:artifacts.map(({text,...a})=>a)},evidence:[input.rawEvidence,{runId,materialDigest:retained.output.materialDigest,verified:true,readRun:back.runId}],deviations,remainingWork:input.remainingWork};
const serialized=JSON.stringify(landing);
await call('complete-flight-recording',{principalId,flightRecordingId,frontierResponse:serialized},o=>o?.status==='COMPLETED');
const read=await call('read-flight-recording',{principalId,flightRecordingId},o=>o?.status==='READ'&&JSON.stringify(o).includes(JSON.stringify(serialized).slice(1,-1)));
console.log(JSON.stringify({landed:true,flightRecordingId,evidenceRun:runId,materialDigest:retained.output.materialDigest,readBackRun:read.runId,disposition:landing.disposition}));

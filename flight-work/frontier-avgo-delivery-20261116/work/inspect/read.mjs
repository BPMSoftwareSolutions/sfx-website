import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {createRunEvidence} from '../../../../src/sfx-api/events.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
const input=JSON.parse(process.argv[2]);
const auth=await openCliSession();if('why' in auth)throw Error(auth.why);
const logger={debug(){},info(){},warn(){},error(){}};
const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger});
const evidence=createRunEvidence({client,maxDecodedBytes:sfxApiPolicy.operations.readRunEvents.maxDecodedBytes,logger});
const [run,output,retained,trace]=await Promise.all([
 client.call('readRun',{answer:'run',token:auth.token,params:{runId:input.runId}}),
 client.call('readRunOutput',{answer:'output',token:auth.token,params:{runId:input.runId}}),
 evidence.readRetainedRun({runId:input.runId,token:auth.token}),
 evidence.readEvents({runId:input.runId,token:auth.token})]);
if(run.kind!=='answer'||output.kind!=='answer'||retained.kind!=='retained'||trace.kind!=='events'){
 console.log(JSON.stringify({ok:false,runId:input.runId,reads:{run,output,retained,trace}}));process.exit(0);
}
const events=trace.events;
const counts={};for(const e of events)counts[e.kind]=(counts[e.kind]??0)+1;
const invocations=events.filter(e=>e.kind==='nested-capability-invocation.v1');
const caps={};for(const e of invocations){const id=e.payload.capabilityId;caps[id]=(caps[id]??0)+1;}
const prune=(v,depth=0)=>typeof v==='string'&&v.length>800?{characters:v.length,prefix:v.slice(0,180)}:Array.isArray(v)?v.slice(0,70).map(x=>prune(x,depth+1)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,depth>6?{type:typeof x}:prune(x,depth+1)])):v;
const root=typeof output.body.output==='string'?JSON.parse(output.body.output):output.body.output;
const returns=events.filter(e=>e.kind==='execution-outcome-returned.v1').map(e=>({cursor:e.cursor,at:e.at,...e.payload}));
const failures=events.filter(e=>e.kind==='execution-failure-testimony.v1'||(e.kind==='observation'&&e.payload?.disposition==='failed')).map(e=>({cursor:e.cursor,at:e.at,kind:e.kind,payload:prune(e.payload)}));
console.log(JSON.stringify({ok:true,runId:input.runId,run:run.body,digests:{run:run.digest,output:output.digest,retained:retained.digest,trace:trace.digest},capture:{status:retained.run.captureStatus,traceComplete:retained.run.traceComplete,latestCursor:retained.run.latestCursor,eventCount:events.length,lastCursor:events.at(-1)?.cursor},eventKinds:counts,capabilityCalls:caps,root:prune(root),invocations:invocations.map(e=>({cursor:e.cursor,at:e.at,...e.payload})),returns:prune(returns),failures}));

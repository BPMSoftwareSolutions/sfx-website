// Four fixed read surfaces only. No admission, derive POST, composition or mutation.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {createRunEvidence} from '../../../../src/sfx-api/events.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
const input=JSON.parse(process.argv[2]),dir='flight-work/frontier-derive-inspect-20261116/work/inspect/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex'),need=(ok,code)=>{if(!ok)throw Error(code);};
const outputs=[];
const write=(name,value)=>{const path=dir+name+'.json',text=JSON.stringify(value,null,2)+'\n';fs.writeFileSync(path,text);outputs.push({path,digest:sha(text),bytes:Buffer.byteLength(text)});};
try{
 const auth=await openCliSession();need(!('why'in auth),'SESSION_REQUIRED');
 const logger={debug(){},info(){},warn(){},error(){}};
 const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger});
 const evidence=createRunEvidence({client,maxDecodedBytes:sfxApiPolicy.operations.readRunEvents.maxDecodedBytes,logger});
 const [run,output,trace,graph]=await Promise.all([
  client.call('readRun',{answer:'run',token:auth.token,params:{runId:input.runId}}),
  client.call('readRunOutput',{answer:'output',token:auth.token,params:{runId:input.runId}}),
  evidence.readEvents({runId:input.runId,token:auth.token}),
  client.call('readRunGraph',{answer:'graph',token:auth.token,params:{runId:input.runId}})]);
 need(run.kind==='answer'&&output.kind==='answer'&&trace.kind==='events'&&graph.kind==='answer','FIXED_READ_UNAVAILABLE');
 write('actual-api-answers',{runId:input.runId,run:{digest:run.digest,body:run.body},output:{digest:output.digest,body:output.body},graph:{digest:graph.digest,body:graph.body}});
 const events=trace.events,invocations=events.filter(e=>e.kind==='nested-capability-invocation.v1'),selected=events.find(e=>e.cursor===input.selectedCursor);
 const callOf=e=>({cursor:e.cursor,at:e.at,capabilityId:e.payload.capabilityId??null,scenarioId:e.payload.scenarioId??null,
  rootExecutionId:e.payload.rootExecutionId??null,parentRootExecutionId:e.payload.parentRootExecutionId??null,
  invokingCellId:e.payload.invokingCellId??null,invokingCellExecutionId:e.payload.invokingCellExecutionId??null});
 const selectedCall=invocations.find(e=>e.cursor===input.selectedCursor),selectedRoot=selectedCall?.payload.rootExecutionId;
 const directChildren=selectedRoot?invocations.filter(e=>e.payload.parentRootExecutionId===selectedRoot):[];
 const descendantRoots=new Set(selectedRoot?[selectedRoot]:[]);
 for(const e of invocations)if(descendantRoots.has(e.payload.parentRootExecutionId))descendantRoots.add(e.payload.rootExecutionId);
 const directRootActCalls=invocations.filter(e=>e.payload.parentRootExecutionId&&!String(e.payload.parentRootExecutionId).startsWith('nested:')&&String(e.payload.invokingCellId).endsWith('.act'));
 const relevantCalls=invocations.filter(e=>descendantRoots.has(e.payload.rootExecutionId)||e.payload.capabilityId==='read-dsl-authoring-fingerprint');
 const graphs=events.filter(e=>e.kind==='execution-graph-captured.v1').map(e=>({cursor:e.cursor,rootExecutionId:e.payload.rootExecutionId??null,
  graphId:e.payload.graphId??null,digest:e.payload.canonicalGraphDigest??null,cellCount:e.payload.cells?.length??null,edgeCount:e.payload.edges?.length??null,
  cells:descendantRoots.has(e.payload.rootExecutionId)?e.payload.cells:undefined,edges:descendantRoots.has(e.payload.rootExecutionId)?e.payload.edges:undefined}));
 const exits=events.filter(e=>e.kind==='run.exited').map(e=>({cursor:e.cursor,at:e.at,payload:e.payload}));
 const capture={digest:trace.digest,eventCount:events.length,firstCursor:events[0]?.cursor??null,lastCursor:events.at(-1)?.cursor??null,
  contiguous:events.every((e,i)=>e.cursor===i+1),nativeExit:exits,chunkIntegrity:'Existing events decoder verified compressed chunk digests/counts/cursors. No separate retained-metadata operation was called.'};
 const counts={};for(const e of invocations)counts[e.payload.capabilityId]=(counts[e.payload.capabilityId]??0)+1;
 const sourcePaths=['src/views/workbench/orchestration.js','src/server/workbench/runs.js','src/server/workbench/compose-derive.js','src/lib/orchestration-view.js','src/lib/workbench-paths.js',
  'src/content/workbench-compose.json','src/content/workbench-operations.json','src/policy/workbench.json','contracts/workbench/compose/orchestration-defs.schema.json','contracts/workbench/input/compose-derive.schema.json','contracts/workbench/input/compose-derive-apply.schema.json','docs/compose-orchestration-plan.md'];
 const sources=sourcePaths.map(path=>({path,digest:sha(fs.readFileSync(path)),bytes:fs.statSync(path).size}));
 const facts={ok:true,runId:input.runId,selectedCursor:input.selectedCursor,stage:'API_AND_LOCAL_SOURCE_CAPTURED',capture,
  selectedEvent:selected?{cursor:selected.cursor,kind:selected.kind,payload:selected.payload}:null,
  selectedInvocation:selectedCall?callOf(selectedCall):null,selectedDirectChildCount:directChildren.length,selectedDescendantInvocationCount:Math.max(0,descendantRoots.size-1),
  directRootActCalls:directRootActCalls.map(callOf),directRootActChildCounts:directRootActCalls.map(e=>({cursor:e.cursor,children:invocations.filter(x=>x.payload.parentRootExecutionId===e.payload.rootExecutionId).length})),
  capabilityCounts:counts,relevantCalls:relevantCalls.map(callOf),graphs,sources,
  remainingFrontierInspection:'Read-only live page/dialog observation and static semantic interpretation are completed by the Frontier executor before the final landing; API capture alone does not establish the diagnosis.',outputs};
 write('actual-facts',facts);console.log(JSON.stringify(facts));
}catch(error){const result={ok:false,runId:input.runId,selectedCursor:input.selectedCursor,code:error.message,outputs};write('actual-facts',result);console.log(JSON.stringify(result));}

// Exact approved reads only. No repair, inference, report generation or continuation.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {createRunEvidence} from '../../../../src/sfx-api/events.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]),sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const need=(ok,code)=>{if(!ok)throw Error(code);};
const outputs=[],runs=[];
const write=(name,value)=>{const path=input.outputPrefix+name+'.json',text=JSON.stringify(value,null,2)+'\n';fs.writeFileSync(path,text);const r={path,digest:sha(text),bytes:Buffer.byteLength(text)};outputs.push(r);return r;};
const object=value=>typeof value==='string'?JSON.parse(value):value;
try{
 for(const pin of input.pins)need(sha(fs.readFileSync(pin.path))===pin.digest,'PIN_CHANGED');
 const auth=await openCliSession();need(!('why'in auth),'SESSION_REQUIRED');
 const logger={debug(){},info(){},warn(){},error(){}};
 const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger});
 const evidence=createRunEvidence({client,maxDecodedBytes:sfxApiPolicy.operations.readRunEvents.maxDecodedBytes,logger});
 const [run,output,retained,trace,failedProof]=await Promise.all([
  client.call('readRun',{answer:'run',token:auth.token,params:{runId:input.runId}}),
  client.call('readRunOutput',{answer:'output',token:auth.token,params:{runId:input.runId}}),
  evidence.readRetainedRun({runId:input.runId,token:auth.token}),evidence.readEvents({runId:input.runId,token:auth.token}),
  client.call('readRunOutput',{answer:'output',token:auth.token,params:{runId:input.failedProofRetentionRunId}})]);
 need(run.kind==='answer'&&output.kind==='answer'&&retained.kind==='retained'&&trace.kind==='events'&&failedProof.kind==='answer','GET_READ_UNAVAILABLE');
 const root=object(output.body.output),events=trace.events;
 need(root.conversationId===input.conversationId,'ROOT_CONVERSATION_MISMATCH');
 need(retained.run.captureStatus==='complete'&&retained.run.traceComplete===true&&events.length===retained.run.latestCursor
  &&events.at(-1)?.cursor===retained.run.latestCursor,'TRACE_INCOMPLETE');
 write('root',{run:run.body,output:root,retained:retained.run,digests:{run:run.digest,output:output.digest,retained:retained.digest}});
 write('events',{runId:input.runId,digest:trace.digest,events});
 const proofOutput=object(failedProof.body.output);write('failed-proof-retention',{runId:input.failedProofRetentionRunId,digest:failedProof.digest,output:proofOutput});
 const read=await observe('sql-database-reader',{dataSource:'sfx-estate-database',statement:fs.readFileSync(input.sqlPath,'utf8'),resultColumn:'value'},{timeout:120});
 if(read.runId)runs.push(read.runId);need(read.exitCode===0&&read.output?.status==='READ','SQL_READ_UNAVAILABLE');
 const source=read.output.value;write('turns-controller',{runId:read.runId,output:read.output});
 need(source.conversationId===input.conversationId&&source.retainedTurns.length===root.turnCount,'TURN_FRONTIER_MISMATCH');
 const turns=source.retainedTurns.map((row,i)=>{
  need(row.turn===i+1&&row.receiptDigest===row.computedDigest&&sha(row.text)===row.receiptDigest
   &&Buffer.byteLength(row.text)===row.byteLength,'TURN_BYTES_MISMATCH');
  const value=JSON.parse(row.text);need(value.turn===row.turn,'TURN_IDENTITY_MISMATCH');return{...row,value};
 });
 const summary={ok:true,runId:input.runId,conversationId:input.conversationId,root:{fulfillment:root.objectiveFulfillment,pursuit:root.pursuitDisposition,
  turnCount:root.turnCount,verification:root.verification??null},trace:{events:events.length,digest:trace.digest,complete:true},
  currentControllerRevision:source.currentController.controllerRevision,
  observedControllerRevisions:[...new Set(turns.map(t=>t.value.control?.controllerRevision))],
  failedProofEvidenceId:proofOutput.runId??proofOutput.evidenceRunId??null,
  turns:turns.map(t=>({turn:t.turn,receiptDigest:t.receiptDigest,action:t.value.action,capability:t.value.capability??null,
   disposition:t.value.disposition??null,blocked:t.value.blocked??null,outcomeReason:t.value.outcomeReason??null,
   stage:t.value.control?.objectiveState?.stage??null,entryKind:t.value.control?.objectiveState?.contract?.body?.entryKind??null,
   objectiveRevision:t.value.control?.objectiveState?.contract?.revisionDigest??null,
   selectionMode:t.value.control?.toolSelection?.mode??null,selectedAction:t.value.control?.selectedAction??null,
   recoveryReason:t.value.control?.recoveryReason??null,verificationExpected:t.value.verificationExpected??null,
   verificationStatus:t.value.verification?.status??null,verificationReason:t.value.verification?.reason??null})),
  callAssessment:source.callAssessment,outputs,runs};
 write('summary',summary);console.log(JSON.stringify(summary));
}catch(error){console.log(JSON.stringify({ok:false,code:error.message,outputs,runs}));process.exitCode=1;}

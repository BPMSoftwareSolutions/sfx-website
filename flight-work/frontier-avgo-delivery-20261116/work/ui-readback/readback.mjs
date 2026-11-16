// Same-run read-only successor. No report admission or production mutation.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';
import {evaluationProfile} from '../../../../src/policy/authoring-evaluation.js';
import {evaluateDeclared} from '../../../../src/lib/json-schema.js';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import {readPublishedViews} from '../prove/published-views.mjs';
import {renderReadback} from './render-readback.mjs';
const input=JSON.parse(process.argv[2]),sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const need=(condition,code)=>{if(!condition)throw Error(code);};
const reads=[],runs=[],outputs=[];let stage='pins';
const write=(name,value)=>{const path=input.outputPrefix+name+'.json',text=JSON.stringify(value,null,2)+'\n';fs.writeFileSync(path,text);outputs.push({path,digest:sha(text),bytes:Buffer.byteLength(text)});return outputs.at(-1);};
const valid=(schema,value)=>{const r=evaluateDeclared(schema,[value],{profile:evaluationProfile,timeoutMs:workbenchPolicy.authoring.evaluationMs});return r.state==='supported'&&r.results?.[0]?.valid===true;};
try{
 for(const p of input.pins)need(sha(fs.readFileSync(p.path))===p.digest,'PINNED_SOURCE_CHANGED');
 for(const p of JSON.parse(fs.readFileSync(input.sourcePinsPath,'utf8')))need(sha(fs.readFileSync(p.path))===p.digest,'PINNED_SOURCE_CHANGED');
 const auth=await openCliSession();need(!('why' in auth),'AUTHENTICATED_SESSION_REQUIRED');
 const logger={debug(){},info(){},warn(){},error(){}};
 const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger});
 async function get(operation,answer,params){const r=await client.call(operation,{answer,token:auth.token,params});need(r.kind==='answer','FIXED_GET_UNAVAILABLE');reads.push({operation,...params,digest:r.digest,bytes:Buffer.byteLength(r.text)});return r;}
 stage='same-run-output';
 const rootRead=await get('readRunOutput','output',{runId:input.runId});need(rootRead.digest===input.outputDigest,'ROOT_OUTPUT_CHANGED');
 const root=typeof rootRead.body.output==='string'?JSON.parse(rootRead.body.output):rootRead.body.output;
 need(root.principalId===input.principalId&&root.objectiveFulfillment==='FULFILLED'&&root.pursuitDisposition==='ANSWERED'&&root.continuation==null,'ROOT_CLOSURE_NOT_PRESERVED');
 const report=root.invocationResult?.result;need(report?.contractId==='executive-financial-report.v1'&&report.status==='GENERATED','FINAL_REPORT_MISSING');
 const metadataRead=await get('readRunOutput','output',{runId:input.evidenceReadRunId});
 const metadata=typeof metadataRead.body.output==='string'?JSON.parse(metadataRead.body.output):metadataRead.body.output;
 need(metadata.runId===input.evidenceRunId&&metadata.captureStatus==='complete'&&metadata.traceComplete===true&&metadata.latestCursor===3&&metadata.materialDigest===input.materialDigest,'ORIGINAL_PROOF_CAPTURE_MISMATCH');
 stage='trace-reader-authority';
 const authorityRead=await observe(input.authorityRequest.capability,input.authorityRequest.input,{timeout:120});
 if(authorityRead.runId)runs.push(authorityRead.runId);
 need(authorityRead.exitCode===0&&authorityRead.output?.documentInstalled===true,'TRACE_READER_AUTHORITY_UNAVAILABLE');
 const authority=authorityRead.output.document;need(authority.capabilityId===input.chunkCapability,'TRACE_READER_AUTHORITY_MISMATCH');
 const rootScenario=authority.scenarios.find(s=>s.root===true),contract=authority.contracts.find(c=>c.id===rootScenario?.inputContract);
 need(contract?.schema&&valid(contract.schema,input.chunkRequest),'TRACE_READ_INPUT_NOT_VALID');
 write('trace-reader-authority',{runId:authorityRead.runId,document:authority});
 stage='recover-original-proof';
 const chunksRead=await observe(input.chunkCapability,input.chunkRequest,{timeout:120});if(chunksRead.runId)runs.push(chunksRead.runId);
 const chunkOutput=chunksRead.output;
 need(chunksRead.exitCode===0&&chunkOutput?.status==='READ'&&chunkOutput.runId===input.evidenceRunId&&Array.isArray(chunkOutput.chunks),'ORIGINAL_PROOF_CHUNKS_UNAVAILABLE');
 const events=[];let cursor=1,budget=sfxApiPolicy.operations.readRunEvents.maxDecodedBytes;
 for(const c of chunkOutput.chunks){
  need(c.firstCursor===cursor&&c.recordCount===c.lastCursor-c.firstCursor+1,'PROOF_CHUNK_FRONTIER_MISMATCH');
  const compressed=Buffer.from(c.content,'base64');need(sha(compressed).slice(7)===c.sha256,'PROOF_CHUNK_DIGEST_MISMATCH');
  const decoded=zlib.brotliDecompressSync(compressed,{maxOutputLength:Math.max(1,budget)});budget-=decoded.length;need(budget>=0,'PROOF_CHUNK_BOUND_EXCEEDED');
  const batch=JSON.parse(decoded.toString('utf8'));need(Array.isArray(batch)&&batch.length===c.recordCount,'PROOF_CHUNK_COUNT_MISMATCH');
  for(const event of batch){need(event.cursor===cursor,'PROOF_EVENT_CURSOR_MISMATCH');events.push(event);cursor++;}
 }
 need(cursor-1===metadata.latestCursor,'ORIGINAL_PROOF_EVENTS_INCOMPLETE');
 const objectiveEvents=events.filter(e=>e.kind==='actual-objective-proof');need(objectiveEvents.length===1,'ORIGINAL_OBJECTIVE_PROOF_MISSING');
 const observation=objectiveEvents[0].observation;
 need(observation.ok===true&&observation.runId===input.runId&&observation.trace.outputDigest===rootRead.digest,'ORIGINAL_OBJECTIVE_PROOF_MISMATCH');
 need(observation.parent.objectiveFulfillment==='FULFILLED'&&observation.parent.pursuitDisposition==='ANSWERED'&&observation.parent.continuation==null,'ORIGINAL_CLOSURE_NOT_PROVED');
 need(observation.finance.length===2&&input.modules.every(module=>observation.finance.filter(f=>f.module===module&&f.status==='FETCHED'&&f.httpStatus>=200&&f.httpStatus<300&&f.failureCount===0).length===1),'ORIGINAL_FINANCE_NOT_PROVED');
 need(observation.report.contentDigest===report.report.contentDigest&&observation.report.byteLength===report.report.byteLength&&observation.report.independentBytesVerified===true,'ORIGINAL_ARTIFACT_NOT_PROVED');
 write('recovered-objective-proof',{sourceEvidenceRunId:input.evidenceRunId,materialDigest:metadata.materialDigest,chunkReadRunId:chunksRead.runId,eventCursor:objectiveEvents[0].cursor,observation});
 stage='published-views';const published=await readPublishedViews(input.contentStore,input.publishedViews);
 stage='same-run-ui';
 const answerNames={readRun:'run',readRunOutput:'output',readRunEvents:'events',readRunGraph:'graph',readCircuitDetails:'details'};
 const ui=await renderReadback({runId:input.runId,principalId:input.principalId,objective:root.objective,publishedRows:published.rows,actualRoot:root,expectedBodyDigest:observation.report.contentDigest,
  read:async(operation,params)=>{need(Object.hasOwn(answerNames,operation),'UI_READ_OUTSIDE_DECLARED_BOUNDARY');const answer=await get(operation,answerNames[operation],params);return{text:answer.text,digest:answer.digest};}});
 need(ui.projection.runState==='completed'&&ui.projection.objectiveFulfillment==='FULFILLED'&&ui.projection.pursuitDisposition==='ANSWERED'&&ui.projection.continuation==null&&ui.projection.outcomeContract===report.contractId&&ui.projection.outcomeStatus===report.status,'UI_READBACK_NOT_PROVED');
 need(ui.projection.reportViewKind==='view'&&ui.projection.rootViewKind==='view'&&ui.projection.reportBodyDigest===observation.report.contentDigest,'PUBLISHED_REPORT_VIEW_NOT_PROVED');
 // HTML remains local working material until the parent retains it in identity evidence.
 const htmlPath=input.outputPrefix+'rendering.html';fs.writeFileSync(htmlPath,ui.html);outputs.push({path:htmlPath,digest:ui.htmlDigest,bytes:Buffer.byteLength(ui.html)});
 const result={ok:true,stage:'proved',runId:input.runId,originalProofPreserved:true,recoveredObservation:observation,ui:{htmlDigest:ui.htmlDigest,projection:ui.projection,captures:ui.captures},publishedViews:published.rows.map(({view,...row})=>row),browserObservation:{path:input.browserObservationPath,digest:sha(fs.readFileSync(input.browserObservationPath)),scope:'Separate manual browser observation supplied by parent; not generated by this action.'},priorException:JSON.parse(fs.readFileSync(input.diagnosisPath)).adapter,reads,runs,outputs};
 write('summary',result);console.log(JSON.stringify(result));
}catch(error){const result={ok:false,stage,runId:input.runId,error:{name:error.name,message:String(error.message).slice(0,600),stack:String(error.stack).split('\n').slice(0,8)},reads,runs,outputs};write('summary',result);console.log(JSON.stringify(result));}

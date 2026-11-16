// Local proof adapter only. Inputs are exact captured API answer bytes supplied by the planned read step.
// No fixture, admission, network transport or persistent consumer conversation is created here.
import crypto from 'node:crypto';
import {createRuns} from '../../../../src/sfx-api/runs.js';
import {createRunEvidence} from '../../../../src/sfx-api/events.js';
import {validators} from '../../../../src/generated/sfx-api.js';
import {createMemoryContentStore} from '../../../../src/store/content/memory.js';
import {createWorkbenchService} from '../../../../src/server/workbench/service.js';
import {createDeclarations} from '../../../../src/server/workbench/declarations.js';
import {createReview} from '../../../../src/server/workbench/review.js';
import {createRetainedOutcomes} from '../../../../src/server/workbench/retained-outcomes.js';
import {outcomesOf} from '../../../../src/server/workbench/outcomes.js';
import {conversationOf} from '../../../../src/server/workbench/view.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
import {turnView} from '../../../../src/views/workbench/turns.js';
import {iconSprite} from '../../../../src/views/workbench/icons.js';
import {paths} from '../../../../src/views/workbench/menus.js';
import {html} from '../../../../src/lib/html.js';
import {canonicalJson} from '../../../../src/lib/composition.js';
import {classifyKept} from '../../../../src/lib/outcome.js';
import {inspectOutcomeView,resolveOutcome} from '../../../../src/lib/outcome-view.js';
import {validate as validModel} from '../../../../src/generated/validators/workbench-outcome-model.js';

const digest=text=>`sha256:${crypto.createHash('sha256').update(text).digest('hex')}`;
const answers=new Map([['readRun','run'],['readRunOutput','output'],['readRunEvents','events'],['readRunGraph','graph'],['readCircuitDetails','details']]);

/**
 * read(operation, params) supplies {text, digest}: exact bytes and digest from the actual approved read's retained evidence.
 * objective/principalId identify the actual admission. The local envelope is explicitly a rendering aid, never admission proof.
 * The returned HTML and source digest inventory are for the flight's identity-evidence retention, not stdout.
 */
export async function renderReadback({runId,principalId,objective,read,publishedRows,actualRoot,expectedBodyDigest}){
 const captures=[];const messages=[];
 const logger=Object.fromEntries(['debug','info','warn','error'].map(level=>[level,(message)=>messages.push({level,message})]));
 const now=Date.now;
 const client={async call(operation,request){
  const answer=answers.get(operation);
  if(!answer || request.answer!==answer)throw Error(`Readback refuses operation ${operation}`);
  const captured=await read(operation,request.params??{});
  if(typeof captured.text!=='string' || digest(captured.text)!==captured.digest)throw Error(`Unverified answer bytes for ${operation}`);
  const body=JSON.parse(captured.text);
  if(!validators[answer]?.(body))throw Error(`Actual ${operation} answer violates its existing API contract`);
  captures.push({operation,...request.params,digest:captured.digest,bytes:Buffer.byteLength(captured.text)});
  return {kind:'answer',body,text:captured.text,digest:captured.digest};
 }};
 const runs=createRuns({client,policy:workbenchPolicy});
 const evidence=createRunEvidence({client,maxDecodedBytes:sfxApiPolicy.operations.readRunEvents.maxDecodedBytes,logger});
 const declarations=createDeclarations({store:null,reads:{async readDetails({capabilityId}){const answer=await client.call('readCircuitDetails',{answer:'details',params:{capabilityId}});return {disposition:'answer',body:answer.body,digest:answer.digest};}},policy:workbenchPolicy,services:[],providers:[],logger,now});
 const store=createMemoryContentStore();
 const retained=createRetainedOutcomes({store});
 // Only actual published declarations from the content-store read. No fixture/draft view is substituted.
 const viewMap=new Map(publishedRows.map(row=>[row.contractId,row.view]));
 if(viewMap.size!==2 || publishedRows.some(row=>row.view.state!=='published'
   || digest(canonicalJson(row.view))!==row.canonicalViewDigest))throw Error('PUBLISHED_VIEW_MATERIAL_INVALID');
 const views={published:async id=>viewMap.get(id)};
 const review=createReview({reads:{readEvents:evidence.readEvents,readGraph:evidence.readGraph,readOutput:runs.readOutput},actions:null,policy:workbenchPolicy,logger,now});
 const service=createWorkbenchService({store,runs,estate:null,review,retained,meaningOf:declarations.meaning,answersOf:(turns,principal)=>outcomesOf(turns,principal,workbenchPolicy,views.published,retained.read),policy:workbenchPolicy,logger,now});
 const recorded=await runs.read({runId,token:'retained-readback-only'});
 if(recorded.kind!=='run' || !recorded.run || !['completed','failed'].includes(recorded.run.state))throw Error('Readback requires an actual terminal run');
 const started=await service.start(principalId,{objective,projectId:null,title:'Local retained readback'});
 if(started.disposition!=='created')throw Error(`Local render envelope: ${started.disposition}`);
 const envelope=await service.get(principalId,started.conversationId);
 const admittedAt=new Date(recorded.run.startedAt).toISOString();
 Object.assign(envelope.turns[0],{phase:'running',runId,approvedAt:admittedAt,admittedAt});
 await store.put('workbench',envelope.id,envelope);
 const refreshed=await service.refresh(principalId,started.conversationId,'retained-readback-only',null,{follow:false});
 const answersDrawn=await service.answers(principalId,refreshed.doc.turns);
 const conversation=conversationOf(refreshed.doc,refreshed.live,new Map(),{},answersDrawn);
 const turn=conversation.turns[0];
 if(!turn.result?.output || !turn.declaredOutcome)throw Error('Actual readback was not retained by the repaired service');
 const context={bounds:{...workbenchPolicy.outcomes,replyMaxChars:workbenchPolicy.retained.replyMaxChars},principalId,views:id=>viewMap.get(id)};
 for(const outcome of [actualRoot,actualRoot.invocationResult?.result]){
  const declaration=viewMap.get(outcome?.contractId);
  if(!declaration)throw Error('PUBLISHED_OUTCOME_VIEW_MISSING');
  const checks=inspectOutcomeView(declaration,[outcome],context);
  if(checks.blocking.length || checks.unaccounted.length)throw Error('PUBLISHED_OUTCOME_VIEW_UNACCOUNTED_FIELDS');
 }
 const rootModel=resolveOutcome(classifyKept(JSON.stringify(actualRoot),context.bounds),context);
 if(rootModel.kind!=='view' || !validModel(rootModel) || turn.outcome?.kind!=='view')throw Error('PUBLISHED_OUTCOME_VIEW_NOT_RENDERED');
 const markdownBlocks=blocks=>(blocks??[]).flatMap(block=>block.primitive==='markdown'?[block]:block.primitive==='section'?markdownBlocks(block.blocks):[]);
 const bodies=[...markdownBlocks(turn.outcome.blocks),...markdownBlocks(turn.reply?.blocks)]
   .filter(block=>block.value.kind!=='absent' && typeof block.value.text==='string');
 if(bodies.filter(block=>digest(block.value.text)===expectedBodyDigest).length!==1)throw Error('REPORT_MARKDOWN_NOT_RENDERED_EXACTLY_ONCE');
 const rendered=turnView({}, {conversation,canRun:false},turn,paths.conversation(conversation.id));
 const document=html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Actual run: published-view readback</title><link rel="stylesheet" href="/css/site.css"><link rel="stylesheet" href="/css/workbench.css"><link rel="stylesheet" href="/css/workbench-operations.css"><link rel="stylesheet" href="/css/workbench-views.css"></head><body class="wb-body">${iconSprite()}<main class="wb-thread"><aside class="wb-note wb-note-warn"><div class="wb-note-body"><b>Local retained readback</b><p>Actual run ${runId}, rendered by the current pinned source from verified API answers and current published outcome views. This local envelope is not a deployed conversation, an admission, or production persistence proof.</p></div></aside>${rendered}</main></body></html>`;
 const parent=turn.result.output;
 return {html:String(document),htmlDigest:digest(String(document)),captures,messages,projection:{runId,runState:turn.result.runState,objectiveFulfillment:parent.objectiveFulfillment,pursuitDisposition:parent.pursuitDisposition,disposition:parent.disposition,continuation:parent.continuation??null,outcomeContract:turn.declaredOutcome.contractId,outcomeStatus:turn.declaredOutcome.status,declaredMeaning:turn.declaredOutcome.meaning??null,outputDigest:turn.result.digest,evidence:turn.evidence,reportViewKind:turn.outcome.kind,rootViewKind:rootModel.kind,reportBodyDigest:expectedBodyDigest,publishedViews:publishedRows.map(({view,...row})=>row)}};
}

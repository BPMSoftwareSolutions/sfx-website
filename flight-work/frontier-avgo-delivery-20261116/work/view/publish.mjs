import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {loadConfig} from '../../../../src/config.js';
import {createContentStore} from '../../../../src/store/content/index.js';
import {createOutcomeViews,NEW_VIEW_ETAG} from '../../../../src/server/workbench/views.js';
import {validate as validView} from '../../../../src/generated/validators/workbench-outcome-view.js';
import {validate as validModel} from '../../../../src/generated/validators/workbench-outcome-model.js';
import {classifyKept} from '../../../../src/lib/outcome.js';
import {canonicalJson} from '../../../../src/lib/composition.js';
import {inspectOutcomeView,resolveOutcome,validateViewBounds} from '../../../../src/lib/outcome-view.js';
import {outcomeCard} from '../../../../src/views/workbench/outcome/index.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';

// Planned publication action. Authoring this file does not execute it.
const input=JSON.parse(process.argv[2]);
const receipts=[];
const sha=value=>`sha256:${crypto.createHash('sha256').update(value).digest('hex')}`;
const canonical=value=>sha(canonicalJson(value));
const logger={debug(){},info(){},warn(){},error(){}};
const ids=['executive-financial-report.v1','objective-pursuit.v1'];
const slim=check=>({blocking:check.blocking,unaccounted:check.unaccounted,warnings:check.warnings,sampleFields:check.fields.length});

async function execute(){
  if(input.contractId!=='publish-existing-outcome-views.v1')throw Error('Planned publication input is required');
  if(input.store.blobEndpoint!=='https://sfxweb878efc24.blob.core.windows.net'||input.store.contentContainer!=='content')throw Error('Wrong content store');
  const head=spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true});
  if(head.status!==0||head.stdout.trim()!==input.baseCommit)throw Error('Source HEAD changed');
  const clean=spawnSync('git',['diff','--quiet',input.baseCommit,'--','src','contracts'],{encoding:'utf8',windowsHide:true});
  if(clean.status!==0)throw Error('Runtime source or contracts changed');
  const texts=new Map();
  for(const file of input.files){const text=await fs.readFile(file.path,'utf8');if(sha(text)!==file.digest)throw Error('Pinned file changed: '+file.path);texts.set(file.path,text);}
  const declarations=new Map();
  for(const id of ids){
    const pin=input.views.find(view=>view.contractId===id);
    if(!pin||pin.expectedEtag!==NEW_VIEW_ETAG)throw Error('Both views require the observed new state');
    const declaration=JSON.parse(texts.get(pin.path));
    if(declaration.contractId!==id||declaration.state!=='draft'||declaration.revision!==1||!validView(declaration))throw Error('Candidate declaration violates its contract');
    const bounds=validateViewBounds(declaration,workbenchPolicy.outcomes);if(bounds.length)throw Error(JSON.stringify(bounds));
    declarations.set(id,declaration);
  }

  const auth=await openCliSession();if('why' in auth)throw Error(auth.why);
  const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger});
  const read=async runId=>{
    const answer=await client.call('readRunOutput',{answer:'output',token:auth.token,params:{runId}});
    if(answer.kind!=='answer')throw Error('Retained output read failed: '+runId);
    return{digest:answer.digest,output:typeof answer.body.output==='string'?JSON.parse(answer.body.output):answer.body.output};
  };
  const [rootRead,sourceRead]=await Promise.all([read(input.root.runId),read(input.source.readRunId)]);
  if(rootRead.digest!==input.root.outputDigest)throw Error('Actual root output digest changed');
  const source=JSON.parse(texts.get(input.source.path));
  if(!isDeepStrictEqual(sourceRead.output.value,source))throw Error('Fresh retained source differs from the pinned verified source');
  const retained=sourceRead.output.value.turns.find(row=>row.artifactKind===input.source.artifactKind);
  if(!retained||retained.contentDigest!==input.source.retainedDigest||retained.retainedTurn.turn!==3)throw Error('Retained report turn identity differs');
  const report=retained.retainedTurn.result;
  const body=report.delivery?.content;
  if(typeof body!=='string'||sha(body)!==input.report.bodyDigest||Buffer.byteLength(body)!==input.report.bodyBytes||sha(body)!==report.report.contentDigest||Buffer.byteLength(body)!==report.report.byteLength||sha(body)!==report.delivery.readbackDigest)throw Error('Actual report body integrity failed');
  const samples=new Map([[ids[0],report],[ids[1],rootRead.output]]);
  const context={bounds:{...workbenchPolicy.outcomes,replyMaxChars:workbenchPolicy.retained.replyMaxChars},principalId:input.actor.principalId,views:id=>declarations.get(id)};
  const checks={};
  // Every candidate and actual sample is validated before the first store mutation.
  for(const id of ids){
    const checked=inspectOutcomeView(declarations.get(id),[samples.get(id)],context);
    if(checked.blocking.length||checked.unaccounted.length)throw Error(JSON.stringify({contractId:id,...slim(checked)}));
    const model=resolveOutcome(classifyKept(JSON.stringify(samples.get(id)),context.bounds),context);
    if(model.kind!=='view'||!validModel(model))throw Error('Candidate does not render actual sample: '+id);
    checks[id]=slim(checked);
  }
  const config=loadConfig({NODE_ENV:'development',AZURE_STORAGE_BLOB_ENDPOINT:input.store.blobEndpoint,CONTENT_CONTAINER:input.store.contentContainer});
  const store=createContentStore(config,{logger});
  const lifecycle=createOutcomeViews({store,policy:workbenchPolicy.outcomes,now:Date.now,logger});
  const heads=await Promise.all(ids.map(id=>lifecycle.current(id)));
  if(heads.some(Boolean))throw Error('A view now exists; expected new state no longer holds');
  for(const id of ids){
    const saved=await lifecycle.write(id,NEW_VIEW_ETAG,input.actor,{action:'save',view:declarations.get(id)});
    receipts.push({contractId:id,action:'save',disposition:saved.disposition});
    if(saved.disposition!=='saved')throw Error('Draft save did not commit: '+id);
    const draft=await lifecycle.current(id);
    if(!draft||draft.doc.view.state!=='draft'||draft.doc.view.revision!==1||!isDeepStrictEqual(draft.doc.view,declarations.get(id)))throw Error('Saved draft readback differs: '+id);
    const published=await lifecycle.write(id,draft.etag,input.actor,{action:'publish'});
    receipts.push({contractId:id,action:'publish',disposition:published.disposition});
    if(published.disposition!=='published')throw Error('Publication did not commit: '+id);
    const current=await lifecycle.current(id);
    const expected={...declarations.get(id),state:'published',revision:2};
    const actual=await lifecycle.published(id);
    if(!current||!actual||!isDeepStrictEqual(actual,expected)||!isDeepStrictEqual(current.doc.view,expected)||current.doc.publishedRevision!==2)throw Error('Published readback differs: '+id);
    const revision=await lifecycle.revision(id,2);
    if(!revision||!isDeepStrictEqual(revision.view,expected))throw Error('Published revision readback differs: '+id);
    receipts.push({contractId:id,action:'readback',revision:2,canonicalViewDigest:canonical(actual),headEtag:current.etag});
  }
  // Resolve afresh through the store's published selection, as the consumer does.
  const fresh=createOutcomeViews({store,policy:workbenchPolicy.outcomes,now:Date.now,logger});
  const published=new Map(await Promise.all(ids.map(async id=>[id,await fresh.published(id)])));
  const finalContext={...context,views:id=>published.get(id)};
  const models=new Map();
  for(const id of ids){
    const checked=inspectOutcomeView(published.get(id),[samples.get(id)],finalContext);
    if(checked.blocking.length||checked.unaccounted.length)throw Error('Published actual-sample checks changed: '+id);
    const model=resolveOutcome(classifyKept(JSON.stringify(samples.get(id)),context.bounds),finalContext);
    if(model.kind!=='view'||!validModel(model))throw Error('Published outcome did not render: '+id);
    models.set(id,model);
  }
  const reportModel=models.get(ids[0]);
  const bodyBlock=reportModel.blocks.find(block=>block.primitive==='markdown'&&block.value.text===body);
  if(!bodyBlock)throw Error('Published report view did not render actual report body');
  const rootModel=models.get(ids[1]);
  const returned=rootModel.blocks.find(block=>block.primitive==='nested'&&block.label==='Returned outcome')?.outcome;
  const actualChild=rootRead.output.invocationResult?.result;
  if(!returned||!isDeepStrictEqual(JSON.parse(returned.data),actualChild))throw Error('Published root view changed its actual selected child');
  const reportHtml=String(outcomeCard(reportModel,{id:'published-report-proof'}));
  const rootHtml=String(outcomeCard(rootModel,{id:'published-root-proof'}));
  return{ok:true,store:input.store,receipts,checks,evidence:{rootRunId:input.root.runId,rootOutputDigest:rootRead.digest,sourceReadRunId:input.source.readRunId,sourceOutputDigest:sourceRead.digest,retainedDigest:retained.contentDigest,reportBodyDigest:sha(body),reportBodyBytes:Buffer.byteLength(body)},rendered:{reportHtmlDigest:sha(reportHtml),rootHtmlDigest:sha(rootHtml),reportBodyRendered:true,rootChildContract:actualChild.contractId,rootChildStatus:actualChild.status,rootFulfillment:rootRead.output.objectiveFulfillment},deployedCode:false};
}

try{console.log(JSON.stringify(await execute()));}catch(error){console.log(JSON.stringify({ok:false,receipts,error:error instanceof Error?error.message:String(error)}));process.exitCode=1;}

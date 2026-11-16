// Authorized read-only diagnosis of the same completed run; no admission or mutation.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
import {readPublishedViews} from '../prove/published-views.mjs';
import {renderReadback} from '../prove/render-readback.mjs';
const dir='flight-work/frontier-avgo-delivery-20261116/work/ui-readback/';
const config=JSON.parse(fs.readFileSync('flight-work/frontier-avgo-delivery-20261116/work/prove-question/proof-mission.json','utf8')).steps[0].input;
const runId='f47b064d-9bca-6df5-da07-606b130ac75b',evidenceReadRunId='5c563edd-54d6-90f8-da68-2af550aa54cc';
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const auth=await openCliSession();if('why' in auth)throw Error('Authenticated session unavailable');
const logs=[],reads=[];const logger=Object.fromEntries(['debug','info','warn','error'].map(level=>[level,(message)=>logs.push({level,message})]));
const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger});
async function get(operation,answer,params){
 const result=await client.call(operation,{answer,token:auth.token,params});
 reads.push({operation,...params,kind:result.kind,...(result.kind==='answer'?{digest:result.digest,bytes:Buffer.byteLength(result.text)}:{reason:result.reason??null})});
 if(result.kind!=='answer')throw Error(`Read unavailable: ${operation}`);return result;
}
const [rootRead,retentionRead,published]=await Promise.all([
 get('readRunOutput','output',{runId}),get('readRunOutput','output',{runId:evidenceReadRunId}),readPublishedViews(config.contentStore,config.publishedViews)
]);
const root=typeof rootRead.body.output==='string'?JSON.parse(rootRead.body.output):rootRead.body.output;
const retained=typeof retentionRead.body.output==='string'?JSON.parse(retentionRead.body.output):retentionRead.body.output;
const summary={runId,root:{contractId:root.contractId,objectiveFulfillment:root.objectiveFulfillment,pursuitDisposition:root.pursuitDisposition,outputDigest:rootRead.digest},retainedEvidence:{readRunId:evidenceReadRunId,keys:Object.keys(retained),captureStatus:retained.captureStatus,traceComplete:retained.traceComplete,latestCursor:retained.latestCursor,materialDigest:retained.materialDigest},publishedViews:published.rows.map(({view,...row})=>row),reads,logs};
const answerNames={readRun:'run',readRunOutput:'output',readRunEvents:'events',readRunGraph:'graph',readCircuitDetails:'details'};
try{
 const ui=await renderReadback({runId,principalId:root.principalId,objective:root.objective,publishedRows:published.rows,actualRoot:root,expectedBodyDigest:root.invocationResult.result.report.contentDigest,
  read:async(operation,params)=>{if(!Object.hasOwn(answerNames,operation))throw Error('Undeclared read');const answer=await get(operation,answerNames[operation],params);return{text:answer.text,digest:answer.digest};}});
 summary.adapter={ok:true,htmlDigest:ui.htmlDigest,projection:ui.projection};
}catch(error){summary.adapter={ok:false,name:error.name,message:String(error.message).slice(0,600),stack:String(error.stack).split('\n').slice(0,10)};}
const text=JSON.stringify(summary,null,2)+'\n';fs.writeFileSync(dir+'diagnosis.json',text);
console.log(JSON.stringify({path:dir+'diagnosis.json',digest:sha(text),...summary}));

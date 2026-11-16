import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe,eventsOf} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import {canonicalJson} from '../../../../src/lib/composition.js';
const input=JSON.parse(process.argv[2]);
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
for(const a of input.pins)if(`sha256:${sha(fs.readFileSync(a.path))}`!==a.digest)throw Error(`Pinned source differs: ${a.path}`);
const runs=[];
if(input.mode==='admit'){
 const r=await observe('apply-declared-change',input.request,{timeout:180});runs.push(r.runId);
 if(r.exitCode!==0||r.output?.disposition!=='COMMITTED'){console.log(JSON.stringify({ok:false,runs,stage:'admission',output:r.output,error:r.error}));process.exit(0);}
 const read=await observe('read-declared-capability-document',{capabilityId:'fetch-finance15-module',namespaceId:'sidefx:capabilities'},{timeout:120});runs.push(read.runId);
 const expected=JSON.parse(fs.readFileSync(input.compiledPath,'utf8'));
 const matches=read.exitCode===0&&read.output?.documentInstalled===true&&canonicalJson(read.output.document)===canonicalJson(expected);
 console.log(JSON.stringify({ok:matches,runs,stage:'admission-readback',admission:r.output,documentDigest:read.output?.documentDigest,documentMatches:matches}));
}else{
 const {observeFinance}=await import('./verify-finance.mjs');
 const r=await observe('fetch-finance15-module',input.request,{timeout:180});runs.push(r.runId);
 const events=r.runId?await eventsOf(r.runId):null;
 const failed=(events?.events??[]).filter(e=>e.kind==='execution-failure-testimony.v1'||(e.kind==='observation'&&e.payload?.disposition==='failed'));
 const proof=observeFinance(input.request.module,r.output);
 console.log(JSON.stringify({ok:r.exitCode===0&&proof.ok&&events!==null&&failed.length===0,runs,stage:'finance-proof',module:input.request.module,proof,returned:{status:r.output?.status,httpStatus:r.output?.httpStatus,responseBodyHash:r.output?.responseBodyHash},eventCount:events?.events?.length??0,failed,error:r.error}));
}

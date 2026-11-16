import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]),sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
for(const p of input.pins)if(sha(fs.readFileSync(p.path))!==p.digest)throw Error('Pinned source changed: '+p.path);
const requests=JSON.parse(fs.readFileSync(input.requestsPath,'utf8')),doc=JSON.parse(fs.readFileSync(input.documentPath,'utf8')),results=[];
const rows=o=>(o.result??[]).flatMap(set=>Array.isArray(set)?set:[]);
function values(o){return rows(o).flatMap(row=>{if(typeof row?.value!=='string')return [];try{return [JSON.parse(row.value)];}catch{return [];}});}
function retained(o,request){
 const artifacts=values(o).filter(row=>row.result_set==='content_artifact'),artifact=artifacts[0],payload=request.input.payload;
 return {ok:o.disposition==='COMMITTED'&&artifacts.length===1&&artifact.content_digest===sha(payload.text)&&artifact.byte_length===Buffer.byteLength(payload.text,'utf8')&&artifact.artifact_kind===payload.artifactKind,artifact:artifact??null};
}
function engineering(o,request){
 const receipts=values(o).filter(row=>row.contractId==='engineering-change-receipt.v1'),r=receipts[0],mode=request.input.payload.mode;
 const featureChecks=rows(o).filter(row=>row.result_set==='capability_feature_conformance'),feature=featureChecks[0];
 const ledgerDisposition=mode==='preflight'?'NOT_RECORDED_PREFLIGHT':'RECORDED';
 return {ok:o.disposition==='COMMITTED'&&receipts.length===1&&r.mode===mode&&r.sourceDigest===request.input.payload.sourceDigest&&r.disposition===(mode==='preflight'?'APPLIED_AND_ROLLED_BACK':'APPLIED')&&r.ledger?.disposition===ledgerDisposition&&featureChecks.length===1&&feature.status==='CONFORMANT'&&feature.feature_digest===doc.feature.digest,engineeringReceipt:r??null,featureConformance:feature??null};
}
async function call(label,request,accept){
 const r=await observe(request.capability,request.input,{timeout:120});
 const detail=r.exitCode===0&&r.output!==null?accept(r.output):{ok:false};
 const path=input.outputPrefix+'-'+label+'.json',value=JSON.stringify(r.output,null,2)+'\n';
 fs.writeFileSync(path,value);
 const row={label,capability:request.capability,runId:r.runId,ok:detail.ok===true,outputPath:path,outputDigest:sha(value),...detail};
 results.push(row);console.error(JSON.stringify(row));
 if(!row.ok)throw Object.assign(Error('Acceptance failed: '+label),{stopped:true});
 return r.output;
}
const reader=statement=>({capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',resultColumn:'value',statement}});
try{
 if(input.mode==='prepare'){
  for(const key of ['retainFeature','retainDocument','retainHandoff'])await call(key,requests[key],o=>retained(o,requests[key]));
 }else if(input.mode==='verifier'){
  await call('handoff-rollback',requests.handoffPreflight,o=>engineering(o,requests.handoffPreflight));
  await call('handoff-commit',requests.handoffCommit,o=>engineering(o,requests.handoffCommit));
  await call('verifier-document',requests.readVerifier,o=>({ok:o.documentInstalled===true&&canon(o.document)===canon(doc),documentDigest:o.documentDigest??null}));
  await call('verifier-projection',reader("SELECT (SELECT (SELECT c.is_mcp_tooling FROM model.capability c WHERE c.capability_id=N'verify-objective-fulfillment') isMcpTooling,JSON_QUERY((SELECT object_kind objectKind,declared_id declaredId,definition_json definitionJson FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1) AND namespace_id=N'sidefx:capability:verify-objective-fulfillment' AND object_kind IN(N'PORT',N'EXECUTION_AUTHORITY') ORDER BY object_kind,declared_id FOR JSON PATH)) definitions FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;"),o=>{
   const definitions=Array.isArray(o.value?.definitions)?o.value.definitions:[],ports=doc.scenarios.flatMap(s=>s.portBindings),authorities=doc.scenarios.map(s=>({id:s.eventAuthority,operations:s.operations}));
   const find=(kind,id)=>{const r=definitions.find(x=>x.objectKind===kind&&x.declaredId===id);return r?JSON.parse(r.definitionJson).semantics:null;};
   const portsMatch=ports.every(p=>canon(find('PORT',p.portId))===canon(p));
   const operationsMatch=authorities.every(a=>canon(find('EXECUTION_AUTHORITY',a.id)?.authority?.operations)===canon(a.operations));
   return {ok:portsMatch&&operationsMatch&&o.value.isMcpTooling===true,portsMatch,operationsMatch,isMcpTooling:o.value?.isMcpTooling,expectedPorts:ports.length,expectedAuthorities:authorities.length};
  });
 }else throw Error('Unknown planned mode');
 console.log(JSON.stringify({ok:true,stage:input.mode,results}));
}catch(error){if(!error.stopped)throw error;console.log(JSON.stringify({ok:false,stage:input.mode,results}));}

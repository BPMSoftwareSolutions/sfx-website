import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]),sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
const normalize=s=>s.replaceAll('\r\n','\n').replace(/^(CREATE\s+(OR\s+ALTER\s+)?|ALTER\s+)PROCEDURE/i,'CREATE PROCEDURE').trim();
for(const p of input.pins)if(sha(fs.readFileSync(p.path))!==p.digest)throw Error('Pinned source changed: '+p.path);
const requests=JSON.parse(fs.readFileSync(input.requestsPath,'utf8')),results=[];
function engineering(o,request){
 const receipts=[];
 for(const set of o.result??[])for(const row of Array.isArray(set)?set:[]){if(typeof row?.value!=='string')continue;try{const v=JSON.parse(row.value);if(v.contractId==='engineering-change-receipt.v1')receipts.push(v);}catch{}}
 const r=receipts[0],mode=request.input.payload.mode;
 return {ok:o.disposition==='COMMITTED'&&receipts.length===1&&r.mode===mode&&r.sourceDigest===request.input.payload.sourceDigest&&r.disposition===(mode==='preflight'?'APPLIED_AND_ROLLED_BACK':'APPLIED'),engineeringReceipt:r??null};
}
async function call(label,request,accept){const r=await observe(request.capability,request.input,{timeout:120});const detail=r.exitCode===0&&r.output!==null?accept(r.output):{ok:false};const path=input.outputPrefix+'-'+label+'.json',value=JSON.stringify(r.output,null,2)+'\n';fs.writeFileSync(path,value);const row={label,capability:request.capability,runId:r.runId,ok:detail.ok===true,outputPath:path,outputDigest:sha(value),...detail};results.push(row);console.error(JSON.stringify(row));if(!row.ok)throw Object.assign(Error('Acceptance failed: '+label),{stopped:true});return r.output;}
const reader=statement=>({capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',resultColumn:'value',statement}});
try{
 if(input.mode==='prepare'){
  for(const key of ['retainDocument','retainHandoff'])await call(key,requests[key],o=>({ok:o.disposition==='COMMITTED'}));
 }else if(input.mode==='helper'){
  await call('helper-commit',requests.helperCommit,o=>engineering(o,requests.helperCommit));
  await call('helper-readback',reader("SELECT (SELECT OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_fulfillment_verification_v1')) definition,HAS_PERMS_BY_NAME(N'analysis.objective_fulfillment_verification_v1',N'OBJECT',N'EXECUTE') canExecute FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;"),o=>({ok:typeof o.value?.definition==='string'&&normalize(o.value.definition)===normalize(fs.readFileSync(input.helperSourcePath,'utf8'))&&o.value.canExecute===1}));
  await call('typed-regression',requests.decisions,o=>({ok:Array.isArray(o.value)&&o.value.length===input.decisionCount&&o.value.every(c=>c.passed===true),caseCount:o.value?.length??null}));
 }else if(input.mode==='verifier'){
  await call('handoff-rollback',requests.handoffPreflight,o=>engineering(o,requests.handoffPreflight));
  await call('handoff-commit',requests.handoffCommit,o=>engineering(o,requests.handoffCommit));
  const doc=JSON.parse(fs.readFileSync(input.documentPath,'utf8'));
  await call('verifier-document',requests.readVerifier,o=>({ok:o.documentInstalled===true&&canon(o.document)===canon(doc),documentDigest:o.documentDigest??null}));
  await call('verifier-projection',reader("SELECT (SELECT (SELECT c.is_mcp_tooling FROM model.capability c WHERE c.capability_id=N'verify-objective-fulfillment') isMcpTooling,JSON_QUERY((SELECT object_kind objectKind,declared_id declaredId,definition_json definitionJson FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1) AND namespace_id=N'sidefx:capability:verify-objective-fulfillment' AND object_kind IN(N'PORT',N'EXECUTION_AUTHORITY') ORDER BY object_kind,declared_id FOR JSON PATH)) definitions FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;"),o=>{
   const rows=Array.isArray(o.value?.definitions)?o.value.definitions:[],ports=doc.scenarios.flatMap(s=>s.portBindings),authorities=doc.scenarios.map(s=>({id:s.eventAuthority,operations:s.operations}));
   const find=(kind,id)=>{const r=rows.find(x=>x.objectKind===kind&&x.declaredId===id);return r?JSON.parse(r.definitionJson).semantics:null;};
   const portsMatch=ports.every(p=>canon(find('PORT',p.portId))===canon(p));
   const operationsMatch=authorities.every(a=>canon(find('EXECUTION_AUTHORITY',a.id)?.authority?.operations)===canon(a.operations));
   return {ok:portsMatch&&operationsMatch&&o.value.isMcpTooling===true,portsMatch,operationsMatch,isMcpTooling:o.value?.isMcpTooling,expectedPorts:ports.length,expectedAuthorities:authorities.length};
  });
 }else if(input.mode==='root'){
  await call('root-commit',requests.rootCommit,o=>engineering(o,requests.rootCommit));
  await call('root-readback',requests.readRoot,o=>({ok:typeof o.value?.definition==='string'&&normalize(o.value.definition)===normalize(fs.readFileSync(input.rootSourcePath,'utf8'))}));
 }else throw Error('Unknown planned mode');
 console.log(JSON.stringify({ok:true,stage:input.mode,results}));
}catch(error){if(!error.stopped)throw error;console.log(JSON.stringify({ok:false,stage:input.mode,results}));}

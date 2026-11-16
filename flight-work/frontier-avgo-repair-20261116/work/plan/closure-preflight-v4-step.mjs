import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]);
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
for(const p of input.pins)if(sha(fs.readFileSync(p.path))!==p.digest)throw Error('Pinned source changed: '+p.path);
const results=[];
const boundRequests=JSON.parse(fs.readFileSync(input.requestsPath,'utf8'));
function hasStatus(value,status){if(!value||typeof value!=='object')return false;return Object.entries(value).some(([k,v])=>(['status','disposition','applyStatus'].includes(k)&&v===status)||(v&&typeof v==='object'&&hasStatus(v,status)));}
for(const request of input.requests){
 const bound=request.requestKey?boundRequests[request.requestKey]:request;
 if(!bound||bound.capability!==request.capability)throw Error('Exact request binding missing: '+request.label);
 const r=await observe(request.capability,bound.input,{timeout:120});
 let engineeringReceipt=null;
 if(typeof r.output?.result?.[0]?.[0]?.value==='string'){
  try{const parsed=JSON.parse(r.output.result[0][0].value);if(parsed.contractId==='engineering-change-receipt.v1')engineeringReceipt=parsed;}catch{}
 }
 const transport=r.exitCode===0&&r.output!==null;
 const ok=transport&&(request.accept==='unoccupied'?r.output?.value?.unoccupied===true:
  request.accept==='compiled'?r.output?.status==='COMPILED':
  request.accept==='retained'?hasStatus(r.output,'COMMITTED'):
  request.accept==='preflight'?r.output.disposition==='COMMITTED'&&engineeringReceipt?.mode==='preflight'&&engineeringReceipt?.disposition==='APPLIED_AND_ROLLED_BACK'&&engineeringReceipt?.sourceDigest===bound.input.payload.sourceDigest:
  request.accept==='document'?r.output?.documentInstalled===true&&r.output?.document?.capabilityId===bound.input.capabilityId:
  request.accept==='procedureSources'?Array.isArray(r.output?.value)&&r.output.value.length===2&&r.output.value.every(p=>typeof p.definition==='string'&&p.definition.length>0):
  request.accept==='sourceBundle'?Array.isArray(r.output?.value?.writerSources)&&r.output.value.writerSources.length===2&&r.output.value.writerSources.every(p=>typeof p.definition==='string'&&p.definition.length>0):
  request.accept==='installRegistry'?typeof r.output?.value?.authorityDigest==='string'&&Array.isArray(r.output.value.matchingKinds)&&Array.isArray(r.output.value.installerSources)&&r.output.value.installerSources.length===2&&r.output.value.installerSources.every(p=>typeof p.definition==='string'&&p.definition.length>0):false);
 const text=JSON.stringify(r.output,null,2)+'\n';
 fs.writeFileSync(request.outputPath,text);
 if(ok&&request.sourcePath)fs.writeFileSync(request.sourcePath,JSON.stringify(request.sourceMember?r.output[request.sourceMember]:r.output,null,2)+'\n');
 const result={label:request.label,capability:request.capability,runId:r.runId,ok,status:r.output?.status??r.output?.disposition??null,outputPath:request.outputPath,outputDigest:sha(text),error:r.error??null};
 results.push(result);console.error(JSON.stringify(result));
 if(!ok)break;
}
console.log(JSON.stringify({ok:results.length===input.requests.length&&results.every(r=>r.ok),stage:'closure-preflight',results}));

// Existing declared-change and reader owners; one planned call per dependency-ordered step.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]),sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
for(const p of input.pins)if(sha(fs.readFileSync(p.path))!==p.digest)throw Error('Pinned source changed: '+p.path);
if(typeof input.qualificationDigest!=='string'||sha(fs.readFileSync(input.qualificationPath))!==input.qualificationDigest)throw Error('Successful qualification prerequisite not pinned');
const qualification=JSON.parse(fs.readFileSync(input.qualificationPath,'utf8'));
const previous=JSON.parse(fs.readFileSync(input.priorQualificationPath,'utf8'));
if(previous.ok!==false||previous.code!=='CLAIM_ONLY_FALSE_POSITIVE')throw Error('Prior failed raw-choice qualification must remain unchanged');
if(qualification.ok!==true||qualification.policyDigest!==input.policyValueDigest
 ||qualification.qualificationOnly!==true||qualification.productionClosureClaim!==false
 ||!Array.isArray(qualification.results)||qualification.results.length!==5||!qualification.results.every(r=>r.passed===true)
 ||qualification.previousQualification?.ok!==false||qualification.previousQualification?.preserved!==true
 ||qualification.previousQualification?.path!==input.priorQualificationPath||qualification.previousQualification?.digest!==sha(fs.readFileSync(input.priorQualificationPath))
 ||qualification.sourceProvenance?.path!==input.qualificationProvenancePath||qualification.sourceProvenance?.digest!==sha(fs.readFileSync(input.qualificationProvenancePath))
 ||qualification.fixtureInputs?.path!==input.qualificationCasesPath||qualification.fixtureInputs?.digest!==sha(fs.readFileSync(input.qualificationCasesPath))
 ||qualification.candidateSource?.path!==input.sourcePath||qualification.candidateSource?.digest!==sha(fs.readFileSync(input.sourcePath)))throw Error('Successful exact-policy production-gate qualification required');
const requests=JSON.parse(fs.readFileSync(input.requestsPath,'utf8')),request=requests[input.mode];
const r=await observe(request.capability,request.input,{timeout:120});
let ok=r.exitCode===0&&r.output!==null,receipt=null,caseCount=null;
const values=[];
for(const set of r.output?.result??[])for(const row of Array.isArray(set)?set:[]){if(typeof row?.value!=='string')continue;try{values.push(JSON.parse(row.value));}catch{}}
if(ok&&input.mode==='retain'){
 const artifacts=values.filter(v=>v.result_set==='content_artifact'),artifact=artifacts[0];
 ok=r.output.disposition==='COMMITTED'&&artifacts.length===1&&artifact.content_digest===sha(request.input.payload.text)
  &&artifact.byte_length===Buffer.byteLength(request.input.payload.text,'utf8')&&artifact.artifact_kind===request.input.payload.artifactKind;
}else if(ok&&['preflight','commit'].includes(input.mode)){
 const receipts=values.filter(v=>v.contractId==='engineering-change-receipt.v1');receipt=receipts[0]??null;
 ok=r.output.disposition==='COMMITTED'&&receipts.length===1&&receipt.mode===input.mode
  &&receipt.sourceDigest===request.input.payload.sourceDigest&&receipt.disposition===(input.mode==='preflight'?'APPLIED_AND_ROLLED_BACK':'APPLIED')
  &&receipt.ledger?.disposition===(input.mode==='preflight'?'NOT_RECORDED_PREFLIGHT':'RECORDED');
}else if(ok&&input.mode==='readback'){
 const normalize=s=>s.replaceAll('\r\n','\n').replace(/^(CREATE\s+(OR\s+ALTER\s+)?|ALTER\s+)PROCEDURE/i,'CREATE PROCEDURE').trim();
 ok=typeof r.output.value?.definition==='string'&&normalize(r.output.value.definition)===normalize(fs.readFileSync(input.sourcePath,'utf8'))&&r.output.value.canExecute===1;
}else if(ok&&input.mode==='regression'){
 caseCount=Array.isArray(r.output.value)?r.output.value.length:null;
 ok=caseCount===input.decisionCount&&r.output.value.every(c=>c.passed===true);
}
const value=JSON.stringify(r.output,null,2)+'\n';fs.writeFileSync(input.outputPath,value);
console.log(JSON.stringify({ok,stage:input.mode,runId:r.runId,outputPath:input.outputPath,outputDigest:sha(value),engineeringReceipt:receipt,caseCount,error:r.error??null}));

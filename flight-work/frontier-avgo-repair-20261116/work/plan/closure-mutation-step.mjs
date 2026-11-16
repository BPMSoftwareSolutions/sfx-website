// Generic local flight action for the exact pinned closure changes and proofs.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]);
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
const normalizeSql=s=>s.replaceAll('\r\n','\n').replace(/^(CREATE\s+(OR\s+ALTER\s+)?|ALTER\s+)PROCEDURE/i,'CREATE PROCEDURE').trim();
for(const p of input.pins)if(sha(fs.readFileSync(p.path))!==p.digest)throw Error('Pinned source changed: '+p.path);
const contextProof=JSON.parse(fs.readFileSync(input.contextProofPath,'utf8'));
if(contextProof.contextPreservedOutsideModel!==true||contextProof.sourceDigest!==sha(fs.readFileSync(input.contextSourcePath)))throw Error('Context carry proof not established');
const requests=JSON.parse(fs.readFileSync(input.requestsPath,'utf8'));
const results=[];
async function call(label,capability,payload,accept){
 const r=await observe(capability,payload,{timeout:120});let detail={};
 const ok=r.exitCode===0&&r.output!==null&&(detail=accept(r.output)).ok===true;
 const outputPath=input.outputPrefix+'-'+label+'.json';const text=JSON.stringify(r.output,null,2)+'\n';fs.writeFileSync(outputPath,text);
 const entry={label,capability,runId:r.runId,ok,outputPath,outputDigest:sha(text),...detail};results.push(entry);console.error(JSON.stringify(entry));
 if(!ok)throw Object.assign(Error('Acceptance failed: '+label),{stopped:true});
 return r.output;
}
try{
 if(input.mode==='helper'){
  await call('helper-commit',requests.verifierEngineeringCommit.capability,requests.verifierEngineeringCommit.input,o=>({ok:o.disposition==='COMMITTED'}));
  await call('helper-readback','sql-database-reader',{dataSource:'sfx-estate-database',resultColumn:'value',statement:"SELECT (SELECT OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_fulfillment_verification_v1')) definition,HAS_PERMS_BY_NAME(N'analysis.objective_fulfillment_verification_v1',N'OBJECT',N'EXECUTE') canExecute FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;"},o=>({ok:typeof o.value?.definition==='string'&&normalizeSql(o.value.definition)===normalizeSql(fs.readFileSync(input.helperSourcePath,'utf8'))&&o.value.canExecute===1,sourceMatches:typeof o.value?.definition==='string'&&normalizeSql(o.value.definition)===normalizeSql(fs.readFileSync(input.helperSourcePath,'utf8')),canExecute:o.value?.canExecute??null}));
 }else if(input.mode==='decisions'){
  const q=JSON.parse(fs.readFileSync(input.qualificationPath,'utf8')).decisionCases;
  await call('typed-decisions',q.capability,q.input,o=>({ok:Array.isArray(o.value)&&o.value.length===input.expectedDecisionCases&&o.value.every(c=>c.passed===true),caseCount:o.value?.length??null}));
 }else if(input.mode==='verifier'){
  await call('verifier-declare',requests.declareVerifier.capability,requests.declareVerifier.input,o=>({ok:o.disposition==='COMMITTED'}));
  await call('verifier-readback',requests.readVerifier.capability,requests.readVerifier.input,o=>({ok:o.documentInstalled===true&&canon(o.document)===canon(JSON.parse(fs.readFileSync(input.compiledSourcePath,'utf8'))),documentDigest:o.documentDigest??null}));
 }else if(input.mode==='root'){
  await call('root-before',requests.readProcedure.capability,requests.readProcedure.input,o=>({ok:typeof o.value?.definition==='string'&&normalizeSql(o.value.definition)===normalizeSql(fs.readFileSync(input.rootOriginalPath,'utf8')),sourceUnchanged:typeof o.value?.definition==='string'&&normalizeSql(o.value.definition)===normalizeSql(fs.readFileSync(input.rootOriginalPath,'utf8'))}));
  await call('root-commit',requests.engineeringCommit.capability,requests.engineeringCommit.input,o=>({ok:o.disposition==='COMMITTED'}));
  await call('root-readback',requests.readProcedure.capability,requests.readProcedure.input,o=>({ok:typeof o.value?.definition==='string'&&normalizeSql(o.value.definition)===normalizeSql(fs.readFileSync(input.rootSourcePath,'utf8')),sourceMatches:typeof o.value?.definition==='string'&&normalizeSql(o.value.definition)===normalizeSql(fs.readFileSync(input.rootSourcePath,'utf8'))}));
 }else if(input.mode==='semantics'){
  const cases=JSON.parse(fs.readFileSync(input.semanticCasesPath,'utf8')).cases;
  for(const c of cases)await call(c.caseId,c.capability,c.input,o=>({ok:o.status==='ANSWERED'&&canon(o.context)===canon(c.input.context)&&Object.keys(o.answers??{}).length===Object.keys(c.input.questions).length&&Object.keys(c.input.questions).every(k=>o.answers[k]?.type==='choice'&&o.answers[k]?.choice===c.expect.everyChoice&&(c.expect.everyChoice!=='ESTABLISHED'||(o.answers[k]?.confidence>=input.minimumConfidence&&o.answers[k]?.probabilities?.ESTABLISHED>=input.minimumConfidence))),contextPreserved:canon(o.context)===canon(c.input.context)}));
 }else throw Error('Unknown pinned stage');
 console.log(JSON.stringify({ok:true,stage:input.mode,results}));
}catch(error){if(!error.stopped)throw error;console.log(JSON.stringify({ok:false,stage:input.mode,results}));}

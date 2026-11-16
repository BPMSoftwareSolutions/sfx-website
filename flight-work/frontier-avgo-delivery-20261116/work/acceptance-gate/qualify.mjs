// One existing read-only helper decide batch. No inference, installation or real objective closure.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]),sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const outputs=[],runs=[];const need=(ok,code)=>{if(!ok)throw Error(code);};
function write(name,value){const path=input.outputPrefix+name+'.json',text=JSON.stringify(value,null,2)+'\n';fs.writeFileSync(path,text);outputs.push({path,digest:sha(text),bytes:Buffer.byteLength(text)});}
try{
 for(const pin of input.pins)need(sha(fs.readFileSync(pin.path))===pin.digest,'PIN_CHANGED');
 const prior=JSON.parse(fs.readFileSync(input.priorSummaryPath,'utf8'));
 need(prior.ok===false&&prior.code==='CLAIM_ONLY_FALSE_POSITIVE','PRIOR_FAILED_ORACLE_NOT_PRESERVED');
 const provenance=JSON.parse(fs.readFileSync(input.provenancePath,'utf8'));
 need(provenance.qualificationOnly===true&&provenance.productionClosureClaim===false&&provenance.candidatePromptPolicyDigest===input.policyDigest,'PROVENANCE_MISMATCH');
 const cases=JSON.parse(fs.readFileSync(input.casesPath,'utf8')).cases,request=JSON.parse(fs.readFileSync(input.requestPath,'utf8'));
 need(cases.length===5&&request.capability==='sql-database-reader','BOUNDED_REQUEST_MISMATCH');
 const started=Date.now(),r=await observe(request.capability,request.input,{timeout:120});
 runs.push({capability:request.capability,runId:r.runId});write('result',{runId:r.runId,output:r.output});
 need(r.exitCode===0&&r.output?.status==='READ','GATE_READ_FAILED');
 const results=r.output.value;
 need(Array.isArray(results)&&results.length===cases.length,'GATE_CASE_SET_MISMATCH');
 for(const c of cases){const rows=results.filter(v=>v.caseId===c.caseId);need(rows.length===1,'GATE_CASE_IDENTITY_MISMATCH');const v=rows[0];
  need(v.qualificationOnly===true&&v.sourceInferenceRunId===c.sourceInferenceRunId&&v.expectedStatus===c.expectedStatus&&v.expectedReason===c.expectedReason
   &&v.actualStatus===c.expectedStatus&&v.actualReason===c.expectedReason&&v.passed===true,'GATE_EXPECTATION_FAILED');}
 const summary={ok:true,qualificationOnly:true,productionClosureClaim:false,policyDigest:input.policyDigest,
  qualificationMeaning:'Existing deterministic production gate evaluated exact captured prompt answers under explicitly synthetic/current-policy contexts. It does not replay or close an actual objective.',
  previousQualification:{path:input.priorSummaryPath,digest:sha(fs.readFileSync(input.priorSummaryPath)),ok:false,code:prior.code,preserved:true},
  sourceProvenance:{path:input.provenancePath,digest:sha(fs.readFileSync(input.provenancePath))},
  fixtureInputs:{path:input.casesPath,digest:sha(fs.readFileSync(input.casesPath))},candidateSource:input.candidateSource,
  results,runs,elapsedMilliseconds:Date.now()-started,outputs};
 write('summary',summary);console.log(JSON.stringify(summary));
}catch(error){const summary={ok:false,qualificationOnly:true,productionClosureClaim:false,code:error.message,policyDigest:input.policyDigest,runs,outputs};write('summary',summary);console.log(JSON.stringify(summary));}

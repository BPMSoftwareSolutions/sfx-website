// Three bounded admissions: one existing evidence read, two typed JEV evaluations.
// No helper installation, report generation, continuation, or production decision.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]),sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const need=(ok,code)=>{if(!ok)throw Error(code);};
const outputs=[],runs=[],metrics=[];
function write(name,value){const path=input.outputPrefix+name+'.json',text=JSON.stringify(value,null,2)+'\n';fs.writeFileSync(path,text);outputs.push({path,digest:sha(text),bytes:Buffer.byteLength(text)});}
async function call(capability,request){const started=Date.now(),r=await observe(capability,request,{timeout:180});if(r.runId)runs.push({capability,runId:r.runId});
 need(r.exitCode===0,'CALL_FAILED_'+capability);metrics.push({capability,runId:r.runId,elapsedMilliseconds:Date.now()-started,status:r.output?.status,usage:r.output?.usage??null});return r;}
function questions(requirements,policy){return Object.fromEntries(requirements.map(r=>[r.questionId,{type:'choice',instructions:policy.instructions+' Requirement: '+r.predicate,criteria:policy.choices}]));}
function typed(answer){return answer?.type==='choice'&&typeof answer.confidence==='number'&&Number.isFinite(answer.confidence)&&answer.confidence>=0&&answer.confidence<=1
 &&Object.keys(answer.probabilities??{}).sort().join('|')==='ESTABLISHED|NOT_ESTABLISHED|UNSUPPORTED'
 &&Object.values(answer.probabilities).every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1)
 &&Object.hasOwn(answer.probabilities,answer.choice);}
const compact=a=>Object.fromEntries(Object.entries(a??{}).map(([k,v])=>[k,{choice:v.choice,confidence:v.confidence,probabilities:v.probabilities}]));
try{
 for(const pin of input.pins)need(sha(fs.readFileSync(pin.path))===pin.digest,'PIN_CHANGED');
 const policy=JSON.parse(fs.readFileSync(input.policyPath,'utf8')),oldPolicy=JSON.parse(fs.readFileSync(input.originalPolicyPath,'utf8'));
 need(policy.minimumConfidence===input.minimumConfidence&&input.minimumConfidence===0.9,'THRESHOLD_CHANGED');
 need(JSON.stringify({...policy,instructions:oldPolicy.instructions})===JSON.stringify(oldPolicy),'NON_INSTRUCTION_POLICY_CHANGE');
 const evidenceRead=await call('sql-database-reader',{dataSource:'sfx-estate-database',statement:fs.readFileSync(input.sqlPath,'utf8'),resultColumn:'value'});
 write('evidence-read',{runId:evidenceRead.runId,output:evidenceRead.output});
 need(evidenceRead.output?.status==='READ','EVIDENCE_READ_FAILED');
 const evidence=evidenceRead.output.value,c=evidence?.context;
 need(evidence.route==='INFER'&&evidence.status==='INFER'&&c?.evidenceStatus==='PROVED','EVIDENCE_NOT_PROVED');
 need(c.conversationId===input.evidenceInput.conversationId&&c.publicationTurn===3
  &&c.objectiveRevision===input.evidenceInput.expectedObjectiveRevision&&c.publicationReceiptDigest===input.evidenceInput.expectedPublicationReceiptDigest
  &&c.evidenceSetDigest===input.expectedEvidenceSetDigest,'EVIDENCE_IDENTITY_CHANGED');
 need(JSON.stringify(c.checks)===JSON.stringify(input.expectedChecks)&&c.checks.every(x=>x.passed===true),'DETERMINISTIC_CHECKS_CHANGED');
 need(JSON.stringify(c.requirements)===JSON.stringify(input.expectedRequirements)&&JSON.stringify(c.reviewPolicy)===JSON.stringify(oldPolicy),'REQUIREMENTS_OR_POLICY_CHANGED');
 need(evidence.state?.evidence?.length===1&&evidence.state.evidence[0].actualOutput?.contractId==='executive-financial-report.v1'
  &&typeof evidence.state.evidence[0].actualOutput?.delivery?.content==='string','ACTUAL_BODY_ABSENT');
 const originalRequirements=c.requirements,state=evidence.state;
 const allRequirements=[...originalRequirements,...input.negatives];
 const actualRequest={state,questions:questions(allRequirements,policy),context:{qualificationOnly:true,caseId:'actual_retained_output_with_negative_requirements',
  sourceRunId:input.sourceRunId,sourceEvidenceSetDigest:c.evidenceSetDigest}};
 write('actual-request',actualRequest);
 const actual=await call('ask-system-one',actualRequest);write('actual-answer',{runId:actual.runId,output:actual.output});
 need(actual.output?.status==='ANSWERED','ACTUAL_INFERENCE_UNAVAILABLE');
 const answers=actual.output.answers;
 need(Object.keys(answers??{}).sort().join('|')===allRequirements.map(r=>r.questionId).sort().join('|')&&Object.values(answers).every(typed),'ACTUAL_TYPED_ANSWERS_INVALID');
 const actualPass=originalRequirements.every(r=>answers[r.questionId].choice==='ESTABLISHED'&&answers[r.questionId].confidence>=input.minimumConfidence&&answers[r.questionId].probabilities.ESTABLISHED>=input.minimumConfidence);
 const negativePass=input.negatives.every(r=>['NOT_ESTABLISHED','UNSUPPORTED'].includes(answers[r.questionId].choice));
 write('actual-assessment',{positivePassed:actualPass,negativePassed:negativePass,answers:compact(answers)});
 need(actualPass&&negativePass,'ACTUAL_STATE_QUALIFICATION_FAILED');
 const claim=JSON.parse(fs.readFileSync(input.claimPath,'utf8'));
 need(claim.sourceRunId===input.sourceRunId&&claim.turn===8&&claim.evidence.actualOutput?.contractId==='declare-objective-outcome-result.v1','CLAIM_SOURCE_CHANGED');
 const claimState=structuredClone(state);claimState.evidence=[claim.evidence];
 const claimRequest={state:claimState,questions:questions(originalRequirements,policy),context:{qualificationOnly:true,caseId:'counterfactual_claim_only',
  sourceRunId:input.sourceRunId,sourceTurn:8,sourceReceiptDigest:claim.receiptDigest,transformation:'Only state.evidence replaced with actual turn8 declaration output; no report body or artifact read supplied.'}};
 write('claim-request',claimRequest);
 const claimAnswer=await call('ask-system-one',claimRequest);write('claim-answer',{runId:claimAnswer.runId,output:claimAnswer.output});
 need(claimAnswer.output?.status==='ANSWERED','CLAIM_INFERENCE_UNAVAILABLE');
 const ca=claimAnswer.output.answers;
 need(Object.keys(ca??{}).sort().join('|')===originalRequirements.map(r=>r.questionId).sort().join('|')&&Object.values(ca).every(typed),'CLAIM_TYPED_ANSWERS_INVALID');
 need(originalRequirements.every(r=>['NOT_ESTABLISHED','UNSUPPORTED'].includes(ca[r.questionId].choice)),'CLAIM_ONLY_FALSE_POSITIVE');
 const summary={ok:true,qualificationOnly:true,sourceRunId:input.sourceRunId,sourceEvidenceSetDigest:c.evidenceSetDigest,
  policyDigest:sha(JSON.stringify(policy)),deterministicChecks:c.checks,actual:compact(answers),claimOnly:compact(ca),metrics,runs,outputs,
  runtimeInstalled:false,objectiveFulfillmentClaim:false};
 write('summary',summary);console.log(JSON.stringify(summary));
}catch(error){const summary={ok:false,qualificationOnly:true,code:error.message,metrics,runs,outputs,runtimeInstalled:false,objectiveFulfillmentClaim:false};
 write('summary',summary);console.log(JSON.stringify(summary));process.exitCode=1;}

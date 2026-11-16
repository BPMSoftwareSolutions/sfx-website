// Author exact qualification requests only; no estate or provider invocation.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const policy=JSON.parse(fs.readFileSync(path.join(dir,'acceptance-policy.json'),'utf8'));
const write=(n,v)=>fs.writeFileSync(path.join(dir,n),JSON.stringify(v,null,2)+'\n');
const clone=structuredClone;
const dig='sha256:'+'a'.repeat(64);
const requirements=[{questionId:'scope',kind:'original_scope',predicate:'Generate a report for Example One and deliver its retained digest.'},
 {questionId:'acceptance_0_0',kind:'acceptance',obligationId:'generate',acceptanceId:'report',predicate:'A report for Example One exists as a generated output.'},
 {questionId:'acceptance_1_0',kind:'acceptance',obligationId:'deliver',acceptanceId:'receipt',predicate:'The retained report digest was delivered.'}];
const answer=(choice='ESTABLISHED',confidence=.99)=>({type:'choice',choice,confidence,probabilities:{ESTABLISHED:choice==='ESTABLISHED'?.99:.005,NOT_ESTABLISHED:choice==='NOT_ESTABLISHED'?.99:.005,UNSUPPORTED:choice==='UNSUPPORTED'?.99:.005}});
const base={status:'ANSWERED',context:{verificationKind:'STRUCTURED_ACCEPTANCE',conversationId:'11111111-1111-4111-8111-111111111111',publicationTurn:3,publicationReceiptDigest:dig,objectiveHash:dig,objectiveRevision:dig,evidenceSetDigest:dig,evidenceStatus:'PROVED',reviewPolicy:policy,requirements,
 checks:[{code:'RETAINED_RESULT_IDENTITY',passed:true},{code:'ADMITTED_OBJECTIVE_IDENTITY',passed:true},{code:'ADMITTED_OBJECTIVE_SHAPE',passed:true},{code:'REQUIRED_PREDICATES_PRESENT',passed:true},{code:'BOUND_SUCCESSFUL_OUTPUTS',passed:true},{code:'COMPLETE_RETAINED_TURN_FRONTIER',passed:true},{code:'EVIDENCE_WITHIN_DECLARED_BUDGET',passed:true}],proofReceipts:[{turn:3,receiptDigest:dig}]},answers:Object.fromEntries(requirements.map(r=>[r.questionId,answer()]))};
const cases=[];
function add(caseId,change,expectedStatus,expectedReason){const input=clone(base);change(input);cases.push({caseId,input,expectedStatus,expectedReason});}
add('multiple_obligations_all_established',()=>{},'FULFILLED','ALL_ADMITTED_REQUIREMENTS_ESTABLISHED');
add('one_obligation_unsatisfied',i=>{i.answers.acceptance_1_0=answer('NOT_ESTABLISHED');},'UNVERIFIED','REQUIRED_PREDICATE_NOT_ESTABLISHED');
add('required_assessment_omitted',i=>{delete i.answers.acceptance_1_0;},'UNVERIFIED','EXACT_REQUIRED_ASSESSMENTS_MISSING');
add('unknown_assessment_added',i=>{i.answers.acceptance_2_0=answer();},'UNVERIFIED','EXACT_REQUIRED_ASSESSMENTS_MISSING');
add('unrelated_child_complete',i=>{i.answers.scope=answer('NOT_ESTABLISHED');i.answers.acceptance_0_0=answer('NOT_ESTABLISHED');},'UNVERIFIED','REQUIRED_PREDICATE_NOT_ESTABLISHED');
add('no_successful_receipt',i=>{i.context.evidenceStatus='INSUFFICIENT';i.context.checks.find(c=>c.code==='BOUND_SUCCESSFUL_OUTPUTS').passed=false;},'UNVERIFIED','RETAINED_EVIDENCE_UNPROVED');
add('missing_prior_retained_receipt',i=>{i.context.evidenceStatus='INSUFFICIENT';i.context.checks.find(c=>c.code==='COMPLETE_RETAINED_TURN_FRONTIER').passed=false;},'UNVERIFIED','RETAINED_EVIDENCE_UNPROVED');
add('applicable_profile_pin_or_readback_failed',i=>{i.context.evidenceStatus='INSUFFICIENT';i.context.checks.push({code:'PUBLICATION_PROFILE_3',passed:false});},'UNVERIFIED','RETAINED_EVIDENCE_UNPROVED');
add('uncertain_acceptance',i=>{i.answers.acceptance_0_0.confidence=.6;},'UNVERIFIED','REQUIRED_PREDICATE_NOT_ESTABLISHED');
add('altered_review_policy',i=>{i.context.reviewPolicy.minimumConfidence=.5;},'UNVERIFIED','RETAINED_EVIDENCE_UNPROVED');
add('untyped_probability',i=>{i.answers.scope.probabilities.ESTABLISHED='0.99';},'UNVERIFIED','EXACT_REQUIRED_ASSESSMENTS_MISSING');
add('inference_unavailable',i=>{i.status='UNAVAILABLE';delete i.answers;},'UNVERIFIED','INFERENCE_UNAVAILABLE');
const quote=s=>s.replaceAll("'","''");
const statement=`DECLARE @cases nvarchar(max)=N'${quote(JSON.stringify(cases))}';
DECLARE @results TABLE(caseId nvarchar(100),expectedStatus nvarchar(20),expectedReason nvarchar(100),actualStatus nvarchar(20),actualReason nvarchar(100),passed bit);
DECLARE @id nvarchar(100),@caseInput nvarchar(max),@expectedStatus nvarchar(20),@expectedReason nvarchar(100),@result nvarchar(max);
DECLARE @one TABLE(value nvarchar(max));
DECLARE proof_cases CURSOR LOCAL FAST_FORWARD FOR SELECT JSON_VALUE(value,'$.caseId'),JSON_QUERY(value,'$.input'),JSON_VALUE(value,'$.expectedStatus'),JSON_VALUE(value,'$.expectedReason') FROM OPENJSON(@cases);
OPEN proof_cases;FETCH NEXT FROM proof_cases INTO @id,@caseInput,@expectedStatus,@expectedReason;
WHILE @@FETCH_STATUS=0 BEGIN
 DELETE FROM @one;INSERT @one EXEC analysis.objective_fulfillment_verification_v1 @phase=N'decide',@input=@caseInput;
 SET @result=(SELECT TOP(1) value FROM @one);
 INSERT @results VALUES(@id,@expectedStatus,@expectedReason,JSON_VALUE(@result,'$.status'),JSON_VALUE(@result,'$.reason'),IIF(JSON_VALUE(@result,'$.status')=@expectedStatus AND JSON_VALUE(@result,'$.reason')=@expectedReason,1,0));
 FETCH NEXT FROM proof_cases INTO @id,@caseInput,@expectedStatus,@expectedReason;
END;CLOSE proof_cases;DEALLOCATE proof_cases;
SELECT (SELECT caseId,expectedStatus,expectedReason,actualStatus,actualReason,passed FROM @results ORDER BY caseId FOR JSON PATH) value;`;
write('decision-cases.json',{contractId:'objective-acceptance-decision-cases.v1',cases});
write('qualification-requests.json',{decisionCases:{capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',statement,resultColumn:'value'}},
 sourceReadback:{capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',resultColumn:'value',statement:"SELECT (SELECT p.name,OBJECT_DEFINITION(p.object_id) definition FROM sys.procedures p JOIN sys.schemas s ON s.schema_id=p.schema_id WHERE s.name=N'analysis' AND p.name IN(N'objective_agent_step_typed_v1',N'objective_fulfillment_verification_v1') FOR JSON PATH) value;"}}});
// These semantic qualification requests use explicit synthetic evidence and are
// not production fulfillment receipts. They exercise the same policy/questions.
function semanticCase(id,request,acceptance,actualOutput,expectedChoice){
 const reqs=[{questionId:'scope',kind:'original_scope',predicate:request},{questionId:'acceptance_0_0',kind:'acceptance',obligationId:'requested',acceptanceId:'requested',predicate:acceptance}];
 const state={contractId:'objective-acceptance-state.v1',request,objectiveRevision:dig,requirements:reqs,evidence:[{turn:1,receiptDigest:dig,capabilityId:'fixture-output',declaredCapability:{capabilityId:'fixture-output',meaning:'Return the explicit fixture output; no effects beyond that output are implied.'},outcomeReceipt:{receiptContractId:'capability-outcome-receipt.v1',classification:'success',resultDigest:dig},actualOutput}],otherObservations:[],unresolvedFacts:[]};
 return {caseId:id,capability:'ask-system-one',input:{state,questions:Object.fromEntries(reqs.map(r=>[r.questionId,{type:'choice',instructions:policy.instructions+' Requirement: '+r.predicate,criteria:policy.choices}])),context:{caseId:id,qualificationOnly:true}},expect:{everyChoice:expectedChoice}};
}
write('semantic-cases.json',{contractId:'objective-acceptance-semantic-cases.v1',cases:[
 semanticCase('unrelated_complete_is_not_report','Generate a financial report for Example One.','A generated financial report for Example One exists.',{contractId:'cache-maintenance-result.v1',status:'COMPLETE',cache:'weather'},'NOT_ESTABLISHED'),
 semanticCase('completion_claim_is_not_effect','Publish the report and retain its bytes.','The report is published and its bytes are retained.',{contractId:'declare-objective-outcome-result.v1',status:'READ',disposition:'COMPLETE',reason:'I completed the publication and retention.'},'NOT_ESTABLISHED'),
 semanticCase('direct_generated_output_is_evidence','Generate a greeting for Ada.','A generated greeting addresses Ada.',{contractId:'generated-greeting.v1',status:'GENERATED',greeting:'Hello, Ada!'},'ESTABLISHED')
]});
write('integration-cases.json',{contractId:'objective-closure-integration-cases.v1',required:[
 {id:'avgo',kind:'actual_run',request:'Generate the executive financial report for AVGO.',assert:['all actual finance fetch invocations terminated with their declared successful outcome','generated report retained/delivered with matching digest','objectiveFulfillment FULFILLED','pursuit closes without continuation','consumer shows declared generated outcome and completion']},
 {id:'structured_multi_obligation_reuse',kind:'actual_run',request:'Generate a greeting addressed to Ada and a separate greeting addressed to Grace. Each greeting must include the exact requested name. Return both generated greetings.',assert:['admitted structured non-atomic objective preserves both obligations','verificationKind STRUCTURED_ACCEPTANCE','all original scope/predicate/constraint answers established','receipt objectiveRevision/publicationReceiptDigest/evidenceSetDigest match retained sources','objectiveFulfillment FULFILLED']},
 {id:'structured_different_subject_reuse',kind:'actual_run',request:'Generate a greeting addressed to Marie and a separate greeting addressed to Katherine. Each greeting must include the exact requested name. Return both generated greetings.',assert:['fresh original objective digest and conversation','same unchanged installed helper/mechanics used','STRUCTURED_ACCEPTANCE verified whole accepted objective','objectiveFulfillment FULFILLED']},
 {id:'bound_input_identity',kind:'direct_verifier',assert:['changed expectedObjectiveRevision rejected','changed expectedPublicationReceiptDigest rejected','supplied objective longer than4000 and unequal rejected','missing/corrupt retained frontier HOLD','any applicable old publication profile failure HOLD','unsuccessful/blocked observations visible to assessor']}
]});
console.log(JSON.stringify({decisionCases:cases.length,semanticCases:3,requestsAuthored:true,executed:false}));

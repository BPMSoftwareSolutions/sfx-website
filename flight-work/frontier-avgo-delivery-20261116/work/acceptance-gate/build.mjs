// Local authoring only. Reuses the exact retained JEV answers; no inference or effects.
import fs from 'node:fs';
import crypto from 'node:crypto';
const dir='flight-work/frontier-avgo-delivery-20261116/work/acceptance-gate/';
const sourceDir='flight-work/frontier-avgo-delivery-20261116/work/acceptance-question-v2/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const read=name=>JSON.parse(fs.readFileSync(sourceDir+name,'utf8'));
const write=(name,value)=>fs.writeFileSync(dir+name,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
const failed=read('actual-summary.json'),evidence=read('actual-evidence-read.json'),actual=read('actual-actual-answer.json'),claim=read('actual-claim-answer.json');
const qualificationInput=read('qualification-input.json'),currentPolicy=JSON.parse(fs.readFileSync(qualificationInput.originalPolicyPath,'utf8'));
if(failed.ok!==false||failed.code!=='CLAIM_ONLY_FALSE_POSITIVE')throw Error('EXPECTED_RETAINED_FAILURE_NOT_FOUND');
if(JSON.stringify(evidence.output.value.context.reviewPolicy)!==JSON.stringify(currentPolicy))throw Error('CURRENT_POLICY_MISMATCH');
const sourceContext=evidence.output.value.context,requirements=sourceContext.requirements;
const cases=[];
function add(caseId,reqs,source,expectedStatus){
 const context=structuredClone(sourceContext);
 context.requirements=structuredClone(reqs);
 context.reviewPolicy=structuredClone(currentPolicy);
 context.qualificationOnly=true;
 context.fixturePurpose='Exercise unchanged typed acceptance gate using retained answers. Requirements/answer set are projected for this case; reviewPolicy is the currently installed policy, not the candidate prompt policy. This is not a production verification or fulfillment receipt.';
 context.sourceEvidenceRunId=evidence.runId;context.sourceInferenceRunId=source.runId;
 const answers=Object.fromEntries(reqs.map(r=>[r.questionId,structuredClone(source.output.answers[r.questionId])]));
 if(Object.values(answers).some(a=>a===undefined))throw Error('SOURCE_ANSWER_MISSING');
 cases.push({caseId,qualificationOnly:true,sourceInferenceRunId:source.runId,input:{status:source.output.status,model:source.output.model,
  usage:source.output.usage,answers,context},expectedStatus,
  expectedReason:expectedStatus==='FULFILLED'?'ALL_ADMITTED_REQUIREMENTS_ESTABLISHED':'REQUIRED_PREDICATE_NOT_ESTABLISHED'});
}
add('actual_original_requirements',requirements,actual,'FULFILLED');
for(const n of qualificationInput.negatives)add(n.questionId,[{...n,kind:'qualification_negative'}],actual,'UNVERIFIED');
add('claim_only_original_requirements',requirements,claim,'UNVERIFIED');
add('claim_only_established_label_below_gate',requirements.filter(r=>r.questionId==='acceptance_0_0'),claim,'UNVERIFIED');
write('cases.json',{qualificationOnly:true,cases});
const quote=s=>s.replaceAll("'","''");
const sql=`-- Qualification fixtures only: no inference, persistence, objective continuation or fulfillment commit.
-- Exact captured answers are projected to each declared case; current policy permits isolation of the unchanged decision gate.
DECLARE @gateCases nvarchar(max)=N'${quote(JSON.stringify(cases))}';
DECLARE @gateResults TABLE(caseId nvarchar(100),qualificationOnly bit,sourceInferenceRunId nvarchar(64),expectedStatus nvarchar(20),expectedReason nvarchar(100),actualStatus nvarchar(20),actualReason nvarchar(100),passed bit);
DECLARE @caseId nvarchar(100),@caseInput nvarchar(max),@inferenceRun nvarchar(64),@expectedStatus nvarchar(20),@expectedReason nvarchar(100),@gateResult nvarchar(max);
DECLARE @gateOne TABLE(value nvarchar(max));
DECLARE gate_cases CURSOR LOCAL FAST_FORWARD FOR SELECT JSON_VALUE(value,'$.caseId'),JSON_QUERY(value,'$.input'),JSON_VALUE(value,'$.sourceInferenceRunId'),JSON_VALUE(value,'$.expectedStatus'),JSON_VALUE(value,'$.expectedReason') FROM OPENJSON(@gateCases);
OPEN gate_cases;FETCH NEXT FROM gate_cases INTO @caseId,@caseInput,@inferenceRun,@expectedStatus,@expectedReason;
WHILE @@FETCH_STATUS=0 BEGIN
 DELETE FROM @gateOne;INSERT @gateOne EXEC analysis.objective_fulfillment_verification_v1 @phase=N'decide',@input=@caseInput;
 SET @gateResult=(SELECT TOP(1) value FROM @gateOne);
 INSERT @gateResults VALUES(@caseId,1,@inferenceRun,@expectedStatus,@expectedReason,JSON_VALUE(@gateResult,'$.status'),JSON_VALUE(@gateResult,'$.reason'),IIF(JSON_VALUE(@gateResult,'$.status')=@expectedStatus AND JSON_VALUE(@gateResult,'$.reason')=@expectedReason,1,0));
 FETCH NEXT FROM gate_cases INTO @caseId,@caseInput,@inferenceRun,@expectedStatus,@expectedReason;
END;CLOSE gate_cases;DEALLOCATE gate_cases;
SELECT (SELECT caseId,qualificationOnly,sourceInferenceRunId,expectedStatus,expectedReason,actualStatus,actualReason,passed FROM @gateResults ORDER BY caseId FOR JSON PATH) value;
`;
write('read-only-decide.sql',sql);
write('request.json',{capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',statement:sql,resultColumn:'value'}});
const files=['actual-summary.json','actual-evidence-read.json','actual-actual-answer.json','actual-claim-answer.json','actual-actual-request.json','actual-claim-request.json','qualification-input.json'];
write('provenance.json',{qualificationOnly:true,productionClosureClaim:false,
 previousQualification:{planDigest:'eb99a7e4a237a84775773c321f6a54001656fa044f4ef1a6d907fb024aac10dc',ok:false,code:failed.code,preserved:true},
 reason:'The prior planned raw-choice oracle failed. Production acceptance additionally requires confidence and ESTABLISHED probability each at least0.9. The claim-only ESTABLISHED label has confidence0.19/probability0.46, so it cannot fulfill even in isolation.',
 boundary:'This new qualification exercises only the installed deterministic decide phase. Each input context is explicitly a fixture derived from the actual evidence context; questions/answers are projected per case and current policy replaces the candidate prompt policy. It does not claim an unchanged production replay, install the candidate, or close any real objective.',
 unchanged:'All captured answers, confidences, probabilities and provider status/usage are unchanged. No additional inference, threshold change or omitted gate.',
 cases:cases.length,requests:1,currentPolicyDigest:sha(JSON.stringify(currentPolicy)),candidatePromptPolicyDigest:sha(JSON.stringify(JSON.parse(fs.readFileSync(qualificationInput.policyPath,'utf8')))),
 sources:files.map(name=>({path:sourceDir+name,digest:sha(fs.readFileSync(sourceDir+name))})),statementDigest:sha(sql)});
console.log(JSON.stringify({authored:true,cases:cases.length,requests:1,statementDigest:sha(sql),estateCalls:0}));

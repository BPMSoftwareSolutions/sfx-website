import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const read=n=>fs.readFileSync(path.join(dir,n),'utf8');
const write=(n,s)=>fs.writeFileSync(path.join(dir,n),typeof s==='string'?s:JSON.stringify(s,null,2)+'\n');
const digest=s=>'sha256:'+crypto.createHash('sha256').update(s).digest('hex');
const policy=JSON.parse(read('acceptance-policy.json'));
const sqlPolicy=s=>s.replaceAll('__POLICY_JSON__',JSON.stringify(policy).replaceAll("'","''"));
const legacyEvidence=read('verify-objective-fulfillment-evidence-compose.inner.original.sql');
const legacyProfilesMatch=/^DECLARE @profiles nvarchar\(max\)=N'((?:[^']|'')*)';/.exec(legacyEvidence);
if(!legacyProfilesMatch)throw Error('Legacy profile declaration not found');
const legacyProfiles=JSON.parse(legacyProfilesMatch[1].replaceAll("''","'"));
const evidence=sqlPolicy(read('structured-evidence.sql')).replace('__LEGACY_PROFILES_JSON__',JSON.stringify(legacyProfiles.map(({id,contract})=>({id,contract}))).replaceAll("'","''"));
const decide=sqlPolicy(read('structured-decide.sql'));
let root=read('analysis.objective_agent_step_typed_v1.original.sql').replaceAll('\r\n','\n');
function replaceOne(a,b){if(root.split(a).length!==2)throw new Error('Expected one root anchor: '+a.slice(0,100));root=root.replace(a,b);}
replaceOne("  IF @directHandled=0 EXEC analysis.objective_tool_selection_v1",read('natural-return.sql')+"\n  IF @directHandled=0 EXEC analysis.objective_tool_selection_v1");
const begin="   IF JSON_QUERY(@boundControl,'$.toolVerification') IS NULL AND JSON_VALUE(@pubRow,'$.disposition')='terminated' AND JSON_VALUE(@pubRow,'$.result.contractId') IS NOT NULL\n      AND LEFT(@pubHash,7)='sha256:' AND LEN(@pubHash)=71 AND TRY_CONVERT(binary(32),SUBSTRING(@pubHash,8,64),2) IS NOT NULL";
replaceOne(begin,"   DECLARE @acceptanceRevision nvarchar(71)=CASE WHEN JSON_VALUE(@boundControl,'$.toolSelection.verificationKind')=N'STRUCTURED_ACCEPTANCE' THEN JSON_VALUE(@boundControl,'$.objectiveState.contract.revisionDigest') END;\n"+
"   IF @acceptanceRevision IS NOT NULL AND ISNULL(JSON_VALUE(@boundControl,'$.toolSelection.resultDigest'),N'')<>ISNULL(@pubTurnHash,N'') THROW 51000,N'ACCEPTANCE_RESULT_CHANGED_BEFORE_REVIEW',1;\n"+
"   IF JSON_QUERY(@boundControl,'$.toolVerification') IS NULL AND JSON_VALUE(@pubRow,'$.disposition')='terminated' AND JSON_VALUE(@pubRow,'$.result.contractId') IS NOT NULL\n      AND (@acceptanceRevision IS NOT NULL OR (LEFT(@pubHash,7)='sha256:' AND LEN(@pubHash)=71 AND TRY_CONVERT(binary(32),SUBSTRING(@pubHash,8,64),2) IS NOT NULL))");
replaceOne('@pubHash AS expectedArtifactDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)',"@pubHash AS expectedArtifactDigest,@acceptanceRevision AS expectedObjectiveRevision,CASE WHEN @acceptanceRevision IS NOT NULL THEN @pubTurnHash END AS expectedPublicationReceiptDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)");
replaceOne('@pubHash AS artifactDigest,@pubTurnHash AS publicationReceiptDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)',"@pubHash AS artifactDigest,@pubTurnHash AS publicationReceiptDigest,@acceptanceRevision AS objectiveRevision FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)");
replaceOne("       AND JSON_VALUE(@checked,'$.artifactDigest')=JSON_VALUE(@opend,'$.verificationExpected.artifactDigest')", "       AND ((JSON_VALUE(@opend,'$.verificationExpected.objectiveRevision') IS NULL AND JSON_VALUE(@checked,'$.artifactDigest')=JSON_VALUE(@opend,'$.verificationExpected.artifactDigest'))\n        OR (JSON_VALUE(@opend,'$.verificationExpected.objectiveRevision') IS NOT NULL AND JSON_VALUE(@checked,'$.verificationKind')=N'STRUCTURED_ACCEPTANCE'\n         AND JSON_VALUE(@checked,'$.objectiveRevision')=JSON_VALUE(@opend,'$.verificationExpected.objectiveRevision')))" );
root=root.replace(/^CREATE\s+PROCEDURE/,'ALTER PROCEDURE');
write('analysis.objective_agent_step_typed_v1.candidate.sql',root);
const originalPath=path.join(dir,'../source/verify-objective-fulfillment.authority.json');
const original=fs.readFileSync(originalPath,'utf8');
const doc=JSON.parse(original);
const selectedSource=fs.readFileSync(path.join(dir,'../source/selected-verifier.json'),'utf8');
const selected=JSON.parse(selectedSource);
for(const s of doc.scenarios)for(const p of s.portBindings){
 const active=selected.find(r=>r.objectKind==='PORT'&&r.declaredId===p.portId);
 if(!active||JSON.stringify(JSON.parse(active.definitionJson).semantics)!==JSON.stringify(p))throw Error('Selected verifier port differs: '+p.portId);
}
doc.meaning.intent+=' For an admitted structured objective revision, verify every unchanged acceptance predicate, constraint and original scope against retained successful outputs, then require the complete typed assessment set.';
doc.meaning.outcome+=' Structured acceptance also binds the exact admitted objective revision, retained result receipt and evidence set digest; child completion declarations alone do not close an objective.';
doc.contracts.push({id:'verify-objective-fulfillment-request.v2',schema:structuredClone(doc.contracts.find(c=>c.id==='verify-objective-fulfillment-request.v1').schema)});
const req=doc.contracts.find(c=>c.id==='verify-objective-fulfillment-request.v2').schema;
const sha={type:'string',pattern:'^sha256:[0-9a-f]{64}$'};
req.properties.expectedObjectiveRevision=sha;req.properties.expectedPublicationReceiptDigest=sha;
req.dependentRequired={expectedObjectiveRevision:['expectedPublicationReceiptDigest'],expectedPublicationReceiptDigest:['expectedObjectiveRevision']};
// Draft-07 deployments enforce the same pairing with dependencies.
req.dependencies={expectedObjectiveRevision:['expectedPublicationReceiptDigest'],expectedPublicationReceiptDigest:['expectedObjectiveRevision']};
const str={type:'string',minLength:1};
const requirement={type:'object',additionalProperties:false,required:['questionId','kind','predicate'],properties:{questionId:{type:'string',pattern:'^(scope|acceptance_[0-9]+_[0-9]+|constraint_[0-9]+)$'},kind:{enum:['original_scope','acceptance','constraint']},obligationId:str,acceptanceId:str,predicate:str}};
const evidenceSchema={type:'object',additionalProperties:false,required:['turn','receiptDigest','capabilityId','declaredCapability','outcomeReceipt','actualOutput'],properties:{turn:{type:'integer',minimum:1},receiptDigest:sha,capabilityId:str,declaredCapability:{type:'object'},outcomeReceipt:{type:'object',required:['receiptContractId','classification','resultDigest'],properties:{receiptContractId:{const:'capability-outcome-receipt.v1'},classification:{const:'success'},resultDigest:sha}},actualOutput:{type:'object',required:['contractId'],properties:{contractId:str}}}};
const otherObservation={type:'object',additionalProperties:false,required:['turn','receiptDigest','capabilityId'],properties:{turn:{type:'integer',minimum:1},receiptDigest:sha,capabilityId:str,disposition:str,blocked:str,outcomeReason:str,actualOutput:{type:['object','array']},scalarOutput:{type:'string'}}};
const state={type:'object',additionalProperties:false,required:['contractId','request','objectiveRevision','requirements','evidence','otherObservations','unresolvedFacts'],properties:{contractId:{const:'objective-acceptance-state.v1'},request:str,objectiveRevision:sha,requirements:{type:'array',minItems:2,items:requirement},evidence:{type:'array',minItems:1,items:evidenceSchema},otherObservations:{type:'array',items:otherObservation},unresolvedFacts:{type:'array'}}};
const choice={type:'object',additionalProperties:false,required:['type','instructions','criteria'],properties:{type:{const:'choice'},instructions:str,criteria:{const:policy.choices}}};
const questions={type:'object',minProperties:2,required:['scope'],additionalProperties:false,patternProperties:{'^(scope|acceptance_[0-9]+_[0-9]+|constraint_[0-9]+)$':choice}};
doc.contracts.push({id:'objective-verification-review.v2',schema:structuredClone(doc.contracts.find(c=>c.id==='objective-verification-review.v1').schema)});
const review=doc.contracts.find(c=>c.id==='objective-verification-review.v2').schema;
review.properties.state={anyOf:[review.properties.state,state]};review.properties.questions={anyOf:[review.properties.questions,questions]};
doc.contracts.push({id:'objective-acceptance-state.v1',schema:state},{id:'objective-acceptance-review-policy.v1',schema:{const:policy}});
doc.cli.input.contract='verify-objective-fulfillment-request.v2';
for(const s of doc.scenarios){
 if(s.inputContract==='verify-objective-fulfillment-request.v1')s.inputContract='verify-objective-fulfillment-request.v2';
 if(s.inputContract==='objective-verification-review.v1')s.inputContract='objective-verification-review.v2';
 if(s.outcomeContract==='objective-verification-review.v1')s.outcomeContract='objective-verification-review.v2';
}
const helper=`CREATE OR ALTER PROCEDURE analysis.objective_fulfillment_verification_v1\n @input nvarchar(max),@phase nvarchar(20)\nWITH EXECUTE AS OWNER\nAS\nBEGIN\n SET NOCOUNT ON;\n IF @phase IN(N'evidence',N'legacy-evidence')\n BEGIN\n${evidence}\n${legacyEvidence}\n RETURN;\n END;\n IF @phase=N'decide'\n BEGIN\n${decide}\n DECLARE @legacyDecisionSql nvarchar(max)=N'${read('verify-objective-fulfillment-decide-compose.inner.original.sql').replaceAll("'","''")}';\n EXEC sys.sp_executesql @legacyDecisionSql,N'@input nvarchar(max)',@input=@input;\n RETURN;\n END;\n THROW 51000,N'OBJECTIVE_VERIFICATION_PHASE_UNKNOWN',1;\nEND;\n`;
write('analysis.objective_fulfillment_verification_v1.candidate.sql',helper);
for(const scenario of doc.scenarios)for(const port of scenario.portBindings){
 const p=port.portId;let phase;
 if(p==='verify-objective-fulfillment-evidence-compose')phase='evidence';
 else if(p==='verify-objective-fulfillment-decide-compose'||p==='verify-objective-fulfillment-hold-compose')phase='decide';
 else continue;
 const statement=port.configuration.statement;
 const match=/DECLARE @r nvarchar\(max\)=N'((?:[^']|'')*)';/.exec(statement);
 if(!match)throw Error('Missing existing composed query '+p);
 const request=JSON.parse(match[1].replaceAll("''","'"));
 if(request.statement!==read(p+'.inner.original.sql'))throw Error('Source changed '+p);
 request.statement=`EXEC analysis.objective_fulfillment_verification_v1 @input=@input,@phase=N'${phase}';`;
 write(p+'.inner.candidate.sql',request.statement);
 port.configuration.statement=statement.replace(match[0],"DECLARE @r nvarchar(max)=N'"+JSON.stringify(request).replaceAll("'","''")+"';");
}
write('verify-objective-fulfillment.candidate.authority.json',doc);
const rootScenario=doc.scenarios.find(s=>s.root),inId=doc.cli.input.contract,outId=rootScenario.outcomeContract;
const dsl=[`capability ${doc.capabilityId}`,`intent: ${doc.meaning.intent}`,`outcome: ${doc.meaning.outcome}`,
 ...doc.inquiries.map(i=>`inquiry: ${i}`),
 ...doc.contracts.map(c=>`${c.id===inId?'input contract':c.id===outId?'output contract':'contract'} ${c.id} ${JSON.stringify(c.schema)}`),
 'cli display outcome as json',
 ...doc.scenarios.flatMap(s=>[
  `scenario ${s.scenarioId}${s.root?' root':''}${s.terminal?' terminal':''}${s.inputContract!==inId?' input='+s.inputContract:''}${s.outcomeContract!==outId?' output='+s.outcomeContract:''}`,
  ...['given','when','then'].map(k=>`${k}: ${s[k]}`),
  ...(s.variants.length?[`variants: ${s.variants.map(v=>`${v.variantId}:${v.classification}`).join(',')}`]:[]),
  ...s.operations.map(o=>`operation ${o.operationId} kind ${o.kind} port ${o.portId}`),
  ...s.portBindings.flatMap(p=>[`platform bind ${p.portId}`,`platform: ${p.platformCapabilityId}`,`config: ${JSON.stringify(p.configuration)}`])]),
 ...doc.routing.map(r=>`route ${r.fromScenario} ${r.variant} to ${r.toScenario}`),''].join('\n');
write('verify-objective-fulfillment.candidate.dsl',dsl);
const verify=kind=>({verificationCapabilityId:'read-harness-authoring-state',preflight:{input:{changeKind:kind,includeDefinitions:true},expected:{disposition:'terminated'}},route:{resolvedDisposition:'terminated'}});
const engineering=(mode,sql,procedureName,grant=true)=>({contractId:'declared-change.v1',changeKind:'engineering-change',...(grant?{grantExecuteOn:[procedureName]}:{}),payload:{contractId:'engineering-change.v1',sourceDigest:digest(sql),mode,note:'frontier-avgo-repair-20261116: preserve admitted acceptance and route new retained natural-objective outputs to the existing independent verifier',...verify('engineering-change')}});
write('requests.json',{
 compile:{capability:'compile-capability-dsl',input:{source:dsl}},
 retainSource:{capability:'apply-declared-change',input:{contractId:'declared-change.v1',changeKind:'content-artifact-change',payload:{contractId:'content-artifact-change.v1',artifactKind:'engineering-source:analysis.objective_agent_step_typed_v1',text:root,...verify('content-artifact-change')}}},
 engineeringPreflight:{capability:'apply-declared-change',input:engineering('preflight',root,'analysis.objective_agent_step_typed_v1')},
 engineeringCommit:{capability:'apply-declared-change',input:engineering('commit',root,'analysis.objective_agent_step_typed_v1')},
 retainVerifierSource:{capability:'apply-declared-change',input:{contractId:'declared-change.v1',changeKind:'content-artifact-change',payload:{contractId:'content-artifact-change.v1',artifactKind:'engineering-source:analysis.objective_fulfillment_verification_v1',text:helper,...verify('content-artifact-change')}}},
 verifierEngineeringPreflight:{capability:'apply-declared-change',input:engineering('preflight',helper,'analysis.objective_fulfillment_verification_v1',false)},
 verifierEngineeringCommit:{capability:'apply-declared-change',input:engineering('commit',helper,'analysis.objective_fulfillment_verification_v1',false)},
 verifierEngineeringGrant:{capability:'apply-declared-change',input:engineering('commit',helper,'analysis.objective_fulfillment_verification_v1',true)},
 declareVerifier:{capability:'apply-declared-change',input:{contractId:'declared-change.v1',changeKind:'capability-from-dsl',payload:{contractId:'capability-from-dsl-change.v1',source:dsl,isMcpTooling:true,...verify('capability-from-dsl')}}},
 readVerifier:{capability:'read-declared-capability-document',input:{capabilityId:doc.capabilityId,namespaceId:'sidefx:capabilities'}},
 readProcedure:{capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',resultColumn:'value',statement:"SELECT (SELECT OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) definition FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;"}}
});
write('candidate-manifest.json',{contractId:'closure-repair-candidate-manifest.v1',status:'CANDIDATE_NOT_APPLIED',sourceRuns:{root:'f6871d41-4182-1015-fdf8-79ee7dd3649f',modules:'dcba4fb7-bb04-7b31-6419-9c1dfe6d5d29',support:'9c1eb3c7-7d73-9cf2-f330-cb497611295f',verifier:'c9d4f9f1-2f30-5e55-07fb-9c49f2037cf3',selectedVerifier:'8fe3da5e-8c78-3400-2bca-fbc7258ce304',publicationFlags:'a394af1e-b478-b33a-83e8-301f36652f4a'},sources:{root:digest(read('analysis.objective_agent_step_typed_v1.original.sql')),verifier:digest(original),selectedVerifier:digest(selectedSource)},candidates:{root:digest(root),verifierHelper:digest(helper),verifier:digest(read('verify-objective-fulfillment.candidate.authority.json')),dsl:digest(dsl),policy:digest(read('acceptance-policy.json'))},verified:{selectedPortParity:true,isMcpTooling:true},requires:['declared contract compilation','engineering preflight','focused typed assessment qualification','two actual autonomous reuse proofs']});
console.log(JSON.stringify(JSON.parse(read('candidate-manifest.json')),null,2));

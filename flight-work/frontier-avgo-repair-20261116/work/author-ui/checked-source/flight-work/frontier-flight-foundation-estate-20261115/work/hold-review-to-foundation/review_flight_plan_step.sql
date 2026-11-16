CREATE OR ALTER PROCEDURE analysis.review_flight_plan_step
 @input nvarchar(max),@estate_model_pk bigint,@step nvarchar(20)
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Reviews the current flight plan of a principal and agent against its promise. Steps: prepare
 -- (dispatch read-flight-plan), review (findings; dispatch retention of the flight-review artifact)
 -- and return. The verdict is CONFORMANT only when there is no finding.
 IF @step=N'prepare'
 BEGIN
  IF @input IS NULL OR ISJSON(@input)<>1 THROW 51000,N'FLIGHT_REVIEW_REQUEST_INVALID',1;
  -- The principal defaults to the estate owner (estate-owner-principal).
  DECLARE @owner nvarchar(100)=(SELECT TOP (1) JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),'$.principalId')
   FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest
   WHERE a.artifact_kind=N'estate-owner-principal' ORDER BY a.registered_date DESC,a.content_artifact_pk DESC);
  IF NULLIF(JSON_VALUE(@input,'$.principalId'),N'') IS NULL SET @input=JSON_MODIFY(@input,'$.principalId',@owner);
  EXEC analysis.put_session_text @key=N'toa_rv_req',@value=@input;
  SELECT (SELECT N'read-flight-plan' executionTarget,N'sidefx:capabilities' executionNamespace,N'read-flight-plan' executionScenario,N'json' inputType,
   JSON_QUERY((SELECT JSON_VALUE(@input,'$.principalId') principalId,JSON_VALUE(@input,'$.agentId') agentId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) dispatchRequest
   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;
  RETURN;
 END
 IF @step=N'return'
 BEGIN
  DECLARE @out nvarchar(max)=analysis.fv_session_text(N'toa_rv_out');
  IF @out IS NULL THROW 51000,N'FLIGHT_REVIEW_STATE_MISSING',1;
  SELECT JSON_MODIFY(@out,'$.retention',JSON_QUERY((SELECT N'flight-review:'+JSON_VALUE(@out,'$.promiseId') artifactKind,
   JSON_VALUE(@input,'$.result.disposition') disposition FOR JSON PATH,WITHOUT_ARRAY_WRAPPER))) value;
  RETURN;
 END
 IF @step<>N'review' THROW 51000,N'FLIGHT_REVIEW_STEP_UNKNOWN',1;

 DECLARE @req nvarchar(max)=analysis.fv_session_text(N'toa_rv_req');
 IF @req IS NULL THROW 51000,N'FLIGHT_REVIEW_STATE_MISSING',1;
 DECLARE @promise_id nvarchar(200)=JSON_VALUE(@req,'$.promiseId');
 DECLARE @plan nvarchar(max)=JSON_QUERY(@input,'$.result');
 DECLARE @f TABLE(seq int IDENTITY PRIMARY KEY,code nvarchar(60),subject nvarchar(400),detail nvarchar(max));
 DECLARE @sj nvarchar(max)=(SELECT value FROM OPENJSON(ISNULL(@plan,N'{}')) WHERE [key]='stepsJson' AND type=1);
 DECLARE @sjv nvarchar(max)=CASE WHEN ISJSON(@sj)=1 THEN @sj END;
 -- The flight recorder keeps stepsJson as an array: the estate-flight-plan.v1 header, then the steps.
 IF LEFT(LTRIM(@sjv),1)=N'['
  SET @sjv=(SELECT TOP (1) JSON_MODIFY(h.value,'$.steps',JSON_QUERY(N'['+ISNULL((SELECT STRING_AGG(CONVERT(nvarchar(max),s.value),N',') WITHIN GROUP (ORDER BY CONVERT(int,s.[key]))
    FROM OPENJSON(@sjv) s WHERE s.type=5 AND JSON_VALUE(s.value,'$.contractId') IS NULL),N'')+N']'))
   FROM OPENJSON(@sjv) h WHERE h.type=5 AND JSON_VALUE(h.value,'$.contractId')=N'estate-flight-plan.v1' ORDER BY CONVERT(int,h.[key]));
 -- The promise defaults to the one the plan's own header names.
 SET @promise_id=COALESCE(NULLIF(@promise_id,N''),JSON_VALUE(@sjv,'$.promiseId'));
 DECLARE @plan_digest nvarchar(80)=JSON_VALUE(@plan,'$.planDigest'),@plan_rev int=TRY_CONVERT(int,JSON_VALUE(@plan,'$.planRevision'));
 DECLARE @promise nvarchar(max)=(SELECT TOP (1) body FROM (SELECT a.content_artifact_pk,a.registered_date,N'sha256:'+LOWER(CONVERT(varchar(64),a.content_digest,2)) content_digest,CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest WHERE a.artifact_kind=N'flight-promise:'+ISNULL(@promise_id,N'(none)') COLLATE Latin1_General_100_BIN2) f
  WHERE ISJSON(body)=1 ORDER BY registered_date DESC,content_artifact_pk DESC);
 IF @sj IS NULL
  INSERT @f(code,subject,detail) VALUES(N'PLAN_NOT_FOUND',ISNULL(JSON_VALUE(@req,'$.agentId'),N'(agent)'),N'read-flight-plan returned no plan');
 ELSE IF @sjv IS NULL OR ISNULL(JSON_VALUE(@sjv,'$.contractId'),N'')<>N'estate-flight-plan.v1'
  INSERT @f(code,subject,detail) VALUES(N'PLAN_FORMAT_INVALID',N'plan',N'stepsJson is not an estate-flight-plan.v1 document');
 IF @promise IS NULL INSERT @f(code,subject,detail) VALUES(N'PROMISE_NOT_FOUND',ISNULL(@promise_id,N'(none)'),N'no flight-promise artifact for this promise');
 DECLARE @flight_type nvarchar(40)=JSON_VALUE(@sjv,'$.flightType');
 -- The flight foundation (sfx-website contracts/flight/foundation): a plan whose header pins the foundation is reviewed
 -- by it. Its Frontier steps are reviewed by their pinned action, no step names a forbidden transition, and the pin is a
 -- declared release (content artifact flight-foundation-release:<id>:v<version>). Plans without the pin are reviewed as before.
 DECLARE @fd nvarchar(max)=JSON_QUERY(@sjv,'$.foundation');
 DECLARE @pinned bit=CASE WHEN JSON_VALUE(@fd,'$.id')=N'sidefx-flight-foundation' THEN 1 ELSE 0 END;
 IF NOT EXISTS(SELECT 1 FROM @f WHERE code IN (N'PLAN_NOT_FOUND',N'PLAN_FORMAT_INVALID'))
 BEGIN
  IF ISNULL(JSON_VALUE(@sjv,'$.promiseId'),N'')<>ISNULL(@promise_id,N'')
   INSERT @f(code,subject,detail) VALUES(N'PLAN_PROMISE_MISMATCH',N'plan',N'the plan names promise '+ISNULL(JSON_VALUE(@sjv,'$.promiseId'),N'(none)'));
  IF @flight_type IS NULL OR @flight_type NOT IN (N'execution',N'discovery')
   INSERT @f(code,subject,detail) VALUES(N'FLIGHT_TYPE_UNDECLARED',N'plan',N'flightType is execution or discovery');
  IF @flight_type=N'execution'
   INSERT @f(code,subject,detail) SELECT N'EXECUTION_UNKNOWNS_UNRESOLVED',N'plan',N'declared unknown: '+CONVERT(nvarchar(max),u.value) FROM OPENJSON(@sjv,'$.unknowns') u;
  DECLARE @steps TABLE(ordinal int PRIMARY KEY,step_id nvarchar(200),capability_id nvarchar(400),input nvarchar(max),input_type int,obligations nvarchar(max),expect nvarchar(max),executor nvarchar(40));
  INSERT @steps(ordinal,step_id,capability_id,input,input_type,obligations,expect,executor)
  SELECT CONVERT(int,s.[key]),JSON_VALUE(s.value,'$.stepId'),JSON_VALUE(s.value,'$.capabilityId'),i.value,i.type,JSON_QUERY(s.value,'$.obligationIds'),JSON_QUERY(s.value,'$.expect'),JSON_VALUE(s.value,'$.executor')
  FROM OPENJSON(@sjv,'$.steps') s OUTER APPLY (SELECT j.value,j.type FROM OPENJSON(s.value) j WHERE j.[key]='input') i;
  -- Product flow: a bind sets an input member from an earlier step's result.
  DECLARE @binds TABLE(ordinal int,target nvarchar(400) COLLATE Latin1_General_100_BIN2,from_step nvarchar(200) COLLATE Latin1_General_100_BIN2,path nvarchar(4000));
  INSERT @binds SELECT CONVERT(int,s.[key]),JSON_VALUE(b.value,'$.target'),JSON_VALUE(b.value,'$.fromStep'),JSON_VALUE(b.value,'$.path')
  FROM OPENJSON(@sjv,'$.steps') s CROSS APPLY OPENJSON(ISNULL(JSON_QUERY(s.value,'$.bind'),N'[]')) b;
  INSERT @f(code,subject,detail)
  SELECT N'STEP_BINDING_INVALID',ISNULL(s.step_id,N'(step)'),N'bind needs a target, a path starting $ and an earlier step: '+ISNULL(b.target,N'(target)')+N' from '+ISNULL(b.from_step,N'(step)')
  FROM @binds b JOIN @steps s ON s.ordinal=b.ordinal
  WHERE b.target IS NULL OR LEFT(ISNULL(b.path,N''),1)<>N'$'
     OR NOT EXISTS(SELECT 1 FROM @steps e WHERE e.step_id=b.from_step COLLATE Latin1_General_100_BIN2 AND e.ordinal<b.ordinal);
  IF NOT EXISTS(SELECT 1 FROM @steps) INSERT @f(code,subject,detail) VALUES(N'PLAN_STEPS_MISSING',N'plan',N'the plan declares no steps');
  INSERT @f(code,subject,detail)
  SELECT N'STEP_CAPABILITY_UNKNOWN',ISNULL(s.step_id,N'(step)'),ISNULL(s.capability_id,N'(none)') FROM @steps s
  WHERE NOT (@pinned=1 AND ISNULL(s.executor,N'')=N'frontier') AND NOT EXISTS(SELECT 1 FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk
   JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
   WHERE ec.estate_model_pk=@estate_model_pk AND n.namespace_id=N'sidefx:capabilities' COLLATE Latin1_General_100_BIN2
     AND c.capability_id=s.capability_id COLLATE Latin1_General_100_BIN2);
  -- Typed flights keep selected capability, contract and implementation identities.
  DECLARE @pi int=(SELECT MIN(CONVERT(int,[key])) FROM OPENJSON(@sjv,'$.steps')),@pstep nvarchar(max),@pfind nvarchar(max);
  WHILE @pi IS NOT NULL
  BEGIN
   SELECT @pstep=value FROM OPENJSON(@sjv,'$.steps') WHERE CONVERT(int,[key])=@pi;
   SET @pfind=NULL;
   IF NOT (@pinned=1 AND ISNULL(JSON_VALUE(@pstep,'$.executor'),N'')=N'frontier')
    EXEC analysis.flight_step_pin_findings @step=@pstep,@estate_model_pk=@estate_model_pk,@findings=@pfind OUTPUT;
   INSERT @f(code,subject,detail) SELECT JSON_VALUE(value,'$.code'),JSON_VALUE(@pstep,'$.stepId'),JSON_VALUE(value,'$.detail') FROM OPENJSON(@pfind);
   IF JSON_VALUE(@pstep,'$.bindingMode')=N'typed-json-v1'
   BEGIN
    INSERT @f(code,subject,detail) SELECT N'STEP_BINDING_TYPE_UNDECLARED',JSON_VALUE(@pstep,'$.stepId'),N'every typed binding declares its JSON valueType'
    FROM OPENJSON(ISNULL(JSON_QUERY(@pstep,'$.bind'),N'[]')) b
    WHERE ISNULL(JSON_VALUE(b.value,'$.valueType'),N'') NOT IN (N'null',N'string',N'number',N'boolean',N'array',N'object')
      OR (JSON_VALUE(b.value,'$.encoding') IS NOT NULL AND JSON_VALUE(b.value,'$.encoding') NOT IN (N'json',N'json-text'));
    IF JSON_QUERY(@pstep,'$.expect') IS NOT NULL AND ISNULL(JSON_VALUE(@pstep,'$.expect.comparison'),N'')<>N'typed-json-v1'
     INSERT @f(code,subject,detail) VALUES(N'STEP_EXPECTATION_TYPE_UNDECLARED',JSON_VALUE(@pstep,'$.stepId'),N'typed steps use typed-json-v1 expectations');
   END
   SET @pi=(SELECT MIN(CONVERT(int,[key])) FROM OPENJSON(@sjv,'$.steps') WHERE CONVERT(int,[key])>@pi);
  END
  -- An operator that a step capability uses and that no declared mechanic binds cannot execute: its graph
  -- refuses at compile time, before the step can return a result. Report it here, before clearance.
  DECLARE @ops TABLE(operator nvarchar(200),use_count int,bound bit,mechanic_id nvarchar(400),definitions nvarchar(max));
  DECLARE @oi int=(SELECT MIN(ordinal) FROM @steps),@ocap nvarchar(400),@ostep nvarchar(200);
  WHILE @oi IS NOT NULL
  BEGIN
   SELECT @ocap=capability_id,@ostep=step_id FROM @steps WHERE ordinal=@oi;
   DELETE @ops;
   IF @ocap IS NOT NULL INSERT @ops EXEC analysis.read_capability_operator_bindings @capability_id=@ocap,@estate_model_pk=@estate_model_pk;
   INSERT @f(code,subject,detail)
   SELECT N'STEP_OPERATOR_UNBOUND',ISNULL(@ostep,N'(step)'),@ocap+N' uses operator '+o.operator+N', which no declared mechanic binds' FROM @ops o WHERE o.bound=0;
   SET @oi=(SELECT MIN(ordinal) FROM @steps WHERE ordinal>@oi);
  END
  INSERT @f(code,subject,detail)
  SELECT CASE WHEN @flight_type=N'execution' THEN N'EXECUTION_UNKNOWNS_UNRESOLVED' ELSE N'STEP_INPUT_NOT_EXECUTABLE' END,ISNULL(s.step_id,N'(step)'),
   N'input is not a JSON object: '+ISNULL(s.input,N'(none)') FROM @steps s WHERE ISNULL(s.input_type,0)<>5;
  -- Top-level admission against the step capability's root input contract.
  DECLARE @schemas TABLE(ordinal int PRIMARY KEY,schema_body nvarchar(max));
  INSERT @schemas(ordinal,schema_body)
  SELECT s.ordinal,MAX(sh.body) FROM @steps s
  JOIN model.capability c ON c.capability_id=s.capability_id COLLATE Latin1_General_100_BIN2
  JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk AND n.namespace_id=N'sidefx:capabilities' COLLATE Latin1_General_100_BIN2
  JOIN model.estate_capability ec ON ec.capability_pk=c.capability_pk AND ec.estate_model_pk=@estate_model_pk
  JOIN model.capability_root_scenario r ON r.capability_version_pk=ec.capability_version_pk
  JOIN model.capability_scenario cs ON cs.capability_version_pk=r.capability_version_pk AND cs.scenario_pk=r.scenario_pk
  JOIN model.scenario_input si ON si.scenario_version_pk=cs.scenario_version_pk
  JOIN model.contract_version cv ON cv.contract_version_pk=si.input_contract_version_pk
  JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=cv.semantic_object_definition_pk
  JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
  CROSS APPLY (SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body) def
  JOIN source.content_object sco ON sco.content_digest=TRY_CONVERT(binary(32),JSON_VALUE(def.body,'$.semantics.schema_digest'),2)
  CROSS APPLY (SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),sco.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body) sh
  WHERE s.input_type=5 AND ISJSON(sh.body)=1
  GROUP BY s.ordinal HAVING COUNT(DISTINCT cv.contract_version_pk)=1;
  INSERT @f(code,subject,detail)
  SELECT N'STEP_INPUT_CONTRACT_MISMATCH',ISNULL(s.step_id,N'(step)'),N'missing required member '+CONVERT(nvarchar(400),r.value)
  FROM @steps s JOIN @schemas sc ON sc.ordinal=s.ordinal CROSS APPLY OPENJSON(sc.schema_body,'$.required') r
  WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(s.input) m WHERE m.[key]=CONVERT(nvarchar(400),r.value) COLLATE Latin1_General_100_BIN2)
    AND NOT EXISTS(SELECT 1 FROM @binds b WHERE b.ordinal=s.ordinal AND b.target=CONVERT(nvarchar(400),r.value) COLLATE Latin1_General_100_BIN2);
  INSERT @f(code,subject,detail)
  SELECT N'STEP_INPUT_CONTRACT_MISMATCH',ISNULL(s.step_id,N'(step)'),N'member not declared by the input contract: '+m.[key]
  FROM @steps s JOIN @schemas sc ON sc.ordinal=s.ordinal CROSS APPLY OPENJSON(s.input) m
  WHERE JSON_VALUE(sc.schema_body,'$.additionalProperties')=N'false'
    AND NOT EXISTS(SELECT 1 FROM OPENJSON(sc.schema_body,'$.properties') p WHERE p.[key]=m.[key] COLLATE Latin1_General_100_BIN2);
  -- Promise coverage: every obligation needs a step that declares it with an executable expectation.
  DECLARE @obl TABLE(obligation_id nvarchar(200) COLLATE Latin1_General_100_BIN2 PRIMARY KEY);
  INSERT @obl(obligation_id) SELECT DISTINCT JSON_VALUE(o.value,'$.obligationId') FROM OPENJSON(ISNULL(@promise,N'{}'),'$.obligations') o
  WHERE JSON_VALUE(o.value,'$.obligationId') IS NOT NULL;
  DECLARE @cover TABLE(ordinal int,obligation_id nvarchar(200) COLLATE Latin1_General_100_BIN2);
  INSERT @cover(ordinal,obligation_id) SELECT s.ordinal,CONVERT(nvarchar(200),o.value) FROM @steps s CROSS APPLY OPENJSON(ISNULL(s.obligations,N'[]')) o;
  INSERT @f(code,subject,detail)
  SELECT N'STEP_OBLIGATION_UNKNOWN',ISNULL(s.step_id,N'(step)'),c.obligation_id FROM @cover c JOIN @steps s ON s.ordinal=c.ordinal
  WHERE @promise IS NOT NULL AND NOT EXISTS(SELECT 1 FROM @obl o WHERE o.obligation_id=c.obligation_id);
  INSERT @f(code,subject,detail)
  SELECT N'STEP_EXPECTATION_INVALID',ISNULL(s.step_id,N'(step)'),N'expect needs a path starting $ and an equals value' FROM @steps s
  WHERE s.expect IS NOT NULL AND (LEFT(ISNULL(JSON_VALUE(s.expect,'$.path'),N''),1)<>N'$' OR NOT EXISTS(SELECT 1 FROM OPENJSON(s.expect) WHERE [key]='equals'));
  -- recover {capabilityId, input, expect?}: the step the runner sends, extended with the evidence of a failed
  -- attempt, before it retries the step.
  INSERT @f(code,subject,detail)
  SELECT N'STEP_RECOVERY_INVALID',ISNULL(JSON_VALUE(s.value,'$.stepId'),N'(step)'),
   N'recover needs a capabilityId and an input object, and an expect path starting $ when it declares an expect'
  FROM OPENJSON(@sjv,'$.steps') s
  WHERE JSON_QUERY(s.value,'$.recover') IS NOT NULL
    AND (JSON_VALUE(s.value,'$.recover.capabilityId') IS NULL OR JSON_QUERY(s.value,'$.recover.input') IS NULL
     OR (JSON_QUERY(s.value,'$.recover.expect') IS NOT NULL AND LEFT(ISNULL(JSON_VALUE(s.value,'$.recover.expect.path'),N''),1)<>N'$'));
  IF @pinned=1
  BEGIN
   DECLARE @release nvarchar(max)=(SELECT TOP (1) CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
    FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest
    WHERE a.artifact_kind=N'flight-foundation-release:'+ISNULL(JSON_VALUE(@fd,'$.id'),N'')+N':v'+ISNULL(JSON_VALUE(@fd,'$.version'),N'') COLLATE Latin1_General_100_BIN2
    ORDER BY a.registered_date DESC,a.content_artifact_pk DESC);
   IF @release IS NULL OR ISJSON(@release)<>1 OR ISNULL(JSON_VALUE(@release,'$.foundation.digest'),N'')<>ISNULL(JSON_VALUE(@fd,'$.digest'),N'-')
    INSERT @f(code,subject,detail) VALUES(N'FOUNDATION_UNDECLARED',N'plan',N'the plan pins '+ISNULL(JSON_VALUE(@fd,'$.id'),N'(id)')+N' v'+ISNULL(JSON_VALUE(@fd,'$.version'),N'?')+N' '+ISNULL(JSON_VALUE(@fd,'$.digest'),N'(digest)')+N', which is not a declared release');
   INSERT @f(code,subject,detail)
   SELECT N'ROUTE_NOT_PERMITTED',ISNULL(JSON_VALUE(s.value,'$.stepId'),N'(step)'),N'the foundation forbids '+r.k
   FROM OPENJSON(@sjv,'$.steps') s CROSS APPLY (VALUES (N'recover'),(N'retry'),(N'fallback'),(N'waitWhen'),(N'alternate'),(N'skip')) r(k)
   WHERE EXISTS(SELECT 1 FROM OPENJSON(s.value) m WHERE m.[key]=r.k COLLATE Latin1_General_100_BIN2)
      OR EXISTS(SELECT 1 FROM OPENJSON(ISNULL(JSON_QUERY(s.value,'$.expect'),N'{}')) m WHERE m.[key]=r.k COLLATE Latin1_General_100_BIN2);
   INSERT @f(code,subject,detail)
   SELECT N'STEP_ACTION_UNPINNED',ISNULL(s.step_id,N'(step)'),N'a Frontier step pins its script, script digest, working directory, and input and output contracts'
   FROM @steps s CROSS APPLY (SELECT JSON_QUERY(x.value,'$.action') action FROM OPENJSON(@sjv,'$.steps') x WHERE CONVERT(int,x.[key])=s.ordinal) a
   WHERE ISNULL(s.executor,N'')=N'frontier'
     AND (NULLIF(JSON_VALUE(a.action,'$.script'),N'') IS NULL OR NULLIF(JSON_VALUE(a.action,'$.cwd'),N'') IS NULL
      OR ISNULL(JSON_VALUE(a.action,'$.scriptDigest'),N'') NOT LIKE N'sha256:%' OR LEN(JSON_VALUE(a.action,'$.scriptDigest'))<>71
      OR JSON_VALUE(a.action,'$.input.digest') IS NULL OR JSON_VALUE(a.action,'$.output.digest') IS NULL);
  END
  INSERT @f(code,subject,detail)
  SELECT N'PROMISE_OBLIGATION_UNCOVERED',o.obligation_id,N'no step declares this obligation' FROM @obl o
  WHERE NOT EXISTS(SELECT 1 FROM @cover c WHERE c.obligation_id=o.obligation_id);
  INSERT @f(code,subject,detail)
  SELECT N'COMPLETION_EVIDENCE_MISSING',o.obligation_id,N'no step declaring this obligation has an expectation that establishes it' FROM @obl o
  WHERE EXISTS(SELECT 1 FROM @cover c WHERE c.obligation_id=o.obligation_id)
    AND NOT EXISTS(SELECT 1 FROM @cover c JOIN @steps s ON s.ordinal=c.ordinal WHERE c.obligation_id=o.obligation_id
      AND LEFT(ISNULL(JSON_VALUE(s.expect,'$.path'),N''),1)=N'$' AND EXISTS(SELECT 1 FROM OPENJSON(s.expect) WHERE [key]='equals'));
 END
 DECLARE @verdict nvarchar(20)=CASE WHEN EXISTS(SELECT 1 FROM @f) THEN N'NOT_CONFORMANT' ELSE N'CONFORMANT' END;
 DECLARE @review nvarchar(max)=(SELECT N'flight-review.v1' contractId,@promise_id promiseId,JSON_VALUE(@req,'$.principalId') principalId,
  JSON_VALUE(@req,'$.agentId') agentId,@plan_rev planRevision,@plan_digest planDigest,@flight_type flightType,JSON_VALUE(@sjv,'$.workClass') workClass,
  @verdict verdict,(SELECT COUNT(*) FROM @f) findingCount,
  JSON_QUERY(ISNULL((SELECT code,subject,detail FROM @f ORDER BY seq FOR JSON PATH),N'[]')) findings,
  CONVERT(nvarchar(33),SYSUTCDATETIME(),126) reviewedAt FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 EXEC analysis.put_session_text @key=N'toa_rv_out',@value=@review;
 SELECT (SELECT N'apply-declared-change' executionTarget,N'sidefx:capabilities' executionNamespace,N'apply-declared-change' executionScenario,N'json' inputType,
  JSON_QUERY((SELECT N'declared-change.v1' contractId,N'content-artifact-change' changeKind,
   JSON_QUERY((SELECT N'content-artifact-change.v1' contractId,N'flight-review:'+ISNULL(@promise_id,N'(none)') artifactKind,@review [text],
    N'read-harness-authoring-state' verificationCapabilityId,
    JSON_QUERY(N'{"input":{"changeKind":"content-artifact-change","includeDefinitions":true},"expected":{"disposition":"terminated"}}') preflight,
    JSON_QUERY(N'{"resolvedDisposition":"terminated"}') route FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) dispatchRequest
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;
END;

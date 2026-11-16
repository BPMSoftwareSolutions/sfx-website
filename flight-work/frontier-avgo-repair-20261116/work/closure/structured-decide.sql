IF JSON_VALUE(@input,'$.context.verificationKind')=N'STRUCTURED_ACCEPTANCE'
BEGIN
 DECLARE @aDecisionContext nvarchar(max)=JSON_QUERY(@input,'$.context'),@aDecisionPolicy nvarchar(max)=N'__POLICY_JSON__';
 DECLARE @aMinimum float=TRY_CONVERT(float,JSON_VALUE(@aDecisionPolicy,'$.minimumConfidence'));
 DECLARE @aDecisionChecks bit=IIF(JSON_VALUE(@aDecisionContext,'$.evidenceStatus')=N'PROVED'
  AND EXISTS(SELECT 1 FROM OPENJSON(@aDecisionContext,'$.checks'))
  AND NOT EXISTS(SELECT 1 FROM OPENJSON(@aDecisionContext,'$.checks') WHERE ISNULL(JSON_VALUE(value,'$.passed'),N'false')<>N'true')
  AND analysis.objective_loop_canonical_json_v1(JSON_QUERY(@aDecisionContext,'$.reviewPolicy'),0)=analysis.objective_loop_canonical_json_v1(@aDecisionPolicy,0),1,0);
 DECLARE @aExpectedAnswers TABLE(questionId nvarchar(100) PRIMARY KEY);
 INSERT @aExpectedAnswers SELECT JSON_VALUE(value,'$.questionId') FROM OPENJSON(@aDecisionContext,'$.requirements');
 DECLARE @aAnswers TABLE(questionId nvarchar(100),typed bit,established bit,answer nvarchar(max));
 INSERT @aAnswers SELECT a.[key],IIF(JSON_VALUE(a.value,'$.type')=N'choice'
  AND EXISTS(SELECT 1 FROM OPENJSON(a.value) WHERE [key]=N'choice' AND type=1 AND value IN(N'ESTABLISHED',N'NOT_ESTABLISHED',N'UNSUPPORTED'))
  AND EXISTS(SELECT 1 FROM OPENJSON(a.value) WHERE [key]=N'confidence' AND type=2 AND TRY_CONVERT(float,value) BETWEEN 0 AND 1)
  AND (SELECT COUNT(*) FROM OPENJSON(a.value,'$.probabilities'))=(SELECT COUNT(*) FROM OPENJSON(@aDecisionPolicy,'$.choices'))
  AND (SELECT COUNT(DISTINCT [key]) FROM OPENJSON(a.value,'$.probabilities'))=(SELECT COUNT(*) FROM OPENJSON(@aDecisionPolicy,'$.choices'))
  AND NOT EXISTS(SELECT 1 FROM OPENJSON(a.value,'$.probabilities') p WHERE p.type<>2 OR TRY_CONVERT(float,p.value) NOT BETWEEN 0 AND 1
   OR NOT EXISTS(SELECT 1 FROM OPENJSON(@aDecisionPolicy,'$.choices') c WHERE c.[key]=p.[key] COLLATE Latin1_General_100_BIN2)),1,0),
  IIF(JSON_VALUE(a.value,'$.choice')=N'ESTABLISHED' AND TRY_CONVERT(float,JSON_VALUE(a.value,'$.confidence')) BETWEEN @aMinimum AND 1
   AND TRY_CONVERT(float,JSON_VALUE(a.value,'$.probabilities.ESTABLISHED')) BETWEEN @aMinimum AND 1,1,0),a.value
 FROM OPENJSON(@input,'$.answers') a;
 DECLARE @aExactAnswers bit=IIF(EXISTS(SELECT 1 FROM @aExpectedAnswers)
  AND (SELECT COUNT(*) FROM @aAnswers)=(SELECT COUNT(*) FROM @aExpectedAnswers)
  AND NOT EXISTS(SELECT questionId FROM @aExpectedAnswers EXCEPT SELECT questionId FROM @aAnswers)
  AND NOT EXISTS(SELECT questionId FROM @aAnswers EXCEPT SELECT questionId FROM @aExpectedAnswers)
  AND NOT EXISTS(SELECT questionId FROM @aAnswers GROUP BY questionId HAVING COUNT(*)<>1),1,0);
 DECLARE @aDecisionStatus nvarchar(20)=IIF(@aDecisionChecks=1 AND JSON_VALUE(@input,'$.status')=N'ANSWERED' AND @aExactAnswers=1
  AND NOT EXISTS(SELECT 1 FROM @aAnswers WHERE typed=0 OR established=0),N'FULFILLED',N'UNVERIFIED');
 DECLARE @aDecisionReason nvarchar(80)=CASE WHEN @aDecisionChecks=0 THEN N'RETAINED_EVIDENCE_UNPROVED'
  WHEN ISNULL(JSON_VALUE(@input,'$.status'),N'')<>N'ANSWERED' THEN N'INFERENCE_UNAVAILABLE'
  WHEN @aExactAnswers=0 OR EXISTS(SELECT 1 FROM @aAnswers WHERE typed=0) THEN N'EXACT_REQUIRED_ASSESSMENTS_MISSING'
  WHEN @aDecisionStatus<>N'FULFILLED' THEN N'REQUIRED_PREDICATE_NOT_ESTABLISHED' ELSE N'ALL_ADMITTED_REQUIREMENTS_ESTABLISHED' END;
 SET @aDecisionContext=JSON_MODIFY(@aDecisionContext,'$.contractId',N'objective-verification.v1');
 SET @aDecisionContext=JSON_MODIFY(@aDecisionContext,'$.status',@aDecisionStatus);
 SET @aDecisionContext=JSON_MODIFY(@aDecisionContext,'$.reason',@aDecisionReason);
 SET @aDecisionContext=JSON_MODIFY(@aDecisionContext,'$.inference',JSON_QUERY((SELECT JSON_VALUE(@input,'$.status') status,JSON_VALUE(@input,'$.model') model,
  JSON_QUERY(@input,'$.answers') answers,JSON_QUERY(@input,'$.usage') usage FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
 SELECT @aDecisionContext value;
 RETURN;
END;

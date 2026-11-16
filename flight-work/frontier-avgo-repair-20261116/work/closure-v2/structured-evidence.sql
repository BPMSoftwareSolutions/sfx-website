-- This branch extends the existing verification owner. Its output goes through
-- the same TypeSafe System One inference and deterministic decision ports.
IF JSON_VALUE(@input,'$.expectedObjectiveRevision') IS NOT NULL
BEGIN
 DECLARE @aPolicy nvarchar(max)=N'__POLICY_JSON__';
 DECLARE @aConversation nvarchar(64)=JSON_VALUE(@input,'$.conversationId'),
  @aTurn int=TRY_CONVERT(int,JSON_VALUE(@input,'$.publicationTurn')),
  @aRevision nvarchar(71)=JSON_VALUE(@input,'$.expectedObjectiveRevision'),
  @aExpectedReceipt nvarchar(71)=JSON_VALUE(@input,'$.expectedPublicationReceiptDigest'),
  @aRow nvarchar(max),@aRowDigest nvarchar(71),@aObjective nvarchar(max),@aBody nvarchar(max),@aWhy nvarchar(200),
  @aSuppliedObjective nvarchar(max)=(SELECT value FROM OPENJSON(@input) WHERE [key]=N'objective' AND type=1);
 SELECT TOP(1) @aRow=x.j,@aRowDigest=N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2))
 FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
 CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
 WHERE a.artifact_kind=N'objective-pursuit:'+@aConversation+N'#'+CONVERT(nvarchar(12),@aTurn)
  AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest ORDER BY a.content_artifact_pk DESC;
 SET @aObjective=(SELECT value FROM OPENJSON(ISNULL(@aRow,N'{}')) WHERE [key]=N'objective');
 SET @aBody=JSON_QUERY(@aRow,'$.control.objectiveState.contract.body');
 DECLARE @aObjectiveHash nvarchar(71)=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@aObjective)),2));
 DECLARE @aChecks TABLE(code nvarchar(100) PRIMARY KEY,passed bit NOT NULL);
 INSERT @aChecks VALUES(N'RETAINED_RESULT_IDENTITY',IIF(@aRowDigest=@aExpectedReceipt
  AND JSON_VALUE(@aRow,'$.turn')=CONVERT(nvarchar(12),@aTurn) AND JSON_VALUE(@aRow,'$.action')=N'CALL'
  AND JSON_VALUE(@aRow,'$.blocked') IS NULL AND JSON_VALUE(@aRow,'$.disposition')=N'terminated',1,0));
 INSERT @aChecks VALUES(N'ADMITTED_OBJECTIVE_IDENTITY',IIF(@aBody IS NOT NULL
  AND JSON_VALUE(@aRow,'$.control.objectiveState.stage')=N'ACTIVE'
  AND JSON_VALUE(@aBody,'$.requestId')=@aConversation COLLATE Latin1_General_100_BIN2
  AND JSON_VALUE(@aBody,'$.originalObjectiveDigest')=@aObjectiveHash COLLATE Latin1_General_100_BIN2
  AND JSON_VALUE(@aRow,'$.control.objectiveState.contract.revisionDigest')=@aRevision COLLATE Latin1_General_100_BIN2
  AND @aRevision=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),analysis.objective_loop_canonical_json_v1(@aBody,0))),2))
  AND (@aSuppliedObjective IS NULL OR CONVERT(varbinary(max),@aSuppliedObjective)=CONVERT(varbinary(max),@aObjective)),1,0));
 INSERT @aChecks VALUES(N'EXPECTED_ARTIFACT_IDENTITY',IIF(JSON_VALUE(@input,'$.expectedArtifactDigest') IS NULL
  OR JSON_VALUE(@input,'$.expectedArtifactDigest')=JSON_VALUE(@aRow,'$.result.contentDigest') COLLATE Latin1_General_100_BIN2,1,0));
 DECLARE @aMeaning nvarchar(max)=JSON_QUERY(@aBody,'$.meaning');
 IF @aMeaning IS NOT NULL AND @aObjective IS NOT NULL
  EXEC analysis.objective_contract_validate_v1 @candidate=@aMeaning,@objective=@aObjective,@reason=@aWhy OUTPUT;
 ELSE SET @aWhy=N'RETAINED_OBJECTIVE_MISSING';
 INSERT @aChecks VALUES(N'ADMITTED_OBJECTIVE_SHAPE',IIF(@aMeaning IS NOT NULL AND @aWhy IS NULL,1,0));
 DECLARE @aRequirements TABLE(questionId nvarchar(100) PRIMARY KEY,kind nvarchar(30),obligationId nvarchar(100),acceptanceId nvarchar(100),predicate nvarchar(max));
 INSERT @aRequirements VALUES(N'scope',N'original_scope',NULL,NULL,@aObjective);
 INSERT @aRequirements SELECT N'acceptance_'+o.[key]+N'_'+p.[key],N'acceptance',JSON_VALUE(o.value,'$.id'),JSON_VALUE(p.value,'$.id'),JSON_VALUE(p.value,'$.predicate')
  FROM OPENJSON(@aMeaning,'$.obligations') o CROSS APPLY OPENJSON(o.value,'$.acceptance') p;
 INSERT @aRequirements SELECT N'constraint_'+c.[key],N'constraint',NULL,JSON_VALUE(c.value,'$.id'),JSON_VALUE(c.value,'$.statement') FROM OPENJSON(@aMeaning,'$.constraints') c;
 INSERT @aChecks VALUES(N'REQUIRED_PREDICATES_PRESENT',IIF(EXISTS(SELECT 1 FROM @aRequirements WHERE kind=N'acceptance')
  AND NOT EXISTS(SELECT 1 FROM @aRequirements WHERE NULLIF(TRIM(predicate),N'') IS NULL),1,0));
 -- Require every retained turn through the evidence frontier. Never silently
 -- substitute an older valid record for a newer corrupt/missing record.
 DECLARE @aRetained TABLE(turnNumber int PRIMARY KEY,rowJson nvarchar(max),receiptDigest nvarchar(71),valid bit NOT NULL);
 INSERT @aRetained SELECT k.turnNumber,x.j,N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2)),
  IIF(c.content_digest IS NOT NULL AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest AND ISJSON(x.j)=1
   AND TRY_CONVERT(int,JSON_VALUE(CASE WHEN ISJSON(x.j)=1 THEN x.j END,'$.turn'))=k.turnNumber,1,0)
 FROM (SELECT a.artifact_kind,a.content_digest,ROW_NUMBER() OVER(PARTITION BY a.artifact_kind ORDER BY a.content_artifact_pk DESC) rn
  FROM model.content_artifact a WHERE a.artifact_kind LIKE N'objective-pursuit:'+@aConversation+N'#%') a
 CROSS APPLY(SELECT TRY_CONVERT(int,SUBSTRING(a.artifact_kind,LEN(N'objective-pursuit:'+@aConversation+N'#')+1,20))) k(turnNumber)
 LEFT JOIN source.content_object c ON c.content_digest=a.content_digest
 CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
 WHERE a.rn=1 AND k.turnNumber BETWEEN 1 AND @aTurn;
 INSERT @aChecks VALUES(N'COMPLETE_RETAINED_TURN_FRONTIER',IIF((SELECT COUNT(*) FROM @aRetained)=@aTurn AND NOT EXISTS(SELECT 1 FROM @aRetained WHERE valid=0),1,0));
 -- Read actual retained turn bytes, never a model's summary of previous calls.
 DECLARE @aRows TABLE(turnNumber int PRIMARY KEY,receiptDigest nvarchar(71),rowJson nvarchar(max));
 INSERT @aRows SELECT t.turnNumber,t.receiptDigest,t.rowJson FROM @aRetained t
 WHERE t.valid=1 AND JSON_VALUE(CASE WHEN t.valid=1 THEN t.rowJson END,'$.action')=N'CALL'
  AND JSON_VALUE(CASE WHEN t.valid=1 THEN t.rowJson END,'$.control.objectiveState.contract.revisionDigest')=@aRevision COLLATE Latin1_General_100_BIN2
  AND JSON_VALUE(CASE WHEN t.valid=1 THEN t.rowJson END,'$.control.objectiveState.contract.body.requestId')=@aConversation COLLATE Latin1_General_100_BIN2;
 DECLARE @aEvidence TABLE(turnNumber int PRIMARY KEY,receiptDigest nvarchar(71),resultJson nvarchar(max),candidate nvarchar(max),outcomeReceipt nvarchar(max));
 DECLARE @aReceiptRow nvarchar(max),@aReceiptDigest nvarchar(71),@aReceiptTurn int,@aCandidate nvarchar(max),@aBinding nvarchar(max),@aResult nvarchar(max),@aOutcome nvarchar(max),@aOutcomeWhy nvarchar(200),@aDisposition nvarchar(40);
 DECLARE a_evidence CURSOR LOCAL FAST_FORWARD FOR SELECT turnNumber,receiptDigest,rowJson FROM @aRows ORDER BY turnNumber;
 OPEN a_evidence; FETCH NEXT FROM a_evidence INTO @aReceiptTurn,@aReceiptDigest,@aReceiptRow;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SELECT @aCandidate=JSON_QUERY(@aReceiptRow,'$.control.selected'),@aBinding=NULL,@aOutcome=NULL,@aOutcomeWhy=NULL,
   @aResult=JSON_QUERY(@aReceiptRow,'$.result'),@aDisposition=JSON_VALUE(@aReceiptRow,'$.disposition');
  -- Re-bind the exact retained capability version against its declaration. A
  -- successful status word in the result or an asserted receipt is insufficient.
  EXEC analysis.objective_outcome_contract_v1 @phase=N'bind',@candidate=@aCandidate,@binding=@aBinding OUTPUT,@reason=@aOutcomeWhy OUTPUT;
  IF @aOutcomeWhy IS NULL EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@aCandidate,@binding=@aBinding OUTPUT,
   @result=@aResult,@disposition=@aDisposition,@receipt=@aOutcome OUTPUT,@reason=@aOutcomeWhy OUTPUT;
  IF @aOutcomeWhy IS NULL AND JSON_VALUE(@aOutcome,'$.classification')=N'success' AND JSON_VALUE(@aReceiptRow,'$.blocked') IS NULL
   INSERT @aEvidence VALUES(@aReceiptTurn,@aReceiptDigest,@aResult,@aCandidate,@aOutcome);
  FETCH NEXT FROM a_evidence INTO @aReceiptTurn,@aReceiptDigest,@aReceiptRow;
 END;
 CLOSE a_evidence; DEALLOCATE a_evidence;
 INSERT @aChecks VALUES(N'BOUND_SUCCESSFUL_OUTPUTS',IIF(EXISTS(SELECT 1 FROM @aEvidence WHERE turnNumber=@aTurn AND receiptDigest=@aExpectedReceipt),1,0));
 -- An existing publication profile remains a required deterministic proof,
 -- matched by declared contract before its source pins are checked. Failure
 -- cannot escape into the generic semantic review route.
 DECLARE @aProfiles nvarchar(max)=N'__LEGACY_PROFILES_JSON__',@aProfileInput nvarchar(max),@aProfileOutput nvarchar(max);
 INSERT @aChecks VALUES(N'SOURCE_PINS_HAVE_DECLARED_PROFILE',IIF((JSON_VALUE(@input,'$.expectedSourceVersion') IS NULL AND JSON_VALUE(@input,'$.expectedSourceDigest') IS NULL)
  OR EXISTS(SELECT 1 FROM OPENJSON(@aProfiles) p WHERE JSON_VALUE(p.value,'$.contract')=JSON_VALUE(@aRow,'$.result.contractId') COLLATE Latin1_General_100_BIN2),1,0));
 DECLARE @aProfileRows TABLE(value nvarchar(max));
 DECLARE @aProfileProofs TABLE(turnNumber int PRIMARY KEY,contextJson nvarchar(max));
 DECLARE a_profiles CURSOR LOCAL FAST_FORWARD FOR SELECT e.turnNumber,e.resultJson FROM @aEvidence e
  WHERE EXISTS(SELECT 1 FROM OPENJSON(@aProfiles) p WHERE JSON_VALUE(p.value,'$.contract')=JSON_VALUE(e.resultJson,'$.contractId') COLLATE Latin1_General_100_BIN2);
 OPEN a_profiles; FETCH NEXT FROM a_profiles INTO @aReceiptTurn,@aResult;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @aProfileInput=(SELECT @aConversation conversationId,@aReceiptTurn publicationTurn,@aObjective objective,
   JSON_VALUE(@aResult,'$.contentDigest') expectedArtifactDigest,
   CASE WHEN @aReceiptTurn=@aTurn THEN JSON_VALUE(@input,'$.expectedSourceVersion') END expectedSourceVersion,
   CASE WHEN @aReceiptTurn=@aTurn THEN JSON_VALUE(@input,'$.expectedSourceDigest') END expectedSourceDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  DELETE FROM @aProfileRows;
  INSERT @aProfileRows EXEC analysis.objective_fulfillment_verification_v1 @phase=N'legacy-evidence',@input=@aProfileInput;
  SET @aProfileOutput=(SELECT TOP(1) value FROM @aProfileRows);
  INSERT @aProfileProofs VALUES(@aReceiptTurn,JSON_QUERY(@aProfileOutput,'$.context'));
  INSERT @aChecks VALUES(N'PUBLICATION_PROFILE_'+CONVERT(nvarchar(12),@aReceiptTurn),IIF(JSON_VALUE(@aProfileOutput,'$.context.evidenceStatus')=N'PROVED'
   AND EXISTS(SELECT 1 FROM OPENJSON(@aProfileOutput,'$.context.checks'))
   AND NOT EXISTS(SELECT 1 FROM OPENJSON(@aProfileOutput,'$.context.checks') WHERE ISNULL(JSON_VALUE(value,'$.passed'),N'false')<>N'true'),1,0));
  FETCH NEXT FROM a_profiles INTO @aReceiptTurn,@aResult;
 END;
 CLOSE a_profiles; DEALLOCATE a_profiles;
 DECLARE @aEvidenceJson nvarchar(max)=(SELECT turnNumber turn,receiptDigest,JSON_VALUE(candidate,'$.capabilityId') capabilityId,
  JSON_QUERY(candidate) declaredCapability,JSON_QUERY(outcomeReceipt) outcomeReceipt,JSON_QUERY(resultJson) actualOutput FROM @aEvidence ORDER BY turnNumber FOR JSON PATH);
 DECLARE @aRequirementsJson nvarchar(max)=(SELECT questionId,kind,obligationId,acceptanceId,predicate FROM @aRequirements ORDER BY questionId FOR JSON PATH);
 DECLARE @aOtherObservations nvarchar(max)=(SELECT r.turnNumber turn,r.receiptDigest,JSON_VALUE(r.rowJson,'$.capability') capabilityId,
  JSON_VALUE(r.rowJson,'$.disposition') disposition,JSON_VALUE(r.rowJson,'$.blocked') blocked,JSON_VALUE(r.rowJson,'$.outcomeReason') outcomeReason,
  JSON_QUERY(r.rowJson,'$.result') actualOutput,(SELECT value FROM OPENJSON(r.rowJson) WHERE [key]=N'result' AND type NOT IN(4,5)) scalarOutput
  FROM @aRows r WHERE NOT EXISTS(SELECT 1 FROM @aEvidence e WHERE e.turnNumber=r.turnNumber) ORDER BY r.turnNumber FOR JSON PATH);
 DECLARE @aState nvarchar(max)=(SELECT N'objective-acceptance-state.v1' contractId,@aObjective request,@aRevision objectiveRevision,
  JSON_QUERY(@aRequirementsJson) requirements,JSON_QUERY(@aEvidenceJson) evidence,JSON_QUERY(@aOtherObservations) otherObservations,
  JSON_QUERY(@aMeaning,'$.unknowns') unresolvedFacts FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 INSERT @aChecks VALUES(N'EVIDENCE_WITHIN_DECLARED_BUDGET',IIF(LEN(@aState)<=TRY_CONVERT(int,JSON_VALUE(@aPolicy,'$.maximumEvidenceCharacters')),1,0));
 DECLARE @aQuality nvarchar(30)=IIF(EXISTS(SELECT 1 FROM @aChecks WHERE passed=0),N'INSUFFICIENT',N'PROVED');
 DECLARE @aQuestions nvarchar(max)=N'{'+ISNULL((SELECT STRING_AGG(CONVERT(nvarchar(max),N'"'+STRING_ESCAPE(r.questionId,'json')+N'":'+q.j),N',') WITHIN GROUP(ORDER BY r.questionId)
  FROM @aRequirements r CROSS APPLY(SELECT (SELECT N'choice' type,JSON_VALUE(@aPolicy,'$.instructions')+N' Requirement: '+r.predicate instructions,JSON_QUERY(@aPolicy,'$.choices') criteria FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) j) q),N'')+N'}';
 DECLARE @aContext nvarchar(max)=(SELECT N'STRUCTURED_ACCEPTANCE' verificationKind,@aConversation conversationId,@aTurn publicationTurn,
  @aRowDigest publicationReceiptDigest,@aObjectiveHash objectiveHash,@aRevision objectiveRevision,@aQuality evidenceStatus,
  N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@aState)),2)) evidenceSetDigest,
  JSON_QUERY(@aPolicy) reviewPolicy,JSON_QUERY(@aRequirementsJson) requirements,
  JSON_QUERY((SELECT code,passed FROM @aChecks ORDER BY code FOR JSON PATH)) checks,
  JSON_QUERY((SELECT turnNumber turn,JSON_QUERY(contextJson) proof FROM @aProfileProofs ORDER BY turnNumber FOR JSON PATH)) publicationProofs,
  JSON_QUERY((SELECT turnNumber turn,receiptDigest,JSON_QUERY(outcomeReceipt) outcomeReceipt FROM @aEvidence ORDER BY turnNumber FOR JSON PATH)) proofReceipts
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 SELECT (SELECT IIF(@aQuality=N'PROVED',N'INFER',N'HOLD') route,IIF(@aQuality=N'PROVED',N'INFER',N'HOLD') status,
  JSON_QUERY(CASE WHEN @aQuality=N'PROVED' THEN @aState END) state,JSON_QUERY(CASE WHEN @aQuality=N'PROVED' THEN @aQuestions END) questions,
  JSON_QUERY(@aContext) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;
 RETURN;
END;

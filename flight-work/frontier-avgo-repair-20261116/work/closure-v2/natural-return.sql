  -- A new retained successful result makes the entire admitted acceptance set
  -- reviewable. It never establishes parent fulfillment by itself. Reuse the
  -- existing fixed RETURN_OUTCOME edge and independent verifier owner.
  IF @directHandled=0 AND JSON_VALUE(@priorControl,'$.objectiveState.stage')=N'ACTIVE'
   AND ISNULL(JSON_VALUE(@priorControl,'$.objectiveState.contract.body.entryKind'),N'')<>N'ATOMIC_TOOL_REQUEST'
  BEGIN
   SET @outcomeRow=NULL; SET @outcomeRowDigest=NULL; SET @outcomeReason=NULL; SET @outcomeBinding=NULL; SET @outcomeReceipt=NULL;
   SELECT TOP(1) @outcomeRow=x.j,@outcomeRowDigest=N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2))
    FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
    CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
    WHERE a.artifact_kind LIKE N'objective-pursuit:'+@conv+N'#%' AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest
     AND ISJSON(x.j)=1 AND JSON_VALUE(x.j,'$.action')=N'CALL' AND JSON_VALUE(x.j,'$.blocked') IS NULL
     AND JSON_VALUE(x.j,'$.disposition')=N'terminated'
     AND JSON_VALUE(x.j,'$.control.objectiveState.contract.revisionDigest')=JSON_VALUE(@priorControl,'$.objectiveState.contract.revisionDigest') COLLATE Latin1_General_100_BIN2
    ORDER BY a.content_artifact_pk DESC;
   IF @outcomeRow IS NOT NULL AND NOT EXISTS(SELECT 1 FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
    CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
    WHERE a.artifact_kind LIKE N'objective-pursuit:'+@conv+N'#%' AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest AND ISJSON(x.j)=1
     AND JSON_VALUE(x.j,'$.action')=N'ANSWER'
     AND JSON_VALUE(x.j,'$.verificationExpected.objectiveRevision')=JSON_VALUE(@priorControl,'$.objectiveState.contract.revisionDigest') COLLATE Latin1_General_100_BIN2
     AND JSON_VALUE(x.j,'$.verificationExpected.publicationReceiptDigest')=@outcomeRowDigest COLLATE Latin1_General_100_BIN2)
   BEGIN
    SET @outcomeCandidate=JSON_QUERY(@outcomeRow,'$.control.selected');
    EXEC analysis.objective_outcome_contract_v1 @phase=N'bind',@candidate=@outcomeCandidate,@binding=@outcomeBinding OUTPUT,@reason=@outcomeReason OUTPUT;
    SET @retainedOutcome=JSON_QUERY(@outcomeRow,'$.result'); SET @retainedDisposition=JSON_VALUE(@outcomeRow,'$.disposition');
    IF @outcomeReason IS NULL EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@outcomeCandidate,@binding=@outcomeBinding OUTPUT,
     @result=@retainedOutcome,@disposition=@retainedDisposition,@receipt=@outcomeReceipt OUTPUT,@reason=@outcomeReason OUTPUT;
    IF @outcomeReason IS NULL
    BEGIN
     EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@priorControl,@handled=@entryHandled OUTPUT;
     SET @ctl=JSON_MODIFY(@ctl,'$.toolSelection',JSON_QUERY((SELECT N'OUTCOME' mode,JSON_VALUE(@outcomeRow,'$.turn') resultTurn,
      @outcomeRowDigest resultDigest,JSON_QUERY(@retainedOutcome) result,N'STRUCTURED_ACCEPTANCE' verificationKind FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
     SET @ctl=JSON_MODIFY(@ctl,'$.toolQuestions',JSON_QUERY(N'{}'));
     SET @ctl=JSON_MODIFY(@ctl,'$.admissibleChoices',JSON_QUERY(N'{}'));
     SET @ctl=JSON_MODIFY(@ctl,'$.state',JSON_QUERY((SELECT N'objective-outcome-return-state.v1' contractId,
      @conv conversationId,@outcomeRowDigest resultReceiptDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
     SET @directHandled=1;
    END;
   END;
  END;

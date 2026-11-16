-- Read-only diagnosis of the one failed AVGO proof. No inference, mutation or resume.
DECLARE @conversation nvarchar(64)=N'3053961e-50de-4755-9230-85757392f8ff';
DECLARE @turns TABLE(turnNumber int,artifactPk bigint,receiptDigest nvarchar(71),byteLength bigint,computedDigest nvarchar(71),rowText nvarchar(max));
INSERT @turns
SELECT TRY_CONVERT(int,SUBSTRING(a.artifact_kind,LEN(N'objective-pursuit:'+@conversation+N'#')+1,20)),a.content_artifact_pk,
 N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2)),DATALENGTH(c.content_bytes),
 N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',c.content_bytes),2)),
 CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
FROM (SELECT a.*,ROW_NUMBER() OVER(PARTITION BY artifact_kind ORDER BY content_artifact_pk DESC) rn
 FROM model.content_artifact a WHERE artifact_kind LIKE N'objective-pursuit:'+@conversation+N'#%') a
LEFT JOIN source.content_object c ON c.content_digest=a.content_digest WHERE a.rn=1;
DECLARE @checks TABLE(turnNumber int,capability nvarchar(400),revision nvarchar(71),stage nvarchar(30),entryKind nvarchar(100),
 disposition nvarchar(40),blocked nvarchar(200),storedOutcomeReason nvarchar(200),currentBindingReason nvarchar(200),currentReceipt nvarchar(max),currentBinding nvarchar(max));
DECLARE @turn int,@row nvarchar(max),@candidate nvarchar(max),@binding nvarchar(max),@reason nvarchar(200),@receipt nvarchar(max),@result nvarchar(max),@disposition nvarchar(40);
-- These existing owners only read declarations and validate supplied bytes in bind/assess phases.
DECLARE inspect_calls CURSOR LOCAL FAST_FORWARD FOR SELECT turnNumber,rowText FROM @turns
 WHERE ISJSON(rowText)=1 AND receiptDigest=computedDigest AND JSON_VALUE(rowText,'$.action')=N'CALL' ORDER BY turnNumber;
OPEN inspect_calls; FETCH NEXT FROM inspect_calls INTO @turn,@row;
WHILE @@FETCH_STATUS=0
BEGIN
 SELECT @candidate=JSON_QUERY(@row,'$.control.selected'),@binding=NULL,@reason=NULL,@receipt=NULL,
  @result=JSON_QUERY(@row,'$.result'),@disposition=JSON_VALUE(@row,'$.disposition');
 IF @candidate IS NOT NULL AND JSON_VALUE(@row,'$.blocked') IS NULL
 BEGIN
  EXEC analysis.objective_outcome_contract_v1 @phase=N'bind',@candidate=@candidate,@binding=@binding OUTPUT,@reason=@reason OUTPUT;
  IF @reason IS NULL EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@candidate,@binding=@binding OUTPUT,
   @result=@result,@disposition=@disposition,@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
 END;
 INSERT @checks VALUES(@turn,JSON_VALUE(@row,'$.capability'),JSON_VALUE(@row,'$.control.objectiveState.contract.revisionDigest'),
  JSON_VALUE(@row,'$.control.objectiveState.stage'),JSON_VALUE(@row,'$.control.objectiveState.contract.body.entryKind'),
  @disposition,JSON_VALUE(@row,'$.blocked'),JSON_VALUE(@row,'$.outcomeReason'),@reason,@receipt,@binding);
 FETCH NEXT FROM inspect_calls INTO @turn,@row;
END;
CLOSE inspect_calls; DEALLOCATE inspect_calls;
DECLARE @definition nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'));
SELECT (SELECT @conversation conversationId,
 JSON_QUERY((SELECT @definition definition,N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@definition)),2)) controllerRevision,
  HAS_PERMS_BY_NAME(N'analysis.objective_agent_step_typed_v1',N'OBJECT',N'EXECUTE') canExecute FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) currentController,
 JSON_QUERY((SELECT turnNumber turn,artifactPk,receiptDigest,byteLength,computedDigest,rowText [text] FROM @turns ORDER BY turnNumber FOR JSON PATH,INCLUDE_NULL_VALUES)) retainedTurns,
 JSON_QUERY((SELECT turnNumber turn,capability,revision,stage,entryKind,disposition,blocked,storedOutcomeReason,currentBindingReason,
  JSON_QUERY(currentReceipt) currentOutcomeReceipt,JSON_QUERY(currentBinding) currentBinding FROM @checks ORDER BY turnNumber FOR JSON PATH,INCLUDE_NULL_VALUES)) callAssessment
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) value;

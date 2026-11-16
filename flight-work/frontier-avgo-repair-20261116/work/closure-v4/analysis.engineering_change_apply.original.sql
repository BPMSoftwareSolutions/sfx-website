CREATE   PROCEDURE analysis.engineering_change_apply
  @document nvarchar(max)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT OFF;
  -- The governed engineering-change writer (engineering-change and engineering-revision kinds). It applies a retained
  -- source by digest inside the declared-change transaction and records every committed change in
  -- model.engineering_change: one row per object the source creates, alters or drops, with the object's definition
  -- digest before and after. A preflight applies and rolls back; its receipt names the objects and the digests the
  -- change would produce. A ledger row that cannot be written is reported in the receipt.
  IF @@TRANCOUNT=0 OR XACT_STATE()<>1 THROW 51000,N'ENGINEERING_CHANGE_TRANSACTION_REQUIRED',1;
  IF @document IS NULL OR ISJSON(@document)<>1 OR JSON_VALUE(@document,N'$.contractId')<>N'engineering-change.v1'
    THROW 51000,N'ENGINEERING_CHANGE_DOCUMENT_INVALID: an engineering-change.v1 payload is required',1;
  DECLARE @ref nvarchar(80)=NULLIF(JSON_VALUE(@document,N'$.sourceDigest'),N'');
  DECLARE @mode nvarchar(20)=NULLIF(JSON_VALUE(@document,N'$.mode'),N'');
  DECLARE @note nvarchar(400)=NULLIF(JSON_VALUE(@document,N'$.note'),N'');
  IF @ref IS NULL OR LEFT(@ref,7)<>N'sha256:' OR LEN(@ref)<>71 THROW 51000,N'ENGINEERING_CHANGE_SOURCE_REQUIRED: a retained source digest is required',1;
  IF @mode NOT IN (N'preflight',N'commit') THROW 51000,N'ENGINEERING_CHANGE_MODE_INVALID: mode must be preflight or commit',1;
  DECLARE @sql nvarchar(max)=(
    SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
    FROM source.content_object co WITH (NOLOCK)
    WHERE co.content_digest=CONVERT(binary(32),SUBSTRING(@ref,8,64),2));
  IF @sql IS NULL OR LEN(LTRIM(RTRIM(@sql)))=0 THROW 51000,N'ENGINEERING_CHANGE_SOURCE_UNRESOLVED: the retained source is empty or not present',1;
  IF LEN(@sql)>131072 THROW 51000,N'ENGINEERING_CHANGE_SOURCE_OVERSIZED: the source exceeds 131072 characters',1;
  DECLARE @l nvarchar(max)=LOWER(@sql);
  DECLARE @deny TABLE(token nvarchar(80));
  INSERT @deny VALUES
   (N'xp_cmdshell'),(N'sp_configure'),(N'create login'),(N'create user'),(N'grant '),(N'deny '),
   (N'drop database'),(N'alter server'),(N'backup '),(N'restore '),(N'dbcc '),(N'msdb'),(N'invoke-from-transaction');
  DECLARE @hit nvarchar(80)=(SELECT TOP 1 token FROM @deny WHERE CHARINDEX(token,@l)>0);
  IF @hit IS NOT NULL THROW 51000,N'ENGINEERING_CHANGE_TOKEN_REFUSED: the retained source contains a refused token (security, identity and server operations are outside the engineering-change contract)',1;
  DECLARE @objects TABLE(object_name nvarchar(400) COLLATE Latin1_General_100_BIN2 PRIMARY KEY,object_type varchar(40),before_digest binary(32),after_digest binary(32));
  INSERT @objects(object_name,object_type) SELECT object_name,object_type FROM analysis.fv_engineering_change_objects(@sql);
  UPDATE @objects SET before_digest=analysis.fv_object_definition_digest(object_name);
  DECLARE @change uniqueidentifier=NEWID(),@ledger nvarchar(220)=NULL,@at datetime2(3)=NULL,@disposition nvarchar(40)=NULL,@note2 nvarchar(200)=NULL;
  SAVE TRANSACTION engineering_change;
  BEGIN TRY
    EXEC sp_executesql @sql;
    UPDATE @objects SET after_digest=analysis.fv_object_definition_digest(object_name);
    IF @mode=N'preflight'
    BEGIN
      ROLLBACK TRANSACTION engineering_change;
      SELECT @disposition=N'APPLIED_AND_ROLLED_BACK',@ledger=N'NOT_RECORDED_PREFLIGHT',@change=NULL,
        @note2=N'the change was applied to prove it executes and rolled back - nothing persists from preflight';
    END
    ELSE
    BEGIN
      SELECT @disposition=N'APPLIED',@at=SYSUTCDATETIME(),
        @note2=N'the change ran inside the declared-change transaction; the lifecycle commits or rolls it back';
      BEGIN TRY
        INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,before_digest,after_digest,
          evidence_kind,evidence_ref,changed_at)
        SELECT @change,N'engineering-change',@mode,'APPLIED',CONVERT(binary(32),SUBSTRING(@ref,8,64),2),@note,o.object_name,o.object_type,
          o.before_digest,o.after_digest,'writer',@ref,@at FROM @objects o;
        IF NOT EXISTS(SELECT 1 FROM @objects)
          INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,evidence_kind,evidence_ref,changed_at)
          VALUES(@change,N'engineering-change',@mode,'APPLIED',CONVERT(binary(32),SUBSTRING(@ref,8,64),2),@note,'writer',@ref,@at);
        SET @ledger=N'RECORDED';
      END TRY
      BEGIN CATCH
        SET @ledger=LEFT(N'NOT_RECORDED: '+ERROR_MESSAGE(),220);
      END CATCH
    END
    SELECT (SELECT N'engineering-change-receipt.v1' AS contractId,@ref AS sourceDigest,@mode AS mode,@disposition AS disposition,
      LEN(@sql) AS sourceChars,@note AS note,CONVERT(nvarchar(33),SYSUTCDATETIME(),126) AS appliedAt,@note2 AS note2,
      JSON_QUERY((SELECT LOWER(CONVERT(nvarchar(36),@change)) AS changeId,@ledger AS disposition,
        JSON_QUERY(ISNULL((SELECT o.object_name AS objectName,o.object_type AS objectType,
          N'sha256:'+LOWER(CONVERT(varchar(64),o.before_digest,2)) AS beforeDigest,N'sha256:'+LOWER(CONVERT(varchar(64),o.after_digest,2)) AS afterDigest
         FROM @objects o ORDER BY o.object_name FOR JSON PATH),N'[]')) AS objects FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS ledger
      FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) AS value;
  END TRY
  BEGIN CATCH
    DECLARE @msg nvarchar(2048)=N'ENGINEERING_CHANGE_FAILED: '+ERROR_MESSAGE();
    IF XACT_STATE()=1 ROLLBACK TRANSACTION engineering_change;
    THROW 51000,@msg,1;
  END CATCH
END;

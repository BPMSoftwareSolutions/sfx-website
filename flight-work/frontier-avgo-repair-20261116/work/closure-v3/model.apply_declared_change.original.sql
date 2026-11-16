CREATE   PROCEDURE model.apply_declared_change
 @input nvarchar(max)
AS
BEGIN
 SET NOCOUNT ON;
 SET XACT_ABORT ON;
 -- One declared change (declared-change.v1: contractId, changeKind, payload, grantExecuteOn), run as the
 -- declared-change authority sda-kernel-boot-data-access.v1 declares it: the kind's admission, its admission read,
 -- its verification recipe, its one installer procedure, scope, guard suspensions and grants. Every refusal is the
 -- declared code the authority's runner names. The installer runs with the payload as its one json parameter in a
 -- serializable transaction this procedure owns; its result sets stream to the caller in order, and the last result
 -- set is the receipt head (declared-change-receipt.v1 without $.result), which analysis.fv_declared_change_receipt
 -- completes from the result sets. Not performed here: the JSON Schema admission of the payload against the
 -- authority's changeContracts; each installer validates its own document.
 DECLARE @m nvarchar(2048);
 IF @input IS NULL OR ISJSON(@input)<>1 OR LEFT(LTRIM(@input),1)<>N'{' THROW 51000,N'DECLARED_CHANGE_ENVELOPE_INVALID',1;
 DECLARE @envelope_contract nvarchar(200),@kind nvarchar(128),@payload nvarchar(max),@targets nvarchar(max);
 SELECT @envelope_contract=contract_id,@kind=change_kind,@payload=payload,@targets=grant_targets
 FROM OPENJSON(@input) WITH (contract_id nvarchar(200) N'$.contractId',change_kind nvarchar(128) N'$.changeKind',
  payload nvarchar(max) N'$.payload' AS JSON,grant_targets nvarchar(max) N'$.grantExecuteOn' AS JSON);
 IF ISNULL(@envelope_contract,N'')<>N'declared-change.v1' OR NULLIF(@kind,N'') IS NULL OR @payload IS NULL
  OR LEFT(LTRIM(@payload),1)<>N'{'
  OR EXISTS(SELECT 1 FROM OPENJSON(@input) WHERE [key] NOT IN (N'contractId',N'changeKind',N'payload',N'grantExecuteOn'))
  THROW 51000,N'DECLARED_CHANGE_ENVELOPE_INVALID',1;
 IF EXISTS(SELECT 1 FROM OPENJSON(@input) WHERE [key]=N'grantExecuteOn')
  AND (@targets IS NULL OR LEFT(LTRIM(@targets),1)<>N'[' OR NOT EXISTS(SELECT 1 FROM OPENJSON(@targets))
   OR EXISTS(SELECT 1 FROM OPENJSON(@targets) WHERE [type]<>1
    OR [value] COLLATE Latin1_General_100_BIN2 NOT LIKE N'[A-Za-z_]%.[A-Za-z_]%'
    OR [value] COLLATE Latin1_General_100_BIN2 LIKE N'%[^A-Za-z0-9_.]%'
    OR LEN([value])-LEN(REPLACE([value],N'.',N''))<>1))
 BEGIN SET @m=N'DECLARED_CHANGE_GRANT_TARGET_INVALID:'+@kind; THROW 51000,@m,1; END;
 IF EXISTS(SELECT 1 FROM OPENJSON(@input) WHERE [key]=N'grantExecuteOn') AND @targets IS NULL SET @targets=N'[]';

 -- The authority: the selected AUTHORITY definition names the content that holds the kinds.
 DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
 DECLARE @authority_ref nvarchar(80),@authority nvarchar(max);
 SELECT TOP (1) @authority_ref=JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N'$.semantics.contentDigest')
 FROM model.semantic_object so
 JOIN model.identity_namespace n ON n.namespace_pk=so.namespace_pk
 JOIN model.semantic_object_definition d ON d.semantic_object_pk=so.semantic_object_pk
 JOIN model.estate_definition ed ON ed.semantic_object_definition_pk=d.semantic_object_definition_pk AND ed.estate_model_pk=@estate
 JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
 WHERE so.object_kind=N'AUTHORITY' AND n.namespace_id=N'sidefx:authorities' AND so.declared_id=N'sda-kernel-boot-data-access.v1'
 ORDER BY d.semantic_object_definition_pk DESC;
 SELECT @authority=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=CONVERT(binary(32),REPLACE(@authority_ref,N'sha256:',N''),2);
 IF @authority IS NULL THROW 51000,N'DECLARED_CHANGE_AUTHORITY_MISSING',1;

 -- The kind and its admission.
 DECLARE @n int,@k nvarchar(max),@a nvarchar(max);
 SELECT @n=COUNT(*),@k=MAX(value) FROM OPENJSON(@authority,N'$.changeKinds')
 WHERE JSON_VALUE(value,N'$.changeKind')=@kind COLLATE Latin1_General_100_BIN2;
 IF @n<>1 BEGIN SET @m=N'DECLARED_CHANGE_KIND_NOT_ADMITTED:'+@kind; THROW 51000,@m,1; END;
 DECLARE @payload_contract nvarchar(200)=JSON_VALUE(@k,N'$.payloadContract'),@admission_id nvarchar(200)=JSON_VALUE(@k,N'$.admissionId'),
  @change_id nvarchar(200)=JSON_VALUE(@k,N'$.install.changeId'),@parameter_name nvarchar(128)=JSON_VALUE(@k,N'$.install.parameterName'),
  @verification nvarchar(max)=JSON_QUERY(@k,N'$.verification');
 SELECT @n=COUNT(*),@a=MAX(value) FROM OPENJSON(@authority,N'$.changeAdmissions')
 WHERE JSON_VALUE(value,N'$.admissionId')=@admission_id COLLATE Latin1_General_100_BIN2;
 IF NULLIF(@admission_id,N'') IS NULL OR @n<>1
 BEGIN SET @m=N'DECLARED_CHANGE_ADMISSION_REQUIRED:'+ISNULL(@admission_id,@kind); THROW 51000,@m,1; END;
 IF ISNULL(JSON_VALUE(@a,N'$.lifecycle'),N'')<>N'ADMITTED' OR ISNULL(JSON_VALUE(@a,N'$.changeKind'),N'')<>@kind
  OR @payload_contract IS NULL OR ISNULL(JSON_VALUE(@a,N'$.payloadContract'),N'')<>@payload_contract
  OR ISNULL(JSON_VALUE(@payload,N'$.contractId'),N'')<>@payload_contract
 BEGIN SET @m=N'DECLARED_CHANGE_KIND_CONTRACT_MISMATCH:'+@kind; THROW 51000,@m,1; END;
 DECLARE @contracts TABLE(contract_id nvarchar(400) COLLATE Latin1_General_100_BIN2 PRIMARY KEY);
 INSERT @contracts SELECT [key] FROM OPENJSON(@authority,N'$.changeContracts') WHERE [type] IN (4,5);
 DECLARE @admission_contract nvarchar(200)=JSON_VALUE(@a,N'$.payloadAdmissionContract'),@admitted_contract nvarchar(200)=JSON_VALUE(@a,N'$.resultContract');
 IF @admission_contract IS NULL THROW 51000,N'DECLARED_CHANGE_ADMISSION_CONTRACT_REQUIRED',1;
 SET @m=(SELECT TOP (1) N'DECLARED_CHANGE_CONTRACT_NOT_DECLARED:'+c.id FROM (VALUES (1,@payload_contract),(2,@admission_contract)) c(o,id)
  WHERE NOT EXISTS(SELECT 1 FROM @contracts d WHERE d.contract_id=c.id) ORDER BY c.o);
 IF @m IS NOT NULL THROW 51000,@m,1;
 IF @change_id IS NULL OR @parameter_name IS NULL OR ISNULL(JSON_VALUE(@a,N'$.changeId'),N'')<>@change_id
  OR ISNULL(JSON_VALUE(@a,N'$.parameterName'),N'')<>@parameter_name
 BEGIN SET @m=N'DECLARED_CHANGE_INSTALL_NOT_GRANTED:'+@kind; THROW 51000,@m,1; END;
 DECLARE @privileges nvarchar(max)=JSON_QUERY(@a,N'$.privileges');
 DECLARE @procedure nvarchar(300)=JSON_VALUE(@privileges,N'$.executeProcedure.name'),
  @procedure_source nvarchar(40)=JSON_VALUE(@privileges,N'$.executeProcedure.sourceKind'),
  @grantee nvarchar(128)=JSON_VALUE(@privileges,N'$.grantExecuteTo');
 IF @privileges IS NULL OR @procedure IS NULL OR JSON_QUERY(@privileges,N'$.suspendGuardSets') IS NULL
  OR EXISTS(SELECT 1 FROM OPENJSON(@privileges) WHERE [key] NOT IN (N'executeProcedure',N'suspendGuardSets',N'grantExecuteTo'))
  OR EXISTS(SELECT 1 FROM OPENJSON(@privileges,N'$.executeProcedure') WHERE [key] NOT IN (N'sourceKind',N'name'))
  OR EXISTS(SELECT 1 FROM OPENJSON(@privileges,N'$.suspendGuardSets') WHERE [type]<>1 OR [value]=N'')
  OR (EXISTS(SELECT 1 FROM OPENJSON(@privileges) WHERE [key]=N'grantExecuteTo')
   AND (NULLIF(@grantee,N'') IS NULL OR @grantee COLLATE Latin1_General_100_BIN2 NOT LIKE N'[A-Za-z_]%'
    OR @grantee COLLATE Latin1_General_100_BIN2 LIKE N'%[^A-Za-z0-9_]%'))
 BEGIN SET @m=N'DECLARED_CHANGE_PRIVILEGES_REQUIRED:'+@kind; THROW 51000,@m,1; END;
 IF @targets IS NOT NULL AND @grantee IS NULL BEGIN SET @m=N'DECLARED_CHANGE_GRANT_NOT_GRANTED:'+@kind; THROW 51000,@m,1; END;

 -- The admission read.
 DECLARE @read_id nvarchar(200)=JSON_VALUE(@a,N'$.readId'),@read nvarchar(max),@read_statement nvarchar(max);
 IF @read_id IS NULL THROW 51000,N'DECLARED_CHANGE_ADMISSION_READ_REQUIRED',1;
 SELECT @n=COUNT(*),@read=MAX(value) FROM OPENJSON(@authority,N'$.reads')
 WHERE JSON_VALUE(value,N'$.readId')=@read_id COLLATE Latin1_General_100_BIN2;
 IF @n<>1 BEGIN SET @m=N'DECLARED_CHANGE_ADMISSION_READ_REQUIRED:'+@read_id; THROW 51000,@m,1; END;
 IF ISNULL(JSON_VALUE(@read,N'$.classification'),N'')<>N'observation'
 BEGIN SET @m=N'DECLARED_CHANGE_ADMISSION_READ_REQUIRED:'+@kind; THROW 51000,@m,1; END;
 SELECT @read_statement=statement FROM OPENJSON(@read) WITH (statement nvarchar(max) N'$.statement');
 IF @read_statement IS NULL BEGIN SET @m=N'DECLARED_CHANGE_ADMISSION_READ_REQUIRED:'+@read_id; THROW 51000,@m,1; END;
 IF @admitted_contract IS NULL THROW 51000,N'DECLARED_CHANGE_RESULT_CONTRACT_REQUIRED',1;
 IF NOT EXISTS(SELECT 1 FROM @contracts WHERE contract_id=@admitted_contract)
 BEGIN SET @m=N'DECLARED_CHANGE_CONTRACT_NOT_DECLARED:'+@admitted_contract; THROW 51000,@m,1; END;

 -- The verification recipe the payload must carry.
 DECLARE @verification_kind nvarchar(40)=JSON_VALUE(@verification,N'$.kind');
 IF @verification IS NULL OR ISNULL(@verification_kind,N'') NOT IN (N'capability-invocation',N'capability-fixtures')
  OR EXISTS(SELECT 1 FROM OPENJSON(@verification) WHERE NOT ([key]=N'kind'
   OR (@verification_kind=N'capability-invocation' AND [key] IN (N'capabilityPath',N'inputPath',N'expectedPath',N'dispositionPath'))
   OR (@verification_kind=N'capability-fixtures' AND [key] IN (N'capabilityPath',N'scenarioPath',N'fixturesPath'))))
  OR EXISTS(SELECT 1 FROM OPENJSON(@verification) WHERE [key]<>N'kind' AND ([type]<>1 OR [value]=N''
   OR [value] COLLATE Latin1_General_100_BIN2 LIKE N'%[^A-Za-z0-9_.]%' OR [value] LIKE N'.%' OR [value] LIKE N'%.'
   OR [value] LIKE N'%..%' OR [value] LIKE N'[0-9]%' OR [value] LIKE N'%.[0-9]%'))
  OR NULLIF(JSON_VALUE(@payload,N'$.'+JSON_VALUE(@verification,N'$.capabilityPath')),N'') IS NULL
  THROW 51000,N'DECLARED_CHANGE_VERIFICATION_REQUIRED',1;
 IF @verification_kind=N'capability-invocation'
  AND (ISNULL(LEFT(JSON_QUERY(@payload,N'$.'+JSON_VALUE(@verification,N'$.inputPath')),1),N'')<>N'{'
   OR NULLIF(JSON_VALUE(@payload,N'$.'+JSON_VALUE(@verification,N'$.dispositionPath')),N'') IS NULL)
  THROW 51000,N'DECLARED_CHANGE_VERIFICATION_REQUIRED',1;
 IF @verification_kind=N'capability-fixtures'
 BEGIN
  DECLARE @fixtures nvarchar(max)=JSON_QUERY(@payload,N'$.'+JSON_VALUE(@verification,N'$.fixturesPath'));
  IF NULLIF(JSON_VALUE(@payload,N'$.'+JSON_VALUE(@verification,N'$.scenarioPath')),N'') IS NULL
   OR ISNULL(LEFT(@fixtures,1),N'')<>N'[' OR NOT EXISTS(SELECT 1 FROM OPENJSON(@fixtures))
   OR EXISTS(SELECT 1 FROM OPENJSON(@fixtures) f WHERE f.[type]<>5
    OR NULLIF(JSON_VALUE(f.value,N'$.fixtureId'),N'') IS NULL OR ISNULL(LEFT(JSON_QUERY(f.value,N'$.input'),1),N'')<>N'{'
    OR ISNULL(JSON_VALUE(f.value,N'$.expected.disposition'),N'')<>N'terminated'
    OR NULLIF(JSON_VALUE(f.value,N'$.expected.terminalScenarioId'),N'') IS NULL
    OR NOT EXISTS(SELECT 1 FROM OPENJSON(f.value,N'$.expected.outcomeAssertions'))
    OR EXISTS(SELECT 1 FROM OPENJSON(f.value,N'$.expected.outcomeAssertions') x
     WHERE ISNULL(JSON_VALUE(x.value,N'$.operator'),N'')<>N'equals' OR NULLIF(JSON_VALUE(x.value,N'$.path'),N'') IS NULL
      OR NOT EXISTS(SELECT 1 FROM OPENJSON(x.value) WHERE [key]=N'value' AND [type]<>0)))
   THROW 51000,N'DECLARED_CHANGE_VERIFICATION_REQUIRED',1;
 END;

 -- The installer operation the admission grants.
 DECLARE @operation nvarchar(max);
 SELECT @n=COUNT(*),@operation=MAX(value) FROM OPENJSON(@authority,N'$.changeOperations')
 WHERE JSON_VALUE(value,N'$.changeId')=@change_id COLLATE Latin1_General_100_BIN2;
 IF @n=0 BEGIN SET @m=N'DECLARED_CHANGE_NOT_DECLARED:'+@change_id; THROW 51000,@m,1; END;
 IF @n>1 BEGIN SET @m=N'DECLARED_CHANGE_ID_DUPLICATED:'+@change_id; THROW 51000,@m,1; END;
 IF ISNULL(JSON_VALUE(@operation,N'$.sourceKind'),N'')<>ISNULL(@procedure_source,N'')
  OR ISNULL(JSON_VALUE(@operation,N'$.operation.kind'),N'')<>N'procedure'
  OR ISNULL(JSON_VALUE(@operation,N'$.operation.name'),N'')<>@procedure
 BEGIN SET @m=N'DECLARED_CHANGE_INSTALL_NOT_GRANTED:'+@kind; THROW 51000,@m,1; END;
 IF ISNULL(JSON_VALUE(@operation,N'$.classification'),N'')<>N'effect'
 BEGIN SET @m=N'DECLARED_CHANGE_EFFECT_REQUIRED:'+@change_id; THROW 51000,@m,1; END;
 IF ISNULL(JSON_VALUE(@operation,N'$.sourceKind'),N'')<>N'tsql'
 BEGIN SET @m=N'DECLARED_CHANGE_SOURCE_NOT_SUPPORTED:'+ISNULL(JSON_VALUE(@operation,N'$.sourceKind'),N''); THROW 51000,@m,1; END;
 DECLARE @installed_contract nvarchar(200)=JSON_VALUE(@operation,N'$.resultContract');
 IF @installed_contract IS NULL THROW 51000,N'DECLARED_CHANGE_RESULT_CONTRACT_REQUIRED',1;
 IF NOT EXISTS(SELECT 1 FROM @contracts WHERE contract_id=@installed_contract)
 BEGIN SET @m=N'DECLARED_CHANGE_CONTRACT_NOT_DECLARED:'+@installed_contract; THROW 51000,@m,1; END;
 IF ISNULL(JSON_VALUE(@operation,N'$.scope.transaction'),N'')<>N'required'
  OR ISNULL(JSON_VALUE(@operation,N'$.scope.isolation'),N'')<>N'serializable'
 BEGIN SET @m=N'DECLARED_CHANGE_SCOPE_REQUIRED:'+@change_id; THROW 51000,@m,1; END;
 IF PARSENAME(@procedure,3) IS NOT NULL OR PARSENAME(@procedure,2) IS NULL OR PARSENAME(@procedure,1) IS NULL
  OR LEN(PARSENAME(@procedure,2))>128 OR LEN(PARSENAME(@procedure,1))>128
 BEGIN SET @m=N'DECLARED_CHANGE_PROCEDURE_REQUIRED:'+@change_id; THROW 51000,@m,1; END;
 DECLARE @parameters nvarchar(max)=JSON_QUERY(@operation,N'$.parameters');
 IF @parameters IS NULL OR NOT EXISTS(SELECT 1 FROM OPENJSON(@parameters))
 BEGIN SET @m=N'DECLARED_CHANGE_PARAMETERS_REQUIRED:'+@change_id; THROW 51000,@m,1; END;
 IF (SELECT COUNT(*) FROM OPENJSON(@parameters))<>1 OR ISNULL(JSON_VALUE(@parameters,N'$[0].name'),N'')<>@parameter_name
  OR ISNULL(JSON_VALUE(@parameters,N'$[0].contract'),N'')<>@payload_contract
 BEGIN SET @m=N'DECLARED_CHANGE_KIND_CONTRACT_MISMATCH:'+@kind; THROW 51000,@m,1; END;
 IF @parameter_name COLLATE Latin1_General_100_BIN2 NOT LIKE N'[A-Za-z_]%' OR @parameter_name COLLATE Latin1_General_100_BIN2 LIKE N'%[^A-Za-z0-9_]%'
  OR ISNULL(JSON_VALUE(@parameters,N'$[0].binding'),N'')<>N'parameter' OR ISNULL(JSON_VALUE(@parameters,N'$[0].encoding'),N'')<>N'json'
 BEGIN SET @m=N'DECLARED_CHANGE_PARAMETER_INVALID:'+@change_id; THROW 51000,@m,1; END;

 -- The guard suspensions the operation's preconditions name.
 DECLARE @preconditions nvarchar(max)=JSON_QUERY(@operation,N'$.preconditions');
 IF @preconditions IS NULL BEGIN SET @m=N'DECLARED_CHANGE_PRECONDITIONS_REQUIRED:'+@change_id; THROW 51000,@m,1; END;
 IF EXISTS(SELECT 1 FROM OPENJSON(@preconditions) c WHERE NULLIF(JSON_VALUE(c.value,N'$.declaredGuardSuspension'),N'') IS NULL
  OR ISNULL(JSON_VALUE(c.value,N'$.restoreRequired'),N'')<>N'true')
 BEGIN SET @m=N'DECLARED_CHANGE_GUARD_RESTORE_REQUIRED:'+@change_id; THROW 51000,@m,1; END;
 SET @m=(SELECT TOP (1) N'DECLARED_CHANGE_GUARD_NOT_GRANTED:'+JSON_VALUE(c.value,N'$.declaredGuardSuspension') FROM OPENJSON(@preconditions) c
  WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(@privileges,N'$.suspendGuardSets') g WHERE g.[value]=JSON_VALUE(c.value,N'$.declaredGuardSuspension')));
 IF @m IS NOT NULL THROW 51000,@m,1;
 SET @m=(SELECT TOP (1) N'DECLARED_CHANGE_GUARD_SET_NOT_DECLARED:'+JSON_VALUE(c.value,N'$.declaredGuardSuspension') FROM OPENJSON(@preconditions) c
  WHERE (SELECT COUNT(*) FROM OPENJSON(@authority,N'$.guardSuspensions') s
   WHERE JSON_VALUE(s.value,N'$.guardSetId')=JSON_VALUE(c.value,N'$.declaredGuardSuspension') AND JSON_QUERY(s.value,N'$.guards') IS NOT NULL)<>1);
 IF @m IS NOT NULL THROW 51000,@m,1;
 DECLARE @guards TABLE(ordinal int IDENTITY(1,1),guard_set nvarchar(200),schema_name nvarchar(128),table_name nvarchar(128),
  trigger_name nvarchar(128),was_disabled bit NULL);
 INSERT @guards(guard_set,schema_name,table_name,trigger_name)
 SELECT JSON_VALUE(c.value,N'$.declaredGuardSuspension'),JSON_VALUE(g.value,N'$.schema'),JSON_VALUE(g.value,N'$.table'),JSON_VALUE(g.value,N'$.trigger')
 FROM OPENJSON(@preconditions) c
 CROSS APPLY OPENJSON(@authority,N'$.guardSuspensions') s
 CROSS APPLY OPENJSON(s.value,N'$.guards') g
 WHERE JSON_VALUE(s.value,N'$.guardSetId')=JSON_VALUE(c.value,N'$.declaredGuardSuspension');
 SET @m=(SELECT TOP (1) N'DECLARED_CHANGE_GUARD_INVALID:'+guard_set FROM @guards
  WHERE NULLIF(schema_name,N'') IS NULL OR NULLIF(table_name,N'') IS NULL OR NULLIF(trigger_name,N'') IS NULL);
 IF @m IS NOT NULL THROW 51000,@m,1;
 SET @m=(SELECT TOP (1) N'DECLARED_CHANGE_GUARD_DUPLICATED:'+trigger_name FROM @guards GROUP BY schema_name,table_name,trigger_name HAVING COUNT(*)>1);
 IF @m IS NOT NULL THROW 51000,@m,1;

 -- Admission: the admission read with the payload as @input returns one ADMITTED row.
 DECLARE @admitted TABLE(disposition nvarchar(40),reason nvarchar(max));
 INSERT @admitted(disposition,reason) EXEC sys.sp_executesql @read_statement,N'@input nvarchar(max)',@input=@payload;
 IF (SELECT COUNT(*) FROM @admitted)<>1 OR NOT EXISTS(SELECT 1 FROM @admitted WHERE disposition=N'ADMITTED')
 BEGIN
  SET @m=LEFT(N'DECLARED_CHANGE_ADMISSION_HELD:'+@kind+N':'+ISNULL((SELECT TOP (1) reason FROM @admitted),N'ADMITTED_RESULT_REQUIRED'),2048);
  THROW 51000,@m,1;
 END;
 DECLARE @before nvarchar(max)=(SELECT disposition,reason FROM @admitted FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);

 -- The change: the installer in a serializable transaction, guards suspended and restored, grants provisioned.
 DECLARE @rc int,@sql nvarchar(max),@i int,@count int=(SELECT COUNT(*) FROM @guards),@lk int,@grants nvarchar(max);
 DECLARE @observed_at datetime=GETDATE();
 DECLARE @granted TABLE(ordinal int IDENTITY(1,1),target nvarchar(300),schema_name nvarchar(128),object_name nvarchar(128),
  object_id int,type nvarchar(10),modified datetime);
 SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
 BEGIN TRANSACTION;
 BEGIN TRY
  -- Every run's resident session holds sidefx:model-write Shared for the run, the run that invokes this procedure
  -- included, so an Exclusive request here would wait on its own run. Update is compatible with Shared and exclusive
  -- of Update and Exclusive: declared changes are serialized with each other and with writers that lock Exclusive.
  EXEC @lk=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Update',@LockOwner=N'Transaction',@LockTimeout=30000;
  IF @lk<0 THROW 51000,N'DECLARED_CHANGE_LOCK_FAILED',1;
  UPDATE g SET was_disabled=t.is_disabled FROM @guards g
  JOIN sys.triggers t ON t.object_id=OBJECT_ID(QUOTENAME(g.schema_name)+N'.'+QUOTENAME(g.trigger_name));
  SET @m=(SELECT TOP (1) N'DECLARED_CHANGE_GUARD_NOT_FOUND:'+trigger_name FROM @guards WHERE was_disabled IS NULL);
  IF @m IS NOT NULL THROW 51000,@m,1;
  SET @i=1;
  WHILE @i<=@count
  BEGIN
   SELECT @sql=N'DISABLE TRIGGER '+QUOTENAME(schema_name)+N'.'+QUOTENAME(trigger_name)+N' ON '+QUOTENAME(schema_name)+N'.'+QUOTENAME(table_name)+N';'
   FROM @guards WHERE ordinal=@i AND was_disabled=0;
   IF @@ROWCOUNT=1 EXEC sys.sp_executesql @sql;
   SET @i+=1;
  END;
  SET @sql=N'EXEC @rc='+QUOTENAME(PARSENAME(@procedure,2))+N'.'+QUOTENAME(PARSENAME(@procedure,1))+N' @'+@parameter_name+N'=@document;';
  EXEC sys.sp_executesql @sql,N'@rc int OUTPUT,@document nvarchar(max)',@rc=@rc OUTPUT,@document=@payload;
  IF ISNULL(@rc,0)<>0 BEGIN SET @m=N'DECLARED_CHANGE_RESULT_REJECTED:'+@change_id; THROW 51000,@m,1; END;
  IF @targets IS NOT NULL
  BEGIN
   INSERT @granted(target,schema_name,object_name,object_id,type,modified)
   SELECT t.[value],PARSENAME(t.[value],2),PARSENAME(t.[value],1),o.object_id,RTRIM(o.type),o.modify_date
   FROM OPENJSON(@targets) t
   LEFT JOIN sys.objects o ON o.object_id=OBJECT_ID(QUOTENAME(PARSENAME(t.[value],2))+N'.'+QUOTENAME(PARSENAME(t.[value],1)))
   ORDER BY CONVERT(int,t.[key]);
   SET @m=(SELECT TOP (1) N'DECLARED_CHANGE_GRANT_TARGET_MISSING:'+target+CASE WHEN object_id IS NULL THEN N':missing' ELSE N':stale' END
    FROM @granted WHERE object_id IS NULL OR modified<@observed_at ORDER BY ordinal);
   IF @m IS NOT NULL THROW 51000,@m,1;
   SET @i=1;
   WHILE @i<=(SELECT COUNT(*) FROM @granted)
   BEGIN
    SELECT @sql=N'GRANT EXECUTE ON '+QUOTENAME(schema_name)+N'.'+QUOTENAME(object_name)+N' TO '+QUOTENAME(@grantee)+N';'
    FROM @granted WHERE ordinal=@i;
    EXEC sys.sp_executesql @sql;
    SET @i+=1;
   END;
   SET @grants=(SELECT target AS [object],object_id AS objectId,type,@grantee AS grantee FROM @granted ORDER BY ordinal FOR JSON PATH);
  END;
  SET @i=1;
  WHILE @i<=@count
  BEGIN
   SELECT @sql=N'ENABLE TRIGGER '+QUOTENAME(schema_name)+N'.'+QUOTENAME(trigger_name)+N' ON '+QUOTENAME(schema_name)+N'.'+QUOTENAME(table_name)+N';'
   FROM @guards WHERE ordinal=@i AND was_disabled=0;
   IF @@ROWCOUNT=1 EXEC sys.sp_executesql @sql;
   SET @i+=1;
  END;
  COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
 END CATCH;

 -- The receipt head: the last result set.
 SELECT (SELECT N'declared-change-receipt.v1' AS contractId,@change_id AS changeId,@kind AS changeKind,@authority_ref AS authorityDigest,
  N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@input COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS parametersDigest,
  CONVERT(nvarchar(20),@estate) AS modelId,N'install' AS mode,N'COMMITTED' AS disposition,@count AS guardsRestored,
  JSON_QUERY(@before) AS before,JSON_QUERY(@grants) AS grants
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;
END

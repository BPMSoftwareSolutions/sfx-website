-- ============================== THE REPLACEMENT BODY ==============================
-- Identical to the installed body except the derivation/enforcement block above
-- EXEC model.declare_scenario.
-- =====================================================================
-- model.declare_capability_document
--
-- @document: one sidefx-capability-authority.v1 document.
--
--   {
--     "document": "sidefx-capability-authority.v1",
--     "capabilityId": "<id>",
--     "meaning":  { "intent": "...", "outcome": "..." },          -- optional
--     "cli":      { "display": {...}, "input": {...} },           -- optional
--     "contracts": [ { "id": "<contract id>", "schema": { ... } } ],
--     "scenarios": [ { "scenarioId": ..., "name": ..., "inputId": ...,
--                      "inputContract": ..., "eventId": ..., "eventAuthority": ...,
--                      "outcomeId": ..., "outcomeContract": ...,
--                      "terminal": true, "root": true,
--                      "given": ..., "when": ..., "then": ...,
--                      "operations": [ ... ], "portBindings": [ ... ] } ]
--   }
--
-- Every member is a payload an existing procedure already reads; no new authoring
-- vocabulary is introduced. `scenarios[*]` is the @scenario payload of
-- model.declare_scenario with its @operations and @port_bindings payloads carried
-- inside it.
--
-- @on_unchanged: SKIP (default) returns UNCHANGED when the document's digest is
-- already the current one for this capability id; REAPPLY forces the chain to run.
-- =====================================================================
CREATE   PROCEDURE model.declare_capability_document
  @document     nvarchar(max),
  @on_unchanged nvarchar(20) = N'SKIP'
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;

  IF @document IS NULL OR ISJSON(@document)<>1 THROW 51100,'CAPABILITY_DOCUMENT_INVALID',1;
  IF ISNULL(JSON_VALUE(@document,'$.document'),N'')<>N'sidefx-capability-authority.v1'
    THROW 51100,'CAPABILITY_DOCUMENT_FORMAT_UNSUPPORTED',1;
  IF @on_unchanged NOT IN (N'SKIP',N'REAPPLY') THROW 51100,'ON_UNCHANGED_INVALID',1;

  DECLARE @capability_id nvarchar(400)=JSON_VALUE(@document,'$.capabilityId');
  IF @capability_id IS NULL OR @capability_id=N'' THROW 51100,'CAPABILITY_DOCUMENT_ID_REQUIRED',1;
  IF LEN(@capability_id)>120 THROW 51100,'CAPABILITY_DOCUMENT_ID_TOO_LONG',1;
  IF NOT EXISTS (SELECT 1 FROM OPENJSON(@document,'$.scenarios'))
    THROW 51100,'CAPABILITY_DOCUMENT_SCENARIO_REQUIRED',1;

  DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
  IF @estate IS NULL THROW 51100,'CURRENT_MODEL_NOT_FOUND',1;

  -- The document's own content address, by the same recipe every definition uses.
  DECLARE @bytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),(@document) COLLATE Latin1_General_100_BIN2_UTF8));
  DECLARE @document_digest binary(32)=HASHBYTES('SHA2_256',@bytes);
  DECLARE @document_digest_hex varchar(64)=LOWER(CONVERT(varchar(64),@document_digest,2));
  IF NOT EXISTS (SELECT 1 FROM source.content_object WHERE content_digest=@document_digest)
    INSERT source.content_object(content_digest,content_bytes,byte_length)
      VALUES(@document_digest,@bytes,DATALENGTH(@bytes));

  -- The installed-document ledger. Current-definition selection decides which
  -- document is the installed one; nothing here is read from outside the model.
  DECLARE @installed varchar(64);
  SELECT TOP 1 @installed=JSON_VALUE(d.definition_json,'$.semantics.document_digest')
  FROM analysis.v_selected_semantic_definition d
  WHERE d.estate_model_pk=@estate AND d.object_kind='CAPABILITY_DOCUMENT'
    AND d.namespace_id=(N'sidefx:capability-documents')
    AND d.declared_id=@capability_id;

  IF @installed=@document_digest_hex AND @on_unchanged=N'SKIP'
  BEGIN
    SELECT N'DECLARE_CAPABILITY_DOCUMENT' AS action, N'UNCHANGED' AS disposition,
           @capability_id AS capability_id, @document_digest_hex AS document_digest,
           0 AS contracts_declared, 0 AS scenarios_declared, 0 AS meaning_declared, 0 AS interface_declared;
    RETURN;
  END

  -- 1. The capability shell. Only when it does not already exist: scaffold_capability
  --    with REPLACE deletes and re-creates the capability's rows, which would mint a
  --    fresh capability_version on every install.
  DECLARE @scaffold_id nvarchar(120)=@capability_id;
  IF NOT EXISTS (
    SELECT 1 FROM model.capability c
    JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk AND n.namespace_id=N'sidefx:capabilities'
    JOIN model.estate_capability ec ON ec.capability_pk=c.capability_pk AND ec.estate_model_pk=@estate
    WHERE c.capability_id=@capability_id)
    EXEC model.scaffold_capability @capability_id=@scaffold_id, @on_exists=N'ERROR';

  -- 2. Contracts.
  DECLARE @contracts int=0, @contract_id nvarchar(400), @contract_schema nvarchar(max);
  DECLARE @contract_cursor CURSOR;
  SET @contract_cursor=CURSOR LOCAL FAST_FORWARD FOR
    SELECT JSON_VALUE(value,'$.id'), JSON_QUERY(value,'$.schema') FROM OPENJSON(@document,'$.contracts');
  OPEN @contract_cursor;
  FETCH NEXT FROM @contract_cursor INTO @contract_id, @contract_schema;
  WHILE @@FETCH_STATUS=0
  BEGIN
    IF @contract_id IS NULL OR @contract_schema IS NULL THROW 51100,'CAPABILITY_DOCUMENT_CONTRACT_INCOMPLETE',1;
    EXEC model.declare_contract @id=@contract_id, @schema=@contract_schema;
    SET @contracts+=1;
    FETCH NEXT FROM @contract_cursor INTO @contract_id, @contract_schema;
  END;
  CLOSE @contract_cursor;
  DEALLOCATE @contract_cursor;

  -- 3. Scenarios, with their operations and port bindings.
  DECLARE @scenarios int=0, @scenario nvarchar(max), @operations nvarchar(max), @port_bindings nvarchar(max);
  DECLARE @scenario_cursor CURSOR;
  SET @scenario_cursor=CURSOR LOCAL FAST_FORWARD FOR SELECT value FROM OPENJSON(@document,'$.scenarios');
  OPEN @scenario_cursor;
  FETCH NEXT FROM @scenario_cursor INTO @scenario;
  WHILE @@FETCH_STATUS=0
  BEGIN
    SET @operations=JSON_QUERY(@scenario,'$.operations');
    SET @port_bindings=JSON_QUERY(@scenario,'$.portBindings');
    IF @operations IS NULL THROW 51100,'CAPABILITY_DOCUMENT_OPERATIONS_REQUIRED',1;
    IF @port_bindings IS NULL THROW 51100,'CAPABILITY_DOCUMENT_PORT_BINDINGS_REQUIRED',1;
    -- Outcome variants are the invoked read's real returns. When the scenario
    -- declares none and its outcome contract pins a status enum, derive one
    -- variant per status: the first enum member is the success return, every
    -- other member a real failure. A scenario that declares variants keeps them;
    -- when a status enum exists both forms must agree exactly, so a placeholder
    -- or unmatched variant cannot install.
    DECLARE @read_outcome_contract nvarchar(400)=JSON_VALUE(@scenario,'$.outcomeContract');
    DECLARE @read_contract_schema nvarchar(max)=(
      SELECT JSON_QUERY(value,'$.schema') FROM OPENJSON(@document,'$.contracts')
      WHERE JSON_VALUE(value,'$.id')=@read_outcome_contract COLLATE Latin1_General_100_BIN2);
    IF @read_contract_schema IS NULL
      SELECT TOP 1 @read_contract_schema=CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
      FROM model.contract c
      JOIN model.identity_namespace ns ON ns.namespace_pk=c.namespace_pk AND ns.namespace_id=N'sidefx:contracts'
      JOIN model.contract_version cv ON cv.contract_pk=c.contract_pk
      JOIN model.schema_object so ON so.schema_object_pk=cv.schema_object_pk
      JOIN source.content_object co ON co.content_object_pk=so.content_object_pk
      WHERE c.contract_id=@read_outcome_contract COLLATE Latin1_General_100_BIN2
      ORDER BY cv.contract_version_pk DESC;
    DECLARE @read_status_enum nvarchar(max)=CASE WHEN @read_contract_schema IS NULL THEN NULL
      ELSE JSON_QUERY(@read_contract_schema,'$.properties.status.enum') END;
    IF @read_status_enum IS NOT NULL
    BEGIN
      DECLARE @read_statuses int=(SELECT COUNT(*) FROM OPENJSON(@read_status_enum));
      DECLARE @declared_variants int=(SELECT COUNT(*) FROM OPENJSON(@scenario,'$.variants'));
      DECLARE @unmatched_declared int=0, @unmatched_statuses int=0;
      IF JSON_QUERY(@scenario,'$.variants') IS NULL
        SET @scenario=JSON_MODIFY(@scenario,'$.variants',JSON_QUERY((
          SELECT CASE WHEN e.[key]=0 THEN N'success' ELSE N'failure' END AS classification,
                 CONVERT(nvarchar(400),e.value) AS variantId
          FROM OPENJSON(@read_status_enum) e FOR JSON PATH)));
      ELSE
      BEGIN
        SET @unmatched_declared=(SELECT COUNT(*) FROM OPENJSON(@scenario,'$.variants')
          WITH(variant_id nvarchar(400) COLLATE Latin1_General_100_BIN2 '$.variantId', classification nvarchar(16) COLLATE Latin1_General_100_BIN2 '$.classification') d
          WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(@read_status_enum) e WHERE e.value=d.variant_id COLLATE Latin1_General_100_BIN2));
        SET @unmatched_statuses=(SELECT COUNT(*) FROM OPENJSON(@read_status_enum) e
          WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(@scenario,'$.variants')
            WITH(variant_id nvarchar(400) COLLATE Latin1_General_100_BIN2 '$.variantId', classification nvarchar(16) COLLATE Latin1_General_100_BIN2 '$.classification') d
            WHERE d.variant_id=e.value COLLATE Latin1_General_100_BIN2
              AND ISNULL(d.classification,N'')=CASE WHEN e.[key]=0 THEN N'success' ELSE N'failure' END));
        IF @declared_variants<>@read_statuses OR @unmatched_declared<>0 OR @unmatched_statuses<>0
          THROW 51100,'CAPABILITY_DOCUMENT_OUTCOME_VARIANTS_NOT_READ_STATUSES',1;
      END
    END
    ELSE IF JSON_QUERY(@scenario,'$.variants') IS NULL AND JSON_VALUE(@scenario,'$.terminal')=N'true'
    BEGIN
      -- Without a status enum a terminal scenario still has one real return: the
      -- status const when the outcome contract pins one, otherwise RETURNED (the
      -- value analysis.repair_capability_topology derives).
      DECLARE @read_status_const nvarchar(400);
      SET @read_status_const=CASE WHEN @read_contract_schema IS NULL THEN NULL
        ELSE JSON_VALUE(@read_contract_schema,'$.properties.status.const') END;
      SET @scenario=JSON_MODIFY(@scenario,'$.variants',JSON_QUERY((
        SELECT N'success' AS classification,COALESCE(@read_status_const,N'RETURNED') AS variantId FOR JSON PATH)));
    END
    EXEC model.declare_scenario @capability_id=@capability_id, @scenario=@scenario,
      @operations=@operations, @port_bindings=@port_bindings;
    SET @scenarios+=1;
    FETCH NEXT FROM @scenario_cursor INTO @scenario;
  END;
  CLOSE @scenario_cursor;
  DEALLOCATE @scenario_cursor;

  -- 4. Meaning. author_capability_meaning clears the scaffolded CLI declaration, so
  --    it runs before the interface is declared.
  DECLARE @meaning int=0;
  DECLARE @intent nvarchar(max)=JSON_VALUE(@document,'$.meaning.intent');
  DECLARE @outcome nvarchar(max)=JSON_VALUE(@document,'$.meaning.outcome');
  -- Preserve unchanged selected meaning during a document revision.
  -- Rewriting its existing content address into a later version collides with
  -- the earlier version that already owns that definition.
  DECLARE @selected_meaning nvarchar(max);
  SELECT @selected_meaning=CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
  FROM model.estate_capability ec
  JOIN model.capability c ON c.capability_pk=ec.capability_pk
  JOIN model.identity_namespace ns ON ns.namespace_pk=c.namespace_pk
  JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=ec.semantic_object_definition_pk
  JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
  WHERE ec.estate_model_pk=@estate AND ns.namespace_id=N'sidefx:capabilities'
   AND c.capability_id=@capability_id COLLATE Latin1_General_100_BIN2;
  IF @intent IS NOT NULL AND @outcome IS NOT NULL
   AND (ISNULL(JSON_VALUE(@selected_meaning,'$.semantics.authority.userStory.intent'),N'')<>@intent COLLATE Latin1_General_100_BIN2
    OR ISNULL(JSON_VALUE(@selected_meaning,'$.semantics.authority.userStory.outcome'),N'')<>@outcome COLLATE Latin1_General_100_BIN2
    OR ISNULL(JSON_VALUE(@selected_meaning,'$.semantics.authority.experience.promise'),N'')<>@intent COLLATE Latin1_General_100_BIN2)
  BEGIN
    EXEC model.author_capability_meaning @capability_id=@capability_id, @intent=@intent, @outcome=@outcome;
    SET @meaning=1;
  END

  -- 5. Interface. model.configure_interface inserts its definition unconditionally, so
  --    the declaration it would write is computed here as a predicate only: if that
  --    definition already exists for this capability there is nothing to declare.
  DECLARE @interface int=0;
  DECLARE @cli nvarchar(max)=JSON_QUERY(@document,'$.cli');
  IF @cli IS NOT NULL
  BEGIN
    DECLARE @capSo bigint, @capSod bigint, @curEnv nvarchar(max);
    SELECT @capSo=c.semantic_object_pk, @capSod=ec.semantic_object_definition_pk
    FROM model.capability c
    JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk AND n.namespace_id=N'sidefx:capabilities'
    JOIN model.estate_capability ec ON ec.capability_pk=c.capability_pk AND ec.estate_model_pk=@estate
    WHERE c.capability_id=@capability_id;
    IF @capSod IS NULL THROW 51100,'CAPABILITY_NOT_FOUND',1;
    SELECT @curEnv=CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
    FROM model.semantic_object_definition d
    JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
    WHERE d.semantic_object_definition_pk=@capSod;
    DECLARE @cliEnv nvarchar(max)=JSON_MODIFY(@curEnv,'$.semantics.cli',JSON_QUERY(@cli));
    DECLARE @cliDigest binary(32)=HASHBYTES('SHA2_256',
      CONVERT(varbinary(max),CONVERT(varchar(max),(@cliEnv) COLLATE Latin1_General_100_BIN2_UTF8)));
    IF NOT EXISTS (SELECT 1 FROM model.semantic_object_definition
                   WHERE semantic_object_pk=@capSo AND definition_digest=@cliDigest)
    BEGIN
      EXEC model.configure_interface @capability_id=@scaffold_id, @cli_json=@cli;
      SET @interface=1;
    END
  END

  -- 6. Record the document that produced this declaration. Written through the same
  --    content-addressed writer as every other definition, so a replay of the same
  --    bytes finds the same digest and adds nothing.
  DECLARE @ledger nvarchar(max)=(SELECT @capability_id AS capabilityId,
    @document_digest_hex AS document_digest FOR JSON PATH, WITHOUT_ARRAY_WRAPPER);
  DECLARE @ledger_object bigint, @ledger_definition bigint, @ledger_digest binary(32);
  EXEC model.put_semantic_definition 'CAPABILITY_DOCUMENT', N'sidefx:capability-documents',
    @capability_id, @ledger, @ledger_object OUTPUT, @ledger_definition OUTPUT, @ledger_digest OUTPUT;

  SELECT N'DECLARE_CAPABILITY_DOCUMENT' AS action,
         CASE WHEN @installed IS NULL THEN N'INSTALLED' ELSE N'REDECLARED' END AS disposition,
         @capability_id AS capability_id, @document_digest_hex AS document_digest,
         @contracts AS contracts_declared, @scenarios AS scenarios_declared,
         @meaning AS meaning_declared, @interface AS interface_declared;
END;
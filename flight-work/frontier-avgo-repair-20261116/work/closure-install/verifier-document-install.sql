-- Exact retained full-document handoff through the existing engineering change owner.
DECLARE @ref nvarchar(71)=N'sha256:b6dd7b70f4cb2bc3ff3174fb35c08bcef84936bfedbbc7cf8f48be590ca4d7d0',@bytes varbinary(max),@doc nvarchar(max);
SELECT @bytes=content_bytes FROM source.content_object WHERE content_digest=CONVERT(binary(32),SUBSTRING(@ref,8,64),2);
IF @bytes IS NULL OR N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',@bytes),2))<>@ref THROW 51000,N'CLOSURE_DOCUMENT_DIGEST_MISMATCH',1;
SET @doc=CONVERT(nvarchar(max),CONVERT(varchar(max),@bytes) COLLATE Latin1_General_100_BIN2_UTF8);
DECLARE @cap nvarchar(200)=JSON_VALUE(@doc,N'$.capabilityId'),@is_mcp bit=1,@estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @cap<>N'verify-objective-fulfillment' OR JSON_VALUE(@doc,N'$.document')<>N'sidefx-capability-authority.v1' THROW 51000,N'CLOSURE_DOCUMENT_IDENTITY_MISMATCH',1;
  EXEC model.declare_capability_document @document=@doc;
  -- A source that pins its feature is bound to that feature at the end of this change, not to the one bound before.
  DECLARE @feature_digest nvarchar(80)=JSON_VALUE(@doc,N'$.feature.digest');
  IF @feature_digest IS NULL
    EXEC model.repoint_capability_feature @capability_id=@cap;
  IF @is_mcp=1 EXEC model.set_capability_mcp_tooling N'sidefx:capabilities',@cap,1;
  DECLARE @topology_routing nvarchar(max)=JSON_QUERY(@doc,N'$.routing');
  DECLARE @topology_graph nvarchar(max)=JSON_QUERY(@doc,N'$.executionGraph');
  IF @topology_routing IS NOT NULL OR @topology_graph IS NOT NULL
    EXEC model.declare_capability_topology @capability_id=@cap,@routing=@topology_routing,@execution_graph=@topology_graph;
  EXEC model.carry_capability_transformations @capability_id=@cap,@document=@doc;
  -- The document's example inquiries are written in the same change.
  IF JSON_QUERY(@doc,N'$.inquiries') IS NOT NULL
  BEGIN
    DECLARE @inquiry_doc nvarchar(max)=(SELECT N'sidefx:capabilities' AS namespaceId,
      JSON_QUERY((SELECT @cap AS capabilityId,JSON_QUERY(@doc,N'$.inquiries') AS inquiries FOR JSON PATH)) AS entries FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
    EXEC model.set_capability_inquiry_examples @document=@inquiry_doc;
  END
  -- The feature binding follows the version this change finally selected: the topology and the label above can select a
  -- later capability version than the document's declaration did.
  IF @feature_digest IS NULL
    EXEC model.repoint_capability_feature @capability_id=@cap;
  ELSE
  BEGIN
    -- Feature first: the source pins the feature whose retained bytes it was compiled against. Those exact bytes become the
    -- canonical feature of the selected version, and the change commits only when the no-drift check finds the binding
    -- CONFORMANT; any other answer rolls the whole declaration back.
    DECLARE @feature_bytes TABLE (payload varchar(max) COLLATE Latin1_General_100_BIN2_UTF8);
    INSERT @feature_bytes SELECT co.content_bytes FROM source.content_object co WHERE co.content_digest=TRY_CONVERT(binary(32),SUBSTRING(@feature_digest,8,64),2);
    DECLARE @feature_text nvarchar(max)=(SELECT CONVERT(nvarchar(max),payload) FROM @feature_bytes);
    IF @feature_text IS NULL THROW 51000,N'CAPABILITY_FROM_DSL_FEATURE_NOT_RETAINED',1;
    EXEC model.declare_capability_feature @capability_id=@cap,@feature_text=@feature_text;
    DECLARE @feature_version bigint=(SELECT TOP (1) fv.feature_version_pk FROM model.feature_version fv
      JOIN model.capability c ON c.capability_pk=fv.capability_pk
      JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk AND n.namespace_id=N'sidefx:capabilities'
      JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=fv.semantic_object_definition_pk
      JOIN source.content_object env ON env.content_object_pk=d.canonical_content_pk
      WHERE c.capability_id=@cap COLLATE Latin1_General_100_BIN2
        AND JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),env.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N'$.semantics.content_digest')=SUBSTRING(@feature_digest,8,64)
      ORDER BY fv.feature_version_pk DESC);
    IF @feature_version IS NULL THROW 51000,N'CAPABILITY_FROM_DSL_FEATURE_NOT_DECLARED',1;
    EXEC model.repoint_capability_feature @capability_id=@cap,@feature_version_pk=@feature_version;
    DECLARE @conformance nvarchar(max)=NULL,@conformance_request nvarchar(max)=(SELECT @cap AS capabilityId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
    EXEC analysis.check_capability_feature_conformance @input=@conformance_request,@estate_model_pk=@estate,@result=@conformance OUTPUT,@emit=0;
    SELECT N'capability_feature_conformance' AS result_set,JSON_VALUE(@conformance,N'$.status') AS status,
      JSON_VALUE(@conformance,N'$.summary.signature') AS signature,@feature_digest AS feature_digest,@feature_version AS feature_version_pk;
    IF ISNULL(JSON_VALUE(@conformance,N'$.status'),N'')<>N'CONFORMANT'
    BEGIN
      DECLARE @drift nvarchar(2048)=N'CAPABILITY_FROM_DSL_FEATURE_DRIFT: '+ISNULL(JSON_VALUE(@conformance,N'$.summary.signature'),N'(the check returned nothing)');
      THROW 51000,@drift,1;
    END
  END


DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@authorityRef nvarchar(80),@authority nvarchar(max);
SELECT TOP(1) @authorityRef=JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N'$.semantics.contentDigest')
 FROM model.semantic_object so JOIN model.identity_namespace n ON n.namespace_pk=so.namespace_pk
 JOIN model.semantic_object_definition d ON d.semantic_object_pk=so.semantic_object_pk
 JOIN model.estate_definition ed ON ed.semantic_object_definition_pk=d.semantic_object_definition_pk AND ed.estate_model_pk=@estate
 JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
 WHERE so.object_kind=N'AUTHORITY' AND n.namespace_id=N'sidefx:authorities' AND so.declared_id=N'sda-kernel-boot-data-access.v1'
 ORDER BY d.semantic_object_definition_pk DESC;
SELECT @authority=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=CONVERT(binary(32),REPLACE(@authorityRef,N'sha256:',N''),2)
 AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
SELECT (SELECT @authorityRef authorityDigest,
 JSON_QUERY((SELECT JSON_VALUE(k.value,'$.changeKind') changeKind,JSON_VALUE(k.value,'$.payloadContract') payloadContract,
  JSON_VALUE(a.value,'$.privileges.executeProcedure.name') installerProcedure,
  JSON_QUERY(k.value) declaration,JSON_QUERY(a.value) admission,
  JSON_QUERY((SELECT c.value FROM OPENJSON(@authority,'$.changeContracts') c WHERE c.[key]=JSON_VALUE(k.value,'$.payloadContract'))) payloadSchema
  FROM OPENJSON(@authority,'$.changeKinds') k LEFT JOIN OPENJSON(@authority,'$.changeAdmissions') a ON JSON_VALUE(a.value,'$.admissionId')=JSON_VALUE(k.value,'$.admissionId')
  WHERE JSON_VALUE(a.value,'$.privileges.executeProcedure.name') IN(N'model.declare_capability_document',N'analysis.engineering_change_apply')
  FOR JSON PATH,INCLUDE_NULL_VALUES)) matchingKinds,
 JSON_QUERY((SELECT n.name,OBJECT_DEFINITION(OBJECT_ID(n.name)) definition FROM (VALUES(N'model.declare_capability_document'),(N'analysis.engineering_change_apply')) n(name) FOR JSON PATH,INCLUDE_NULL_VALUES)) installerSources,
 JSON_QUERY((SELECT s.name schemaName,o.name,m.definition FROM sys.sql_modules m JOIN sys.objects o ON o.object_id=m.object_id JOIN sys.schemas s ON s.schema_id=o.schema_id
  WHERE m.definition LIKE N'%financial-data%' AND m.definition LIKE N'%statistics%' ORDER BY s.name,o.name FOR JSON PATH)) ledgerSources
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;

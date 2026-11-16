DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@authorityRef nvarchar(80),@authority nvarchar(max),@computedDigest nvarchar(71);
SELECT TOP(1) @authorityRef=JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N'$.semantics.contentDigest')
 FROM model.semantic_object so JOIN model.identity_namespace n ON n.namespace_pk=so.namespace_pk
 JOIN model.semantic_object_definition d ON d.semantic_object_pk=so.semantic_object_pk
 JOIN model.estate_definition ed ON ed.semantic_object_definition_pk=d.semantic_object_definition_pk AND ed.estate_model_pk=@estate
 JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
 WHERE so.object_kind=N'AUTHORITY' AND n.namespace_id=N'sidefx:authorities' AND so.declared_id=N'sda-kernel-boot-data-access.v1'
 ORDER BY d.semantic_object_definition_pk DESC;
-- The installed owner performs this lookup without a raw-byte hash predicate.
-- Report both identities as observed; do not reinterpret current authority.
SELECT @authority=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),
 @computedDigest=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',content_bytes),2))
 FROM source.content_object WHERE content_digest=CONVERT(binary(32),REPLACE(@authorityRef,N'sha256:',N''),2);
SELECT (SELECT @authorityRef authorityDigest,@computedDigest computedContentDigest,
 JSON_QUERY((SELECT JSON_VALUE(k.value,'$.changeKind') changeKind,JSON_VALUE(k.value,'$.payloadContract') payloadContract,
  JSON_VALUE(a.value,'$.privileges.executeProcedure.name') installerProcedure
  FROM OPENJSON(@authority,'$.changeKinds') k LEFT JOIN OPENJSON(@authority,'$.changeAdmissions') a ON JSON_VALUE(a.value,'$.admissionId')=JSON_VALUE(k.value,'$.admissionId')
  FOR JSON PATH,INCLUDE_NULL_VALUES)) admittedKinds,
 JSON_QUERY((SELECT JSON_VALUE(k.value,'$.changeKind') changeKind,JSON_VALUE(k.value,'$.payloadContract') payloadContract,
  JSON_VALUE(a.value,'$.privileges.executeProcedure.name') installerProcedure,JSON_QUERY(k.value) declaration,JSON_QUERY(a.value) admission,
  JSON_QUERY((SELECT c.value FROM OPENJSON(@authority,'$.changeContracts') c WHERE c.[key]=JSON_VALUE(k.value,'$.payloadContract'))) payloadSchema
  FROM OPENJSON(@authority,'$.changeKinds') k LEFT JOIN OPENJSON(@authority,'$.changeAdmissions') a ON JSON_VALUE(a.value,'$.admissionId')=JSON_VALUE(k.value,'$.admissionId')
  WHERE JSON_VALUE(a.value,'$.privileges.executeProcedure.name') IN(N'model.declare_capability_document',N'analysis.engineering_change_apply')
  FOR JSON PATH,INCLUDE_NULL_VALUES)) matchingKinds
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) value;

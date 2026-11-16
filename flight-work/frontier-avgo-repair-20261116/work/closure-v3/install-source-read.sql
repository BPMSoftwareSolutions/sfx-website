DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
DECLARE @selected TABLE(objectKind nvarchar(100),namespaceId nvarchar(400),declaredId nvarchar(400),definitionJson nvarchar(max));
INSERT @selected SELECT object_kind,namespace_id,declared_id,definition_json FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND namespace_id IN(N'sidefx:capability:analyze-financial-position',N'sidefx:capability:deliver-estate-artifact');
SELECT (SELECT
 JSON_QUERY((SELECT n.name,OBJECT_DEFINITION(OBJECT_ID(n.name)) definition FROM (VALUES(N'model.apply_declared_change'),(N'model.apply_capability_from_dsl')) n(name) FOR JSON PATH,INCLUDE_NULL_VALUES)) writerSources,
 JSON_QUERY((SELECT a.artifact_kind artifactKind,N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2)) contentDigest,
  JSON_QUERY(x.j,'$.originalRequest') originalRequest,JSON_VALUE(x.j,'$.action') action,JSON_VALUE(x.j,'$.control.objectiveState.contract.body.entryKind') entryKind,
  JSON_QUERY(x.j,'$.control.objectiveState.contract.body.meaning') meaning,JSON_VALUE(x.j,'$.control.objectiveState.contract.revisionDigest') objectiveRevision,
  JSON_QUERY(x.j,'$.control.objectiveState') objectiveState
  FROM (SELECT a.*,ROW_NUMBER() OVER(PARTITION BY artifact_kind ORDER BY content_artifact_pk DESC) rn FROM model.content_artifact a
   WHERE artifact_kind IN(N'objective-pursuit:bd456550-d3d7-4a15-817e-87b2c8c5f021#1',N'objective-pursuit:bd456550-d3d7-4a15-817e-87b2c8c5f021#2')) a
  JOIN source.content_object c ON c.content_digest=a.content_digest
  CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
  WHERE a.rn=1 AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest FOR JSON PATH,INCLUDE_NULL_VALUES)) originalEntry,
 JSON_QUERY((SELECT objectKind,namespaceId,declaredId,definitionJson FROM @selected ORDER BY namespaceId,objectKind,declaredId FOR JSON PATH)) selectedDefinitions,
 JSON_QUERY((SELECT s.name+N'.'+o.name name,m.definition FROM sys.sql_modules m JOIN sys.objects o ON o.object_id=m.object_id JOIN sys.schemas s ON s.schema_id=o.schema_id
  WHERE EXISTS(SELECT 1 FROM @selected p WHERE p.objectKind=N'PORT' AND CHARINDEX(s.name+N'.'+o.name,JSON_VALUE(p.definitionJson,'$.semantics.configuration.statement'))>0)
  ORDER BY s.name,o.name FOR JSON PATH)) boundProcedureSources,
 JSON_QUERY((SELECT c.capability_id capabilityId,ct.contract_id contractId,
  JSON_QUERY(CONVERT(nvarchar(max),CONVERT(varchar(max),sc.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) [schema]
  FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk
  JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
  JOIN model.capability_root_scenario r ON r.capability_version_pk=ec.capability_version_pk
  JOIN model.capability_scenario cs ON cs.capability_version_pk=r.capability_version_pk AND cs.scenario_pk=r.scenario_pk
  JOIN model.scenario_outcome_contract oc ON oc.scenario_version_pk=cs.scenario_version_pk
  JOIN model.contract_version cv ON cv.contract_version_pk=oc.contract_version_pk JOIN model.contract ct ON ct.contract_pk=cv.contract_pk
  JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=cv.semantic_object_definition_pk
  JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
  CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) definitionRow(j)
  JOIN source.content_object sc ON sc.content_digest=TRY_CONVERT(binary(32),JSON_VALUE(definitionRow.j,'$.semantics.schema_digest'),2)
  WHERE ec.estate_model_pk=@estate AND n.namespace_id=N'sidefx:capabilities' AND c.capability_id IN(N'analyze-financial-position',N'deliver-estate-artifact')
   AND HASHBYTES('SHA2_256',co.content_bytes)=co.content_digest AND HASHBYTES('SHA2_256',sc.content_bytes)=sc.content_digest FOR JSON PATH)) outcomeContracts
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;

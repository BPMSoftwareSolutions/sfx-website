SELECT (SELECT
 N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')))),2)) installedControllerDigest,
 JSON_QUERY((SELECT a.artifact_kind artifactKind,N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2)) contentDigest,
 JSON_QUERY(x.j) retainedTurn
 FROM (SELECT a.*,ROW_NUMBER() OVER(PARTITION BY artifact_kind ORDER BY content_artifact_pk DESC) rn FROM model.content_artifact a
 WHERE artifact_kind IN(N'objective-pursuit:611bcfe7-75a6-482a-9d61-05c80d0dde4f#2',N'objective-pursuit:611bcfe7-75a6-482a-9d61-05c80d0dde4f#3',N'objective-pursuit:611bcfe7-75a6-482a-9d61-05c80d0dde4f#4')) a
 JOIN source.content_object c ON c.content_digest=a.content_digest
 CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
 WHERE a.rn=1 AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest
 FOR JSON PATH)) turns
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;

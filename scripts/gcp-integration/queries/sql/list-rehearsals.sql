SET NOCOUNT ON;
-- list-rehearsals (docs/incident-operations-plan.md 3.5, U19): the reliability scenarios the caller's retained runs
-- answered, each at its highest retained revision, and a page of the rehearsals run of them, newest first, each at its
-- latest retained revision. The records are the caller's runs' whole outcomes in the run evidence store (evidence.run
-- with evidence.run_completion) naming reliability-scenario.v1 or reliability-rehearsal.v1. Answers rehearsal-list.v1.
DECLARE @p uniqueidentifier=TRY_CONVERT(uniqueidentifier,JSON_VALUE(@input,N'$.principalId'));
DECLARE @sc nvarchar(4000)=JSON_VALUE(@input,N'$.scenarioId');
DECLARE @n int=COALESCE(TRY_CONVERT(int,JSON_VALUE(@input,N'$.limit')),50);
DECLARE @o int=COALESCE(TRY_CONVERT(int,JSON_VALUE(@input,N'$.offset')),0);
IF @p IS NULL OR @n NOT BETWEEN 1 AND 100 OR @o NOT BETWEEN 0 AND 100000 OR LEN(@sc)>120
BEGIN SELECT N'{"contractId":"rehearsal-list.v1","status":"INVALID_REQUEST"}' AS value; RETURN; END;
DECLARE @at varchar(28)=CONVERT(varchar(27),SYSUTCDATETIME(),126)+'Z';
DECLARE @r TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,contract_id nvarchar(40) NOT NULL,record_key nvarchar(4000) NULL,scenario_id nvarchar(4000) NULL,output_json nvarchar(max) NOT NULL);
INSERT @r SELECT c.run_id,c.completed_at,k.contract_id,
  CASE k.contract_id WHEN N'reliability-scenario.v1' THEN JSON_VALUE(c.output_json,N'$.scenarioId') ELSE JSON_VALUE(c.output_json,N'$.rehearsalId') END,
  CASE k.contract_id WHEN N'reliability-scenario.v1' THEN JSON_VALUE(c.output_json,N'$.scenarioId') ELSE JSON_VALUE(c.output_json,N'$.scenario') END,
  c.output_json
 FROM evidence.run r WITH (NOLOCK)
 INNER JOIN evidence.run_completion c WITH (NOLOCK) ON c.run_id=r.run_id
 CROSS APPLY (SELECT JSON_VALUE(c.output_json,N'$.contractId') AS contract_id) k
 WHERE r.principal_id=@p AND c.output_json IS NOT NULL AND k.contract_id IN (N'reliability-scenario.v1',N'reliability-rehearsal.v1');
WITH latest AS (
  SELECT run_id,completed_at,contract_id,record_key,scenario_id,output_json,
   ROW_NUMBER() OVER (PARTITION BY contract_id,record_key ORDER BY TRY_CONVERT(int,JSON_VALUE(output_json,N'$.revision')) DESC,completed_at DESC,run_id DESC) AS k
  FROM @r WHERE record_key IS NOT NULL AND (@sc IS NULL OR scenario_id=@sc)),
shown AS (
  SELECT run_id,completed_at,contract_id,record_key,scenario_id,output_json,
   CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(completed_at,'+00:00')),126)+'Z' AS retained_at,
   'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS record_digest
  FROM latest WHERE k=1)
SELECT (SELECT N'rehearsal-list.v1' AS contractId,N'READ' AS status,LOWER(CONVERT(nvarchar(36),@p)) AS principalId,@at AS readAt,
  JSON_QUERY(ISNULL((SELECT TOP (100) record_key AS scenarioId,TRY_CONVERT(int,JSON_VALUE(output_json,N'$.revision')) AS revision,
     run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM shown WHERE contract_id=N'reliability-scenario.v1' ORDER BY record_key FOR JSON PATH),N'[]')) AS scenarios,
  (SELECT COUNT(*) FROM shown WHERE contract_id=N'reliability-rehearsal.v1') AS [count],
  JSON_QUERY(ISNULL((SELECT record_key AS rehearsalId,scenario_id AS scenarioId,JSON_VALUE(output_json,N'$.at') AS [at],
     run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM shown WHERE contract_id=N'reliability-rehearsal.v1' ORDER BY JSON_VALUE(output_json,N'$.at') DESC,record_key
    OFFSET @o ROWS FETCH NEXT @n ROWS ONLY FOR JSON PATH),N'[]')) AS rehearsals
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;

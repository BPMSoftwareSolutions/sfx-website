SET NOCOUNT ON;
-- read-rehearsal (docs/incident-operations-plan.md 3.5, U19): one rehearsal of the caller's retained runs at its latest
-- retained revision, and the scenario revision it rehearsed (its scenario and scenarioRevision), or null when that
-- revision is not retained. The records are the caller's runs' whole outcomes in the run evidence store (evidence.run
-- with evidence.run_completion). NOT_FOUND when none of the caller's retained runs answered the rehearsal. Answers
-- rehearsal-read.v1.
DECLARE @p uniqueidentifier=TRY_CONVERT(uniqueidentifier,JSON_VALUE(@input,N'$.principalId'));
DECLARE @id nvarchar(4000)=LOWER(JSON_VALUE(@input,N'$.rehearsalId'));
IF @p IS NULL OR LEN(@id)<>36 OR TRY_CONVERT(uniqueidentifier,@id) IS NULL
BEGIN SELECT N'{"contractId":"rehearsal-read.v1","status":"INVALID_REQUEST"}' AS value; RETURN; END;
DECLARE @at varchar(28)=CONVERT(varchar(27),SYSUTCDATETIME(),126)+'Z';
DECLARE @r TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,contract_id nvarchar(40) NOT NULL,record_key nvarchar(4000) NULL,output_json nvarchar(max) NOT NULL);
INSERT @r SELECT c.run_id,c.completed_at,k.contract_id,
  CASE k.contract_id WHEN N'reliability-scenario.v1' THEN JSON_VALUE(c.output_json,N'$.scenarioId') ELSE JSON_VALUE(c.output_json,N'$.rehearsalId') END,
  c.output_json
 FROM evidence.run r WITH (NOLOCK)
 INNER JOIN evidence.run_completion c WITH (NOLOCK) ON c.run_id=r.run_id
 CROSS APPLY (SELECT JSON_VALUE(c.output_json,N'$.contractId') AS contract_id) k
 WHERE r.principal_id=@p AND c.output_json IS NOT NULL AND k.contract_id IN (N'reliability-scenario.v1',N'reliability-rehearsal.v1');
DECLARE @reh nvarchar(max),@run varchar(128),@done datetimeoffset(7);
SELECT TOP (1) @reh=output_json,@run=run_id,@done=completed_at FROM @r
 WHERE contract_id=N'reliability-rehearsal.v1' AND record_key=@id ORDER BY completed_at DESC,run_id DESC;
IF @reh IS NULL
BEGIN SELECT N'{"contractId":"rehearsal-read.v1","status":"NOT_FOUND"}' AS value; RETURN; END;
DECLARE @sid nvarchar(4000)=JSON_VALUE(@reh,N'$.scenario');
DECLARE @rev int=TRY_CONVERT(int,JSON_VALUE(@reh,N'$.scenarioRevision'));
SELECT (SELECT N'rehearsal-read.v1' AS contractId,N'READ' AS status,LOWER(CONVERT(nvarchar(36),@p)) AS principalId,@at AS readAt,
  JSON_QUERY((SELECT @id AS rehearsalId,@sid AS scenarioId,JSON_VALUE(@reh,N'$.at') AS [at],@run AS [run],
     CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(@done,'+00:00')),126)+'Z' AS retainedAt,
     'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@reh COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
     JSON_QUERY(@reh) AS [record]
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS rehearsal,
  JSON_QUERY((SELECT TOP (1) record_key AS scenarioId,TRY_CONVERT(int,JSON_VALUE(output_json,N'$.revision')) AS revision,run_id AS [run],
     CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(completed_at,'+00:00')),126)+'Z' AS retainedAt,
     'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
     JSON_QUERY(output_json) AS [record]
    FROM @r WHERE contract_id=N'reliability-scenario.v1' AND record_key=@sid AND TRY_CONVERT(int,JSON_VALUE(output_json,N'$.revision'))=@rev
    ORDER BY completed_at DESC,run_id DESC FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS scenario
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) AS value;

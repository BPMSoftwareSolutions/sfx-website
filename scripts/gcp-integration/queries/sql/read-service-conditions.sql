SET NOCOUNT ON;
-- read-service-conditions (docs/incident-operations-plan.md 3.5, U20): each service the caller's retained records cover,
-- or the one asked for, with whether it is observed and since when, its latest condition, its latest signals and its
-- alert channels. The records are the caller's runs' whole outcomes in the run evidence store (evidence.run with
-- evidence.run_completion), each naming its contract; an identity's current record is its latest retained one. A
-- service asked for with nothing retained is unobserved with since null. Answers service-conditions.v1.
DECLARE @p uniqueidentifier=TRY_CONVERT(uniqueidentifier,JSON_VALUE(@input,N'$.principalId'));
DECLARE @svc nvarchar(4000)=JSON_VALUE(@input,N'$.service');
DECLARE @sl int=COALESCE(TRY_CONVERT(int,JSON_VALUE(@input,N'$.signalLimit')),50);
IF @p IS NULL OR @sl NOT BETWEEN 1 AND 200 OR LEN(@svc)>120
BEGIN SELECT N'{"contractId":"service-conditions.v1","status":"INVALID_REQUEST"}' AS value; RETURN; END;
DECLARE @at varchar(28)=CONVERT(varchar(27),SYSUTCDATETIME(),126)+'Z';
DECLARE @r TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,contract_id nvarchar(40) NOT NULL,service nvarchar(4000) NULL,record_key nvarchar(4000) NULL,output_json nvarchar(max) NOT NULL);
INSERT @r SELECT c.run_id,c.completed_at,k.contract_id,JSON_VALUE(c.output_json,N'$.service'),
  CASE k.contract_id WHEN N'service-condition.v1' THEN JSON_VALUE(c.output_json,N'$.service') WHEN N'service-signal.v1' THEN JSON_VALUE(c.output_json,N'$.signalId') ELSE JSON_VALUE(c.output_json,N'$.channelId') END,
  c.output_json
 FROM evidence.run r WITH (NOLOCK)
 INNER JOIN evidence.run_completion c WITH (NOLOCK) ON c.run_id=r.run_id
 CROSS APPLY (SELECT JSON_VALUE(c.output_json,N'$.contractId') AS contract_id) k
 WHERE r.principal_id=@p AND c.output_json IS NOT NULL
  AND k.contract_id IN (N'service-condition.v1',N'service-signal.v1',N'signal-channel.v1')
  AND (@svc IS NULL OR JSON_VALUE(c.output_json,N'$.service')=@svc);
WITH latest AS (
  SELECT run_id,completed_at,contract_id,service,output_json,
   ROW_NUMBER() OVER (PARTITION BY contract_id,record_key ORDER BY completed_at DESC,run_id DESC) AS k
  FROM @r WHERE service IS NOT NULL AND record_key IS NOT NULL),
covered AS (SELECT service FROM @r WHERE service IS NOT NULL UNION SELECT @svc WHERE @svc IS NOT NULL),
facts AS (
  SELECT s.service,l.run_id,l.completed_at,l.output_json,
   CAST(CASE WHEN l.output_json IS NULL THEN 0
    WHEN COALESCE(JSON_VALUE(l.output_json,N'$.observed'),CASE WHEN JSON_VALUE(l.output_json,N'$.state')=N'UNOBSERVED' THEN N'false' ELSE N'true' END)=N'true' THEN 1
    ELSE 0 END AS bit) AS observed
  FROM covered s LEFT JOIN latest l ON l.service=s.service AND l.contract_id=N'service-condition.v1' AND l.k=1)
SELECT (SELECT N'service-conditions.v1' AS contractId,N'READ' AS status,LOWER(CONVERT(nvarchar(36),@p)) AS principalId,@at AS readAt,
  JSON_QUERY(ISNULL((SELECT TOP (200) f.service,f.observed,
     CASE WHEN f.observed=0 THEN JSON_VALUE(f.output_json,N'$.since') END AS since,
     JSON_VALUE(f.output_json,N'$.observedAt') AS observedAt,
     JSON_QUERY(CASE WHEN f.output_json IS NOT NULL THEN (SELECT f.run_id AS [run],
       CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(f.completed_at,'+00:00')),126)+'Z' AS retainedAt,
       'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),f.output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
       JSON_QUERY(f.output_json) AS [record] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END) AS [condition],
     JSON_QUERY(ISNULL((SELECT TOP (@sl) g.run_id AS [run],
       CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(g.completed_at,'+00:00')),126)+'Z' AS retainedAt,
       'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),g.output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
       JSON_QUERY(g.output_json) AS [record]
      FROM latest g WHERE g.contract_id=N'service-signal.v1' AND g.k=1 AND g.service=f.service
      ORDER BY JSON_VALUE(g.output_json,N'$.observedAt') DESC,g.run_id DESC FOR JSON PATH),N'[]')) AS signals,
     JSON_QUERY(ISNULL((SELECT TOP (20) h.run_id AS [run],
       CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(h.completed_at,'+00:00')),126)+'Z' AS retainedAt,
       'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),h.output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
       JSON_QUERY(h.output_json) AS [record]
      FROM latest h WHERE h.contract_id=N'signal-channel.v1' AND h.k=1 AND h.service=f.service
      ORDER BY h.completed_at DESC,h.run_id DESC FOR JSON PATH),N'[]')) AS channels
    FROM facts f ORDER BY f.service FOR JSON PATH,INCLUDE_NULL_VALUES),N'[]')) AS services
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;

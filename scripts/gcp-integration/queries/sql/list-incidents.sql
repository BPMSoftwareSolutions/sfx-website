SET NOCOUNT ON;
-- list-incidents (docs/incident-operations-plan.md 3.5, U19): the incidents the caller's retained runs answered, each at
-- its latest retained revision, active first then newest, with the facts the estate issues from the record (observed
-- and since, closed, restorationVerified) and its accountable owner. The records are the caller's runs' whole outcomes in
-- the run evidence store (evidence.run with evidence.run_completion) naming incident.v1. Answers incident-list.v1.
DECLARE @p uniqueidentifier=TRY_CONVERT(uniqueidentifier,JSON_VALUE(@input,N'$.principalId'));
DECLARE @svc nvarchar(4000)=JSON_VALUE(@input,N'$.service');
DECLARE @cohort nvarchar(4000)=JSON_VALUE(@input,N'$.cohort');
DECLARE @closed nvarchar(4000)=JSON_VALUE(@input,N'$.closed');
DECLARE @n int=COALESCE(TRY_CONVERT(int,JSON_VALUE(@input,N'$.limit')),50);
DECLARE @o int=COALESCE(TRY_CONVERT(int,JSON_VALUE(@input,N'$.offset')),0);
IF @p IS NULL OR @n NOT BETWEEN 1 AND 100 OR @o NOT BETWEEN 0 AND 100000 OR LEN(@svc)>120 OR @cohort NOT IN (N'SERVICE',N'REHEARSAL') OR @closed NOT IN (N'true',N'false')
BEGIN SELECT N'{"contractId":"incident-list.v1","status":"INVALID_REQUEST"}' AS value; RETURN; END;
DECLARE @at varchar(28)=CONVERT(varchar(27),SYSUTCDATETIME(),126)+'Z';
DECLARE @r TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,incident_id nvarchar(4000) NULL,output_json nvarchar(max) NOT NULL);
INSERT @r SELECT c.run_id,c.completed_at,JSON_VALUE(c.output_json,N'$.incidentId'),c.output_json
 FROM evidence.run r WITH (NOLOCK)
 INNER JOIN evidence.run_completion c WITH (NOLOCK) ON c.run_id=r.run_id
 WHERE r.principal_id=@p AND c.output_json IS NOT NULL AND JSON_VALUE(c.output_json,N'$.contractId')=N'incident.v1';
WITH latest AS (
  SELECT run_id,completed_at,incident_id,output_json,ROW_NUMBER() OVER (PARTITION BY incident_id ORDER BY completed_at DESC,run_id DESC) AS k
  FROM @r WHERE incident_id IS NOT NULL),
facts AS (
  SELECT l.run_id,l.completed_at,l.incident_id,l.output_json,
   JSON_VALUE(l.output_json,N'$.service') AS service,JSON_VALUE(l.output_json,N'$.cohort') AS cohort,
   JSON_VALUE(l.output_json,N'$.establishedAt') AS established_at,JSON_VALUE(l.output_json,N'$.closedAt') AS closed_at,
   CAST(CASE WHEN COALESCE(JSON_VALUE(l.output_json,N'$.condition.observed'),CASE WHEN JSON_VALUE(l.output_json,N'$.condition.state')=N'UNOBSERVED' THEN N'false' ELSE N'true' END)=N'true' THEN 1 ELSE 0 END AS bit) AS observed,
   CAST(CASE WHEN JSON_VALUE(l.output_json,N'$.closedAt') IS NULL THEN 0 ELSE 1 END AS bit) AS closed,
   CAST(CASE WHEN COALESCE(JSON_VALUE(l.output_json,N'$.recovery.verified'),CASE WHEN JSON_VALUE(l.output_json,N'$.recovery.state')=N'VERIFIED' THEN N'true' ELSE N'false' END)=N'true' THEN 1 ELSE 0 END AS bit) AS verified
  FROM latest l WHERE l.k=1),
chosen AS (
  SELECT * FROM facts
  WHERE (@svc IS NULL OR service=@svc) AND (@cohort IS NULL OR cohort=@cohort)
   AND (@closed IS NULL OR closed=CASE WHEN @closed=N'true' THEN 1 ELSE 0 END))
SELECT (SELECT N'incident-list.v1' AS contractId,N'READ' AS status,LOWER(CONVERT(nvarchar(36),@p)) AS principalId,@at AS readAt,
  (SELECT COUNT(*) FROM chosen) AS [count],
  JSON_QUERY(ISNULL((SELECT x.incident_id AS incidentId,x.service,x.cohort,JSON_VALUE(x.output_json,N'$.title') AS title,
     JSON_QUERY(x.output_json,N'$.owner') AS owner,x.established_at AS establishedAt,x.closed_at AS closedAt,
     x.observed,CASE WHEN x.observed=0 THEN JSON_VALUE(x.output_json,N'$.condition.at') END AS since,
     x.closed,x.verified AS restorationVerified,x.run_id AS [run],
     CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(x.completed_at,'+00:00')),126)+'Z' AS retainedAt,
     'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),x.output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
     JSON_QUERY(x.output_json) AS [record]
    FROM chosen x ORDER BY x.closed,x.established_at DESC,x.incident_id
    OFFSET @o ROWS FETCH NEXT @n ROWS ONLY FOR JSON PATH,INCLUDE_NULL_VALUES),N'[]')) AS incidents
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;

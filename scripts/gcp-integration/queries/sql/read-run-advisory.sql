SET NOCOUNT ON;
-- read-run-advisory (docs/incident-operations-plan.md 3.5, U21, RD8): the advisories retained about one of the caller's
-- own runs, newest first. The run must be the caller's (evidence.run), else NOT_FOUND without saying whose it is. The
-- advisories are the run-advisory.v1 outcomes, of any run completed since that run was admitted, that name it: a record
-- made for the person whose run it is, which names nothing of an incident's inside (RI10). Answers run-advisory-read.v1.
DECLARE @p uniqueidentifier=TRY_CONVERT(uniqueidentifier,JSON_VALUE(@input,N'$.principalId'));
DECLARE @id nvarchar(4000)=LOWER(JSON_VALUE(@input,N'$.runId'));
IF @p IS NULL OR LEN(@id)<>36 OR TRY_CONVERT(uniqueidentifier,@id) IS NULL
BEGIN SELECT N'{"contractId":"run-advisory-read.v1","status":"INVALID_REQUEST"}' AS value; RETURN; END;
DECLARE @admitted datetimeoffset(7)=(SELECT r.admitted_at FROM evidence.run r WITH (NOLOCK) WHERE r.run_id=CONVERT(varchar(128),@id) AND r.principal_id=@p);
IF @admitted IS NULL
BEGIN SELECT N'{"contractId":"run-advisory-read.v1","status":"NOT_FOUND"}' AS value; RETURN; END;
DECLARE @at varchar(28)=CONVERT(varchar(27),SYSUTCDATETIME(),126)+'Z';
DECLARE @a TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,output_json nvarchar(max) NOT NULL);
INSERT @a SELECT c.run_id,c.completed_at,c.output_json
 FROM evidence.run_completion c WITH (NOLOCK)
 WHERE c.completed_at>=@admitted AND c.output_json IS NOT NULL
  AND JSON_VALUE(c.output_json,N'$.contractId')=N'run-advisory.v1' AND JSON_VALUE(c.output_json,N'$.run')=@id;
SELECT (SELECT N'run-advisory-read.v1' AS contractId,N'READ' AS status,LOWER(CONVERT(nvarchar(36),@p)) AS principalId,@id AS runId,@at AS readAt,
  (SELECT COUNT(*) FROM @a) AS [count],
  JSON_QUERY(ISNULL((SELECT TOP (20) run_id AS [run],
     CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(completed_at,'+00:00')),126)+'Z' AS retainedAt,
     'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
     JSON_QUERY(output_json) AS [record]
    FROM @a ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS advisories
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;

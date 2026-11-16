SET NOCOUNT ON;
-- read-program-decision (docs/consumer-stability-audit.md F02, migration step 2; track PA): the latest decision the estate
-- retained about the caller's progression through one program. The decision is the newest program-decision.v1 outcome, of
-- the caller's own runs (evidence.run), that names the caller and the program: a record of the estate's assessment, never
-- computed here. Answers program-decision-read.v1: READ with the decision, its run, when that run completed and the
-- record's digest, or READ with null when none was retained; INVALID_REQUEST for a request the statement cannot read.
DECLARE @p uniqueidentifier=TRY_CONVERT(uniqueidentifier,JSON_VALUE(@input,N'$.principalId'));
DECLARE @g nvarchar(4000)=JSON_VALUE(@input,N'$.programId');
IF @p IS NULL OR @g IS NULL OR LEN(@g)<1 OR LEN(@g)>64 OR @g LIKE N'%[^A-Za-z0-9_-]%' OR LEFT(@g,1) LIKE N'[^A-Za-z0-9]'
BEGIN SELECT N'{"contractId":"program-decision-read.v1","status":"INVALID_REQUEST"}' AS value; RETURN; END;
DECLARE @me nvarchar(36)=LOWER(CONVERT(nvarchar(36),@p));
DECLARE @at varchar(28)=CONVERT(varchar(27),SYSUTCDATETIME(),126)+'Z';
DECLARE @d TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,output_json nvarchar(max) NOT NULL);
INSERT @d SELECT TOP (1) c.run_id,c.completed_at,c.output_json
 FROM evidence.run_completion c WITH (NOLOCK)
 JOIN evidence.run r WITH (NOLOCK) ON r.run_id=c.run_id AND r.principal_id=@p
 WHERE c.output_json IS NOT NULL
  AND JSON_VALUE(c.output_json,N'$.contractId')=N'program-decision.v1'
  AND JSON_VALUE(c.output_json,N'$.programId')=@g
  AND JSON_VALUE(c.output_json,N'$.principalId')=@me
 ORDER BY c.completed_at DESC,c.run_id DESC;
SELECT (SELECT N'program-decision-read.v1' AS contractId,N'READ' AS status,@me AS principalId,@g AS programId,@at AS readAt,
  JSON_QUERY((SELECT TOP (1) run_id AS [run],
     CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(completed_at,'+00:00')),126)+'Z' AS retainedAt,
     'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS recordDigest,
     JSON_QUERY(output_json) AS [record]
    FROM @d FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS decision
 FOR JSON PATH,INCLUDE_NULL_VALUES,WITHOUT_ARRAY_WRAPPER) AS value;

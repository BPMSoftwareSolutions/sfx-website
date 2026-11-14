SET NOCOUNT ON;
-- read-incident (docs/incident-operations-plan.md 3.5, U19): one incident of the caller's retained runs at its latest
-- revision, with the facts the estate issues from it, every retained revision of it, and the records it rests on or that
-- name it, each at its latest retained revision: its impact, response plans, acts, communications, restoration
-- assessments, learning, and the conditions and signals it lists. The records are the caller's runs' whole outcomes in
-- the run evidence store (evidence.run with evidence.run_completion), each naming its contract. NOT_FOUND when none of
-- the caller's retained runs answered the incident. Answers incident-read.v1.
DECLARE @p uniqueidentifier=TRY_CONVERT(uniqueidentifier,JSON_VALUE(@input,N'$.principalId'));
DECLARE @id nvarchar(4000)=LOWER(JSON_VALUE(@input,N'$.incidentId'));
IF @p IS NULL OR LEN(@id)<>36 OR TRY_CONVERT(uniqueidentifier,@id) IS NULL
BEGIN SELECT N'{"contractId":"incident-read.v1","status":"INVALID_REQUEST"}' AS value; RETURN; END;
DECLARE @at varchar(28)=CONVERT(varchar(27),SYSUTCDATETIME(),126)+'Z';
DECLARE @r TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,contract_id nvarchar(40) NOT NULL,record_key nvarchar(4000) NULL,latest bit NOT NULL,output_json nvarchar(max) NOT NULL);
INSERT @r SELECT x.run_id,x.completed_at,x.contract_id,x.record_key,
  CASE WHEN ROW_NUMBER() OVER (PARTITION BY x.contract_id,x.record_key ORDER BY x.completed_at DESC,x.run_id DESC)=1 THEN 1 ELSE 0 END,x.output_json
 FROM (SELECT c.run_id,c.completed_at,k.contract_id,c.output_json,
   CASE k.contract_id WHEN N'incident.v1' THEN JSON_VALUE(c.output_json,N'$.incidentId')
    WHEN N'incident-impact.v1' THEN JSON_VALUE(c.output_json,N'$.impactId')
    WHEN N'incident-response-plan.v1' THEN JSON_VALUE(c.output_json,N'$.planId')
    WHEN N'incident-response-act.v1' THEN JSON_VALUE(c.output_json,N'$.actId')
    WHEN N'incident-communication.v1' THEN JSON_VALUE(c.output_json,N'$.communicationId')
    WHEN N'service-restoration-assessment.v1' THEN JSON_VALUE(c.output_json,N'$.assessmentId')
    WHEN N'incident-learning.v1' THEN JSON_VALUE(c.output_json,N'$.learningId')
    WHEN N'service-condition.v1' THEN JSON_VALUE(c.output_json,N'$.conditionId')
    ELSE JSON_VALUE(c.output_json,N'$.signalId') END AS record_key
  FROM evidence.run r WITH (NOLOCK)
  INNER JOIN evidence.run_completion c WITH (NOLOCK) ON c.run_id=r.run_id
  CROSS APPLY (SELECT JSON_VALUE(c.output_json,N'$.contractId') AS contract_id) k
  WHERE r.principal_id=@p AND c.output_json IS NOT NULL
   AND k.contract_id IN (N'incident.v1',N'incident-impact.v1',N'incident-response-plan.v1',N'incident-response-act.v1',N'incident-communication.v1',
    N'service-restoration-assessment.v1',N'incident-learning.v1',N'service-condition.v1',N'service-signal.v1')) x;
DECLARE @inc nvarchar(max),@run varchar(128),@done datetimeoffset(7);
SELECT @inc=output_json,@run=run_id,@done=completed_at FROM @r WHERE contract_id=N'incident.v1' AND record_key=@id AND latest=1;
IF @inc IS NULL
BEGIN SELECT N'{"contractId":"incident-read.v1","status":"NOT_FOUND"}' AS value; RETURN; END;
DECLARE @observed bit=CASE WHEN COALESCE(JSON_VALUE(@inc,N'$.condition.observed'),CASE WHEN JSON_VALUE(@inc,N'$.condition.state')=N'UNOBSERVED' THEN N'false' ELSE N'true' END)=N'true' THEN 1 ELSE 0 END;
DECLARE @closed bit=CASE WHEN JSON_VALUE(@inc,N'$.closedAt') IS NULL THEN 0 ELSE 1 END;
DECLARE @verified bit=CASE WHEN COALESCE(JSON_VALUE(@inc,N'$.recovery.verified'),CASE WHEN JSON_VALUE(@inc,N'$.recovery.state')=N'VERIFIED' THEN N'true' ELSE N'false' END)=N'true' THEN 1 ELSE 0 END;
DECLARE @impact nvarchar(4000)=JSON_VALUE(@inc,N'$.impactId');
DECLARE @x TABLE(run_id varchar(128) NOT NULL PRIMARY KEY,completed_at datetimeoffset(7) NOT NULL,contract_id nvarchar(40) NOT NULL,record_key nvarchar(4000) NULL,latest bit NOT NULL,
 retained_at varchar(28) NOT NULL,record_digest varchar(71) NOT NULL,output_json nvarchar(max) NOT NULL);
INSERT @x SELECT run_id,completed_at,contract_id,record_key,latest,
  CONVERT(varchar(27),CONVERT(datetime2(7),SWITCHOFFSET(completed_at,'+00:00')),126)+'Z',
  'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),output_json COLLATE Latin1_General_100_BIN2_UTF8))),2)),
  output_json
 FROM @r
 WHERE (contract_id=N'incident.v1' AND record_key=@id)
  OR (latest=1 AND contract_id=N'incident-impact.v1' AND record_key=@impact)
  OR (latest=1 AND contract_id IN (N'incident-response-plan.v1',N'incident-response-act.v1',N'incident-communication.v1',N'service-restoration-assessment.v1') AND JSON_VALUE(output_json,N'$.incidentId')=@id)
  OR (latest=1 AND contract_id=N'incident-learning.v1' AND EXISTS (SELECT 1 FROM OPENJSON(output_json,N'$.incidents') j WHERE j.[value]=@id))
  OR (latest=1 AND contract_id=N'service-condition.v1' AND record_key IN (SELECT j.[value] FROM OPENJSON(@inc,N'$.conditions') j))
  OR (latest=1 AND contract_id=N'service-signal.v1' AND record_key IN (SELECT j.[value] FROM OPENJSON(@inc,N'$.signals') j));
SELECT (SELECT N'incident-read.v1' AS contractId,N'READ' AS status,LOWER(CONVERT(nvarchar(36),@p)) AS principalId,@at AS readAt,
  JSON_QUERY((SELECT @id AS incidentId,JSON_VALUE(@inc,N'$.service') AS service,JSON_VALUE(@inc,N'$.cohort') AS cohort,JSON_VALUE(@inc,N'$.title') AS title,
     JSON_QUERY(@inc,N'$.owner') AS owner,JSON_VALUE(@inc,N'$.establishedAt') AS establishedAt,JSON_VALUE(@inc,N'$.closedAt') AS closedAt,
     @observed AS observed,CASE WHEN @observed=0 THEN JSON_VALUE(@inc,N'$.condition.at') END AS since,@closed AS closed,@verified AS restorationVerified,
     i.run_id AS [run],i.retained_at AS retainedAt,i.record_digest AS recordDigest,JSON_QUERY(i.output_json) AS [record]
    FROM @x i WHERE i.run_id=@run FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES)) AS incident,
  JSON_QUERY(ISNULL((SELECT TOP (100) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest
    FROM @x WHERE contract_id=N'incident.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS revisions,
  JSON_QUERY((SELECT TOP (1) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'incident-impact.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS impact,
  JSON_QUERY(ISNULL((SELECT TOP (20) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'incident-response-plan.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS responsePlans,
  JSON_QUERY(ISNULL((SELECT TOP (200) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'incident-response-act.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS acts,
  JSON_QUERY(ISNULL((SELECT TOP (100) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'incident-communication.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS communications,
  JSON_QUERY(ISNULL((SELECT TOP (20) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'service-restoration-assessment.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS restorations,
  JSON_QUERY(ISNULL((SELECT TOP (10) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'incident-learning.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS learning,
  JSON_QUERY(ISNULL((SELECT TOP (100) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'service-condition.v1' ORDER BY completed_at DESC,run_id DESC FOR JSON PATH),N'[]')) AS conditions,
  JSON_QUERY(ISNULL((SELECT TOP (200) run_id AS [run],retained_at AS retainedAt,record_digest AS recordDigest,JSON_QUERY(output_json) AS [record]
    FROM @x WHERE contract_id=N'service-signal.v1' ORDER BY JSON_VALUE(output_json,N'$.observedAt') DESC,run_id DESC FOR JSON PATH),N'[]')) AS signals
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) AS value;

CREATE OR ALTER PROCEDURE analysis.compose_promotion_step
 @input nvarchar(max),@estate_model_pk bigint,@step nvarchar(20)
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- promote-capability-composition (composition-promotion-request.v1 -> composition-promotion-result.v1). A saved
 -- composition candidate carries the complete authority of an imported capability (candidate.source.document,
 -- sidefx-capability-authority.v1). Promotion re-expresses that authority as capability DSL
 -- (capability-dsl-specification.v1) under the target identity and declares it through the existing lifecycle.
 -- Identity mapping: only the identifiers the source owns are mapped - the capability id, scenario, operation and
 -- port ids, and the ids the compiler derives from them (inputId, eventId, eventAuthority, outcomeId, scenario name).
 -- An id that is the source identity, or continues it with '.' or '-', takes the target identity in its place;
 -- any other source-owned id is prefixed with '<target>.'. Contract ids, statements, configurations, providers,
 -- transformations and child capabilities keep their values. Steps:
 --   prepare  check the request and the source pins, build the mapping and the DSL, dispatch compile-capability-dsl
 --   admit    proof case compiled-equivalence: the compiled document equals the identity-mapped source authority
 --            (JSON compared by path, type and value, so object key order is immaterial and array order is kept);
 --            a difference refuses before any declaration is written; then dispatch apply-declared-change
 --            (capability-from-dsl, verified by read-harness-authoring-state)
 --   discover keep the declared change receipt, dispatch read-declared-capability-document for the target
 --   return   proof case installed-equivalence on the installed document; the composition-promotion-result.v1
 -- Session texts ccp_state, ccp_doc and ccp_dsl carry the run between steps (analysis.put_session_text). ASCII.
 DECLARE @nl nchar(1)=NCHAR(10),@clear nvarchar(max)=NULL,@m nvarchar(2048);
 DECLARE @doc nvarchar(max),@S nvarchar(400),@T nvarchar(400),@st nvarchar(max),@dsl nvarchar(max),@C nvarchar(max);
 DECLARE @map TABLE(kind nvarchar(20),s nvarchar(400) COLLATE Latin1_General_100_BIN2,t nvarchar(400));
 DECLARE @f TABLE(d nchar(1),p nvarchar(4000) COLLATE Latin1_General_100_BIN2,sh nvarchar(4000) COLLATE Latin1_General_100_BIN2,ty tinyint,v nvarchar(max) COLLATE Latin1_General_100_BIN2);
 IF @step NOT IN (N'prepare',N'admit',N'discover',N'return') THROW 51000,N'PROMOTION_STEP_UNKNOWN',1;
 IF @step=N'prepare'
 BEGIN
  IF @input IS NULL OR ISJSON(@input)<>1 OR ISNULL(JSON_VALUE(@input,'$.contractId'),N'')<>N'composition-promotion-request.v1'
   THROW 51000,N'PROMOTION_REQUEST_INVALID: a composition-promotion-request.v1 is required',1;
  SET @doc=JSON_QUERY(@input,'$.candidate.source.document');
  SET @S=JSON_VALUE(@doc,'$.capabilityId');
  SET @T=JSON_VALUE(@input,'$.target.capabilityId');
  IF @doc IS NULL OR ISNULL(JSON_VALUE(@doc,'$.document'),N'')<>N'sidefx-capability-authority.v1'
   THROW 51000,N'PROMOTION_SOURCE_DOCUMENT_INVALID: candidate.source.document is not a sidefx-capability-authority.v1',1;
  IF @S IS NULL OR @S<>ISNULL(JSON_VALUE(@input,'$.candidate.source.capabilityId'),N'') COLLATE Latin1_General_100_BIN2
   THROW 51000,N'PROMOTION_SOURCE_BINDING_MISMATCH: the candidate source and its document name different capabilities',1;
  IF ISNULL(JSON_VALUE(@input,'$.target.namespaceId'),N'')<>N'sidefx:capabilities' OR ISNULL(JSON_VALUE(@input,'$.candidate.source.namespaceId'),N'')<>N'sidefx:capabilities'
   THROW 51000,N'PROMOTION_NAMESPACE_INVALID',1;
  IF @T IS NULL OR LEN(@T)>200 OR @T COLLATE Latin1_General_100_BIN2 LIKE N'%[^-a-z0-9.]%' OR LEFT(@T,1) NOT LIKE N'[a-z0-9]' COLLATE Latin1_General_100_BIN2
   THROW 51000,N'PROMOTION_TARGET_INVALID: the target id violates the DSL id rule',1;
  IF @T=@S COLLATE Latin1_General_100_BIN2 THROW 51000,N'PROMOTION_TARGET_IS_SOURCE',1;
  -- The source pins: the candidate's capability revision must be the source's current revision.
  DECLARE @rev nvarchar(40)=(SELECT CONVERT(nvarchar(40),MAX(v.capability_version_pk)) FROM model.capability c
   JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk JOIN model.capability_version v ON v.capability_pk=c.capability_pk
   WHERE n.namespace_id=N'sidefx:capabilities' COLLATE Latin1_General_100_BIN2 AND c.capability_id=@S COLLATE Latin1_General_100_BIN2);
  IF @rev IS NULL OR @rev<>ISNULL(JSON_VALUE(@input,'$.candidate.source.capabilityRevision'),N'')
  BEGIN
   SET @m=N'PROMOTION_SOURCE_REVISION_MISMATCH: the candidate pins revision '+ISNULL(JSON_VALUE(@input,'$.candidate.source.capabilityRevision'),N'(none)')+N', the source is at '+ISNULL(@rev,N'(not declared)');
   THROW 51000,@m,1;
  END
  IF EXISTS(SELECT 1 FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
   WHERE n.namespace_id=N'sidefx:capabilities' COLLATE Latin1_General_100_BIN2 AND c.capability_id=@T COLLATE Latin1_General_100_BIN2)
   THROW 51000,N'PROMOTION_TARGET_EXISTS: the target identity is already declared',1;
  IF NOT EXISTS(SELECT 1 FROM OPENJSON(@input,'$.proof.cases') x WHERE JSON_VALUE(x.[value],'$.kind')=N'compiled-equivalence')
   THROW 51000,N'PROMOTION_PROOF_CASES_INVALID: a compiled-equivalence proof case is required',1;
  DECLARE @mcp bit=ISNULL((SELECT TOP (1) c.is_mcp_tooling FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
   WHERE n.namespace_id=N'sidefx:capabilities' COLLATE Latin1_General_100_BIN2 AND c.capability_id=@S COLLATE Latin1_General_100_BIN2),0);
  -- The identity mapping over the ids the source owns.
  DECLARE @ls int=LEN(@S);
  INSERT @map(kind,s,t) VALUES(N'capability',@S,@T);
  INSERT @map(kind,s,t) SELECT DISTINCT q.kind,q.id,
    CASE WHEN q.id=@S COLLATE Latin1_General_100_BIN2 THEN @T
     WHEN LEFT(q.id,@ls+1) COLLATE Latin1_General_100_BIN2 IN (@S+N'.',@S+N'-') THEN @T+SUBSTRING(q.id,@ls+1,4000)
     ELSE @T+N'.'+q.id END
   FROM (
    SELECT N'scenario' AS kind,JSON_VALUE(sc.[value],'$.scenarioId') AS id FROM OPENJSON(@doc,'$.scenarios') sc
    UNION ALL SELECT N'operation',JSON_VALUE(op.[value],'$.operationId') FROM OPENJSON(@doc,'$.scenarios') sc CROSS APPLY OPENJSON(sc.[value],'$.operations') op
    UNION ALL SELECT N'port',JSON_VALUE(op.[value],'$.portId') FROM OPENJSON(@doc,'$.scenarios') sc CROSS APPLY OPENJSON(sc.[value],'$.operations') op WHERE JSON_VALUE(op.[value],'$.portId') IS NOT NULL
    UNION ALL SELECT N'port',JSON_VALUE(pb.[value],'$.portId') FROM OPENJSON(@doc,'$.scenarios') sc CROSS APPLY OPENJSON(sc.[value],'$.portBindings') pb
   ) q WHERE q.id IS NOT NULL;
  IF EXISTS(SELECT s FROM @map GROUP BY kind,s HAVING COUNT(*)>1) OR EXISTS(SELECT t FROM @map GROUP BY kind,t HAVING COUNT(DISTINCT s)>1)
   THROW 51000,N'PROMOTION_MAPPING_AMBIGUOUS',1;
  -- The DSL, line by line, in the order the compiler reads it.
  DECLARE @L TABLE(i int IDENTITY(1,1) PRIMARY KEY,line nvarchar(max));
  DECLARE @inC nvarchar(400)=JSON_VALUE(@doc,'$.cli.input.contract');
  DECLARE @outC nvarchar(400)=(SELECT TOP (1) JSON_VALUE(sc.[value],'$.outcomeContract') FROM OPENJSON(@doc,'$.scenarios') sc WHERE JSON_VALUE(sc.[value],'$.root')=N'true');
  IF @inC IS NULL OR @outC IS NULL THROW 51000,N'PROMOTION_SOURCE_DOCUMENT_INVALID: no input contract or no root outcome contract',1;
  INSERT @L(line) VALUES(N'capability '+@T);
  INSERT @L(line) SELECT N'intent: '+CONVERT(nvarchar(max),[value]) FROM OPENJSON(@doc,'$.meaning') WHERE [key]=N'intent';
  INSERT @L(line) SELECT N'outcome: '+CONVERT(nvarchar(max),[value]) FROM OPENJSON(@doc,'$.meaning') WHERE [key]=N'outcome';
  INSERT @L(line) SELECT N'inquiry: '+CONVERT(nvarchar(max),[value]) FROM OPENJSON(@doc,'$.inquiries') ORDER BY CONVERT(int,[key]);
  INSERT @L(line) SELECT N'input contract '+@inC+N' '+JSON_QUERY(k.[value],'$.schema') FROM OPENJSON(@doc,'$.contracts') k WHERE JSON_VALUE(k.[value],'$.id')=@inC COLLATE Latin1_General_100_BIN2;
  INSERT @L(line) SELECT N'output contract '+@outC+N' '+JSON_QUERY(k.[value],'$.schema') FROM OPENJSON(@doc,'$.contracts') k WHERE JSON_VALUE(k.[value],'$.id')=@outC COLLATE Latin1_General_100_BIN2;
  INSERT @L(line) SELECT N'contract '+JSON_VALUE(k.[value],'$.id')+N' '+JSON_QUERY(k.[value],'$.schema') FROM OPENJSON(@doc,'$.contracts') k
   WHERE JSON_VALUE(k.[value],'$.id') COLLATE Latin1_General_100_BIN2 NOT IN (@inC,@outC) ORDER BY CONVERT(int,k.[key]);
  IF JSON_VALUE(@doc,'$.cli.input.type')=N'text' INSERT @L(line) VALUES(N'cli input text '+JSON_VALUE(@doc,'$.cli.input.path'));
  INSERT @L(line) SELECT N'cli reading '+JSON_VALUE(r.[value],'$.reading')+N' '+(SELECT STRING_AGG(CONVERT(nvarchar(max),a.[value]),N',') WITHIN GROUP (ORDER BY CONVERT(int,a.[key])) FROM OPENJSON(r.[value],'$.altitudes') a)
   FROM OPENJSON(@doc,'$.cli.readings') r ORDER BY CONVERT(int,r.[key]);
  IF JSON_VALUE(@doc,'$.cli.display.select') IS NOT NULL INSERT @L(line) VALUES(N'cli display '+JSON_VALUE(@doc,'$.cli.display.select')+N' as '+JSON_VALUE(@doc,'$.cli.display.as'));
  DECLARE @si int=0,@sn int=(SELECT COUNT(*) FROM OPENJSON(@doc,'$.scenarios')),@sc nvarchar(max),@oi int,@on int,@op nvarchar(max),@bi int,@bn int,@pb nvarchar(max),@cfg nvarchar(max),@stmt nvarchar(max);
  WHILE @si<@sn
  BEGIN
   SET @sc=JSON_QUERY(@doc,'$.scenarios['+CONVERT(nvarchar(10),@si)+']');
   INSERT @L(line) SELECT N'scenario '+(SELECT t FROM @map WHERE kind=N'scenario' AND s=JSON_VALUE(@sc,'$.scenarioId'))
    +CASE WHEN JSON_VALUE(@sc,'$.root')=N'true' THEN N' root' ELSE N'' END+CASE WHEN JSON_VALUE(@sc,'$.terminal')=N'true' THEN N' terminal' ELSE N'' END
    +CASE WHEN JSON_VALUE(@sc,'$.inputContract')<>@inC COLLATE Latin1_General_100_BIN2 THEN N' input='+JSON_VALUE(@sc,'$.inputContract') ELSE N'' END
    +CASE WHEN JSON_VALUE(@sc,'$.outcomeContract')<>@outC COLLATE Latin1_General_100_BIN2 THEN N' output='+JSON_VALUE(@sc,'$.outcomeContract') ELSE N'' END;
   INSERT @L(line) SELECT g.lbl+N': '+CONVERT(nvarchar(max),x.[value]) FROM (VALUES(1,N'given'),(2,N'when'),(3,N'then')) g(o,lbl)
    JOIN OPENJSON(@sc) x ON x.[key]=g.lbl COLLATE Latin1_General_100_BIN2 WHERE x.[type]=1 ORDER BY g.o;
   IF EXISTS(SELECT 1 FROM OPENJSON(@sc,'$.variants'))
    INSERT @L(line) SELECT N'variants: '+STRING_AGG(CONVERT(nvarchar(max),JSON_VALUE(v.[value],'$.variantId')+N':'+JSON_VALUE(v.[value],'$.classification')),N',') WITHIN GROUP (ORDER BY CONVERT(int,v.[key]))
     FROM OPENJSON(@sc,'$.variants') v;
   SELECT @oi=0,@on=(SELECT COUNT(*) FROM OPENJSON(@sc,'$.operations'));
   WHILE @oi<@on
   BEGIN
    SET @op=JSON_QUERY(@sc,'$.operations['+CONVERT(nvarchar(10),@oi)+']');
    INSERT @L(line) SELECT N'operation '+(SELECT t FROM @map WHERE kind=N'operation' AND s=JSON_VALUE(@op,'$.operationId'))
     +CASE WHEN JSON_VALUE(@op,'$.kind')=N'invoke-scenario' THEN N' kind invoke-scenario scenario '+(SELECT t FROM @map WHERE kind=N'scenario' AND s=JSON_VALUE(@op,'$.scenarioId'))
      ELSE N' kind '+JSON_VALUE(@op,'$.kind')+N' port '+(SELECT t FROM @map WHERE kind=N'port' AND s=JSON_VALUE(@op,'$.portId')) END;
    IF EXISTS(SELECT 1 FROM OPENJSON(@op,'$.outcomeVariants'))
     INSERT @L(line) SELECT N'outcome-variants: '+STRING_AGG(CONVERT(nvarchar(max),JSON_VALUE(v.[value],'$.variantId')+N':'+JSON_VALUE(v.[value],'$.classification')
       +CASE WHEN JSON_VALUE(v.[value],'$.terminal')=N'true' THEN N':terminal' ELSE N'' END),N',') WITHIN GROUP (ORDER BY CONVERT(int,v.[key]))
      FROM OPENJSON(@op,'$.outcomeVariants') v;
    SET @oi+=1;
   END
   SELECT @bi=0,@bn=(SELECT COUNT(*) FROM OPENJSON(@sc,'$.portBindings'));
   WHILE @bi<@bn
   BEGIN
    SET @pb=JSON_QUERY(@sc,'$.portBindings['+CONVERT(nvarchar(10),@bi)+']');
    SET @cfg=JSON_QUERY(@pb,'$.configuration');
    SET @stmt=(SELECT CONVERT(nvarchar(max),[value]) FROM OPENJSON(@cfg) WHERE [key]=N'statement' AND [type]=1);
    -- The declared-statement form when the configuration is exactly the strings statement (one line), resultColumn and
    -- providerId; the compiler builds the same configuration object from it (member order and escaping carry no meaning).
    IF @stmt IS NOT NULL AND CHARINDEX(NCHAR(10),@stmt)=0 AND CHARINDEX(NCHAR(13),@stmt)=0
     AND (SELECT COUNT(*) FROM OPENJSON(@cfg))=3 AND (SELECT COUNT(*) FROM OPENJSON(@cfg) WHERE [key] IN (N'statement',N'resultColumn',N'providerId') AND [type]=1)=3
     INSERT @L(line) VALUES(N'bind '+(SELECT t FROM @map WHERE kind=N'port' AND s=JSON_VALUE(@pb,'$.portId'))),
      (N'platform: '+JSON_VALUE(@pb,'$.platformCapabilityId')),(N'provider: '+JSON_VALUE(@cfg,'$.providerId')),(N'statement: '+@stmt),(N'result: '+JSON_VALUE(@cfg,'$.resultColumn'));
    ELSE
     INSERT @L(line) VALUES(N'platform bind '+(SELECT t FROM @map WHERE kind=N'port' AND s=JSON_VALUE(@pb,'$.portId'))),
      (N'platform: '+JSON_VALUE(@pb,'$.platformCapabilityId')),(N'config: '+@cfg);
    SET @bi+=1;
   END
   SET @si+=1;
  END
  INSERT @L(line) SELECT N'route '+(SELECT t FROM @map WHERE kind=N'scenario' AND s=JSON_VALUE(r.[value],'$.fromScenario'))+N' '+JSON_VALUE(r.[value],'$.variant')+N' to '
    +(SELECT t FROM @map WHERE kind=N'scenario' AND s=JSON_VALUE(r.[value],'$.toScenario'))
   FROM OPENJSON(@doc,'$.routing') r WHERE JSON_VALUE(r.[value],'$.topologyKind')=N'selection' ORDER BY CONVERT(int,r.[key]);
  IF EXISTS(SELECT 1 FROM @L WHERE line IS NULL) THROW 51000,N'PROMOTION_PROJECTION_INCOMPLETE: a source member has no projection',1;
  SET @dsl=(SELECT STRING_AGG(line,@nl) WITHIN GROUP (ORDER BY i) FROM @L);
  IF LEN(@dsl)>65536 THROW 51000,N'PROMOTION_DSL_OVERSIZED: the projected DSL exceeds 65536 characters',1;
  DECLARE @ddig nvarchar(80)=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@dsl COLLATE Latin1_General_100_BIN2_UTF8))),2));
  SET @st=(SELECT N'composition-promotion-state.v1' AS contractId,JSON_VALUE(@input,'$.principalId') AS principalId,JSON_VALUE(@input,'$.compositionId') AS compositionId,
    JSON_QUERY((SELECT TRY_CONVERT(int,JSON_VALUE(@input,'$.candidate.revision')) AS revision,JSON_VALUE(@input,'$.candidate.digest') AS digest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS candidate,
    JSON_QUERY((SELECT @S AS capabilityId,N'sidefx:capabilities' AS namespaceId,@rev AS capabilityRevision,JSON_VALUE(@input,'$.candidate.source.documentDigest') AS documentDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS source,
    JSON_QUERY((SELECT @T AS capabilityId,N'sidefx:capabilities' AS namespaceId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS target,
    JSON_QUERY((SELECT kind,s AS source,t AS target FROM @map ORDER BY CASE kind WHEN N'capability' THEN 0 WHEN N'scenario' THEN 1 WHEN N'operation' THEN 2 ELSE 3 END,s FOR JSON PATH)) AS mapping,
    JSON_QUERY((SELECT @ddig AS digest,DATALENGTH(CONVERT(varchar(max),@dsl COLLATE Latin1_General_100_BIN2_UTF8)) AS bytes FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dsl,
    JSON_QUERY(@input,'$.proof.cases') AS proofCases,@mcp AS isMcpTooling,JSON_QUERY(N'[]') AS proof
   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.put_session_text @key=N'ccp_state',@value=@st;
  EXEC analysis.put_session_text @key=N'ccp_doc',@value=@doc;
  EXEC analysis.put_session_text @key=N'ccp_dsl',@value=@dsl;
  SELECT (SELECT N'compile-capability-dsl' AS executionTarget,N'sidefx:capabilities' AS executionNamespace,N'compile-capability-dsl' AS executionScenario,N'json' AS inputType,
    JSON_QUERY((SELECT @dsl AS [source] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dispatchRequest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS [value];
  RETURN;
 END
 SET @st=analysis.fv_session_text(N'ccp_state');
 SET @doc=analysis.fv_session_text(N'ccp_doc');
 SET @dsl=analysis.fv_session_text(N'ccp_dsl');
 IF @st IS NULL OR @doc IS NULL OR @dsl IS NULL THROW 51000,N'PROMOTION_STATE_MISSING',1;
 SET @S=JSON_VALUE(@st,'$.source.capabilityId');
 SET @T=JSON_VALUE(@st,'$.target.capabilityId');
 INSERT @map(kind,s,t) SELECT JSON_VALUE([value],'$.kind'),JSON_VALUE([value],'$.source'),JSON_VALUE([value],'$.target') FROM OPENJSON(@st,'$.mapping');
 DECLARE @out nvarchar(max)=analysis.fv_dispatch_output(@input);
 IF @step=N'discover'
 BEGIN
  -- The declared change receipt as the lifecycle answered it; then read the target back.
  SET @st=JSON_MODIFY(JSON_MODIFY(@st,'$.admission',JSON_QUERY(CASE WHEN ISJSON(ISNULL(@out,N''))=1 THEN @out END)),'$.disposition',JSON_VALUE(@out,'$.disposition'));
  EXEC analysis.put_session_text @key=N'ccp_state',@value=@st;
  SELECT (SELECT N'read-declared-capability-document' AS executionTarget,N'sidefx:capabilities' AS executionNamespace,N'read-declared-capability-document' AS executionScenario,N'json' AS inputType,
    JSON_QUERY((SELECT @T AS capabilityId,N'sidefx:capabilities' AS namespaceId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dispatchRequest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS [value];
  RETURN;
 END
 -- admit and return compare a document (@C) with the identity-mapped source authority (@doc).
 IF @step=N'admit'
 BEGIN
  IF @out IS NULL OR ISJSON(@out)<>1 OR ISNULL(JSON_VALUE(@out,'$.status'),N'')<>N'COMPILED' OR JSON_QUERY(@out,'$.document') IS NULL
   OR EXISTS(SELECT 1 FROM OPENJSON(@out,'$.diagnostics'))
  BEGIN
   SET @m=LEFT(N'PROMOTION_COMPILE_FAILED: '+ISNULL(JSON_VALUE(@out,'$.status'),N'(no status)')+N' '+ISNULL(JSON_QUERY(@out,'$.diagnostics'),N''),2000);
   THROW 51000,@m,1;
  END
  SET @C=JSON_QUERY(@out,'$.document');
  SET @st=JSON_MODIFY(@st,'$.compiled',JSON_QUERY((SELECT JSON_VALUE(@out,'$.status') AS status,JSON_VALUE(@out,'$.documentDigest') AS documentDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
 END
 ELSE
 BEGIN
  SET @C=CASE WHEN JSON_VALUE(@out,'$.documentInstalled')=N'true' THEN JSON_QUERY(@out,'$.document') END;
  SET @st=JSON_MODIFY(@st,'$.installed',JSON_QUERY((SELECT CASE WHEN JSON_VALUE(@out,'$.documentInstalled')=N'true' THEN CONVERT(bit,1) ELSE CONVERT(bit,0) END AS documentInstalled,
    JSON_VALUE(@out,'$.documentDigest') AS documentDigest,
    (SELECT CONVERT(nvarchar(40),MAX(v.capability_version_pk)) FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
      JOIN model.capability_version v ON v.capability_pk=c.capability_pk WHERE n.namespace_id=N'sidefx:capabilities' COLLATE Latin1_General_100_BIN2 AND c.capability_id=@T COLLATE Latin1_General_100_BIN2) AS capabilityRevision
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
 END
 ;WITH n AS (
  SELECT CONVERT(nchar(1),N'C') AS d,CONVERT(nvarchar(4000),N'') COLLATE Latin1_General_100_BIN2 AS p,CONVERT(nvarchar(4000),N'') COLLATE Latin1_General_100_BIN2 AS sh,CONVERT(tinyint,5) AS ty,CONVERT(nvarchar(max),ISNULL(@C,N'{}')) COLLATE Latin1_General_100_BIN2 AS v
  UNION ALL SELECT CONVERT(nchar(1),N'D'),CONVERT(nvarchar(4000),N'') COLLATE Latin1_General_100_BIN2,CONVERT(nvarchar(4000),N'') COLLATE Latin1_General_100_BIN2,CONVERT(tinyint,5),CONVERT(nvarchar(max),@doc) COLLATE Latin1_General_100_BIN2
  UNION ALL
  SELECT n.d,CONVERT(nvarchar(4000),n.p+N'/'+j.[key]) COLLATE Latin1_General_100_BIN2,CONVERT(nvarchar(4000),n.sh+N'/'+CASE WHEN n.ty=4 THEN N'#' ELSE j.[key] END) COLLATE Latin1_General_100_BIN2,CONVERT(tinyint,j.[type]),CONVERT(nvarchar(max),j.[value]) COLLATE Latin1_General_100_BIN2
  FROM n CROSS APPLY OPENJSON(n.v) j WHERE n.ty IN (4,5)
 )
 INSERT @f(d,p,sh,ty,v) SELECT d,p,sh,ty,CASE WHEN ty IN (4,5) THEN NULL ELSE v END FROM n;
 -- The source's owned ids, mapped; a scenario's name follows its mapped id (the DSL naming rule).
 UPDATE f SET v=m.t FROM @f f JOIN @map m ON m.s=f.v AND m.kind=CASE
   WHEN f.sh IN (N'/capabilityId') THEN N'capability'
   WHEN f.sh IN (N'/scenarios/#/scenarioId',N'/scenarios/#/operations/#/scenarioId',N'/routing/#/fromScenario',N'/routing/#/toScenario') THEN N'scenario'
   WHEN f.sh=N'/scenarios/#/operations/#/operationId' THEN N'operation'
   WHEN f.sh IN (N'/scenarios/#/operations/#/portId',N'/scenarios/#/portBindings/#/portId') THEN N'port' END
  WHERE f.d=N'D';
 UPDATE f SET v=CASE WHEN f.v=@S COLLATE Latin1_General_100_BIN2 THEN @T
   WHEN LEFT(f.v,LEN(@S)+1) COLLATE Latin1_General_100_BIN2 IN (@S+N'.',@S+N'-') THEN @T+SUBSTRING(f.v,LEN(@S)+1,4000) ELSE @T+N'.'+f.v END
  FROM @f f WHERE f.d=N'D' AND f.sh IN (N'/scenarios/#/inputId',N'/scenarios/#/eventId',N'/scenarios/#/eventAuthority',N'/scenarios/#/outcomeId');
 UPDATE f SET v=UPPER(LEFT(s.v,1))+REPLACE(SUBSTRING(s.v,2,4000),N'-',N' ')
  FROM @f f JOIN @f s ON s.d=N'D' AND s.p=LEFT(f.p,LEN(f.p)-LEN(N'/name'))+N'/scenarioId' WHERE f.d=N'D' AND f.sh=N'/scenarios/#/name';
 DECLARE @diff nvarchar(max)=(SELECT STRING_AGG(CONVERT(nvarchar(max),x.side+N' '+x.p),N'; ') FROM (SELECT TOP (8) * FROM (
   SELECT N'compiled-only' AS side,p FROM (SELECT p,ty,v FROM @f WHERE d=N'C' EXCEPT SELECT p,ty,v FROM @f WHERE d=N'D') a
   UNION ALL SELECT N'source-only',p FROM (SELECT p,ty,v FROM @f WHERE d=N'D' EXCEPT SELECT p,ty,v FROM @f WHERE d=N'C') b) y ORDER BY p,side) x);
 DECLARE @kind nvarchar(40)=CASE WHEN @step=N'admit' THEN N'compiled-equivalence' ELSE N'installed-equivalence' END;
 DECLARE @pass bit=CASE WHEN @C IS NOT NULL AND @diff IS NULL THEN 1 ELSE 0 END;
 SET @st=JSON_MODIFY(@st,'append $.proof',JSON_QUERY((SELECT @kind AS kind,@pass AS passed,(SELECT COUNT(*) FROM @f WHERE d=N'C') AS comparedNodes,@diff AS differences FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
 IF @step=N'admit'
 BEGIN
  IF @pass=0
  BEGIN
   SET @m=LEFT(N'PROMOTION_PROOF_FAILED: compiled-equivalence: '+ISNULL(@diff,N'(no compiled document)'),2000);
   THROW 51000,@m,1;
  END
  EXEC analysis.put_session_text @key=N'ccp_state',@value=@st;
  SELECT (SELECT N'apply-declared-change' AS executionTarget,N'sidefx:capabilities' AS executionNamespace,N'apply-declared-change' AS executionScenario,N'json' AS inputType,
    JSON_QUERY((SELECT N'declared-change.v1' AS contractId,N'capability-from-dsl' AS changeKind,
     JSON_QUERY((SELECT N'capability-from-dsl-change.v1' AS contractId,@dsl AS [source],CONVERT(bit,JSON_VALUE(@st,'$.isMcpTooling')) AS isMcpTooling,N'read-harness-authoring-state' AS verificationCapabilityId,
      JSON_QUERY(N'{"input":{"changeKind":"capability-from-dsl","includeDefinitions":true},"expected":{"disposition":"terminated"}}') AS preflight,
      JSON_QUERY(N'{"resolvedDisposition":"terminated"}') AS route FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dispatchRequest
   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS [value];
  RETURN;
 END
 -- return: the result; the session texts are released.
 EXEC analysis.put_session_text @key=N'ccp_state',@value=@clear;
 EXEC analysis.put_session_text @key=N'ccp_doc',@value=@clear;
 EXEC analysis.put_session_text @key=N'ccp_dsl',@value=@clear;
 DECLARE @committed bit=CASE WHEN JSON_VALUE(@st,'$.disposition')=N'COMMITTED' THEN 1 ELSE 0 END;
 SELECT (SELECT N'composition-promotion-result.v1' AS contractId,
   CASE WHEN @committed=0 THEN N'NOT_ADMITTED' WHEN @pass=0 THEN N'NOT_EQUIVALENT' ELSE N'PROMOTED' END AS status,
   JSON_VALUE(@st,'$.principalId') AS principalId,JSON_VALUE(@st,'$.compositionId') AS compositionId,
   JSON_QUERY(@st,'$.candidate') AS candidate,JSON_QUERY(@st,'$.source') AS source,JSON_QUERY(@st,'$.target') AS target,JSON_QUERY(@st,'$.mapping') AS mapping,
   JSON_QUERY((SELECT JSON_VALUE(@st,'$.dsl.digest') AS digest,TRY_CONVERT(int,JSON_VALUE(@st,'$.dsl.bytes')) AS bytes,@dsl AS [text] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dsl,
   JSON_QUERY(@st,'$.compiled') AS compiled,JSON_QUERY(@st,'$.proof') AS proof,JSON_QUERY(@st,'$.proofCases') AS proofCases,
   JSON_VALUE(@st,'$.disposition') AS disposition,JSON_QUERY(@st,'$.admission') AS admission,JSON_QUERY(@st,'$.installed') AS installed,
   CONVERT(bit,JSON_VALUE(@st,'$.isMcpTooling')) AS isMcpTooling
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) AS [value];
END;

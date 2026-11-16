CREATE   PROCEDURE analysis.oal_loop_step
  @input nvarchar(max),@slot int,@slots int,@estate_model_pk bigint
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  -- One step of objective-agent-loop. Slot 0 initializes from the loop request and dispatches the first
  -- lane iteration, or first the engineering-memory read when the request names a memory subject. Slots
  -- 1..@slots observe what the previous slot returned: the memory read, a lane iteration (through
  -- objective-specialist-lane) or a verification read. A declared COMPLETE is accepted only after the
  -- caller's verification read passes (JSON path equals the expected value); a failed check becomes the
  -- next observation. There is no iteration budget: the loop continues until a named outcome (COMPLETE,
  -- BLOCKED, SUSPEND_FOR_APPROVAL, REFUSED) or until its declared slots are used (SLOTS_EXHAUSTED, the
  -- unrolled graph's structural ceiling). Agent memory: the messages other agents addressed to the subject
  -- (agent-message:<subject>#...), earlier loop records whose objective names it and read-engineering-memory
  -- precedents are shown to every lane iteration as references, not proof, and recorded in the loop record,
  -- which later loops recall. The last observe slot retains the loop record; slot @slots+1 returns the
  -- result. State is nvarchar(max) text kept under oal_x_ for one run through analysis.put_session_text and
  -- analysis.fv_session_text; nothing is truncated.
  DECLARE @i int,@key nvarchar(64),@clear nvarchar(max)=NULL;
  DECLARE @disp nvarchar(max),@pend nvarchar(max),@nd nvarchar(max),@np nvarchar(max),@rs nvarchar(max);
  DECLARE @step nvarchar(max),@line nvarchar(max),@last nvarchar(max);
  DECLARE @doLane bit=0,@doVerify bit=0,@doSkip bit=0,@doRetain bit=0,@doRecall bit=0;
  DECLARE @target nvarchar(max),@request nvarchar(max);
  DECLARE @instr nvarchar(max)=N'Choose the single next action from this evidence. If it establishes the required outcome, call declare-objective-outcome with disposition COMPLETE and the reason; if a named blocker prevents it, BLOCKED; if owner approval is needed first, SUSPEND_FOR_APPROVAL. Pass identities exactly as written here, with no namespace prefix.';
  IF @slots IS NULL OR @slots<2 OR @slots>99 THROW 51000,N'OAL_LOOP_SLOTS_INVALID',1;

  IF @slot=0
  BEGIN
    SET @i=1;
    WHILE @i<=@slots
    BEGIN
      SET @key=N'oal_x_s'+CONVERT(nvarchar(2),@i); EXEC analysis.put_session_text @key=@key,@value=@clear;
      SET @key=N'oal_x_l'+CONVERT(nvarchar(2),@i); EXEC analysis.put_session_text @key=@key,@value=@clear;
      SET @i+=1;
    END
    DECLARE @names TABLE(k nvarchar(64));
    INSERT @names VALUES(N'oal_x_obj'),(N'oal_x_ro'),(N'oal_x_req'),(N'oal_x_att'),(N'oal_x_task'),(N'oal_x_lanes'),
      (N'oal_x_disp'),(N'oal_x_pending'),(N'oal_x_reason'),(N'oal_x_last'),(N'oal_x_start'),(N'oal_x_vcap'),(N'oal_x_vin'),
      (N'oal_x_vpath'),(N'oal_x_veq'),(N'oal_x_mem'),(N'oal_x_memref'),(N'oal_x_mq');
    DECLARE kc CURSOR LOCAL FAST_FORWARD FOR SELECT k FROM @names;
    OPEN kc; FETCH NEXT FROM kc INTO @key;
    WHILE @@FETCH_STATUS=0 BEGIN EXEC analysis.put_session_text @key=@key,@value=@clear; FETCH NEXT FROM kc INTO @key; END
    CLOSE kc; DEALLOCATE kc;
    DECLARE @iobj nvarchar(max),@iro nvarchar(max),@ireq nvarchar(max),@iatt nvarchar(max),@itask nvarchar(max),
      @ivcap nvarchar(max),@ivin nvarchar(max),@ivpath nvarchar(max),@iveq nvarchar(max),@imcap nvarchar(max),@imfind nvarchar(max);
    SELECT @iobj=NULLIF(x.objective,N''),@iro=NULLIF(x.requiredOutcome,N''),@ireq=x.requiredCapabilities,@iatt=NULLIF(x.attemptId,N''),
      @itask=NULLIF(x.projectTaskId,N''),@ivcap=NULLIF(x.vcap,N''),@ivin=x.vin,@ivpath=NULLIF(x.vpath,N''),@iveq=x.veq,
      @imcap=NULLIF(x.mcap,N''),@imfind=NULLIF(x.mfind,N'')
    FROM OPENJSON(@input) WITH (objective nvarchar(max) '$.objective',requiredOutcome nvarchar(max) '$.requiredOutcome',
      requiredCapabilities nvarchar(max) '$.requiredCapabilities' AS JSON,attemptId nvarchar(max) '$.attemptId',
      projectTaskId nvarchar(max) '$.projectTaskId',vcap nvarchar(max) '$.verification.capabilityId',
      vin nvarchar(max) '$.verification.input' AS JSON,vpath nvarchar(max) '$.verification.path',veq nvarchar(max) '$.verification.equals',
      mcap nvarchar(max) '$.memory.capabilityId',mfind nvarchar(max) '$.memory.findingCode') x;
    IF @iobj IS NULL OR @iro IS NULL OR @ireq IS NULL OR @iatt IS NULL THROW 51000,N'OAL_LOOP_INPUT_REQUIRED',1;
    IF @ivcap IS NULL OR @ivin IS NULL OR @ivpath IS NULL OR @iveq IS NULL THROW 51000,N'OAL_LOOP_VERIFICATION_REQUIRED',1;
    IF LEFT(@ivpath,1)<>N'$' THROW 51000,N'OAL_LOOP_VERIFICATION_PATH_INVALID',1;
    IF NOT EXISTS(SELECT 1 FROM OPENJSON(@ireq) WHERE value=N'declare-objective-outcome') SET @ireq=JSON_MODIFY(@ireq,'append $',N'declare-objective-outcome');
    DECLARE @st nvarchar(max)=CONVERT(nvarchar(40),SYSUTCDATETIME(),127);
    EXEC analysis.put_session_text @key=N'oal_x_obj',@value=@iobj;
    EXEC analysis.put_session_text @key=N'oal_x_ro',@value=@iro;
    EXEC analysis.put_session_text @key=N'oal_x_req',@value=@ireq;
    EXEC analysis.put_session_text @key=N'oal_x_att',@value=@iatt;
    EXEC analysis.put_session_text @key=N'oal_x_task',@value=@itask;
    EXEC analysis.put_session_text @key=N'oal_x_lanes',@value=N'0';
    EXEC analysis.put_session_text @key=N'oal_x_disp',@value=N'CONTINUE';
    EXEC analysis.put_session_text @key=N'oal_x_start',@value=@st;
    EXEC analysis.put_session_text @key=N'oal_x_vcap',@value=@ivcap;
    EXEC analysis.put_session_text @key=N'oal_x_vin',@value=@ivin;
    EXEC analysis.put_session_text @key=N'oal_x_vpath',@value=@ivpath;
    EXEC analysis.put_session_text @key=N'oal_x_veq',@value=@iveq;
    EXEC analysis.put_session_text @key=N'oal_x_last',@value=N'none yet';
    IF @imcap IS NULL AND @imfind IS NULL SET @doLane=1;
    ELSE
    BEGIN
      -- Recall before the first iteration: messages addressed to the subject and earlier loop records whose
      -- objective names it (read here), then engineering-memory precedents (read-engineering-memory, dispatched next).
      DECLARE @subj nvarchar(max)=COALESCE(@imcap,@imfind),
        @mq nvarchar(max)=(SELECT @imcap AS capabilityId,@imfind AS findingCode FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
      DECLARE @recalled TABLE(n int IDENTITY(1,1),kind nvarchar(20),digest nvarchar(80),line nvarchar(max));
      INSERT @recalled(kind,digest,line)
      SELECT TOP (5) N'message',N'sha256:'+LOWER(CONVERT(varchar(64),a.content_digest,2)),
        CONCAT(N'- message from ',ISNULL(m.sender,N'(unnamed agent)'),N': ',m.body)
      FROM model.content_artifact a
      JOIN source.content_object co ON co.content_digest=a.content_digest
      CROSS APPLY (SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS t) x
      CROSS APPLY OPENJSON(CASE WHEN ISJSON(x.t)=1 THEN x.t END) WITH (sender nvarchar(max) '$.from',body nvarchar(max) '$.body') m
      WHERE a.artifact_kind LIKE N'agent-message:'+@subj+N'#%'
      ORDER BY a.registered_date DESC,a.content_artifact_pk DESC;
      INSERT @recalled(kind,digest,line)
      SELECT TOP (5) N'loop',N'sha256:'+LOWER(CONVERT(varchar(64),a.content_digest,2)),
        CONCAT(N'- earlier loop ',lr.attemptId,N': ',lr.disposition,N' via ',
          (SELECT STRING_AGG(CONVERT(nvarchar(max),CASE WHEN JSON_VALUE(s.value,'$.kind')=N'verification'
              THEN CONCAT(N'verification ',CASE WHEN JSON_VALUE(s.value,'$.passed')=N'true' THEN N'passed' ELSE N'failed' END)
              WHEN JSON_VALUE(s.value,'$.kind')=N'memory' THEN N'memory recall'
              ELSE CONCAT(ISNULL(JSON_VALUE(s.value,'$.capabilityId'),N'?'),N'(',COALESCE(JSON_VALUE(s.value,'$.childDisposition'),JSON_VALUE(s.value,'$.childStatus'),
                JSON_VALUE(s.value,'$.laneStatus'),JSON_VALUE(s.value,'$.dispositionAfter'),N'?'),N')') END),N' > ')
            WITHIN GROUP (ORDER BY CONVERT(int,s.[key])) FROM OPENJSON(CASE WHEN ISJSON(x.t)=1 THEN x.t END,'$.steps') s),
          N'. ',lr.reason)
      FROM model.content_artifact a
      JOIN source.content_object co ON co.content_digest=a.content_digest
      CROSS APPLY (SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS t) x
      CROSS APPLY OPENJSON(CASE WHEN ISJSON(x.t)=1 THEN x.t END) WITH (attemptId nvarchar(max) '$.attemptId',disposition nvarchar(max) '$.disposition',
        reason nvarchar(max) '$.reason',objective nvarchar(max) '$.objective') lr
      WHERE a.artifact_kind LIKE N'oal-loop-state:objective-agent-loop#%' AND lr.objective LIKE N'%'+@subj+N'%'
      ORDER BY a.registered_date DESC,a.content_artifact_pk DESC;
      DECLARE @mtext nvarchar(max)=(SELECT STRING_AGG(line,NCHAR(10)) WITHIN GROUP (ORDER BY n) FROM @recalled),
        @mref nvarchar(max)=(SELECT @subj AS subject,
          JSON_QUERY(COALESCE((SELECT digest AS loopRecordDigest FROM @recalled WHERE kind=N'loop' ORDER BY n FOR JSON PATH),N'[]')) AS recalledLoopRecords,
          JSON_QUERY(COALESCE((SELECT digest AS messageDigest FROM @recalled WHERE kind=N'message' ORDER BY n FOR JSON PATH),N'[]')) AS recalledMessages
          FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
      EXEC analysis.put_session_text @key=N'oal_x_mem',@value=@mtext;
      EXEC analysis.put_session_text @key=N'oal_x_memref',@value=@mref;
      EXEC analysis.put_session_text @key=N'oal_x_mq',@value=@mq;
      EXEC analysis.put_session_text @key=N'oal_x_pending',@value=N'RECALL';
      SET @doRecall=1;
    END
  END
  ELSE IF @slot BETWEEN 1 AND @slots
  BEGIN
    SET @disp=analysis.fv_session_text(N'oal_x_disp');
    SET @pend=analysis.fv_session_text(N'oal_x_pending');
    DECLARE @r nvarchar(max)=COALESCE(JSON_QUERY(@input,'$.result'),JSON_QUERY(@input));
    IF @disp=N'CONTINUE' AND @pend=N'RECALL'
    BEGIN
      -- The previous slot ran read-engineering-memory: DONE-task precedents with their fact verification status.
      DECLARE @mr nvarchar(max)=CASE WHEN JSON_VALUE(@r,'$.result.contractId') IS NOT NULL THEN JSON_QUERY(@r,'$.result') ELSE @r END;
      DECLARE @mst nvarchar(max),@mcand nvarchar(max),@mprev nvarchar(max)=analysis.fv_session_text(N'oal_x_mem'),@mlines nvarchar(max),
        @mcount int=0,@mids nvarchar(max);
      IF ISJSON(@mr)=1
      BEGIN
        SELECT @mst=x.status,@mcand=x.cand FROM OPENJSON(@mr) WITH (status nvarchar(max) '$.status',cand nvarchar(max) '$.candidateRepairCapabilityId') x;
        SELECT @mcount=COUNT(*) FROM OPENJSON(@mr,'$.precedents');
        SELECT @mlines=STRING_AGG(CONVERT(nvarchar(max),CONCAT(N'- task ',p.taskId,N' [',p.verificationStatus,N']: ',p.summary)),NCHAR(10)) WITHIN GROUP (ORDER BY p.ord)
          FROM (SELECT CONVERT(int,o.[key]) AS ord,w.taskId,w.verificationStatus,w.summary FROM OPENJSON(@mr,'$.precedents') o
            CROSS APPLY OPENJSON(o.value) WITH (taskId nvarchar(max) '$.taskId',verificationStatus nvarchar(max) '$.verificationStatus',summary nvarchar(max) '$.summary') w) p;
        SET @mids=(SELECT JSON_VALUE(p.value,'$.taskId') AS taskId,JSON_VALUE(p.value,'$.verificationStatus') AS verificationStatus FROM OPENJSON(@mr,'$.precedents') p FOR JSON PATH);
      END
      DECLARE @mem nvarchar(max)=NULLIF(CONCAT_WS(NCHAR(10),@mprev,@mlines,N'- remembered repair capability: '+@mcand),N'');
      DECLARE @mref2 nvarchar(max)=ISNULL(analysis.fv_session_text(N'oal_x_memref'),N'{}');
      SET @mref2=JSON_MODIFY(@mref2,'$.engineeringMemoryStatus',@mst);
      SET @mref2=JSON_MODIFY(@mref2,'$.precedentCount',@mcount);
      SET @mref2=JSON_MODIFY(@mref2,'$.precedents',JSON_QUERY(COALESCE(@mids,N'[]')));
      SET @mref2=JSON_MODIFY(@mref2,'$.rememberedRepairCapabilityId',@mcand);
      EXEC analysis.put_session_text @key=N'oal_x_mem',@value=@mem;
      EXEC analysis.put_session_text @key=N'oal_x_memref',@value=@mref2;
      SET @nd=N'CONTINUE';
      SET @step=(SELECT @slot AS iteration,N'memory' AS kind,N'read-engineering-memory' AS capabilityId,@mst AS status,@mcount AS precedentCount,
        JSON_QUERY(@mref2,'$.recalledLoopRecords') AS recalledLoopRecords,JSON_QUERY(@mref2,'$.recalledMessages') AS recalledMessages,
        @nd AS dispositionAfter FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
      SET @line=NULL;
      SET @last=N'none yet';
      SET @np=NULL;
    END
    ELSE IF @disp=N'CONTINUE' AND @pend=N'VERIFY'
    BEGIN
      -- The previous slot ran the caller's verification read for a declared COMPLETE.
      DECLARE @vp nvarchar(max)=analysis.fv_session_text(N'oal_x_vpath'),@ve nvarchar(max)=analysis.fv_session_text(N'oal_x_veq'),
        @vc nvarchar(max)=analysis.fv_session_text(N'oal_x_vcap'),@act nvarchar(max);
      SET @act=COALESCE(JSON_VALUE(@r,@vp),JSON_VALUE(JSON_QUERY(@r,'$.result'),@vp));
      DECLARE @ok bit=CASE WHEN @act IS NOT NULL AND @act=@ve THEN 1 ELSE 0 END;
      SET @nd=CASE WHEN @ok=1 THEN N'COMPLETE' WHEN @slot>=@slots THEN N'SLOTS_EXHAUSTED' ELSE N'CONTINUE' END;
      SET @rs=CASE WHEN @ok=1 THEN CONCAT(N'Verified (',@vp,N' = ',@act,N'). ',analysis.fv_session_text(N'oal_x_reason'))
        WHEN @nd=N'SLOTS_EXHAUSTED' THEN N'OAL_LOOP_COMPLETION_NOT_VERIFIED' END;
      SET @step=(SELECT @slot AS iteration,N'verification' AS kind,@vc AS capabilityId,@vp AS path,@act AS actual,@ve AS expected,@ok AS passed,
        @nd AS dispositionAfter FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
      SET @line=CONCAT(@slot,N'. verification ',@vc,N' -> ',CASE WHEN @ok=1 THEN N'PASSED' ELSE N'FAILED' END,N' (',@vp,N' = ',ISNULL(@act,N'null'),N', expected ',@ve,N')');
      SET @last=CASE WHEN @ok=1 THEN N'Verification passed.' ELSE CONCAT(N'Your COMPLETE declaration failed verification: ',@vp,N' = ',ISNULL(@act,N'null'),
        N', expected ',@ve,N'. The required outcome is not established yet; act on the objective again.') END;
      SET @np=NULL;
    END
    ELSE IF @disp=N'CONTINUE'
    BEGIN
      -- The previous slot ran one lane iteration. An unreadable lane result is kept verbatim in the step.
      DECLARE @lr nvarchar(max)=CASE WHEN JSON_VALUE(@r,'$.result.status') IS NOT NULL THEN JSON_QUERY(@r,'$.result') ELSE @r END;
      DECLARE @ls nvarchar(max),@rc nvarchar(max),@sel nvarchar(max),@cs nvarchar(max),@cd nvarchar(max),@ch nvarchar(max),@sum nvarchar(max),
        @dg nvarchar(max),@decl nvarchar(max),@dreason nvarchar(max);
      IF ISJSON(@lr)=1
        SELECT @ls=x.ls,@rc=x.rc,@sel=COALESCE(x.sel,x.sel2),@cs=x.cs,@cd=x.cd,@ch=x.ch,@sum=x.summ
        FROM OPENJSON(@lr) WITH (ls nvarchar(max) '$.status',rc nvarchar(max) '$.refusalCode',sel nvarchar(max) '$.selectedCapability',
          sel2 nvarchar(max) '$.objectiveResult.capabilityId',cs nvarchar(max) '$.objectiveResult.childStatus',
          cd nvarchar(max) '$.objectiveResult.childDisposition',ch nvarchar(max) '$.objectiveResult.invocationResult.result' AS JSON,
          summ nvarchar(max) '$.objectiveResult.summary') x;
      IF ISJSON(@r)=1 SET @dg=JSON_VALUE(@r,'$.resultDigest');
      IF @sel=N'declare-objective-outcome' AND ISJSON(@ch)=1
        SELECT @decl=x.d,@dreason=x.rs FROM OPENJSON(@ch) WITH (d nvarchar(max) '$.disposition',rs nvarchar(max) '$.reason') x;
      SET @nd=CASE WHEN @ls=N'REFUSED' THEN N'REFUSED'
        WHEN @decl=N'COMPLETE' THEN CASE WHEN @slot<@slots THEN N'CONTINUE' ELSE N'SLOTS_EXHAUSTED' END
        WHEN @decl IN (N'BLOCKED',N'SUSPEND_FOR_APPROVAL') THEN @decl
        WHEN @ls IS NULL THEN N'BLOCKED'
        WHEN @slot>=@slots THEN N'SLOTS_EXHAUSTED' ELSE N'CONTINUE' END;
      SET @np=CASE WHEN @decl=N'COMPLETE' AND @slot<@slots THEN N'VERIFY' END;
      SET @rs=CASE WHEN @nd=N'REFUSED' THEN COALESCE(@rc,N'OAL_LANE_REFUSED') WHEN @decl=N'COMPLETE' AND @slot>=@slots THEN N'OAL_LOOP_COMPLETION_UNVERIFIED'
        WHEN @decl IS NOT NULL THEN @dreason WHEN @ls IS NULL THEN N'OAL_LOOP_LANE_RESULT_UNREADABLE'
        WHEN @nd=N'SLOTS_EXHAUSTED' THEN N'OAL_LOOP_SLOTS_EXHAUSTED' END;
      SET @step=(SELECT @slot AS iteration,N'lane' AS kind,@ls AS laneStatus,@rc AS refusalCode,@sel AS capabilityId,@cs AS childStatus,@cd AS childDisposition,
        @decl AS declared,@dg AS laneResultDigest,CASE WHEN @ls IS NULL THEN @input END AS unreadableResult,@nd AS dispositionAfter
        FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
      SET @line=CONCAT(@slot,N'. ',ISNULL(@sel,N'(none)'),N' -> ',ISNULL(@cs,ISNULL(@ls,N'?')),N'/',ISNULL(@cd,N'-'));
      SET @last=ISNULL(@sum,ISNULL(@rc,N''));
    END
    IF @step IS NOT NULL
    BEGIN
      SET @key=N'oal_x_s'+CONVERT(nvarchar(2),@slot); EXEC analysis.put_session_text @key=@key,@value=@step;
      SET @key=N'oal_x_l'+CONVERT(nvarchar(2),@slot); EXEC analysis.put_session_text @key=@key,@value=@line;
      EXEC analysis.put_session_text @key=N'oal_x_last',@value=@last;
      EXEC analysis.put_session_text @key=N'oal_x_disp',@value=@nd;
      EXEC analysis.put_session_text @key=N'oal_x_reason',@value=@rs;
      EXEC analysis.put_session_text @key=N'oal_x_pending',@value=@np;
      SET @disp=@nd; SET @pend=@np;
    END
    IF @slot<@slots
    BEGIN
      IF @disp=N'CONTINUE' AND @pend=N'VERIFY' SET @doVerify=1;
      ELSE IF @disp=N'CONTINUE' SET @doLane=1;
      ELSE SET @doSkip=1;
    END
    ELSE
    BEGIN
      IF @disp=N'CONTINUE'
      BEGIN
        DECLARE @bxr nvarchar(max)=CASE WHEN @pend=N'VERIFY' THEN N'OAL_LOOP_COMPLETION_UNVERIFIED' ELSE N'OAL_LOOP_SLOTS_EXHAUSTED' END;
        EXEC analysis.put_session_text @key=N'oal_x_disp',@value=N'SLOTS_EXHAUSTED';
        EXEC analysis.put_session_text @key=N'oal_x_reason',@value=@bxr;
      END
      SET @doRetain=1;
    END
  END

  DECLARE @steps nvarchar(max)=N'',@sv nvarchar(max);
  SET @i=1;
  WHILE @i<=@slots
  BEGIN
    SET @key=N'oal_x_s'+CONVERT(nvarchar(2),@i); SET @sv=analysis.fv_session_text(@key);
    IF @sv IS NOT NULL SET @steps=@steps+CASE WHEN @steps=N'' THEN N'' ELSE N',' END+@sv;
    SET @i+=1;
  END
  SET @steps=N'['+@steps+N']';
  IF @doLane=1
  BEGIN
    DECLARE @obj nvarchar(max)=analysis.fv_session_text(N'oal_x_obj'),@ro nvarchar(max)=analysis.fv_session_text(N'oal_x_ro'),
      @req nvarchar(max)=analysis.fv_session_text(N'oal_x_req'),@att nvarchar(max)=analysis.fv_session_text(N'oal_x_att'),
      @task nvarchar(max)=analysis.fv_session_text(N'oal_x_task'),@memt nvarchar(max)=analysis.fv_session_text(N'oal_x_mem'),
      @ln int=ISNULL(TRY_CONVERT(int,analysis.fv_session_text(N'oal_x_lanes')),0)+1,@lnt nvarchar(max);
    SET @lnt=CONVERT(nvarchar(20),@ln);
    EXEC analysis.put_session_text @key=N'oal_x_lanes',@value=@lnt;
    DECLARE @prog nvarchar(max)=N'',@pl nvarchar(max),@j int=1;
    WHILE @j<=@slots
    BEGIN
      SET @key=N'oal_x_l'+CONVERT(nvarchar(2),@j); SET @pl=analysis.fv_session_text(@key);
      IF @pl IS NOT NULL SET @prog=@prog+CASE WHEN @prog=N'' THEN N'' ELSE NCHAR(10) END+@pl;
      SET @j+=1;
    END
    IF @prog=N'' SET @prog=N'none';
    DECLARE @text nvarchar(max)=CONCAT(N'Objective: ',@obj,NCHAR(10),N'Required outcome: ',@ro,NCHAR(10),
      CASE WHEN @memt IS NOT NULL THEN CONCAT(N'Memory (references, not proof; verify before relying on them):',NCHAR(10),@memt,NCHAR(10)) END,
      N'Iteration ',@ln,N'. ',@instr,NCHAR(10),N'Actions so far:',NCHAR(10),@prog,NCHAR(10),N'Latest observation: ',analysis.fv_session_text(N'oal_x_last'));
    SET @target=N'objective-specialist-lane';
    SET @request=(SELECT @text AS objective,JSON_QUERY(@req) AS requiredCapabilities,CONCAT(@att,N'-i',@ln) AS attemptId,@task AS projectTaskId,
      @ro AS requiredOutcome FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  END
  ELSE IF @doRecall=1
  BEGIN
    SET @target=N'read-engineering-memory';
    SET @request=analysis.fv_session_text(N'oal_x_mq');
  END
  ELSE IF @doVerify=1
  BEGIN
    SET @target=analysis.fv_session_text(N'oal_x_vcap');
    SET @request=analysis.fv_session_text(N'oal_x_vin');
  END
  ELSE IF @doSkip=1
  BEGIN
    SET @target=N'read-dsl-authoring-fingerprint';
    SET @request=N'{"capabilityId":"declare-objective-outcome"}';
  END
  ELSE IF @doRetain=1
  BEGIN
    DECLARE @ratt nvarchar(max)=analysis.fv_session_text(N'oal_x_att');
    DECLARE @rec nvarchar(max)=(SELECT N'objective-agent-loop-record.v1' AS contractId,@ratt AS attemptId,analysis.fv_session_text(N'oal_x_obj') AS objective,
      analysis.fv_session_text(N'oal_x_ro') AS requiredOutcome,analysis.fv_session_text(N'oal_x_disp') AS disposition,
      analysis.fv_session_text(N'oal_x_reason') AS reason,TRY_CONVERT(int,analysis.fv_session_text(N'oal_x_lanes')) AS laneIterations,@slots AS slots,
      JSON_QUERY((SELECT analysis.fv_session_text(N'oal_x_vcap') AS capabilityId,analysis.fv_session_text(N'oal_x_vpath') AS path,
        analysis.fv_session_text(N'oal_x_veq') AS equals FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS verification,
      JSON_QUERY(analysis.fv_session_text(N'oal_x_memref')) AS memory,
      JSON_QUERY(@steps) AS steps,analysis.fv_session_text(N'oal_x_start') AS startedAt,CONVERT(nvarchar(40),SYSUTCDATETIME(),127) AS endedAt
      FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
    SET @target=N'apply-declared-change';
    SET @request=(SELECT N'declared-change.v1' AS contractId,N'content-artifact-change' AS changeKind,
      JSON_QUERY((SELECT N'content-artifact-change.v1' AS contractId,N'oal-loop-state:objective-agent-loop#'+@ratt AS artifactKind,@rec AS text,
        N'read-harness-authoring-state' AS verificationCapabilityId,
        JSON_QUERY(N'{"input":{"changeKind":"content-artifact-change","includeDefinitions":true},"expected":{"disposition":"terminated"}}') AS preflight,
        JSON_QUERY(N'{"resolvedDisposition":"terminated"}') AS route FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  END

  IF @slot<=@slots
    SELECT (SELECT @target AS executionTarget,N'sidefx:capabilities' AS executionNamespace,@target AS executionScenario,N'json' AS inputType,
      JSON_QUERY(@request) AS dispatchRequest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;
  ELSE
  BEGIN
    DECLARE @a nvarchar(max)=COALESCE(JSON_QUERY(@input,'$.result'),JSON_QUERY(@input));
    DECLARE @rdisp nvarchar(max),@rv nvarchar(max);
    IF ISJSON(@a)=1 SELECT @rdisp=x.d,@rv=x.v FROM OPENJSON(@a) WITH (d nvarchar(max) '$.disposition',v nvarchar(max) '$.result[0][0].value') x;
    SELECT (SELECT N'objective-agent-loop-result.v1' AS contractId,N'READ' AS status,analysis.fv_session_text(N'oal_x_disp') AS disposition,
      analysis.fv_session_text(N'oal_x_reason') AS reason,analysis.fv_session_text(N'oal_x_att') AS attemptId,
      TRY_CONVERT(int,analysis.fv_session_text(N'oal_x_lanes')) AS laneIterations,@slots AS slots,
      JSON_QUERY(analysis.fv_session_text(N'oal_x_memref')) AS memory,
      JSON_QUERY(@steps) AS steps,@rdisp AS recordWriteDisposition,CASE WHEN ISJSON(@rv)=1 THEN JSON_VALUE(@rv,'$.content_digest') END AS loopRecordDigest
      FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;
  END
END;

// @ts-check
/**
 * The consumer's deterministic authoring, mirrored as a capability in the estate (the owner, 2026-11-18: “mirroring the
 * consumer's deterministic estate-authoring as a declared capability in the estate. Use estate-authoring to declare
 * itself in the database.”; docs/authoring-flight-foundation.md). Pure (Ring 0): both values are made from the
 * authoring's own policy (policy/estate-authoring) and contracts, so the mirror changes exactly when the authoring does,
 * and nothing here reads or writes.
 *
 *   mirrorStatement(policy, o)   the one statement the estate's run-statement port runs: the authoring of
 *                                src/server/workbench/estate-authoring.js, step for step, in T-SQL. Its input (@input) is an
 *                                authoring request (contracts/workbench/estate-authoring-request); it answers one row whose
 *                                value is the authoring's answer (contracts/workbench/estate-authoring-result). Every write
 *                                is one of the policy's own statements, run as written, its placeholders its parameters
 *                                (sp_executesql); the canonical texts and digests the consumer computes in JavaScript are
 *                                computed the same way (the same keys in the same order, UTF-8, SHA-256). Atomic: a refusal
 *                                writes nothing.
 *   mirrorRequest(policy, o)     the authoring request that declares the mirror: its words, provider and port from the
 *                                policy, its input and output contracts the authoring's own request and answer contracts,
 *                                its one operation the statement above. The consumer's authoring declares it.
 */

/** A T-SQL Unicode literal. @param {string} s */
const literal = (s) => `N'${s.replaceAll("'", "''")}'`;
/** A JSON string of a T-SQL expression, as JSON.stringify writes one (STRING_ESCAPE, without escaping "/"). @param {string} x */
const js = (x) => `(N'"' + REPLACE(STRING_ESCAPE(${x}, 'json'), N'\\/', N'/') + N'"')`;
/** A text's UTF-8 bytes. @param {string} x */
const utf8 = (x) => `CONVERT(varbinary(max), CONVERT(varchar(max), ${x} COLLATE Latin1_General_100_CI_AS_SC_UTF8))`;
/** A text's SHA-256, lower-case hex, over its UTF-8 bytes. @param {string} x */
const sha = (x) => `LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', ${utf8(x)}), 2))`;
/** A placeholder's parameter type. @param {string} name */
const typeOf = (name) => (/Pk$/.test(name) ? 'bigint' : name === 'ordinal' ? 'int' : name === 'tooling' ? 'bit' : /(^b|B)ytes$/.test(name) ? 'varbinary(max)' : 'nvarchar(max)');
/** Text to concatenate as nvarchar(max) from the start. */
const MAX = 'CAST(N\'\' AS nvarchar(max))';

/**
 * One policy statement as a parameterized statement: its placeholders, in order, and the text with each {name} as @name.
 * @param {string} statement
 */
function parameterized(statement) {
  const names = [...new Set([...statement.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
  return { names, text: statement.replace(/\{(\w+)\}/g, '@$1'), params: names.map((n) => `@${n} ${typeOf(n)}`).join(', ') };
}

/**
 * The mirror's one statement.
 * @param {import('../policy/estate-authoring.js').EstateAuthoringPolicy} policy
 * @param {{ownerNamespace: string}} o  the authoring's owner namespace (estate-authoring.js AUTHORING_OWNER_NAMESPACE)
 * @returns {string}
 */
export function mirrorStatement(policy, o) {
  const statements = Object.entries(policy.statements).map(([key, s]) => ({ key, ...parameterized(s) }));
  const byKey = new Map(statements.map((s) => [s.key, s]));
  const argNames = [...new Set(statements.flatMap((s) => s.names))];
  /** One policy statement run with the argument variables set before it, its rows into a result table. @param {string} key @param {string} into */
  const exec = (key, into) => {
    const s = /** @type {NonNullable<ReturnType<typeof byKey.get>>} */ (byKey.get(key));
    const named = s.names.map((n) => `@${n} = @a_${n}`).join(', ');
    return `DELETE ${into.split('(')[0]}; INSERT INTO ${into} EXEC sp_executesql @s_${key}, @p_${key}${named ? `, ${named}` : ''};`;
  };
  /** Set argument variables. @param {Record<string, string>} values */
  const args = (values) => Object.entries(values).map(([n, x]) => `SET @a_${n} = ${x};`).join(' ');
  /**
   * A semantic object written as estate-authoring.js putSemanticObject writes it: the canonical
   * sidefx-semantic-definition.v1 text, its digest and its bytes; its object and definition keys and digest kept as
   * @<into>Pk, @<into>Def, @<into>Hex.
   * @param {string} kind @param {string} ns @param {string} id @param {string} sem @param {string} into
   */
  const put = (kind, ns, id, sem, into) => [
    `SET @text = ${MAX} + N'{"address.id":' + ${js(id)} + N',"address.kind":' + ${js(literal(kind))} + N',"address.namespace":' + ${js(ns)} + N',"format":"sidefx-semantic-definition.v1","semantics":' + ${sem} + N'}';`,
    args({ digestHex: sha('@text'), bytes: utf8('@text'), kind: literal(kind), namespaceId: ns, id }),
    exec('putSemanticObject', '@r2(a, b)'),
    `SELECT @${into}Pk = a, @${into}Def = b FROM @r2; SET @${into}Hex = @a_digestHex;`,
  ].join('\n');
  const keys = ['feat', 'capo', 'con', 'scen', 'ev', 'auth', 'port', 'inp', 'outc', 'ledg', 'pv'];
  const refuse = (code, message) => `BEGIN SET @msg = N'${code}|' + ${message}; THROW 50001, @msg, 1; END`;

  return `-- author-capability-in-estate-database: the consumer's deterministic authoring (src/server/workbench/estate-authoring.js),
-- step for step, as one statement the estate runs; generated from policy/estate-authoring by src/lib/authoring-mirror.js.
-- @input: an authoring request (contracts/workbench/estate-authoring-request). Answers one row, value: the authoring's
-- answer (contracts/workbench/estate-authoring-result). Every write is the policy's own statement, run as written.
SET NOCOUNT ON;
SET XACT_ABORT ON;
DECLARE @step nvarchar(100) = N'request', @msg nvarchar(2048), @r nvarchar(max) = @input;
${statements.map((s) => `DECLARE @s_${s.key} nvarchar(max) = ${literal(s.text)};\nDECLARE @p_${s.key} nvarchar(max) = ${literal(s.params)};`).join('\n')}
DECLARE ${argNames.map((n) => `@a_${n} ${typeOf(n)}`).join(', ')};
DECLARE @rv TABLE (value nvarchar(max)); DECLARE @r1 TABLE (a bigint); DECLARE @r2 TABLE (a bigint, b bigint); DECLARE @r3 TABLE (a bigint, b bigint, c bigint);
DECLARE @text nvarchar(max), @sem nvarchar(max), @cap nvarchar(400), @display nvarchar(800), @intent nvarchar(2000), @outcome nvarchar(2000),
  @given nvarchar(2000), @when nvarchar(2000), @then nvarchar(2000), @inq nvarchar(max), @tooling bit, @owner nvarchar(400) = ${literal(o.ownerNamespace)},
  @inSchema nvarchar(max), @outSchema nvarchar(max), @schemaText nvarchar(max), @schemaHex varchar(64), @contractId nvarchar(400),
  @capabilityPk bigint, @capabilityVersionPk bigint, @inputContractVersionPk bigint, @outputContractVersionPk bigint, @scenarioVersionPk bigint, @authorityVersionPk bigint,
  @featureText nvarchar(max), @authority nvarchar(max), @doc nvarchar(max), @docHex varchar(64), @ops nvarchar(max), @bindings nvarchar(max), @back nvarchar(max), @held nvarchar(max),
  @i int, @j int, @op nvarchar(80), @platform nvarchar(120), @config nvarchar(max), @portId nvarchar(400), @pid nvarchar(120), @pcat nvarchar(max), @plabel nvarchar(400), @pname nvarchar(400),
  @divergent nvarchar(120), @divergentDigest nvarchar(80),
  ${keys.map((k) => `@${k}Pk bigint, @${k}Def bigint, @${k}Hex varchar(64)`).join(', ')};
DECLARE @flow TABLE (i int PRIMARY KEY, op nvarchar(80), providerId nvarchar(120), platform nvarchar(120), config nvarchar(max), portId nvarchar(400), portHex varchar(64), operationPk bigint, portVersionPk bigint);
DECLARE @prov TABLE (j int PRIMARY KEY, providerId nvarchar(120), digest nvarchar(80), catalog nvarchar(max), label nvarchar(400));
BEGIN TRY
  -- The request: what its contract cannot say on its own, as estate-authoring.js validateRequest checks it.
  IF ISJSON(@r) <> 1 ${refuse('AUTHORING_REQUEST_INVALID', "N'the request is not a JSON object'")}
  SELECT @cap = JSON_VALUE(@r, N'$.capabilityId'), @intent = JSON_VALUE(@r, N'$.feature.intent'), @outcome = JSON_VALUE(@r, N'$.feature.outcome'),
    @given = JSON_VALUE(@r, N'$.feature.given'), @when = JSON_VALUE(@r, N'$.feature.when'), @then = JSON_VALUE(@r, N'$.feature.then'),
    @inSchema = JSON_QUERY(@r, N'$.contracts.input.schema'), @outSchema = JSON_QUERY(@r, N'$.contracts.output.schema'),
    @tooling = CASE JSON_VALUE(@r, N'$.tooling') WHEN N'true' THEN 1 WHEN N'false' THEN 0 END;
  INSERT @flow (i, op, providerId, platform, config)
    SELECT CONVERT(int, f.[key]), JSON_VALUE(f.value, N'$.op'), JSON_VALUE(f.value, N'$.providerId'), JSON_VALUE(f.value, N'$.port.platformCapabilityId'), JSON_QUERY(f.value, N'$.port.configuration')
    FROM OPENJSON(@r, N'$.flow') f;
  INSERT @prov (j, providerId, digest, catalog, label)
    SELECT CONVERT(int, p.[key]), JSON_VALUE(p.value, N'$.providerId'), JSON_VALUE(p.value, N'$.definitionDigest'), JSON_QUERY(p.value, N'$.catalog'), JSON_VALUE(p.value, N'$.label')
    FROM OPENJSON(@r, N'$.providers') p;
  IF @cap IS NULL OR @cap = N'' OR @cap LIKE N'%[^a-z0-9-]%' OR @cap LIKE N'-%' OR @cap LIKE N'%-' OR @cap LIKE N'%--%' OR LEN(@cap) > 120
    OR @tooling IS NULL OR @intent IS NULL OR @outcome IS NULL OR @given IS NULL OR @when IS NULL OR @then IS NULL OR @inSchema IS NULL OR @outSchema IS NULL
    OR (SELECT COUNT(*) FROM OPENJSON(@r, N'$.feature.inquiries') WHERE [type] = 1 AND [value] <> N'') <> 3
    OR (SELECT COUNT(DISTINCT [value]) FROM OPENJSON(@r, N'$.feature.inquiries')) <> 3
    OR NOT EXISTS (SELECT 1 FROM @flow) OR NOT EXISTS (SELECT 1 FROM @prov)
    OR EXISTS (SELECT 1 FROM @flow WHERE op IS NULL OR op LIKE N'%[^a-z0-9-]%' OR platform IS NULL OR config IS NULL)
    OR EXISTS (SELECT 1 FROM @prov WHERE providerId IS NULL OR (digest IS NULL AND (catalog IS NULL OR label IS NULL)))
    ${refuse('AUTHORING_REQUEST_INVALID', "N'the request does not meet its contract'")}
  IF (SELECT COUNT(DISTINCT op) FROM @flow) <> (SELECT COUNT(*) FROM @flow) ${refuse('AUTHORING_REQUEST_INVALID', "N'flow operation names must be distinct'")}
  IF (SELECT COUNT(DISTINCT providerId) FROM @prov) <> (SELECT COUNT(*) FROM @prov) ${refuse('AUTHORING_REQUEST_INVALID', "N'each provider is declared once'")}
  SELECT TOP (1) @divergent = f.providerId FROM @flow f WHERE f.providerId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM @prov p WHERE p.providerId = f.providerId) ORDER BY f.i;
  IF @divergent IS NOT NULL ${refuse('AUTHORING_REQUEST_INVALID', "N'the flow names provider ' + @divergent + N', which providers does not declare'")}
  UPDATE @flow SET portId = @cap + N'-' + op + N'-port';
  SET @display = (SELECT STRING_AGG(CAST(UPPER(LEFT([value], 1)) + SUBSTRING([value], 2, 400) AS nvarchar(max)), N' ') WITHIN GROUP (ORDER BY ordinal) FROM STRING_SPLIT(@cap, N'-', 1));
  SET @inq = ${MAX} + N'[' + (SELECT STRING_AGG(CAST(${js('[value]')} AS nvarchar(max)), N',') WITHIN GROUP (ORDER BY CONVERT(int, [key])) FROM OPENJSON(@r, N'$.feature.inquiries')) + N']';

  -- 0. The providers named by reference: the estate declares each already, with exactly the definition named and a label.
  SET @step = N'providers';
  IF EXISTS (SELECT 1 FROM @prov WHERE digest IS NOT NULL) BEGIN
    ${args({ providerIds: `${MAX} + N'[' + (SELECT STRING_AGG(CAST(${js('providerId')} AS nvarchar(max)), N',') WITHIN GROUP (ORDER BY j) FROM @prov WHERE digest IS NOT NULL) + N']'` })}
    ${exec('readProviders', '@rv(value)')}
    SET @held = ISNULL((SELECT TOP (1) value FROM @rv), N'[]');
    SELECT TOP (1) @divergent = p.providerId, @divergentDigest = p.digest FROM @prov p
      WHERE p.digest IS NOT NULL AND NOT EXISTS (SELECT 1 FROM OPENJSON(@held) WITH (providerId nvarchar(120), digest nvarchar(80), labelled bit) h WHERE h.providerId = p.providerId AND h.digest = p.digest AND h.labelled = 1)
      ORDER BY p.j;
    IF @divergent IS NOT NULL ${refuse('AUTHORING_PROVIDER_DIVERGENT', "N'the estate does not declare provider ' + @divergent + N' with definition ' + @divergentDigest + N' and a display label'")}
  END;

  BEGIN TRANSACTION;
  -- 1. The new provider declarations: each one's registry catalog and label, written verbatim.
  SET @j = (SELECT MIN(j) FROM @prov WHERE digest IS NULL);
  WHILE @j IS NOT NULL BEGIN
    SET @step = N'provider';
    SELECT @pid = providerId, @pcat = catalog, @plabel = label,
      @pname = COALESCE(CASE WHEN (SELECT [type] FROM OPENJSON(catalog) WHERE [key] = N'name') = 1 THEN JSON_VALUE(catalog, N'$.name') END, label) FROM @prov WHERE j = @j;
    ${put('PROVIDER', "N'sidefx:providers'", '@pid', '@pcat', 'pv')}
    ${args({ providerId: '@pid', objectPk: '@pvPk', definitionPk: '@pvDef', digestHex: '@pvHex', name: '@pname' })}
    ${exec('putProvider', '@r2(a, b)')}
    SET @step = N'provider-label';
    ${args({ namespaceId: "N'sidefx:providers'", id: '@pid', kind: "N'PROVIDER'", label: '@plabel' })}
    ${exec('putLabel', '@r1(a)')}
    SET @j = (SELECT MIN(j) FROM @prov WHERE digest IS NULL AND j > @j);
  END;

  -- 2. The feature.
  SET @step = N'feature';
  SET @featureText = ${MAX} + N'{"featureId":' + ${js('@cap')} + N',"name":' + ${js('@display')} + N',"intent":' + ${js('@intent')} + N',"outcome":' + ${js('@outcome')}
    + N',"inquiries":' + @inq + N',"given":' + ${js('@given')} + N',"when":' + ${js('@when')} + N',"then":' + ${js('@then')} + N'}';
  SET @sem = ${MAX} + N'{"name":' + ${js('@cap')} + N',"description":' + ${js('@featureText')} + N',"content_digest":"' + ${sha('@featureText')}
    + N'","source_path":' + ${js("N'features/' + @cap + N'.feature'")} + N',"scenarios":[{"scenarioId":' + ${js('@cap')} + N'}],"declaration":null}';
  ${put('FEATURE', "N'sidefx:features'", '@cap', '@sem', 'feat')}

  -- 3. The capability shell, with every value the catalogue keeps.
  SET @step = N'capability';
  SET @sem = ${MAX} + N'{"authority":{"capabilityId":' + ${js('@cap')} + N',"name":' + ${js('@display')} + N',"mode":"capability","rootScenarioId":' + ${js('@cap')}
    + N',"userStory":{"actor":"a caller","intent":' + ${js('@intent')} + N',"outcome":' + ${js('@outcome')} + N'},"experience":{"experienceId":' + ${js("@cap + N'.v1'")}
    + N',"actor":"a caller","promise":' + ${js('@intent')} + N'}}}';
  ${put('CAPABILITY', "N'sidefx:capabilities'", '@cap', '@sem', 'capo')}
  SET @step = N'shell';
  ${args({
    capabilityId: '@cap', featureObjectPk: '@featPk', featureDefinitionPk: '@featDef', featureDigestHex: '@featHex',
    capabilityObjectPk: '@capoPk', capabilityDefinitionPk: '@capoDef', capabilityDigestHex: '@capoHex',
    inquiry1: "JSON_VALUE(@r, N'$.feature.inquiries[0]')", inquiry2: "JSON_VALUE(@r, N'$.feature.inquiries[1]')", inquiry3: "JSON_VALUE(@r, N'$.feature.inquiries[2]')", tooling: '@tooling',
  })}
  ${exec('putCapabilityShell', '@r3(a, b, c)')}
  SELECT @capabilityPk = a, @capabilityVersionPk = b FROM @r3;
  SET @step = N'capability-label';
  ${args({ namespaceId: "N'sidefx:capabilities'", id: '@cap', kind: "N'CAPABILITY'", label: '@cap' })}
  ${exec('putLabel', '@r1(a)')}

  -- 4. The contracts: each schema's text as the request carries it.
  SET @step = N'contract';
${[['input', '@inSchema', "@cap + N'-request.v1'", '@inputContractVersionPk'], ['output', '@outSchema', "@cap + N'-result.v1'", '@outputContractVersionPk']].map(([, schema, id, into]) => `  SET @schemaText = ${schema}; SET @contractId = ${id}; SET @schemaHex = ${sha('@schemaText')};
  SET @sem = ${MAX} + N'{"schema_digest":"' + @schemaHex + N'","schema_id":' + ${js('@contractId')} + N'}';
  ${put('CONTRACT', "N'sidefx:contracts'", '@contractId', '@sem', 'con')}
  ${args({ contractId: '@contractId', schemaDigestHex: '@schemaHex', schemaBytes: utf8('@schemaText'), objectPk: '@conPk', definitionPk: '@conDef', digestHex: '@conHex' })}
  ${exec('putContract', '@r1(a)')}
  SET ${into} = (SELECT TOP (1) a FROM @r1);`).join('\n')}

  -- 5. Scenario, event and execution authority.
  SET @step = N'scenario';
  SET @sem = ${MAX} + N'{"scenario":{"keyword":"Scenario","name":' + ${js('@display')} + N',"description":"","examples":[],"steps":[{"keyword":"Given ","keywordType":"Context","text":' + ${js('@given')}
    + N'},{"keyword":"When ","keywordType":"Action","text":' + ${js('@when')} + N'},{"keyword":"Then ","keywordType":"Outcome","text":' + ${js('@then')} + N'}],"tags":['
    + N'{"name":' + ${js("N'@capability:' + @cap")} + N'},{"name":' + ${js("N'@event:' + @cap + N'-requested'")} + N'},{"name":' + ${js("N'@event-authority:' + @cap + N'.v1'")}
    + N'},{"name":' + ${js("N'@input:' + @cap + N'-request'")} + N'},{"name":' + ${js("N'@input-contract:' + @cap + N'-request.v1'")} + N'},{"name":' + ${js("N'@outcome:' + @cap + N'-outcome'")}
    + N'},{"name":' + ${js("N'@outcome-contract:' + @cap + N'-result.v1'")} + N'},{"name":' + ${js("N'@root-scenario:' + @cap")} + N'},{"name":' + ${js("N'@scenario:' + @cap")}
    + N'},{"name":"@outcome-terminal"}]},"tags":{"capability":[' + ${js('@cap')} + N'],"event":[' + ${js("@cap + N'-requested'")} + N'],"event-authority":[' + ${js("@cap + N'.v1'")}
    + N'],"input":[' + ${js("@cap + N'-request'")} + N'],"input-contract":[' + ${js("@cap + N'-request.v1'")} + N'],"outcome":[' + ${js("@cap + N'-outcome'")} + N'],"outcome-contract":['
    + ${js("@cap + N'-result.v1'")} + N'],"root-scenario":[' + ${js('@cap')} + N'],"scenario":[' + ${js('@cap')} + N'],"outcome-terminal":[true]}}';
  ${put('SCENARIO', '@owner', '@cap', '@sem', 'scen')}
  SET @step = N'event';
  SET @sem = ${MAX} + N'{"eventId":' + ${js("@cap + N'-requested'")} + N'}';
  ${put('SCENARIO_EVENT', '@owner', "@cap + N'-requested'", '@sem', 'ev')}
  SET @step = N'authority';
  SET @authority = ${MAX} + N'{"id":' + ${js("@cap + N'.v1'")} + N',"operations":[' + (SELECT STRING_AGG(CAST(N'{"kind":"invoke-port","portId":' + ${js('portId')} + N'}' AS nvarchar(max)), N',') WITHIN GROUP (ORDER BY i) FROM @flow)
    + N'],"owningScenarioId":' + ${js('@cap')} + N'}';
  SET @sem = ${MAX} + N'{"authority":' + @authority + N',"authority_manifest_digest":"' + ${sha('@authority')} + N'"}';
  ${put('EXECUTION_AUTHORITY', "N'sidefx:capability:' + @cap", "@cap + N'.v1'", '@sem', 'auth')}
  SET @step = N'scenario-rows';
  ${args({
    capabilityId: '@cap', capabilityPk: '@capabilityPk', capabilityVersionPk: '@capabilityVersionPk',
    scenarioObjectPk: '@scenPk', scenarioDefinitionPk: '@scenDef', scenarioDigestHex: '@scenHex',
    authorityId: "@cap + N'.v1'", authorityNamespaceId: "N'sidefx:capability:' + @cap", authorityObjectPk: '@authPk', authorityDefinitionPk: '@authDef', authorityDigestHex: '@authHex',
    ownerNamespaceId: '@owner', eventId: "@cap + N'-requested'", responsibility: '@when', eventObjectPk: '@evPk', eventDefinitionPk: '@evDef', eventDigestHex: '@evHex',
    scenarioPointer: "N'/semantics/scenario_members/' + @cap",
  })}
  ${exec('putScenarioEventAuthority', '@r2(a, b)')}
  SELECT @scenarioVersionPk = a, @authorityVersionPk = b FROM @r2;

  -- 6. One port, operation and invocation per flow entry, in order.
  SET @i = (SELECT MIN(i) FROM @flow);
  WHILE @i IS NOT NULL BEGIN
    SET @step = N'port';
    SELECT @op = op, @platform = platform, @config = config, @portId = portId FROM @flow WHERE i = @i;
    SET @sem = ${MAX} + N'{"portId":' + ${js('@portId')} + N',"platformCapabilityId":' + ${js('@platform')} + N',"configuration":' + @config + N'}';
    ${put('PORT', "N'sidefx:capability:' + @cap", '@portId', '@sem', 'port')}
    SET @step = N'operation';
    ${args({
      portNamespaceId: "N'sidefx:capability:' + @cap", portId: '@portId', portObjectPk: '@portPk', portDefinitionPk: '@portDef', portDigestHex: '@portHex', portName: '@op',
      authorityVersionPk: '@authorityVersionPk', authorityDefinitionPk: '@authDef', operationId: "@cap + N'.operation.' + CONVERT(nvarchar(10), @i + 1)", ordinal: '@i',
      operationPointer: "N'/semantics/authority/operations/' + CONVERT(nvarchar(10), @i)",
    })}
    ${exec('putOperation', '@r2(a, b)')}
    UPDATE @flow SET portHex = @portHex, operationPk = (SELECT a FROM @r2), portVersionPk = (SELECT b FROM @r2) WHERE i = @i;
    SET @i = (SELECT MIN(i) FROM @flow WHERE i > @i);
  END;

  -- 7. Scenario input, outcome and its variant.
  SET @step = N'input';
  SET @sem = ${MAX} + N'{"inputId":' + ${js("@cap + N'-request'")} + N',"name":' + ${js('@given')} + N'}';
  ${put('SCENARIO_INPUT', '@owner', "@cap + N'-request'", '@sem', 'inp')}
  SET @step = N'outcome';
  SET @sem = ${MAX} + N'{"outcomeId":' + ${js("@cap + N'-outcome'")} + N',"name":' + ${js('@then')} + N'}';
  ${put('SCENARIO_OUTCOME', '@owner', "@cap + N'-outcome'", '@sem', 'outc')}
  SET @step = N'scenario-io';
  ${args({
    scenarioVersionPk: '@scenarioVersionPk', ownerNamespaceId: '@owner',
    inputId: "@cap + N'-request'", inputName: '@given', inputContractVersionPk: '@inputContractVersionPk', inputObjectPk: '@inpPk', inputDefinitionPk: '@inpDef', inputDigestHex: '@inpHex',
    outcomeId: "@cap + N'-outcome'", outcomeName: '@then', outcomeContractVersionPk: '@outputContractVersionPk', outcomeObjectPk: '@outcPk', outcomeDefinitionPk: '@outcDef', outcomeDigestHex: '@outcHex',
    variantId: "N'RETURNED'", variantClassification: "N'success'", variantPointer: "N'/variants/0'",
  })}
  ${exec('putScenarioIo', '@r1(a)')}

  -- 8. The document ledger: the capability authority document, each port binding the request's, verbatim.
  SET @step = N'document-ledger';
  SET @ops = (SELECT STRING_AGG(CAST(N'{"operationId":' + ${js("@cap + N'.operation.' + CONVERT(nvarchar(10), i + 1)")} + N',"kind":"invoke-port","portId":' + ${js('portId')}
    + CASE WHEN providerId IS NOT NULL THEN N',"provider":' + ${js('providerId')} ELSE N'' END + N'}' AS nvarchar(max)), N',') WITHIN GROUP (ORDER BY i) FROM @flow);
  SET @bindings = (SELECT STRING_AGG(CAST(N'{"portId":' + ${js('portId')} + N',"platformCapabilityId":' + ${js('platform')} + N',"configuration":' AS nvarchar(max)) + config + N'}', N',') WITHIN GROUP (ORDER BY i) FROM @flow);
  SET @doc = ${MAX} + N'{"document":"sidefx-capability-authority.v1","capabilityId":' + ${js('@cap')} + N',"meaning":{"intent":' + ${js('@intent')} + N',"outcome":' + ${js('@outcome')}
    + N'},"cli":{"input":{"type":"json","contract":' + ${js("@cap + N'-request.v1'")} + N'},"display":{"select":"outcome","as":"json"}},"inquiries":' + @inq
    + N',"contracts":[{"id":' + ${js("@cap + N'-request.v1'")} + N',"schema":' + @inSchema + N'},{"id":' + ${js("@cap + N'-result.v1'")} + N',"schema":' + @outSchema
    + N'}],"scenarios":[{"scenarioId":' + ${js('@cap')} + N',"name":' + ${js('@display')} + N',"root":true,"terminal":true,"inputId":' + ${js("@cap + N'-request'")}
    + N',"inputContract":' + ${js("@cap + N'-request.v1'")} + N',"outcomeId":' + ${js("@cap + N'-outcome'")} + N',"outcomeContract":' + ${js("@cap + N'-result.v1'")}
    + N',"given":' + ${js('@given')} + N',"when":' + ${js('@when')} + N',"then":' + ${js('@then')} + N',"variants":[{"variantId":"RETURNED","classification":"success"}],"operations":['
    + @ops + N'],"portBindings":[' + @bindings + N']}]}';
  SET @docHex = ${sha('@doc')};
  SET @sem = ${MAX} + N'{"capabilityId":' + ${js('@cap')} + N',"document_digest":"' + @docHex + N'"}';
  ${put('CAPABILITY_DOCUMENT', "N'sidefx:capability-documents'", '@cap', '@sem', 'ledg')}
  SET @step = N'ledger';
  ${args({ capabilityId: '@cap', documentDigestHex: '@docHex', documentBytes: utf8('@doc'), documentDigestRef: "N'sha256:' + @docHex" })}
  ${exec('putDocumentLedger', '@r1(a)')}

  -- 9. Read back: every operation of the newest authority, in order, invoking its port at the version whose stored bytes
  --    hash to the digest written here, and that version selected.
  SET @step = N'read-back';
  ${args({ capabilityId: '@cap' })}
  ${exec('readBackPorts', '@rv(value)')}
  SET @back = ISNULL((SELECT TOP (1) value FROM @rv), N'[]');
  IF (SELECT COUNT(*) FROM OPENJSON(@back)) <> (SELECT COUNT(*) FROM @flow)
    OR EXISTS (SELECT 1 FROM @flow f WHERE NOT EXISTS (SELECT 1 FROM OPENJSON(@back) WITH (ordinal int, operationId nvarchar(400), portId nvarchar(400), digest nvarchar(80), selected bit) b
      WHERE b.ordinal = f.i AND b.operationId = @cap + N'.operation.' + CONVERT(nvarchar(10), f.i + 1) AND b.portId = f.portId AND b.digest = N'sha256:' + f.portHex AND b.selected = 1))
    ${refuse('AUTHORING_PORTS_DIVERGENT', "N'the estate read back ' + CONVERT(nvarchar(10), (SELECT COUNT(*) FROM OPENJSON(@back))) + N' ports; ' + CONVERT(nvarchar(10), (SELECT COUNT(*) FROM @flow)) + N' were written, each verified by its definition digest'")}
  COMMIT TRANSACTION;

  SELECT (SELECT N'declared' AS disposition, @cap AS capabilityId, @capabilityPk AS capabilityPk, @capabilityVersionPk AS capabilityVersionPk, N'sha256:' + @docHex AS documentDigest,
      JSON_QUERY(${MAX} + N'[' + (SELECT STRING_AGG(CAST(${js('providerId')} AS nvarchar(max)), N',') WITHIN GROUP (ORDER BY j) FROM @prov) + N']') AS providers,
      JSON_QUERY((SELECT op, providerId, operationPk, portVersionPk, i AS ordinal FROM @flow ORDER BY i FOR JSON PATH)) AS operations,
      JSON_QUERY(@back) AS ports
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS ${policy.mirror.port.resultColumn};
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
  DECLARE @e nvarchar(4000) = ERROR_MESSAGE(), @n int = ERROR_NUMBER();
  SELECT (SELECT N'refused' AS disposition, @step AS step,
      CASE WHEN @n = 50001 THEN LEFT(@e, CHARINDEX(N'|', @e) - 1) ELSE CONVERT(nvarchar(20), @n) END AS code,
      LEFT(CASE WHEN @n = 50001 THEN SUBSTRING(@e, CHARINDEX(N'|', @e) + 1, 4000) ELSE @e END, 2000) AS message
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS ${policy.mirror.port.resultColumn};
END CATCH;
`;
}

/** A contract as the estate declares it inline: without its own metadata. @param {Record<string, unknown>} schema */
export const inlineSchema = (schema) => {
  const { $schema, $id, title, description, $comment, examples, ...rest } = /** @type {any} */ (schema);
  return rest;
};

/**
 * The authoring request that declares the mirror (contracts/workbench/estate-authoring-request): the consumer's own
 * authoring writes it.
 * @param {import('../policy/estate-authoring.js').EstateAuthoringPolicy} policy
 * @param {{ownerNamespace: string, requestSchema: Record<string, unknown>, resultSchema: Record<string, unknown>}} o
 *   requestSchema, resultSchema: contracts/workbench/estate-authoring-request and -result, whole (their metadata is dropped)
 */
export function mirrorRequest(policy, o) {
  const m = policy.mirror;
  return {
    capabilityId: m.capabilityId,
    tooling: m.tooling,
    feature: { ...m.feature, inquiries: [...m.feature.inquiries] },
    contracts: {
      input: { id: `${m.capabilityId}-request.v1`, schema: inlineSchema(o.requestSchema) },
      output: { id: `${m.capabilityId}-result.v1`, schema: inlineSchema(o.resultSchema) },
    },
    providers: [{ providerId: m.provider.providerId, definitionDigest: m.provider.definitionDigest }],
    flow: [{
      op: m.op,
      providerId: m.provider.providerId,
      port: {
        platformCapabilityId: m.port.platformCapabilityId,
        configuration: {
          providerId: m.provider.providerId,
          dependency: { ...m.port.dependency },
          statement: mirrorStatement(policy, o),
          resultColumn: m.port.resultColumn,
          commandTimeout: m.port.commandTimeout,
        },
      },
    }],
  };
}

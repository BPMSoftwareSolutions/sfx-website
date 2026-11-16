// Estate flight revision 2, step 1.3: where the runtime a capability runs on is selected. Three concurrent single reads:
// the DSL compiler's runtime/language handling, the registries and runtimes the declared dependencies use, and the model
// columns that record a runtime or language. Prints one JSON line per read.
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const read = (statement) => observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement }, { timeout: 120 });
const model = '(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)';
const [compiler, deps, columns] = await Promise.all([
  read(`DECLARE @t nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(N'analysis.compile_capability_dsl'));
SELECT (SELECT k.word, SUBSTRING(@t, CASE WHEN CHARINDEX(k.word,@t)>150 THEN CHARINDEX(k.word,@t)-150 ELSE 1 END, 400) AS snippet, (LEN(@t)-LEN(REPLACE(@t,k.word,'')))/LEN(k.word) AS hits
 FROM (VALUES (N'runtime'),(N'language'),(N'projectionTarget'),(N'node')) k(word) WHERE CHARINDEX(k.word,@t)>0 FOR JSON PATH) AS value;`),
  read(`SELECT (SELECT TOP (60) d.declared_id AS id, JSON_VALUE(d.definition_json,'$.semantics.release.registry') AS registry,
  (SELECT STRING_AGG([key], ',') FROM OPENJSON(JSON_QUERY(d.definition_json,'$.semantics.runtimes'))) AS runtimes
 FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=${model} AND d.object_kind=N'DEPENDENCY' ORDER BY d.declared_id FOR JSON PATH) AS value;`),
  read(`SELECT (SELECT c.TABLE_SCHEMA AS s, c.TABLE_NAME AS t, c.COLUMN_NAME AS c FROM INFORMATION_SCHEMA.COLUMNS c
 WHERE c.TABLE_SCHEMA IN (N'model',N'analysis',N'source') AND (c.COLUMN_NAME LIKE N'%runtime%' OR c.COLUMN_NAME LIKE N'%language%' OR c.COLUMN_NAME LIKE N'%kernel%' OR c.COLUMN_NAME LIKE N'%projection_target%') FOR JSON PATH) AS value;`),
]);
for (const [step, r] of [['compiler', compiler], ['dependencies', deps], ['columns', columns]]) console.log(JSON.stringify({ step, runId: r.runId, exitCode: r.exitCode, value: r.output?.value ?? null, error: r.error?.slice(0, 600) }).slice(0, 6000));

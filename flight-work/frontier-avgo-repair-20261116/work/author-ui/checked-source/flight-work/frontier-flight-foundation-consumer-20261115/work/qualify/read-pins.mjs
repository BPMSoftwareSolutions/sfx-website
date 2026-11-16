// Step 5 (qualify): the exact pins of the estate capabilities a case mission invokes, read the way review-flight-plan
// and flight_step_pin_findings resolve them (current estate model: capability version, root scenario input and outcome
// contract versions, their exact schema texts and digests). Prints JSON pins per capability; nothing is written.
//   node read-pins.mjs <capabilityId> [...]
import { observe, failureOf } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const ids = process.argv.slice(2).map((c) => `N'${c.replace(/'/g, "''")}'`).join(',');
const contract = (pk) => `(SELECT JSON_VALUE(def.body,'$.address.id') AS id, CONVERT(nvarchar(40),${pk}) AS revision, N'sha256:'+LOWER(CONVERT(varchar(64),sco.content_digest,2)) AS digest, CONVERT(nvarchar(max),CONVERT(varchar(max),sco.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS schemaText
  FROM model.contract_version cv JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=cv.semantic_object_definition_pk
  JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
  CROSS APPLY (SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body) def
  JOIN source.content_object sco ON sco.content_digest=TRY_CONVERT(binary(32),JSON_VALUE(def.body,'$.semantics.schema_digest'),2)
  WHERE cv.contract_version_pk=${pk} FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)`;
const statement = `DECLARE @m bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
SELECT (SELECT c.capability_id AS capabilityId, CONVERT(nvarchar(40),ec.capability_version_pk) AS capabilityRevision,
  N'sha256:'+LOWER(CONVERT(varchar(64),v.definition_digest,2)) AS capabilityDigest,
  JSON_QUERY(${contract('si.input_contract_version_pk')}) AS input,
  JSON_QUERY(${contract('so.contract_version_pk')}) AS output
 FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk AND n.namespace_id=N'sidefx:capabilities'
 JOIN model.estate_capability ec ON ec.capability_pk=c.capability_pk AND ec.estate_model_pk=@m
 JOIN model.capability_version v ON v.capability_version_pk=ec.capability_version_pk
 JOIN model.capability_root_scenario r ON r.capability_version_pk=ec.capability_version_pk
 JOIN model.capability_scenario cs ON cs.capability_version_pk=r.capability_version_pk AND cs.scenario_pk=r.scenario_pk
 JOIN model.scenario_input si ON si.scenario_version_pk=cs.scenario_version_pk
 JOIN model.scenario_outcome_contract so ON so.scenario_version_pk=cs.scenario_version_pk
 WHERE c.capability_id IN (${ids}) FOR JSON PATH) AS value;`;
const r = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement });
if (r.exitCode !== 0) { console.error(`run ${r.runId} failed: ${(await failureOf(r.runId)).join(' ')}`); process.exit(1); }
console.error(`run ${r.runId}`);
console.log(JSON.stringify(r.output.value));

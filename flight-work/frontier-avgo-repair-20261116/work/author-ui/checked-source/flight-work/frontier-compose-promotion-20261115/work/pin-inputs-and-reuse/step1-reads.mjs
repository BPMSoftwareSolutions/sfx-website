// Step 1.3/1.4 reads (pin-inputs-and-reuse), run concurrently. Outputs land in ./reads/ as working inputs only.
import fs from 'node:fs';
import { observe } from './estate.mjs';
const ns = 'sidefx:capabilities';
const calls = {
  'source-document': ['read-declared-capability-document', { capabilityId: 'generate-executive-financial-report', namespaceId: ns }],
  'unrelated-document': ['read-declared-capability-document', { capabilityId: 'analysis-read-estate-model-identity', namespaceId: ns }],
  'target-document': ['read-declared-capability-document', { capabilityId: 'generate-executive-financial-report-compose-clone', namespaceId: ns }],
  'unrelated-target-document': ['read-declared-capability-document', { capabilityId: 'analysis-read-estate-model-identity-compose-clone', namespaceId: ns }],
  'promotion-document': ['read-declared-capability-document', { capabilityId: 'promote-capability-composition', namespaceId: ns }],
  'dsl-specification': ['read-capability-dsl-specification', {}],
  'authoring-state-capability-from-dsl': ['read-harness-authoring-state', { changeKind: 'capability-from-dsl', includeDefinitions: true }],
  'authoring-state-engineering-change': ['read-harness-authoring-state', { changeKind: 'engineering-change', includeDefinitions: true }],
  'dsl-tables': ['sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: "SELECT (SELECT c.TABLE_SCHEMA AS s, c.TABLE_NAME AS t, c.COLUMN_NAME AS n, c.DATA_TYPE AS d FROM INFORMATION_SCHEMA.COLUMNS c WHERE (c.TABLE_SCHEMA = N'model' AND c.TABLE_NAME = N'capability_dsl_source') OR (c.TABLE_SCHEMA = N'source' AND c.TABLE_NAME = N'content_object') ORDER BY c.TABLE_SCHEMA, c.TABLE_NAME, c.ORDINAL_POSITION FOR JSON PATH) AS value;" }],
};
const only = process.argv.slice(2);
fs.mkdirSync(new URL('./reads/', import.meta.url), { recursive: true });
await Promise.all(Object.entries(calls).filter(([n]) => !only.length || only.includes(n)).map(async ([name, [cap, input]]) => {
  const r = await observe(cap, input);
  fs.writeFileSync(new URL(`./reads/${name}.json`, import.meta.url), r.text);
  console.log(`${name} ${cap} run=${r.runId} exit=${r.exitCode} bytes=${r.text.length}${r.error ? ' error=' + r.error.slice(0, 200) : ''}`);
}));

// @ts-check
/**
 * Reads how the estate keeps each circuit's whole declaration, so a change is authored against it: its retained DSL source (the newest, with its
 * kind, size and date) and its installed authority document (sidefx-capability-authority.v1), each named by its digest. A capability with neither
 * is declared by rows only. One read-only pass through the capability console's window on the database (designs/capability-maintenance/scripts/
 * estate.mjs: SELECTs only, signed in as your Azure CLI sign-in). Only digests, sizes and dates are kept, never a source or a document copied.
 *
 *   node designs/circuit-maintenance/scripts/declarations.mjs            write data/declarations.json for every circuit in data/circuits
 *   node designs/circuit-maintenance/scripts/declarations.mjs --check    write nothing; exit 1 when the kept file differs from what the estate gives now
 *
 * Reads model.capability_dsl_source (the DSL sources the estate retained when each was authored) and analysis.v_selected_semantic_definition
 * (object kind CAPABILITY_DOCUMENT, the documents the current model installed).
 */
import fs from 'node:fs';
import path from 'node:path';
import { read as readEstate } from '../../capability-maintenance/scripts/estate.mjs';
import { DESIGN } from './circuit-of.mjs';

const check = process.argv.includes('--check');
const ids = fs.readdirSync(path.join(DESIGN, 'data/circuits')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const list = ids.map((x) => `N'${x.replace(/'/g, "''")}'`).join(',');
const [sources, documents, [model]] = await readEstate(`SET NOCOUNT ON;
DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
SELECT s.capability_id AS id, CONVERT(varchar(64), s.content_digest, 2) AS digest, s.byte_length AS bytes, s.source_kind AS kind, s.recorded_date AS at
FROM model.capability_dsl_source s WHERE s.capability_id IN (${list})
  AND s.capability_dsl_source_pk = (SELECT MAX(s2.capability_dsl_source_pk) FROM model.capability_dsl_source s2 WHERE s2.capability_id = s.capability_id);
SELECT x.declared_id AS id, CONVERT(varchar(64), x.definition_digest, 2) AS digest FROM analysis.v_selected_semantic_definition x
WHERE x.estate_model_pk = @m AND x.object_kind = N'CAPABILITY_DOCUMENT' AND x.declared_id IN (${list});
SELECT @m AS model;`);

const sha = (/** @type {string} */ hex) => `sha256:${hex.toLowerCase()}`;
/** @type {Record<string, any>} */
const capabilities = {};
for (const id of ids) {
  const s = sources.find((/** @type {any} */ r) => r.id === id);
  const d = documents.find((/** @type {any} */ r) => r.id === id);
  capabilities[id] = {
    form: s ? 'dsl' : d ? 'document' : 'rows',
    source: s ? { digest: sha(s.digest), bytes: s.bytes, kind: s.kind, at: new Date(s.at).toISOString().slice(0, 10) } : null,
    document: d ? { digest: sha(d.digest) } : null,
  };
}
const out = { $schema: '../contracts/declarations.draft.schema.json', read: { model: model.model, by: 'scripts/declarations.mjs' }, capabilities };
const file = path.join(DESIGN, 'data/declarations.json');
const text = `${JSON.stringify(out, null, 1)}\n`;
if (check) {
  const kept = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (kept !== text) { console.error('data/declarations.json differs from what the estate gives now'); process.exit(1); }
  console.log(`data/declarations.json holds (${ids.length} capabilities)`);
} else {
  fs.writeFileSync(file, text);
  const n = (/** @type {string} */ f) => Object.values(capabilities).filter((c) => c.form === f).length;
  console.log(`wrote data/declarations.json: ${n('dsl')} DSL sources, ${n('document')} documents only, ${n('rows')} by rows only`);
}

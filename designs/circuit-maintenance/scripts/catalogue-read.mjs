// @ts-check
/**
 * Reads the estate's whole capability catalogue as an index for the design's pickers: every capability the current model declares, its
 * namespace, its intent (its opening, as a picker shows it) and its definition digest. Read only, through the capability console's window on the
 * database (designs/capability-maintenance/scripts/estate.mjs: SELECTs only, signed in as your Azure CLI sign-in). An index, never a declaration
 * copied: the build searches the catalogue itself through the catalogue's search, and this is what that search answers today.
 *
 *   node designs/circuit-maintenance/scripts/catalogue-read.mjs            write data/catalogue-index.json
 *   node designs/circuit-maintenance/scripts/catalogue-read.mjs --check    write nothing; exit 1 when the kept index differs from what the estate gives now
 */
import fs from 'node:fs';
import path from 'node:path';
import { read as readEstate } from '../../capability-maintenance/scripts/estate.mjs';
import { DESIGN } from './circuit-of.mjs';

const check = process.argv.includes('--check');
const [rows, [m]] = await readEstate(`SET NOCOUNT ON;
DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
SELECT c.capability_id AS id, n.namespace_id AS namespace, LEFT(cv.intent, 160) AS intent
FROM model.capability c
JOIN model.identity_namespace n ON n.namespace_pk = c.namespace_pk
JOIN model.capability_version cv ON cv.capability_pk = c.capability_pk
WHERE EXISTS (SELECT 1 FROM model.estate_capability ec WHERE ec.estate_model_pk = @m AND ec.capability_version_pk = cv.capability_version_pk)
ORDER BY c.capability_id;
SELECT @m AS model;`);
const seen = new Set();
const capabilities = rows.filter((/** @type {any} */ r) => !seen.has(r.id) && seen.add(r.id)).map((/** @type {any} */ r) => [r.id, r.namespace, String(r.intent ?? '').replace(/\s+/g, ' ').trim()]);
const out = { $schema: '../contracts/catalogue-index.draft.schema.json', read: { model: m.model, by: 'scripts/catalogue-read.mjs' }, capabilities };
const file = path.join(DESIGN, 'data/catalogue-index.json');
const text = `${JSON.stringify(out)}\n`;
if (check) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('data/catalogue-index.json differs from what the estate gives now'); process.exit(1); }
  console.log(`data/catalogue-index.json holds (${capabilities.length} capabilities)`);
} else { fs.writeFileSync(file, text); console.log(`wrote data/catalogue-index.json: ${capabilities.length} capabilities, ${Buffer.byteLength(text)} bytes`); }

// Holds the transformation's contracts (see ../transformation.md): compiles every contract under contracts/ together
// with the sibling contracts they reference by $id (circuit maintenance's circuit, run and scene; API catalogue
// maintenance's story), checks each $id names its file, and validates each contract's examples against it.
//
//   node designs/capability-foundation/scripts/contracts.mjs        seconds, no browser, reads nothing outside the repository
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: false });
ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);

// The sibling contracts referenced by $id, read where they are kept and changed nowhere.
for (const f of [
  'designs/circuit-maintenance/contracts/circuit.draft.schema.json',
  'designs/circuit-maintenance/contracts/run.draft.schema.json',
  'designs/circuit-maintenance/contracts/scene.draft.schema.json',
  'designs/circuit-maintenance/contracts/sej-source.draft.schema.json',
  'designs/circuit-maintenance/contracts/sej-edit.draft.schema.json',
  'designs/circuit-maintenance/contracts/feature-spec.draft.schema.json',
  'designs/circuit-maintenance/contracts/panels.draft.schema.json',
  'designs/api-catalogue-maintenance/contracts/story.draft.schema.json',
  'designs/api-catalogue-maintenance/contracts/look.draft.schema.json',
]) ajv.addSchema(json(path.join(ROOT, f)));

const dir = path.join(DESIGN, 'contracts');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.draft.schema.json'));
const schemas = files.map((f) => [f, json(path.join(dir, f))]);
for (const [, s] of schemas) ajv.addSchema(s);

let failed = 0;
for (const [f, s] of schemas) {
  const found = [];
  const name = f.replace('.draft.schema.json', '');
  if (s.$id !== `https://www.sidefx.io/designs/capability-foundation/${name}.draft.json`) found.push(`$id is ${s.$id}`);
  let check;
  try { check = ajv.getSchema(s.$id); } catch (e) { found.push(e.message); }
  for (const [i, ex] of (s.examples ?? []).entries()) {
    if (check && !check(ex)) found.push(...check.errors.map((e) => `example ${i}${e.instancePath} ${e.message}`));
  }
  if (found.length) { failed += 1; console.log(`✗ ${f}`); for (const x of found) console.log(`    ${x}`); }
  else console.log(`✓ ${f}${s.examples ? ` (${s.examples.length} example${s.examples.length > 1 ? 's' : ''})` : ''}`);
}
console.log(failed ? `${failed} of ${schemas.length} contracts fail` : `all ${schemas.length} contracts compile and their examples hold`);
process.exit(failed ? 1 : 0);

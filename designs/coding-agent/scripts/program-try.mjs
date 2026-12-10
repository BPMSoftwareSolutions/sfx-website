// @ts-check
/**
 * One program tried while it is written: its file held to its contract, the code run on its examples (scripts/code-run.mjs, which keeps what
 * came back in data/code-runs.json), its circuit laid out and run on the same examples by circuit maintenance's engine (scripts/programs.mjs),
 * and each example's answers side by side, with what the layout found and any step that refused. A quick look for the one program being
 * written; scripts/check.mjs is what holds every program.
 *
 *   node designs/coding-agent/scripts/program-try.mjs <program> [--no-run]   --no-run: keep the code's last answers, run only the circuit
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { bundle } from './bundle.mjs';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = process.argv[2];
if (!id) { console.error('usage: program-try.mjs <program> [--no-run]'); process.exit(2); }
const file = path.join(DESIGN, 'data/programs', `${id}.json`);
const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
const contract = JSON.parse(fs.readFileSync(path.join(DESIGN, 'contracts/program.draft.schema.json'), 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: false });
const valid = ajv.compile(contract);
if (!valid(doc)) for (const e of valid.errors ?? []) console.log(`✗ contract ${e.instancePath || '/'} ${e.message}`);

if (!process.argv.includes('--no-run')) {
  const r = spawnSync(process.execPath, [path.join(DESIGN, 'scripts/code-run.mjs'), id], { encoding: 'utf8' });
  if (r.status !== 0) { console.log(r.stderr || r.stdout); process.exit(1); }
}
const D = await bundle();
const P = D.programs[id];
for (const f of P.built.findings ?? []) console.log(`! layout ${typeof f === 'string' ? f : JSON.stringify(f)}`);
for (const [n, rev] of Object.entries(P.built.revisions)) {
  console.log(`r${n}`);
  for (const ex of P.examples) {
    const run = /** @type {any} */ (rev).runs[ex.id];
    const bad = run.steps.find((/** @type {any} */ s) => s.state === 'refused');
    console.log(`  ${run.parity.same ? '✓' : '✗'} ${ex.id}${run.admitted ? '' : ` refused at admission: ${run.refused.join('; ')}`}${bad ? ` · ${bad.op} refused ${bad.code}` : ''} · ${run.outcome?.id ?? '—'}`);
    if (!run.parity.same) for (const row of run.parity.rows.filter((/** @type {any} */ x) => !x.same)) console.log(`      code    ${JSON.stringify(row.codeValue)}\n      circuit ${JSON.stringify(row.circuitValue)}`);
  }
}

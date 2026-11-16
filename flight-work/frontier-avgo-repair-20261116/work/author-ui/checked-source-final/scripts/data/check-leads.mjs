#!/usr/bin/env node
// @ts-check
/**
 * Read-only conformance report for stored leads: `node scripts/data/check-leads.mjs [--type <form id>] [--limit N] [--json]`
 *
 * Lists records through the REAL configured store (the same selection server.js makes from .env /
 * environment: Azure Table, Azurite or the JSON-lines file) and runs each one through exactly the code
 * the site uses on read (src/store/records.js inspectLead):
 *   - which declared migrations (src/store/migrations/lead.json) would apply on read, per record id
 *   - whether the record then satisfies the lead contract (contracts/lead.schema.json), and if not, why
 * The report is contracts/observed/lead-check-report.schema.json (`--json` prints exactly that object).
 * It names ids, migration ids and contract rules only, never lead content. Nothing is written.
 * Exit code: 0 when every record is readable, 1 when any record violates the contract, 2 on usage or
 * store errors.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR, loadConfig } from '../../src/config.js';
import { loadDotEnv } from '../../src/lib/dotenv.js';
import { createStore } from '../../src/store/index.js';
import { LEAD_CONTRACT, MIGRATIONS, inspectLead } from '../../src/store/records.js';
import { LEAD_TYPES } from '../../src/store/keys.js';

/** @param {string} id */
const shownId = (id) => id.slice(0, 64) || '(no id)';

/**
 * @param {import('../../src/store/keys.js').LeadStore & {describe: string}} store
 * @param {{type?: string, limit?: number}} [opts]
 */
export async function checkLeads(store, { type, limit = 100_000 } = {}) {
  if (!store.listRaw) throw new Error(`store ${store.describe} cannot list stored records as-is`);
  const results = (await store.listRaw({ type, limit })).map((raw) => inspectLead(raw));

  /** @type {Record<string, string[]>} */
  const migrations = Object.fromEntries(MIGRATIONS.map((m) => [m.id, []]));
  for (const r of results) for (const id of r.applied) migrations[id].push(shownId(r.id));
  const violations = results
    .filter((r) => !r.lead)
    .map((r) => ({ id: shownId(r.id), type: r.type.slice(0, 40), problems: r.problems.map((p) => p.slice(0, 300)) }));

  return {
    store: store.describe.slice(0, 300),
    contract: LEAD_CONTRACT,
    total: results.length,
    validAsStored: results.filter((r) => r.lead && r.applied.length === 0).length,
    validAfterMigration: results.filter((r) => r.lead && r.applied.length > 0).length,
    invalid: violations.length,
    migrations,
    violations,
  };
}

/** @param {Awaited<ReturnType<typeof checkLeads>>} report */
function formatReport(report) {
  const lines = [
    `store:                 ${report.store}`,
    `contract:              ${report.contract}`,
    `records:               ${report.total}`,
    `valid as stored:       ${report.validAsStored}`,
    `valid after migration: ${report.validAfterMigration}`,
    `violating:             ${report.invalid}`,
  ];
  for (const [id, ids] of Object.entries(report.migrations)) {
    lines.push(`migration ${id}: ${ids.length} record(s)${ids.length ? ` — ${ids.join(', ')}` : ''}`);
  }
  for (const v of report.violations) lines.push(`violates: ${v.id} [${v.type || 'no type'}]`, ...v.problems.map((p) => `    ${p}`));
  return `${lines.join('\n')}\n`;
}

/** @param {string[]} argv */
function parseArgs(argv) {
  /** @type {{type?: string, limit?: number, json: boolean}} */
  const opts = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') opts.json = true;
    else if (arg === '--type') opts.type = argv[++i];
    else if (arg === '--limit') opts.limit = Number(argv[++i]);
    else throw new Error(`unknown argument ${arg}`);
  }
  if (opts.type !== undefined && !LEAD_TYPES.includes(opts.type)) {
    throw new Error(`--type must be one of: ${LEAD_TYPES.join(', ')}`);
  }
  if (opts.limit !== undefined && !(Number.isInteger(opts.limit) && opts.limit > 0)) {
    throw new Error('--limit must be a positive integer');
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  loadDotEnv(path.join(ROOT_DIR, '.env'));
  const report = await checkLeads(createStore(loadConfig(process.env)), opts);
  process.stdout.write(opts.json ? `${JSON.stringify(report, null, 2)}\n` : formatReport(report));
  return report.invalid ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      process.stderr.write(`check-leads: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(2);
    }
  );
}

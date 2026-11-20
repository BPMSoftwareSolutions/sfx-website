#!/usr/bin/env node
// @ts-check
/**
 * Search the live capability catalogue before building (AGENTS.md rule 13, "look before building"), from a terminal:
 *
 *   node scripts/records/catalogue-search.mjs <pattern> [--details] [--contract <capabilityId> <pk>]
 *
 *   <pattern>    a case-insensitive regular expression matched against each catalog row's id, name, promise and user story,
 *                each on its own line (so ^read-artifacts$ finds exactly that id)
 *   --details    also read each match's declaration (GET /circuits/{id}/details) and print its contract rows
 *   --contract   print one declared contract's JSON Schema (GET /circuits/{id}/scenario?detailId=contract:<pk>), or with an
 *                item id in place of the pk (operation:<id>, port:<pk>) that item's declaration
 *   --scenario   print one capability's live scenario circuit: its navigation items, kind and label (GET /circuits/{id}/scenario)
 *
 * It uses the user session the installed SideFX CLI holds (`sfx-api login`), opened only through
 * scripts/records/cli-session.mjs; the bearer is never printed, logged or written. It sends GET reads only, through the
 * website's own client and contracts (its fetch refuses any other method), admits nothing and writes nothing.
 * Exit code: 0 when the reads answered, 1 when one did not, 2 on usage errors or when the CLI session cannot be opened.
 */
import { createLogger } from '../../src/lib/logger.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createEstate } from '../../src/sfx-api/estate.js';
import { openCliSession } from './cli-session.mjs';

const args = process.argv.slice(2);
const details = args.includes('--details');
const at = args.indexOf('--contract');
const contract = at >= 0 ? { capabilityId: args[at + 1], pk: args[at + 2] } : null;
const sc = args.indexOf('--scenario');
const scenario = sc >= 0 ? args[sc + 1] : null;
const pattern = args.find((a, i) => !a.startsWith('--') && (at < 0 || (i !== at + 1 && i !== at + 2)) && (sc < 0 || i !== sc + 1));
if (!pattern && !contract && !scenario) {
  console.error('usage: node scripts/records/catalogue-search.mjs <pattern> [--details] [--contract <capabilityId> <pk>] [--scenario <capabilityId>]');
  process.exit(2);
}
if (contract && (!contract.capabilityId || !/^(?:[0-9]+|[a-z-]+:[A-Za-z0-9._:-]+)$/.test(contract.pk ?? ''))) {
  console.error('--contract takes a capability id and a contract pk (digits), or any item id of its circuit (operation:<id>, port:<pk>)');
  process.exit(2);
}

const session = await openCliSession();
if ('why' in session) {
  console.error(`catalogue-search: ${session.why}`);
  process.exit(2);
}
/** Reads only: any other method is refused before it is sent. @type {typeof globalThis.fetch} */
const readingFetch = async (input, init) => {
  const method = String(init?.method ?? 'GET').toUpperCase();
  if (method !== 'GET') throw new Error(`catalogue-search sends GET reads only; a ${method} was refused before it was sent.`);
  return fetch(input, init);
};
const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger: createLogger({ level: 'silent' }), fetch: readingFetch });
const estate = createEstate({ client });
let failed = false;

/** The contract rows a declaration carries, wherever its answer keeps them. @param {any} body */
const contractRows = (body) => {
  /** @type {any[]} */
  const rows = [];
  const walk = (/** @type {any} */ v, /** @type {boolean} */ root) => {
    if (Array.isArray(v)) v.forEach((x) => walk(x, false));
    else if (v && typeof v === 'object') {
      // The answer's own contractId names its contract (capability-details.v1), not a declared one; a declared contract row
      // of the details answer's contracts set is snake_case (contract_role, contract_id, contract_version_pk).
      if (!root && (typeof v.contractId === 'string' || typeof v.contract_id === 'string')) rows.push(v);
      Object.values(v).forEach((x) => walk(x, false));
    }
  };
  walk(body, true);
  return rows;
};

if (pattern) {
  const read = await estate.read('readCircuits', session.token);
  if (read.disposition !== 'answer') {
    console.error(`catalogue-search: the catalog answered ${read.disposition}`);
    process.exit(1);
  }
  const body = /** @type {any} */ (read.body);
  const rows = /** @type {any[]} */ (Array.isArray(body) ? body : (body.circuits ?? body.items ?? []));
  // m: ^ and $ match at each field's edges (the fields are joined one per line), so ^id$ finds exactly that id.
  const re = new RegExp(pattern, 'im');
  const hits = rows.filter((r) => re.test([r.capabilityId, r.name, r.promise, r.userStory].filter(Boolean).join('\n')));
  console.log(`${hits.length} of ${rows.length} catalog rows match /${pattern}/i (read ${read.digest})`);
  for (const r of hits) {
    console.log(`\n${r.capabilityId}  [${r.namespaceId}, ${r.mode ?? 'no mode'}, ${r.scenarioCount ?? '?'} scenarios]`);
    if (r.promise) console.log(`  promise: ${r.promise}`);
    if (r.userStory) console.log(`  story:   ${r.userStory}`);
    if (!details) continue;
    const d = await estate.readDetails({ capabilityId: r.capabilityId, token: session.token });
    if (d.disposition !== 'answer') {
      console.log(`  details: ${d.disposition}`);
      failed = true;
      continue;
    }
    for (const c of contractRows(d.body)) console.log(`  contract: ${[c.contract_role ?? c.role ?? c.contractRole, c.contract_id ?? c.contractId, c.contract_version_pk ?? c.contractVersionPk ?? c.pk].filter((x) => x !== undefined).join('  ')}`);
  }
}

if (contract) {
  const detailId = /^[0-9]+$/.test(contract.pk) ? `contract:${contract.pk}` : contract.pk;
  const s = await estate.readScenario({ capabilityId: contract.capabilityId, token: session.token, detailId });
  if (s.disposition !== 'answer') {
    console.error(`catalogue-search: ${detailId} of ${contract.capabilityId} answered ${s.disposition}`);
    process.exit(1);
  }
  const detail = /** @type {any} */ (s.body).detail;
  console.log(`\n${detailId} of ${contract.capabilityId}`);
  console.log(typeof detail?.body === 'string' ? detail.body : JSON.stringify(detail ?? s.body, null, 2));
}

if (scenario) {
  const s = await estate.readScenario({ capabilityId: scenario, token: session.token });
  if (s.disposition !== 'answer') {
    console.error(`catalogue-search: the scenario of ${scenario} answered ${s.disposition}`);
    process.exit(1);
  }
  const items = /** @type {any} */ (s.body).navigation?.items ?? [];
  console.log(`\nscenario of ${scenario}: ${items.length} items`);
  for (const i of items) console.log(`  ${String(i.kind).padEnd(12)} ${i.label ?? ''}${i.id ? `  (${i.id})` : ''}`);
}
process.exit(failed ? 1 : 0);

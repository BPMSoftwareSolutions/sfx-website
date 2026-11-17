// Discovery for the composition correction: a declared capability's root contracts, read through the website's own API
// client with the CLI session (plain reads; no run is admitted). Prints the capability revision and each root contract's
// id, role, revision and schema, shortened; with a second argument, only the parts of the schema that mention it.
// Nothing is kept here (CE2).
//   node flight-work/frontier-composition-correction-20261116/work/discover/read-contract.mjs <capabilityId> [needle]
import { openCliSession } from '../../../../scripts/records/cli-session.mjs';
import { createSfxApiClient } from '../../../../src/sfx-api/client.js';
import { createEstate } from '../../../../src/sfx-api/estate.js';
import { sfxApiPolicy } from '../../../../src/policy/sfx-api.js';

const [capabilityId, needle] = process.argv.slice(2);
const auth = await openCliSession();
if ('why' in auth) throw new Error('SESSION_REQUIRED');
const logger = { debug() {}, info() {}, warn() {}, error() {} };
const estate = createEstate({ client: createSfxApiClient({ origin: auth.endpoint, policy: sfxApiPolicy, logger }) });
const details = await estate.readDetails({ capabilityId, token: auth.token });
if (details.disposition !== 'answer') throw new Error(`${capabilityId}: ${details.disposition}`);
const b = details.body;
const root = b.sets.scenarios.find((r) => r.is_root === true);
console.log(JSON.stringify({ capabilityId, revision: b.capabilityVersionPk, rootScenario: root?.scenario_id, contracts: b.sets.contracts.filter((r) => r.scenario_id === root.scenario_id).map((c) => `${c.contract_role}:${c.contract_id}@${c.contract_version_pk}`) }));
for (const c of b.sets.contracts.filter((r) => r.scenario_id === root.scenario_id)) {
  const answer = await estate.readScenario({ capabilityId, token: auth.token, detailId: `contract:${c.contract_version_pk}` });
  if (answer.disposition !== 'answer') { console.log(c.contract_id, answer.disposition); continue; }
  const schema = answer.body.detail.body;
  const text = JSON.stringify(schema);
  console.log(`\n== ${c.contract_role} ${c.contract_id} (${text.length} bytes)`);
  if (!needle) { console.log(text.slice(0, 1800)); continue; }
  // The sub-schemas that mention the needle, smallest first.
  const hits = [];
  (function walk(v, at) { if (v && typeof v === 'object') { const t = JSON.stringify(v); if (t.includes(needle)) { hits.push([at, t]); for (const [k, x] of Object.entries(v)) walk(x, `${at}/${k}`); } } })(schema, '');
  hits.sort((x, y) => x[1].length - y[1].length);
  for (const [at, t] of hits.slice(0, 4)) console.log(`${at || '/'} :: ${t.slice(0, 1500)}`);
}

// Verification, build step 9: the DSL text the build writes for a composition derived from run 34193871, compiled by the
// estate's own compiler (compile-capability-dsl: read-only, it declares nothing). The text is written by the shipped
// Ring 0 (src/lib/composition-dsl.js) with the shipped policy's line forms, from the provider's declared contracts as
// the CLI session reads them (plain reads, no run) through the same declared-contract rule the server uses: the root
// scenario's one INPUT and one OUTCOME contract. Prints the reads, the text's size, the compile run and its answer.
// Nothing of the run or of the declaration is kept here (CE2).
//   node flight-work/frontier-composition-correction-20261116/work/verify/compile-derived.mjs
import { openCliSession } from '../../../../scripts/records/cli-session.mjs';
import { createSfxApiClient } from '../../../../src/sfx-api/client.js';
import { createEstate } from '../../../../src/sfx-api/estate.js';
import { sfxApiPolicy } from '../../../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';
import { compositionSource } from '../../../../src/lib/composition-dsl.js';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const PROVIDER = 'generate-executive-financial-report';
const TARGET = 'executive-financial-report-composed';
const PURPOSE = 'Generate the executive financial report for a ticker, by calling the capability that already does it.';
const auth = await openCliSession();
if ('why' in auth) throw new Error('SESSION_REQUIRED');
const logger = { debug() {}, info() {}, warn() {}, error() {} };
const estate = createEstate({ client: createSfxApiClient({ origin: auth.endpoint, policy: sfxApiPolicy, logger }) });
const details = await estate.readDetails({ capabilityId: PROVIDER, token: auth.token });
if (details.disposition !== 'answer') throw new Error(`${PROVIDER}: ${details.disposition}`);
const b = details.body;
const root = b.sets.scenarios.filter((r) => r.is_root === true);
if (root.length !== 1) throw new Error('one root scenario');
/** @param {readonly string[]} roles */
const contractOf = async (roles) => {
  const rows = [...new Map(b.sets.contracts.filter((r) => r.scenario_id === root[0].scenario_id && roles.includes(r.contract_role)).map((c) => [JSON.stringify([c.contract_id, c.contract_version_pk, c.schema_digest]), c])).values()];
  if (rows.length !== 1) throw new Error(`${roles.join('/')}: ${rows.length} contracts`);
  const read = await estate.readScenario({ capabilityId: PROVIDER, token: auth.token, detailId: `contract:${rows[0].contract_version_pk}` });
  if (read.disposition !== 'answer') throw new Error(`${rows[0].contract_id}: ${read.disposition}`);
  return { contractId: rows[0].contract_id, schema: read.body.detail.body, revision: rows[0].contract_version_pk };
};
const input = await contractOf(workbenchPolicy.compose.roles.inputs);
const output = await contractOf(workbenchPolicy.compose.roles.products);
console.log(JSON.stringify({ provider: PROVIDER, revision: b.capabilityVersionPk, input: `${input.contractId}@${input.revision}`, output: `${output.contractId}@${output.revision}` }));
const written = compositionSource({
  target: TARGET,
  intent: PURPOSE,
  operations: [{ card: 'c1', capabilityId: PROVIDER, fed: 'request' }],
  forms: workbenchPolicy.compose.promotion.forms,
  inputs: new Map([['c1', input]]),
  output,
});
if (!('source' in written)) throw new Error(`not written: ${written.error}`);
console.log(JSON.stringify({ sourceChars: [...written.source].length, lines: written.source.split('\n').length - 1, bound: workbenchPolicy.compose.promotion.sourceMaxChars }));
for (const line of written.source.split('\n')) if (/^(operation|input |outcome from|capability |scenario )/.test(line)) console.log('  ', line);
const r = await observe('compile-capability-dsl', { source: written.source }, { timeout: 300 });
const out = r.output ?? {};
const diagnostics = out.diagnostics ?? out.refusals ?? out.errors ?? [];
console.log(JSON.stringify({ compileRun: r.runId, exitCode: r.exitCode, status: out.status ?? out.disposition ?? null, diagnostics: Array.isArray(diagnostics) ? diagnostics.length : 1, error: r.error ? String(r.error).slice(0, 400) : undefined }));
for (const d of Array.isArray(diagnostics) ? diagnostics : [diagnostics]) console.log('diagnostic', JSON.stringify(d).slice(0, 400));

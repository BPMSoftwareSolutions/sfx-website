// Build step 4b: one declared contract of a capability's root scenario, by role, read with the person's session: the
// same reads and checks the invocation preparation makes for its input, shared.
//   node flight-work/frontier-composition-correction-20261116/work/build/11-invocations.mjs
import fs from 'node:fs';

const f = 'src/server/workbench/invocations.js';
let s = fs.readFileSync(f, 'utf8');
const once = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 100)}`); s = s.replace(a, () => b); };

once(`/** Generic authorized invocation preparation. All reads use the approving person's session.
 * A posted identity is only a selection: catalogue membership, the root input declaration,
 * its immutable contract revision and complete payload conformance must be established first.
 * No read or preparation admits a run. No capability or provider identity selects code.
 */`, `/** Generic authorized invocation preparation. All reads use the approving person's session.
 * A posted identity is only a selection: catalogue membership, the root input declaration,
 * its immutable contract revision and complete payload conformance must be established first.
 * No read or preparation admits a run. No capability or provider identity selects code.
 *
 *   prepare           a declared invocation: the root input contract, its revision and the payload's conformance
 *   declaredContract  one contract of the root scenario by role (an input or a product), with the same reads and checks:
 *                     what a composition's interface and its operations' inputs are written from (./compose-promotion.js)
 *   current           the preparation again, before approval
 */`);

once(`  async function prepare(selection, token) {
    if (!reads?.readScenario) return { disposition: 'unavailable' };`, `  /**
   * A declared contract of the root scenario: listed in the person's catalog, its details read, the one contract of
   * those roles (and that id, when named), its schema read by its revision and held to its digest and size bound.
   * @param {{capabilityId: string, namespaceId: string, contractId?: string}} selection @param {readonly string[]} roles
   * @param {string} token
   */
  async function declared(selection, roles, token) {
    if (!reads?.readScenario) return /** @type {const} */ ({ disposition: 'unavailable' });`);

once(`    const contracts = b.sets?.contracts?.filter((/** @type {any} */ r) => r.scenario_id === roots[0].scenario_id && policy.compose.roles.inputs.includes(r.contract_role) && (!selection.inputContract || r.contract_id === selection.inputContract)) ?? [];`,
  `    const contracts = b.sets?.contracts?.filter((/** @type {any} */ r) => r.scenario_id === roots[0].scenario_id && roles.includes(r.contract_role) && (!selection.contractId || r.contract_id === selection.contractId)) ?? [];`);

once(`    if (contractDigest !== \`sha256:\${c.schema_digest}\`) return { disposition: 'unavailable' };
    const body =`, `    if (contractDigest !== \`sha256:\${c.schema_digest}\`) return { disposition: 'unavailable' };
    return /** @type {const} */ ({ disposition: 'read', contract: { contractId: String(c.contract_id), schema: detail.body }, c, b, catalog, details, scenario, schemaText, contractDigest });
  }

  /** Resolve only an input of the declared root scenario, never an internal scenario's input.
   * @param {{capabilityId: string, namespaceId: string, inputContract?: string, payload: Record<string, unknown>}} selection
   * @param {string} token
   * @returns {Promise<{disposition: 'prepared', invocation: any} | {disposition: 'not-declared'|'unavailable'|'invalid-input'|'too-large'}>}
   */
  async function prepare(selection, token) {
    const read = await declared({ capabilityId: selection.capabilityId, namespaceId: selection.namespaceId, ...(selection.inputContract ? { contractId: selection.inputContract } : {}) }, policy.compose.roles.inputs, token);
    if (read.disposition !== 'read') return read;
    const { c, b, catalog, details, scenario, schemaText, contractDigest } = read;
    const detail = { body: read.contract.schema };
    const body =`);

// The old signature comment now heads declared(); prepare has its own.
once(`  /** Resolve only an input of the declared root scenario, never an internal scenario's input.
   * @param {{capabilityId: string, namespaceId: string, inputContract?: string, payload: Record<string, unknown>}} selection
   * @param {string} token
   * @returns {Promise<{disposition: 'prepared', invocation: any} | {disposition: 'not-declared'|'unavailable'|'invalid-input'|'too-large'}>}
   */
  /**
   * A declared contract`, `  /**
   * A declared contract`);

once(`  return {
    prepare,`, `  return {
    prepare,
    /**
     * One declared contract of a capability's root scenario, by role (policy/workbench compose.roles inputs or products):
     * its id and schema as declared, or why there is none to use. A read; nothing is prepared or admitted.
     * @param {{capabilityId: string, namespaceId: string, contractId?: string}} selection @param {'inputs'|'products'} role @param {string} token
     * @returns {Promise<{disposition: 'read', contract: {contractId: string, schema: Record<string, unknown>}} | {disposition: 'not-declared'|'unavailable'|'too-large'}>}
     */
    async declaredContract(selection, role, token) {
      const read = await declared(selection, policy.compose.roles[role], token);
      return read.disposition === 'read' ? { disposition: 'read', contract: read.contract } : read;
    },`);
fs.writeFileSync(f, s);
console.log(f, 'ok');

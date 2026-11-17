// @ts-check
/** Generic authorized invocation preparation. All reads use the approving person's session.
 * A posted identity is only a selection: catalogue membership, the root input declaration,
 * its immutable contract revision and complete payload conformance must be established first.
 * No read or preparation admits a run. No capability or provider identity selects code.
 *
 *   prepare           a declared invocation: the root input contract, its revision and the payload's conformance
 *   declaredContract  one contract of the root scenario by role (an input or a product), with the same reads and checks:
 *                     what a composition's interface and its operations' inputs are written from (./compose-promotion.js)
 *   current           the preparation again, before approval
 */
import { canonicalDigest, sha256 } from '../../lib/authoring.js';
import { evaluateDeclared } from '../../lib/json-schema.js';
import { evaluationProfile } from '../../policy/authoring-evaluation.js';
import { validate } from '../../generated/validators/workbench-declared-invocation.js';

/** @param {{reads: import('./declarations.js').DeclarationReads | null, policy: import('../../policy/workbench.js').WorkbenchPolicy, now: () => number}} deps */
export function createInvocations({ reads, policy, now }) {
  /**
   * A declared contract of the root scenario: listed in the person's catalog, its details read, the one contract of
   * those roles (and that id, when named), its schema read by its revision and held to its digest and size bound.
   * @param {{capabilityId: string, namespaceId: string, contractId?: string}} selection @param {readonly string[]} roles
   * @param {string} token
   * @returns {Promise<{disposition: 'read', contract: {contractId: string, schema: Record<string, unknown>}, c: any, b: any, catalog: any, details: any, scenario: any, schemaText: string, contractDigest: string} | {disposition: 'not-declared'|'unavailable'|'too-large'}>}
   */
  async function declared(selection, roles, token) {
    if (!reads?.readScenario) return /** @type {const} */ ({ disposition: 'unavailable' });
    const catalog = await reads.readCatalog(token);
    if (catalog.disposition !== 'answer' || !Array.isArray(catalog.body)) return { disposition: 'unavailable' };
    const listed = catalog.body.filter((r) => r.capabilityId === selection.capabilityId && r.namespaceId === selection.namespaceId);
    if (listed.length !== 1) return { disposition: 'not-declared' };
    const details = await reads.readDetails({ capabilityId: selection.capabilityId, token });
    if (details.disposition !== 'answer') return { disposition: details.disposition === 'not-found' ? 'not-declared' : 'unavailable' };
    const b = /** @type {any} */ (details.body);
    if (b.status !== 'READ' || b.capabilityId !== selection.capabilityId || b.namespaceId !== selection.namespaceId) return { disposition: 'not-declared' };
    const roots = b.sets?.scenarios?.filter((/** @type {any} */ r) => r.is_root === true) ?? [];
    if (roots.length !== 1) return { disposition: 'unavailable' };
    const contracts = b.sets?.contracts?.filter((/** @type {any} */ r) => r.scenario_id === roots[0].scenario_id && roles.includes(r.contract_role) && (!selection.contractId || r.contract_id === selection.contractId)) ?? [];
    const unique = [...new Map(contracts.map((/** @type {any} */ c) => [JSON.stringify([c.contract_id, c.contract_version_pk, c.schema_digest]), c])).values()];
    if (unique.length !== 1) return { disposition: 'not-declared' };
    const c = /** @type {any} */ (unique[0]);
    const detailId = `contract:${c.contract_version_pk}`;
    const scenario = await reads.readScenario({ capabilityId: selection.capabilityId, token, detailId });
    if (scenario.disposition !== 'answer') return { disposition: 'unavailable' };
    const detail = /** @type {any} */ (scenario.body)?.detail;
    if (detail?.id !== detailId || detail.kind !== 'contract' || detail.label !== c.contract_id || detail.status !== 'DECLARED' || !Object.hasOwn(detail, 'body')) return { disposition: 'unavailable' };
    const schemaText = JSON.stringify(detail.body);
    if (!schemaText || Buffer.byteLength(schemaText) > policy.authoring.verification.snapshotMaxBytes) return { disposition: 'too-large' };
    const contractDigest = sha256(schemaText);
    if (contractDigest !== `sha256:${c.schema_digest}`) return { disposition: 'unavailable' };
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
    const body = { object: 'capability', operation: 'observe', subject: selection.capabilityId, namespace: selection.namespaceId, input: selection.payload };
    if (Buffer.byteLength(JSON.stringify(body)) > policy.authoring.delivery.admissionMaxBytes) return { disposition: 'too-large' };
    const invocation = {
      body, bodyDigest: canonicalDigest(body), preparedAt: new Date(now()).toISOString(),
      declaration: { capabilityRevision: String(b.capabilityVersionPk), contractId: c.contract_id, contractRevision: String(c.contract_version_pk), contractDigest, schemaText,
        catalogDigest: catalog.digest, detailsDigest: details.digest, scenarioDigest: scenario.digest },
    };
    if (!validate(invocation)) return { disposition: 'unavailable' };
    const verdict = evaluateDeclared(detail.body, [selection.payload], { profile: evaluationProfile, timeoutMs: policy.authoring.evaluationMs });
    if (verdict.state !== 'supported' || verdict.results[0]?.valid !== true) return { disposition: 'invalid-input' };
    return { disposition: 'prepared', invocation };
  }
  return {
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
    },
    /** Re-read before approval. A newer declaration cannot silently replace what was reviewed.
     * @param {any} invocation @param {string} token
     */
    async current(invocation, token) {
      if (!validate(invocation) || canonicalDigest(invocation.body) !== invocation.bodyDigest) return false;
      const b = invocation.body;
      const next = await prepare({ capabilityId: b.subject, namespaceId: b.namespace, inputContract: invocation.declaration.contractId, payload: b.input }, token);
      if (next.disposition !== 'prepared') return false;
      const a = invocation.declaration;
      const n = next.invocation.declaration;
      return a.capabilityRevision === n.capabilityRevision && a.contractRevision === n.contractRevision && a.contractDigest === n.contractDigest && a.schemaText === n.schemaText && invocation.bodyDigest === next.invocation.bodyDigest;
    },
  };
}

/** @typedef {ReturnType<typeof createInvocations>} Invocations */

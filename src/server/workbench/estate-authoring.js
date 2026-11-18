// @ts-check
/**
 * The consumer's deterministic authoring capability (the owner, 2026-11-17: "This needs to exist in the consumer as
 * a deterministic/generic foundational invariant for authoring. There should be no tool smuggling.").
 *
 * One generic operation — author(request) — writes a capability into the estate database with the consumer's own
 * SQL statements (src/policy/estate-authoring.json). No DSL, no estate compiler, no estate stored procedure is
 * called: every row the estate's model expects is written here, and every digest is computed here. The same request
 * always produces the same rows and the same digests; a replay adds nothing.
 *
 * The invariant and the variability are separate (docs/architecture.md: invariant core, variability shell). This
 * module is the invariant: the write semantics — semantic objects and their content-addressed definitions, labels,
 * the capability shell, contracts, the scenario with its event and execution authority, one port and operation per
 * flow entry, the document ledger — and the read-back verification, which compares the estate's stored bytes with
 * the consumer's computed canonical bytes, digest for digest. Everything variable is data the request supplies:
 *
 *   capabilityId, feature, contracts — the capability's own words and schemas.
 *   providers — for every providerId the flow names: a provider the estate declares already, named by identity and the
 *   digest of its selected definition (verified in one read, never rewritten: composition by reference); or a new one,
 *   with its registry catalog (the estate's provider catalog JSON, as data) and its display label.
 *   flow[].port — the provider binding configuration: the platform each operation's port binds and its exact
 *   configuration JSON. What the configuration carries (an overlay providerId, dispatch paths, a statement, a
 *   transformation reference — any of the estate's binding forms) is the composition draft's choice, written
 *   verbatim and verified by digest. The module decides none of it.
 *
 * @typedef {{capabilityId: string, tooling: boolean, feature: {intent: string, outcome: string, inquiries: string[], given: string, when: string, then: string},
 *   contracts: {input: {id: string, schema: Record<string, unknown>}, output: {id: string, schema: Record<string, unknown>}},
 *   providers: ({providerId: string, catalog: Record<string, unknown>, label: string} | {providerId: string, definitionDigest: string})[],
 *   flow: {op: string, providerId?: string, port: {platformCapabilityId: string, configuration: Record<string, unknown>}}[]}} AuthoringRequest
 *   flow[].providerId: the provider the operation calls; absent for an operation that calls none (one that forms the
 *   next call's request, or returns the answer). tooling: whether the estate offers the capability to OV3's selection
 *   (model.capability is_mcp_tooling); feature.inquiries: its three relevant inquiries. Every value the catalogue keeps
 *   for a capability is written, never left for the estate to fill (the owner, 2026-11-18: “All data needs to be
 *   filled out completely and correctly.”).
 */
import crypto from 'node:crypto';
import { executeBatch as tdsExecuteBatch, TdsError } from '../../lib/tds.js';
import { azureCliTokenSource, cachedTokenProvider, managedIdentityTokenSource } from '../../store/azure-auth.js';
import { sqlLiteral } from './estate-database.js';
import { validate as validateShape } from '../../generated/validators/workbench-estate-authoring-request.js';
import { validate as validateAnswer } from '../../generated/validators/workbench-estate-authoring-result.js';

const sha256 = (/** @type {string} */ t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
/** The event id the scenario declares. @param {string} capabilityId */
const eventIdOf = (capabilityId) => `${capabilityId}-requested`;

/**
 * The request's own rules, checked before anything is sent: its contract (contracts/workbench/estate-authoring-request),
 * then what a schema cannot state — operation names and provider declarations are distinct, and every provider the
 * flow names is declared.
 * @param {AuthoringRequest} request @returns {string | null} the first violation, or null
 */
function validateRequest(request) {
  if (!validateShape(request)) {
    const e = validateShape.errors?.[0];
    return `the request does not meet its contract: ${e ? `${e.instancePath || '/'} ${e.message ?? e.keyword}` : 'invalid'}`;
  }
  if (new Set(request.flow.map((f) => f.op)).size !== request.flow.length) return 'flow operation names must be distinct';
  const declared = new Set(request.providers.map((p) => p.providerId));
  if (declared.size !== request.providers.length) return 'each provider is declared once';
  const missing = request.flow.find((f) => f.providerId !== undefined && !declared.has(f.providerId));
  return missing ? `the flow names provider ${missing.providerId}, which providers does not declare` : null;
}

/** The consumer's authoring identity: the owner namespace its scenario rows live under. */
export const AUTHORING_OWNER_NAMESPACE = `owner:sha256:${sha256('sfx-website-consumer-authoring')}`;

/** The canonical sidefx-semantic-definition.v1 text (model.put_semantic_definition's form). @param {string} id @param {string} kind @param {string} namespace @param {unknown} semantics */
export function semanticText(id, kind, namespace, semantics) {
  return JSON.stringify({ 'address.id': id, 'address.kind': kind, 'address.namespace': namespace, format: 'sidefx-semantic-definition.v1', semantics });
}

/**
 * @param {{
 *   connection: {server: string | null, database: string | null, user: string | null, password: string | null},
 *   identity: {endpoint: string | null, header: string | null}, clientId: string | null,
 *   policy: import('../../policy/estate-authoring.js').EstateAuthoringPolicy,
 *   logger: {info: (msg: string, fields?: Record<string, unknown>) => void, warn: (msg: string, fields?: Record<string, unknown>) => void},
 *   executeBatch?: typeof tdsExecuteBatch, tokenSource?: import('../../store/azure-auth.js').TokenSource,
 * }} deps
 */
export function createEstateAuthoring(deps) {
  const { connection, identity, policy, logger } = deps;
  const execute = deps.executeBatch ?? tdsExecuteBatch;
  const login = connection.user ? { kind: /** @type {const} */ ('login'), user: connection.user, password: connection.password ?? '' } : null;
  const tokens = login ? null : cachedTokenProvider(deps.tokenSource ?? (identity.endpoint && identity.header
    ? managedIdentityTokenSource({ endpoint: identity.endpoint, header: identity.header, clientId: deps.clientId, resource: policy.resource })
    : azureCliTokenSource({ resource: policy.resource })));
  const configured = Boolean(connection.server && connection.database);

  /** @param {string} template @param {Record<string, string | number>} values */
  const fill = (template, values) => template.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(values, k) ? String(values[k]) : m));
  const S = (/** @type {string} */ s) => sqlLiteral(s);
  const hexBytes = (/** @type {string} */ text) => '0x' + Buffer.from(text, 'utf8').toString('hex');

  /**
   * One statement batch.
   * @param {string} sql @param {string} step @param {string} [actor]
   * @returns {Promise<{disposition: 'ok', answer: import('../../lib/tds.js').BatchAnswer} | {disposition: 'refused'|'unavailable'|'not-configured', code?: string, message?: string}>}
   */
  async function run(sql, step, actor) {
    if (!configured) return { disposition: 'not-configured' };
    try {
      const auth = login ?? { kind: /** @type {const} */ ('token'), token: await /** @type {NonNullable<typeof tokens>} */ (tokens).getToken() };
      const answer = await execute({
        host: /** @type {string} */ (connection.server), port: policy.port, database: /** @type {string} */ (connection.database), auth, sql,
        appName: policy.appName, connectTimeoutMs: policy.connectTimeoutSeconds * 1000, requestTimeoutMs: policy.requestTimeoutSeconds * 1000, maxAnswerBytes: policy.maxAnswerBytes,
      });
      if (answer.errors.length) {
        logger.warn('estate authoring refused', { step, code: String(answer.errors[0].number), message: answer.errors[0].message, ...(actor ? { actor } : {}) });
        return { disposition: 'refused', code: String(answer.errors[0].number), message: answer.errors[0].message.slice(0, 2000) };
      }
      return { disposition: 'ok', answer };
    } catch (err) {
      const reason = err instanceof TdsError ? err.code : 'FAILED';
      if (reason === 'LOGIN_FAILED') tokens?.invalidate();
      logger.warn('estate authoring unavailable', { step, reason, ...(actor ? { actor } : {}) });
      return { disposition: 'unavailable', message: String(/** @type {Error} */ (err)?.message ?? err).slice(0, 500) };
    }
  }

  /**
   * The content-addressed semantic definition write (the consumer's own statements): namespace, semantic object,
   * content object, semantic object definition, estate definition.
   * @typedef {{disposition: 'ok', text: string, digest: string, objectPk: number, definitionPk: number}
   *   | {disposition: 'refused'|'unavailable'|'not-configured', text: null, digest: string, code?: string, message?: string}} SemanticPut
   * @param {{kind: string, namespaceId: string, id: string, semantics: Record<string, unknown>}} input @param {string} [actor]
   * @returns {Promise<SemanticPut>}
   */
  async function putSemanticObject(input, actor) {
    const text = semanticText(input.id, input.kind, input.namespaceId, input.semantics);
    const digest = sha256(text);
    const result = await run(fill(policy.statements.putSemanticObject, {
      kind: S(input.kind), namespaceId: S(input.namespaceId), id: S(input.id),
      digestHex: S(digest), bytes: hexBytes(text),
    }), `putSemanticObject ${input.id}`, actor);
    if (result.disposition !== 'ok') return { disposition: result.disposition, text: null, digest: `sha256:${digest}`, ...(result.code !== undefined ? { code: result.code } : {}), ...(result.message !== undefined ? { message: result.message } : {}) };
    const row = result.answer.resultSets[0]?.rows[0];
    return { disposition: 'ok', text, digest: `sha256:${digest}`, objectPk: Number(row?.[0]), definitionPk: Number(row?.[1]) };
  }

  /** @param {string} capabilityId @param {string} label @param {string} kind @param {string} namespaceId @param {string} [actor] */
  async function putLabel(capabilityId, label, kind, namespaceId, actor) {
    return run(fill(policy.statements.putLabel, { namespaceId: S(namespaceId), id: S(capabilityId), kind: S(kind), label: S(label) }), `putLabel ${capabilityId}`, actor);
  }

  /** @param {{capabilityId: string, objectPk: number, definitionPk: number, digest: string, name: string}} input @param {string} [actor] */
  async function putProvider(input, actor) {
    return run(fill(policy.statements.putProvider, {
      providerId: S(input.capabilityId), objectPk: input.objectPk, definitionPk: input.definitionPk,
      digestHex: S(input.digest.slice(7)), name: S(input.name),
    }), `putProvider ${input.capabilityId}`, actor);
  }

  /**
   * The authoring request the consumer fulfills, its answer held to its contract (contracts/workbench/estate-authoring-
   * result, the mirror's output contract too) before anyone reads it.
   * @param {AuthoringRequest} request @param {string} [actor]
   */
  async function author(request, actor) {
    const answer = JSON.parse(JSON.stringify(await authored(request, actor)));
    if (validateAnswer(answer)) return answer;
    const e = validateAnswer.errors?.[0];
    logger.warn('estate authoring answer off contract', { step: 'answer', disposition: String(answer?.disposition), ...(actor ? { actor } : {}) });
    return { disposition: 'refused', step: 'answer', code: 'AUTHORING_ANSWER_INVALID', message: `the answer does not meet its contract: ${e ? `${e.instancePath || '/'} ${e.message ?? e.keyword}` : 'invalid'}`.slice(0, 2000) };
  }

  /**
   * The authoring itself; every value below is computed here, deterministically.
   * @param {AuthoringRequest} request @param {string} [actor]
   */
  async function authored(request, actor) {
    const invalid = validateRequest(request);
    if (invalid) return { disposition: 'refused', step: 'request', code: 'AUTHORING_REQUEST_INVALID', message: invalid };
    const { capabilityId, feature, contracts, flow } = request;
    const displayName = (/** @type {string} */ id) => id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

    // 0. The providers named by reference: the estate declares each already, with exactly the definition named and a
    //    display label. Verified in one read before anything is written; nothing is ever written for them.
    const referenced = request.providers.flatMap((p) => ('definitionDigest' in p ? [p] : []));
    if (referenced.length) {
      const read = await run(fill(policy.statements.readProviders, { providerIds: S(JSON.stringify(referenced.map((p) => p.providerId))) }), 'readProviders', actor);
      if (read.disposition !== 'ok') return { disposition: read.disposition, step: 'providers', code: read.code, message: read.message };
      const value = read.answer.resultSets[0]?.rows[0]?.[0];
      /** @type {{providerId: string, digest: string, labelled: boolean}[]} */
      let rows = [];
      try { rows = typeof value === 'string' && value ? JSON.parse(value) : []; } catch { rows = []; }
      const held = new Map((Array.isArray(rows) ? rows : []).map((r) => [r.providerId, r]));
      const divergent = referenced.find((p) => held.get(p.providerId)?.digest !== p.definitionDigest || held.get(p.providerId)?.labelled !== true);
      if (divergent) return { disposition: 'refused', step: 'providers', code: 'AUTHORING_PROVIDER_DIVERGENT', message: `the estate does not declare provider ${divergent.providerId} with definition ${divergent.definitionDigest} and a display label` };
    }

    // 1. The new provider declarations, as the request supplies them: each provider's registry catalog and its display
    //    label are variability data, written verbatim.
    for (const declaration of request.providers.flatMap((p) => ('catalog' in p ? [p] : []))) {
      const put = await putSemanticObject({ kind: 'PROVIDER', namespaceId: 'sidefx:providers', id: declaration.providerId, semantics: declaration.catalog }, actor);
      if (put.disposition !== 'ok') return { disposition: put.disposition, step: 'provider', code: put.code, message: put.message };
      const name = typeof declaration.catalog.name === 'string' ? declaration.catalog.name : declaration.label;
      const row = await putProvider({ capabilityId: declaration.providerId, objectPk: put.objectPk, definitionPk: put.definitionPk, digest: put.digest, name }, actor);
      if (row.disposition !== 'ok') return { disposition: row.disposition, step: 'provider', code: row.code, message: row.message };
      const label = await putLabel(declaration.providerId, declaration.label, 'PROVIDER', 'sidefx:providers', actor);
      if (label.disposition !== 'ok') return { disposition: label.disposition, step: 'provider-label', code: label.code, message: label.message };
    }

    // 2. The feature.
    const featureText = JSON.stringify({ featureId: capabilityId, name: displayName(capabilityId), intent: feature.intent, outcome: feature.outcome, inquiries: feature.inquiries, given: feature.given, when: feature.when, then: feature.then });
    const featurePut = await putSemanticObject({
      kind: 'FEATURE', namespaceId: 'sidefx:features', id: capabilityId,
      semantics: { name: capabilityId, description: featureText, content_digest: sha256(featureText), source_path: `features/${capabilityId}.feature`, scenarios: [{ scenarioId: capabilityId }], declaration: null },
    }, actor);
    if (featurePut.disposition !== 'ok') return { disposition: featurePut.disposition, step: 'feature', code: featurePut.code, message: featurePut.message };

    // 3. The capability shell (feature, capability, version, estate capability, canonical feature binding).
    //    The capability envelope's semantics.authority is the estate's capability.authority.json body: the kernel's
    //    graph source emits it whole, so it carries rootScenarioId and capabilityId beside the user story.
    const meaning = {
      authority: {
        capabilityId, name: displayName(capabilityId), mode: 'capability', rootScenarioId: capabilityId,
        userStory: { actor: 'a caller', intent: feature.intent, outcome: feature.outcome },
        experience: { experienceId: `${capabilityId}.v1`, actor: 'a caller', promise: feature.intent },
      },
    };
    const capPut = await putSemanticObject({ kind: 'CAPABILITY', namespaceId: 'sidefx:capabilities', id: capabilityId, semantics: meaning }, actor);
    if (capPut.disposition !== 'ok') return { disposition: capPut.disposition, step: 'capability', code: capPut.code, message: capPut.message };
    const shell = await run(fill(policy.statements.putCapabilityShell, {
      capabilityId: S(capabilityId),
      featureObjectPk: featurePut.objectPk, featureDefinitionPk: featurePut.definitionPk, featureDigestHex: S(featurePut.digest.slice(7)),
      capabilityObjectPk: capPut.objectPk, capabilityDefinitionPk: capPut.definitionPk, capabilityDigestHex: S(capPut.digest.slice(7)),
      inquiry1: S(feature.inquiries[0]), inquiry2: S(feature.inquiries[1]), inquiry3: S(feature.inquiries[2]), tooling: request.tooling ? 1 : 0,
    }), 'putCapabilityShell', actor);
    if (shell.disposition !== 'ok') return { disposition: shell.disposition, step: 'shell', code: shell.code, message: shell.message };
    const shellRow = shell.answer.resultSets[0]?.rows[0];
    const capabilityPk = Number(shellRow?.[0]);
    const capabilityVersionPk = Number(shellRow?.[1]);
    const capLabel = await putLabel(capabilityId, capabilityId, 'CAPABILITY', 'sidefx:capabilities', actor);
    if (capLabel.disposition !== 'ok') return { disposition: capLabel.disposition, step: 'capability-label', code: capLabel.code, message: capLabel.message };

    // 4. The contracts.
    const inputContract = await declareContract(request, `${capabilityId}-request.v1`, contracts.input.schema, actor);
    if (inputContract.disposition !== 'ok') return inputContract;
    const outputContract = await declareContract(request, `${capabilityId}-result.v1`, contracts.output.schema, actor);
    if (outputContract.disposition !== 'ok') return outputContract;

    // 5. Scenario, event, execution authority. The scenario's semantic object lives under the authoring owner
    //    namespace (as the estate's own writer places it) and its content declares the estate's full tag set —
    //    @root-scenario among them, which the circuit conformance reads.
    const scenarioTagList = [
      `@capability:${capabilityId}`,
      `@event:${eventIdOf(capabilityId)}`,
      `@event-authority:${capabilityId}.v1`,
      `@input:${capabilityId}-request`,
      `@input-contract:${capabilityId}-request.v1`,
      `@outcome:${capabilityId}-outcome`,
      `@outcome-contract:${capabilityId}-result.v1`,
      `@root-scenario:${capabilityId}`,
      `@scenario:${capabilityId}`,
      '@outcome-terminal',
    ];
    const scenarioSem = await putSemanticObject({
      kind: 'SCENARIO', namespaceId: AUTHORING_OWNER_NAMESPACE, id: capabilityId,
      semantics: {
        scenario: {
          keyword: 'Scenario', name: displayName(capabilityId), description: '', examples: [],
          steps: [
            { keyword: 'Given ', keywordType: 'Context', text: feature.given },
            { keyword: 'When ', keywordType: 'Action', text: feature.when },
            { keyword: 'Then ', keywordType: 'Outcome', text: feature.then },
          ],
          tags: scenarioTagList.map((name) => ({ name })),
        },
        tags: {
          capability: [capabilityId],
          event: [eventIdOf(capabilityId)],
          'event-authority': [`${capabilityId}.v1`],
          input: [`${capabilityId}-request`],
          'input-contract': [`${capabilityId}-request.v1`],
          outcome: [`${capabilityId}-outcome`],
          'outcome-contract': [`${capabilityId}-result.v1`],
          'root-scenario': [capabilityId],
          scenario: [capabilityId],
          'outcome-terminal': [true],
        },
      },
    }, actor);
    if (scenarioSem.disposition !== 'ok') return { disposition: scenarioSem.disposition, step: 'scenario', code: scenarioSem.code, message: scenarioSem.message };
    const eventId = `${capabilityId}-requested`;
    const eventSem = await putSemanticObject({ kind: 'SCENARIO_EVENT', namespaceId: AUTHORING_OWNER_NAMESPACE, id: eventId, semantics: { eventId } }, actor);
    if (eventSem.disposition !== 'ok') return { disposition: eventSem.disposition, step: 'event', code: eventSem.code, message: eventSem.message };
    const authorityId = `${capabilityId}.v1`;
    const authoritySemantics = {
      authority: { id: authorityId, operations: flow.map((f) => ({ kind: 'invoke-port', portId: `${capabilityId}-${f.op}-port` })), owningScenarioId: capabilityId },
    };
    authoritySemantics.authority_manifest_digest = sha256(JSON.stringify(authoritySemantics.authority));
    const authoritySem = await putSemanticObject({ kind: 'EXECUTION_AUTHORITY', namespaceId: `sidefx:capability:${capabilityId}`, id: authorityId, semantics: authoritySemantics }, actor);
    if (authoritySem.disposition !== 'ok') return { disposition: authoritySem.disposition, step: 'authority', code: authoritySem.code, message: authoritySem.message };
    const sea = await run(fill(policy.statements.putScenarioEventAuthority, {
      capabilityId: S(capabilityId), capabilityPk, capabilityVersionPk,
      scenarioObjectPk: scenarioSem.objectPk, scenarioDefinitionPk: scenarioSem.definitionPk, scenarioDigestHex: S(scenarioSem.digest.slice(7)),
      authorityId: S(authorityId), authorityNamespaceId: S(`sidefx:capability:${capabilityId}`),
      authorityObjectPk: authoritySem.objectPk, authorityDefinitionPk: authoritySem.definitionPk, authorityDigestHex: S(authoritySem.digest.slice(7)),
      ownerNamespaceId: S(AUTHORING_OWNER_NAMESPACE), eventId: S(eventId), responsibility: S(feature.when),
      eventObjectPk: eventSem.objectPk, eventDefinitionPk: eventSem.definitionPk, eventDigestHex: S(eventSem.digest.slice(7)),
      scenarioPointer: S(`/semantics/scenario_members/${capabilityId}`),
    }), 'putScenarioEventAuthority', actor);
    if (sea.disposition !== 'ok') return { disposition: sea.disposition, step: 'scenario-rows', code: sea.code, message: sea.message };
    const scenarioVersionPk = Number(sea.answer.resultSets[0]?.rows[0]?.[0]);
    const authorityVersionPk = Number(sea.answer.resultSets[0]?.rows[0]?.[1]);

    // 6. One port, operation and invocation per flow entry. The port lives in the capability's own namespace
    //    (sidefx:capability:<id>) — the kernel's graph source projects portBindings from exactly that namespace,
    //    and every authority operation's portId must resolve to one (the estate's own writer does the same).
    const operations = [];
    for (const [i, entry] of flow.entries()) {
      const portId = `${capabilityId}-${entry.op}-port`;
      const portSem = await putSemanticObject({
        kind: 'PORT', namespaceId: `sidefx:capability:${capabilityId}`, id: portId,
        semantics: { portId, platformCapabilityId: entry.port.platformCapabilityId, configuration: entry.port.configuration },
      }, actor);
      if (portSem.disposition !== 'ok') return { disposition: portSem.disposition, step: 'port', code: portSem.code, message: portSem.message };
      const opRows = await run(fill(policy.statements.putOperation, {
        portNamespaceId: S(`sidefx:capability:${capabilityId}`),
        portId: S(portId), portObjectPk: portSem.objectPk, portDefinitionPk: portSem.definitionPk, portDigestHex: S(portSem.digest.slice(7)), portName: S(entry.op),
        authorityVersionPk, authorityDefinitionPk: authoritySem.definitionPk,
        operationId: S(`${capabilityId}.operation.${i + 1}`), ordinal: i, operationPointer: S(`/semantics/authority/operations/${i}`),
      }), `putOperation ${entry.op}`, actor);
      if (opRows.disposition !== 'ok') return { disposition: opRows.disposition, step: 'operation', code: opRows.code, message: opRows.message };
      operations.push({ ...entry, operationPk: Number(opRows.answer.resultSets[0]?.rows[0]?.[0]), portVersionPk: Number(opRows.answer.resultSets[0]?.rows[0]?.[1]), portSem });
    }

    // 7. Scenario input, outcome and the outcome variant.
    const inputSem = await putSemanticObject({ kind: 'SCENARIO_INPUT', namespaceId: AUTHORING_OWNER_NAMESPACE, id: `${capabilityId}-request`, semantics: { inputId: `${capabilityId}-request`, name: feature.given } }, actor);
    if (inputSem.disposition !== 'ok') return { disposition: inputSem.disposition, step: 'input', code: inputSem.code, message: inputSem.message };
    const outcomeSem = await putSemanticObject({ kind: 'SCENARIO_OUTCOME', namespaceId: AUTHORING_OWNER_NAMESPACE, id: `${capabilityId}-outcome`, semantics: { outcomeId: `${capabilityId}-outcome`, name: feature.then } }, actor);
    if (outcomeSem.disposition !== 'ok') return { disposition: outcomeSem.disposition, step: 'outcome', code: outcomeSem.code, message: outcomeSem.message };
    const io = await run(fill(policy.statements.putScenarioIo, {
      scenarioVersionPk, ownerNamespaceId: S(AUTHORING_OWNER_NAMESPACE),
      inputId: S(`${capabilityId}-request`), inputName: S(feature.given), inputContractVersionPk: inputContract.contractVersionPk,
      inputObjectPk: inputSem.objectPk, inputDefinitionPk: inputSem.definitionPk, inputDigestHex: S(inputSem.digest.slice(7)),
      outcomeId: S(`${capabilityId}-outcome`), outcomeName: S(feature.then), outcomeContractVersionPk: outputContract.contractVersionPk,
      outcomeObjectPk: outcomeSem.objectPk, outcomeDefinitionPk: outcomeSem.definitionPk, outcomeDigestHex: S(outcomeSem.digest.slice(7)),
      variantId: S('RETURNED'), variantClassification: S('success'), variantPointer: S('/variants/0'),
    }), 'putScenarioIo', actor);
    if (io.disposition !== 'ok') return { disposition: io.disposition, step: 'scenario-io', code: io.code, message: io.message };

    // 8. The document ledger and the engineering change. Each port binding is the request's, verbatim.
    const documentText = JSON.stringify({
      document: 'sidefx-capability-authority.v1',
      capabilityId,
      meaning: { intent: feature.intent, outcome: feature.outcome },
      cli: { input: { type: 'json', contract: `${capabilityId}-request.v1` }, display: { select: 'outcome', as: 'json' } },
      inquiries: feature.inquiries,
      contracts: [{ id: `${capabilityId}-request.v1`, schema: contracts.input.schema }, { id: `${capabilityId}-result.v1`, schema: contracts.output.schema }],
      scenarios: [{
        scenarioId: capabilityId, name: displayName(capabilityId), root: true, terminal: true,
        inputId: `${capabilityId}-request`, inputContract: `${capabilityId}-request.v1`,
        outcomeId: `${capabilityId}-outcome`, outcomeContract: `${capabilityId}-result.v1`,
        given: feature.given, when: feature.when, then: feature.then,
        variants: [{ variantId: 'RETURNED', classification: 'success' }],
        operations: operations.map((x, i) => ({ operationId: `${capabilityId}.operation.${i + 1}`, kind: 'invoke-port', portId: `${capabilityId}-${x.op}-port`, ...(x.providerId !== undefined ? { provider: x.providerId } : {}) })),
        portBindings: operations.map((x) => ({ portId: `${capabilityId}-${x.op}-port`, platformCapabilityId: x.port.platformCapabilityId, configuration: x.port.configuration })),
      }],
    });
    const documentDigest = sha256(documentText);
    const docLedger = await putSemanticObject({ kind: 'CAPABILITY_DOCUMENT', namespaceId: 'sidefx:capability-documents', id: capabilityId, semantics: { capabilityId, document_digest: documentDigest } }, actor);
    if (docLedger.disposition !== 'ok') return { disposition: docLedger.disposition, step: 'document-ledger', code: docLedger.code, message: docLedger.message };
    const ledger = await run(fill(policy.statements.putDocumentLedger, {
      capabilityId: S(capabilityId), documentDigestHex: S(documentDigest), documentBytes: hexBytes(documentText),
      documentDigestRef: S(`sha256:${documentDigest}`),
    }), 'putDocumentLedger', actor);
    if (ledger.disposition !== 'ok') return { disposition: ledger.disposition, step: 'ledger', code: ledger.code, message: ledger.message };

    // 9. Read-back verification: every operation of the newest authority, in order, invoking its port at the version
    //    whose stored bytes hash to exactly the digest of the canonical bytes written here, and that version is the
    //    port's selected definition (what the kernel reads). Configuration-agnostic.
    const readBack = await run(fill(policy.statements.readBackPorts, { capabilityId: S(capabilityId) }), 'readBackPorts', actor);
    if (readBack.disposition !== 'ok') return { disposition: readBack.disposition, step: 'read-back', code: readBack.code, message: readBack.message };
    const value = readBack.answer.resultSets[0]?.rows[0]?.[0];
    /** @type {{ordinal: number, operationId: string, portId: string, digest: string, selected: boolean}[]} */
    let ports = [];
    try { ports = typeof value === 'string' && value ? JSON.parse(value) : []; } catch { ports = []; }
    const conforming = Array.isArray(ports) && ports.length === operations.length && operations.every((x, i) => ports.some((r) => r.ordinal === i
      && r.operationId === `${capabilityId}.operation.${i + 1}` && r.portId === `${capabilityId}-${x.op}-port` && r.digest === x.portSem.digest && r.selected === true));
    if (!conforming) return { disposition: 'refused', step: 'read-back', code: 'AUTHORING_PORTS_DIVERGENT', message: `the estate read back ${Array.isArray(ports) ? ports.length : 0} ports; ${operations.length} were written, each verified by its definition digest` };

    return {
      disposition: 'declared',
      capabilityId, capabilityPk, capabilityVersionPk,
      documentDigest: `sha256:${documentDigest}`,
      providers: request.providers.map((p) => p.providerId),
      operations: operations.map((x, i) => ({ op: x.op, ...(x.providerId !== undefined ? { providerId: x.providerId } : {}), operationPk: x.operationPk, portVersionPk: x.portVersionPk, ordinal: i })),
      ports,
    };
  }

  /**
   * One contract (model.declare_contract's semantics, as the consumer's own statements). The contract envelope's
   * semantics carry the schema digest the estate's readers match against the schema object.
   * @param {AuthoringRequest} _request @param {string} id @param {Record<string, unknown>} schema @param {string} [actor]
   */
  async function declareContract(_request, id, schema, actor) {
    const schemaText = JSON.stringify(schema);
    const schemaDigest = sha256(schemaText);
    const put = await putSemanticObject({ kind: 'CONTRACT', namespaceId: 'sidefx:contracts', id, semantics: { schema_digest: schemaDigest, schema_id: id } }, actor);
    if (put.disposition !== 'ok') return { disposition: put.disposition, step: 'contract', code: put.code, message: put.message };
    const row = await run(fill(policy.statements.putContract, {
      contractId: S(id), schemaDigestHex: S(schemaDigest), schemaBytes: hexBytes(schemaText),
      objectPk: put.objectPk, definitionPk: put.definitionPk, digestHex: S(put.digest.slice(7)),
    }), `putContract ${id}`, actor);
    if (row.disposition !== 'ok') return { disposition: row.disposition, step: 'contract', code: row.code, message: row.message };
    return { disposition: 'ok', contractVersionPk: Number(row.answer.resultSets[0]?.rows[0]?.[0]) };
  }

  return {
    configured,
    target: configured ? { server: /** @type {string} */ (connection.server), database: /** @type {string} */ (connection.database), signIn: login ? 'login' : 'entra' } : null,
    author,
    putSemanticObject,
    semanticText,
    digestOf: (/** @type {string} */ text) => `sha256:${sha256(text)}`,
  };
}

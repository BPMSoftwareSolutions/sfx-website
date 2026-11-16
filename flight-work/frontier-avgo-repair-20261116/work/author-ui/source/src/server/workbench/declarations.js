// @ts-check
/**
 * Declared services and providers (docs/gcp-integration-plan.md GD2, GD10, GD11; sections 6.6 and 6.9; Ring 0).
 *
 * Resolves the services content/workbench-services declares against the estate's catalog and each capability's
 * declaration (its details read), with the viewer's own bearer, cached per person for declarationCacheSeconds;
 * composes a service's objective from its template and the one declared input; and captures a declared
 * provider's inspection on the inspect post, storing it bounded with who read it, when and the answer's digest
 * (collection `inspections`, contract workbench/inspection). Reading a declaration or an inspection admits
 * nothing (X2): this module is handed read functions only, never an admission.
 *
 * Every word it hands a view comes from a declaration read (X1): a capability's declared name, promise and intent,
 * its scenarios, revision and outcome variants (capability-details.v1 capability_intent, scenarios, contracts,
 * scenario_outputs), and a provider's result sets, only those policy/workbench inspection.resultSets allows (the
 * rest, raw SQL and model prompts among them, are never stored). A service whose capability the catalog does not
 * list is not declared and cannot be started; one whose declaration could not be read shows what the catalog says
 * and nothing more (X8). The capability's definition digest is the catalog's: the details carry none.
 */

/**
 * The dispositions every injected estate read answers (src/sfx-api/estate.js).
 * @typedef {{disposition: 'answer', body: unknown, digest: string}
 *   | {disposition: 'not-found'|'ended'|'unavailable'}} EstateRead
 * @typedef {{
 *   readCatalog: (token: string) => Promise<EstateRead>,
 *   readDetails: (req: {capabilityId: string, token: string}) => Promise<EstateRead>,
 *   readInspection: (req: {providerId: string, token: string}) => Promise<EstateRead>,
 *   readScenario?: (req: {capabilityId: string, token: string, detailId?: string}) => Promise<EstateRead>,
 * }} DeclarationReads
 *   readScenario: a capability's circuit (external/sfx-api/scenario), for the Capability Composer's expanded cards (3.5).
 * @typedef {import('../../content/workbench.js').WorkbenchService} WorkbenchService
 * @typedef {import('../../content/workbench.js').WorkbenchProvider} WorkbenchProvider
 * @typedef {{
 *   status: string, namespaceId?: string, revision?: string, name?: string, promise?: string, intent?: string,
 *   scenarios: number, inputs: string[], variants: {status: string, meaning?: string}[], readAt: string,
 *   contracts: {role: string, contractId: string}[], digest?: string, scenarioList: DeclaredScenario[],
 * }} Declaration
 *   contracts: every contract row as answered (role and contract id), for a card's ports (docs/capability-composer-plan.md
 *   CC3); which roles are inputs is policy/workbench compose.roles (CC14). digest: the SHA-256 of the details answer.
 * @typedef {{id: string, name?: string, root?: boolean, given?: string, when?: string, then?: string}} DeclaredScenario
 *   One scenario as declared (details v2 scenarios): its id and name, whether it is the root, and its given, when and
 *   then as declared (EV2 confirmed the columns on every row), each text-bounded.
 */

import { ContentConflictError } from '../../store/content/documents.js';

const COLLECTION = /** @type {const} */ ('inspections');
/** The value rules of contracts/workbench/journey.schema.json (label, text, revision) and defs code. */
const LABEL_MAX = 200;
const TEXT_MAX = 2000;
const REVISION = /^[A-Za-z0-9][A-Za-z0-9:._+/=-]{0,159}$/;
const CODE = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;
/** A contract role and a contract id as a card keeps them (contracts/workbench/compose-defs.schema.json contractRole, contractId). */
const ROLE = /^[A-Z][A-Z0-9_]{0,39}$/;
const CONTRACT = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
/** Characters no stored word may hold (label: none; text: tabs and line breaks allowed). */
const LABEL_CONTROLS = /[\u0000-\u001f\u007f]/g;
const TEXT_CONTROLS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
/** Write attempts when two captures of one provider race for a sequence number. */
const ATTEMPTS = 5;

/** At most `max` code points. @param {string} s @param {number} max */
const clip = (s, max) => (Array.from(s).length <= max ? s : Array.from(s).slice(0, max).join(''));
/** A declared word as a label (one line, bounded), or undefined. @param {unknown} v */
const labelOf = (v) => {
  if (typeof v !== 'string') return undefined;
  const s = clip(v.replace(LABEL_CONTROLS, ' ').trim(), LABEL_MAX);
  return s ? s : undefined;
};
/** A declared passage as text (bounded), or undefined. @param {unknown} v @param {number} [max] */
const textOf = (v, max = TEXT_MAX) => {
  if (typeof v !== 'string') return undefined;
  const s = clip(v.replace(TEXT_CONTROLS, ' ').trim(), max);
  return s ? s : undefined;
};

/**
 * A capability-details.v1 answer (external/sfx-api/details) as the words the workbench shows.
 * @param {any} body @param {string} readAt @param {{inputs: readonly string[]}} roles which contract roles are inputs (policy compose.roles)
 * @returns {Declaration}
 */
function declarationFrom(body, readAt, roles) {
  const sets = body.sets ?? {};
  /** @type {any[]} */
  const intent = Array.isArray(sets.capability_intent) ? sets.capability_intent : [];
  /** @param {string} field */
  const capabilityField = (field) => intent.find((r) => r.scope === 'CAPABILITY' && r.field === field && typeof r.value === 'string' && r.value.trim())?.value;
  /** @type {any[]} */
  const outputs = Array.isArray(sets.scenario_outputs) ? sets.scenario_outputs : [];
  /** @param {string} status */
  const meaningOf = (status) => textOf(outputs.find((r) => (r.outcome_id === status || r.name === status) && typeof r.experience === 'string' && r.experience.trim())?.experience);
  const variants = intent
    .filter((r) => r.scope === 'ROOT_SCENARIO' && r.field === 'variant' && typeof r.value === 'string' && CODE.test(r.value))
    .map((r) => /** @type {string} */ (r.value))
    .filter((v, i, all) => all.indexOf(v) === i)
    // At most the view's scope outcomes bound (contracts/workbench/view.schema.json scope.outcomes, 20).
    .slice(0, 20)
    .map((status) => ({ status, ...(meaningOf(status) ? { meaning: meaningOf(status) } : {}) }));
  /** @type {any[]} */
  const contracts = Array.isArray(sets.contracts) ? sets.contracts : [];
  const inputs = contracts
    .filter((r) => roles.inputs.includes(r.contract_role) && labelOf(r.contract_id))
    .map((r) => /** @type {string} */ (labelOf(r.contract_id)))
    .filter((v, i, all) => all.indexOf(v) === i)
    // The scope's inputs are the service's own and these, at most the view's bound (scope.inputs, 20).
    .slice(0, 19);
  // Every contract row as answered, for a card (CC3): its role (a code) and its contract id, each once, bounded as the
  // stored card is (contracts/workbench/compose-defs.schema.json card.contracts, 40).
  const rows = contracts
    .filter((r) => typeof r.contract_role === 'string' && ROLE.test(r.contract_role) && typeof r.contract_id === 'string' && CONTRACT.test(r.contract_id))
    .map((r) => ({ role: /** @type {string} */ (r.contract_role), contractId: /** @type {string} */ (r.contract_id) }))
    .filter((r, i, all) => all.findIndex((x) => x.role === r.role && x.contractId === r.contractId) === i)
    .slice(0, 40);
  /** @type {any[]} */
  const scenarios = Array.isArray(sets.scenarios) ? sets.scenarios : [];
  const revision = Number.isSafeInteger(body.capabilityVersionPk) ? String(body.capabilityVersionPk) : undefined;
  return {
    status: body.status,
    ...(typeof body.namespaceId === 'string' ? { namespaceId: body.namespaceId } : {}),
    ...(revision && REVISION.test(revision) ? { revision } : {}),
    ...(labelOf(capabilityField('name')) ? { name: labelOf(capabilityField('name')) } : {}),
    ...(textOf(capabilityField('experience_promise')) ? { promise: textOf(capabilityField('experience_promise')) } : {}),
    ...(textOf(capabilityField('intent')) ? { intent: textOf(capabilityField('intent')) } : {}),
    scenarios: scenarios.filter((r) => r.row_state !== 'EMPTY').length,
    // Each scenario by its id and declared name, with its given, when and then as declared, the root first (details v2
    // scenarios; docs/capability-composer-plan.md 3.5, screen 5): at most the bound of the variants beside them (20).
    scenarioList: scenarios
      .filter((r) => r.row_state !== 'EMPTY' && labelOf(r.scenario_id))
      .map((r) => /** @type {DeclaredScenario} */ ({
        id: /** @type {string} */ (labelOf(r.scenario_id)),
        ...(labelOf(r.scenario_name) ? { name: labelOf(r.scenario_name) } : {}),
        ...(typeof r.is_root === 'boolean' ? { root: r.is_root } : {}),
        ...(textOf(r.given) ? { given: textOf(r.given) } : {}),
        ...(textOf(r.when) ? { when: textOf(r.when) } : {}),
        ...(textOf(r.then) ? { then: textOf(r.then) } : {}),
      }))
      .sort((a, b) => Number(b.root === true) - Number(a.root === true))
      .slice(0, 20),
    inputs,
    variants,
    readAt,
    contracts: rows,
  };
}

/**
 * One provider result set (external/sfx-api/inspection) as rows of what it answered (workbench/journey
 * inspectionSection): a one-row set column by column, a two-column set as name and value, any other row by its
 * first column with the rest beside it. The set's own name column is left out. Generic: no column is named (X1).
 * @param {{columns: string[], rows: Record<string, string>[]}} set @param {{rowsMax: number, valueMaxChars: number}} bounds
 */
function rowsOf(set, bounds) {
  const columns = set.columns.filter((c) => c !== 'result_set');
  /** @type {{name: string, value: string}[]} */
  const rows = [];
  /** @param {unknown} name @param {unknown} value */
  const push = (name, value) => {
    const n = labelOf(name);
    const v = textOf(value, bounds.valueMaxChars);
    if (n && v) rows.push({ name: n, value: v });
  };
  if (set.rows.length === 1) for (const c of columns) push(c, set.rows[0][c]);
  else if (columns.length === 2) for (const r of set.rows) push(r[columns[0]], r[columns[1]]);
  else {
    for (const r of set.rows) {
      const [first, ...rest] = columns;
      const beside = rest.filter((c) => typeof r[c] === 'string' && r[c] !== '').map((c) => `${c}: ${r[c]}`).join(' · ');
      push(r[first], beside || r[first]);
    }
  }
  return { rows: rows.slice(0, bounds.rowsMax), truncated: rows.length > bounds.rowsMax };
}

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore,
 *   reads: DeclarationReads | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   services: readonly WorkbenchService[],
 *   providers: readonly WorkbenchProvider[],
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps  reads: null while SideFX sign-in is off.
 */
export function createDeclarations({ store, reads, policy, services, providers, logger, now }) {
  const ttl = policy.declarationCacheSeconds * 1000;
  /**
   * Each person's catalog, as the declared services need it: the rows by namespace and capability.
   * @type {Map<string, {at: number, value: {state: 'ok', readAt: string, rows: Map<string, Record<string, unknown>>} | {state: 'unavailable'}}>}
   */
  const catalogs = new Map();
  /** Each person's declaration reads, by capability. @type {Map<string, {at: number, value: Declaration | 'not-found' | 'unavailable'}>} */
  const declarations = new Map();
  /** @param {Map<string, {at: number}>} cache */
  const prune = (cache) => {
    const t = now();
    for (const [k, v] of cache) if (t - v.at >= ttl) cache.delete(k);
  };
  /** @param {string} namespaceId @param {string} capabilityId */
  const rowKey = (namespaceId, capabilityId) => `${namespaceId}\n${capabilityId}`;

  /**
   * The person's catalog, read with their bearer once per declarationCacheSeconds.
   * @param {string} principalId @param {string} token
   */
  async function catalogOf(principalId, token) {
    prune(catalogs);
    const key = principalId.toLowerCase();
    const hit = catalogs.get(key);
    if (hit) return hit.value;
    const read = await /** @type {DeclarationReads} */ (reads).readCatalog(token);
    /** @type {{state: 'ok', readAt: string, rows: Map<string, Record<string, unknown>>} | {state: 'unavailable'}} */
    let value = { state: 'unavailable' };
    if (read.disposition === 'answer' && Array.isArray(read.body)) {
      /** @type {Map<string, Record<string, unknown>>} */
      const rows = new Map();
      for (const row of /** @type {Record<string, unknown>[]} */ (read.body)) rows.set(rowKey(String(row.namespaceId), String(row.capabilityId)), row);
      value = { state: 'ok', readAt: new Date(now()).toISOString(), rows };
      catalogs.set(key, { at: now(), value });
    } else logger.info('workbench catalog read', { disposition: read.disposition });
    // A read that failed is not kept: the next view reads again, as the network page does.
    return value;
  }

  /**
   * A capability's declaration, read with the person's bearer once per declarationCacheSeconds.
   * @param {string} capabilityId @param {string} principalId @param {string} token
   */
  async function declarationOf(capabilityId, principalId, token) {
    prune(declarations);
    const key = `${principalId.toLowerCase()}\n${capabilityId}`;
    const hit = declarations.get(key);
    if (hit) return hit.value;
    const read = await /** @type {DeclarationReads} */ (reads).readDetails({ capabilityId, token });
    /** @type {Declaration | 'not-found' | 'unavailable'} */
    const value = read.disposition === 'answer' ? { ...declarationFrom(read.body, new Date(now()).toISOString(), policy.compose.roles), digest: read.digest } : read.disposition === 'not-found' ? 'not-found' : 'unavailable';
    if (read.disposition !== 'answer') logger.info('workbench declaration read', { capabilityId, disposition: read.disposition });
    // An answer (a declaration, or the estate saying it has none) is kept; a read that failed is not.
    if (value !== 'unavailable') declarations.set(key, { at: now(), value });
    return value;
  }

  /**
   * How a declared service stands for this person: the catalog lists its capability in its namespace (declared, with
   * the declaration's words when its details were read), does not (not-declared), or could not be read.
   * @param {WorkbenchService} s @param {string} principalId @param {string} token
   * @returns {Promise<{state: 'declared'|'not-declared'|'unavailable', declaration?: Declaration, row?: Record<string, unknown>}>}
   */
  async function resolve(s, principalId, token) {
    const catalog = await catalogOf(principalId, token);
    if (catalog.state !== 'ok') return { state: 'unavailable' };
    const row = catalog.rows.get(rowKey(s.namespaceId, s.capabilityId));
    if (!row) return { state: 'not-declared' };
    const declaration = await declarationOf(s.capabilityId, principalId, token);
    if (declaration === 'not-found') return { state: 'not-declared', row };
    if (declaration === 'unavailable' || declaration.status !== 'READ') return { state: 'declared', row };
    return { state: 'declared', declaration, row };
  }

  /** The service's one input as the composer collects it (view serviceInput). @param {WorkbenchService} s @param {string} [value] */
  const inputOf = (s, value) => ({ name: s.input.name, maxLength: s.input.maxLength, ...(value ? { value } : {}) });

  return {
    /**
     * The person's catalog, as this module keeps it (cached per person for declarationCacheSeconds; a read that failed is
     * not kept): every row by namespace and capability (rowKey). The Capability Composer's catalog panel and card
     * resolution read it (docs/capability-composer-plan.md CC3, CD14). A read: it admits nothing.
     * @param {string} principalId @param {string} token
     */
    catalog: (principalId, token) => (reads ? catalogOf(principalId, token) : Promise.resolve(/** @type {const} */ ({ state: 'unavailable' }))),

    /** The key catalog rows are kept under. */
    rowKey,

    /**
     * A capability's declaration, as this module keeps it (cached per person): the Capability Composer resolves a card's
     * name, revision, contracts and variants from it (CC3). A read: it admits nothing.
     * @param {string} capabilityId @param {string} principalId @param {string} token
     * @returns {Promise<Declaration | 'not-found' | 'unavailable'>}
     */
    declaration: (capabilityId, principalId, token) => (reads ? declarationOf(capabilityId, principalId, token) : Promise.resolve(/** @type {const} */ ('unavailable'))),

    /**
     * The home's declared services (contracts/workbench/view.schema.json services).
     * @param {string | null} principalId @param {string | null} token
     * @returns {Promise<Record<string, any>>}
     */
    async services(principalId, token) {
      /** @param {WorkbenchService} s @param {'declared'|'not-declared'|'unavailable'} state */
      const bare = (s, state) => ({ id: s.id, capabilityId: s.capabilityId, namespaceId: s.namespaceId, state, input: inputOf(s) });
      if (!reads) return { state: 'disabled', items: services.map((s) => bare(s, 'unavailable')) };
      if (!principalId || !token) return { state: 'needs-identity', items: services.map((s) => bare(s, 'unavailable')) };
      const catalog = await catalogOf(principalId, token);
      if (catalog.state !== 'ok') return { state: 'unavailable', items: services.map((s) => bare(s, 'unavailable')) };
      const items = await Promise.all(
        services.map(async (s) => {
          const r = await resolve(s, principalId, token);
          const d = r.declaration;
          return {
            ...bare(s, r.state),
            ...(d?.name ? { name: d.name } : {}),
            ...(d?.promise ? { promise: d.promise } : {}),
            ...(d?.intent ? { userStory: d.intent } : {}),
            ...(d ? { scenarios: d.scenarios } : {}),
            ...(d?.revision ? { revision: d.revision } : {}),
          };
        })
      );
      return { state: 'ok', readAt: catalog.readAt, items };
    },

    /**
     * The composer's chip for one service (view composer.service), or null when the id names no declared service.
     * @param {string} serviceId @param {string | null} principalId @param {string | null} token @param {string} [value]
     * @returns {Promise<Record<string, any> | null>}
     */
    async chip(serviceId, principalId, token, value) {
      const s = services.find((x) => x.id === serviceId);
      if (!s) return null;
      const r = reads && principalId && token ? await resolve(s, principalId, token) : { state: /** @type {const} */ ('unavailable') };
      const name = 'declaration' in r ? r.declaration?.name : undefined;
      return { id: s.id, capabilityId: s.capabilityId, state: r.state, ...(name ? { name } : {}), input: inputOf(s, value) };
    },

    /**
     * Whether a service may start: refused only when the person's catalog was read and does not list its capability.
     * @param {string} serviceId @param {string | null} principalId @param {string | null} token
     * @returns {Promise<boolean>}
     */
    async startable(serviceId, principalId, token) {
      const s = services.find((x) => x.id === serviceId);
      if (!s) return false;
      if (!reads || !principalId || !token) return true;
      return (await resolve(s, principalId, token)).state !== 'not-declared';
    },

    /**
     * The objective a service composes from its template and the declared input, with the turn's provenance
     * (journey serviceRef): the capability's definition digest when this person's catalog read named one. The input
     * has already passed the service's generated rule (workbench/input/service).
     * @param {string} serviceId @param {string} value @param {string | null} [principalId]
     * @returns {{objective: string, service: Record<string, any>} | null}
     */
    compose(serviceId, value, principalId = null) {
      const s = services.find((x) => x.id === serviceId);
      if (!s) return null;
      const catalog = principalId ? catalogs.get(principalId.toLowerCase())?.value : undefined;
      const digest = catalog?.state === 'ok' ? catalog.rows.get(rowKey(s.namespaceId, s.capabilityId))?.definitionDigest : undefined;
      return {
        objective: s.objective.replaceAll('{input}', value),
        service: { serviceId: s.id, capabilityId: s.capabilityId, namespaceId: s.namespaceId, ...(typeof digest === 'string' && REVISION.test(digest) ? { definitionDigest: digest } : {}), input: { name: s.input.name, value } },
      };
    },

    /**
     * The scope block of a ready turn started from a service (view scope), every row read from the declaration:
     * its name and promise, the input as given and the input contracts it declares, its outcome variants with their
     * declared meaning. A deadline only when a declared objective states one: none does yet (X8).
     * @param {Record<string, any>} serviceRef @param {string | null} principalId @param {string | null} token
     * @returns {Promise<Record<string, any>>}
     */
    async scope(serviceRef, principalId, token) {
      if (!reads || !principalId || !token) return { state: 'unavailable' };
      const d = await declarationOf(serviceRef.capabilityId, principalId, token);
      if (d === 'not-found') return { state: 'not-declared' };
      if (d === 'unavailable') return { state: 'unavailable' };
      if (d.status !== 'READ' || (d.namespaceId !== undefined && d.namespaceId !== serviceRef.namespaceId)) return { state: 'not-declared' };
      return {
        state: 'ok',
        ...(d.name ? { name: d.name } : {}),
        ...(d.promise ? { promise: d.promise } : {}),
        inputs: [{ name: serviceRef.input.name, value: serviceRef.input.value }, ...d.inputs.map((name) => ({ name }))],
        outcomes: d.variants,
        readAt: d.readAt,
        ...(d.revision ? { revision: d.revision } : {}),
      };
    },

    /**
     * An outcome variant's meaning from its producer, only when that declaration names the selected product contract.
     * @type {import('./service.js').MeaningOf}
     */
    async meaning(producer, status, principalId, token) {
      if (!reads) return undefined;
      const d = await declarationOf(producer.capabilityId, principalId, token);
      if (typeof d !== 'object' || !d.contracts.some((c) => policy.compose.roles.products.includes(c.role) && c.contractId === producer.contractId)) return undefined;
      // A contract can have both success and failure variants. Its shared experience is not a variant's meaning.
      return d.variants.find((v) => v.status === status)?.meaning;
    },

    /**
     * The declared names this person's reads found, by capability id: a step's label (6.5 rule 2). Reads nothing.
     * @param {string | null} principalId
     * @returns {Readonly<Record<string, string>>}
     */
    labels(principalId) {
      if (!principalId) return {};
      const prefix = `${principalId.toLowerCase()}\n`;
      /** @type {Record<string, string>} */
      const out = {};
      for (const [key, { value }] of declarations) if (key.startsWith(prefix) && typeof value === 'object' && value.name) out[key.slice(prefix.length)] = value.name;
      return out;
    },

    /**
     * Every declared provider's latest stored inspection, by provider entry id (GD10). Reads the store, never the API.
     * @returns {Promise<Map<string, Record<string, any>>>}
     */
    async inspections() {
      /** @type {Map<string, Record<string, any>>} */
      const latest = new Map();
      for (const { doc } of await store.list(COLLECTION)) {
        if (!providers.some((p) => p.id === doc.provider)) continue;
        const seen = latest.get(doc.provider);
        if (!seen || Number(doc.id.split('.').pop()) > Number(seen.id.split('.').pop())) latest.set(doc.provider, doc);
      }
      return latest;
    },

    /**
     * Read one declared provider's inspection with the viewer's own bearer and store it with its provenance (the
     * inspect post). A read: it admits nothing. Only the result sets the policy allows are kept (GD10, X4).
     * @param {string} entryId @param {{principalId: string, name: string}} by @param {string} token
     * @returns {Promise<'provider-read'|'unavailable'|'ended'|'disabled'|'not-found'>}
     */
    async capture(entryId, by, token) {
      const provider = providers.find((p) => p.id === entryId);
      if (!provider) return 'not-found';
      if (!reads) return 'disabled';
      const read = await reads.readInspection({ providerId: provider.providerId, token });
      if (read.disposition !== 'answer') {
        logger.info('workbench inspection not captured', { provider: entryId, disposition: read.disposition });
        return read.disposition === 'ended' ? 'ended' : 'unavailable';
      }
      const { inspection } = policy;
      const sets = /** @type {{name: string, columns: string[], rows: Record<string, string>[]}[]} */ (/** @type {any} */ (read.body).resultSets);
      let truncated = false;
      /** @type {Record<string, any>[]} */
      const sections = [];
      for (const name of inspection.resultSets) {
        const set = sets.find((x) => x.name === name);
        if (!set) continue;
        if (sections.length >= inspection.sectionsMax) {
          truncated = true;
          break;
        }
        const projected = rowsOf(set, inspection);
        if (projected.truncated) truncated = true;
        sections.push({ key: name, rows: projected.rows, ...(projected.truncated ? { truncated: true } : {}) });
      }
      const existing = await store.list(COLLECTION, { prefix: `${entryId}.` });
      let sequence = existing.reduce((n, { doc }) => Math.max(n, Number(doc.id.split('.').pop()) || 0), 0);
      for (let attempt = 1; ; attempt++) {
        sequence += 1;
        const doc = {
          id: `${entryId}.${sequence}`,
          provider: entryId,
          providerId: provider.providerId,
          readAt: new Date(now()).toISOString(),
          digest: read.digest,
          capturedBy: { principalId: by.principalId.toLowerCase(), name: labelOf(by.name)?.slice(0, 100) ?? by.principalId.toLowerCase() },
          sections,
          ...(truncated ? { truncated: true } : {}),
        };
        try {
          await store.put(COLLECTION, doc.id, doc, { ifMatch: null });
          logger.info('workbench inspection captured', { provider: entryId, inspection: doc.id, sections: sections.length, disposition: 'provider-read' });
          return 'provider-read';
        } catch (err) {
          if (!(err instanceof ContentConflictError) || attempt >= ATTEMPTS) throw err;
        }
      }
    },
  };
}

/** @typedef {ReturnType<typeof createDeclarations>} Declarations */

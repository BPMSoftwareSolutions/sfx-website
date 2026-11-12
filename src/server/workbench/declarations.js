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
 * FOUNDATION STUB: answers what is true without the reads (not read yet, unavailable); agent A implements the
 * reads, the cache, the scope and the capture behind this interface.
 */

/**
 * The dispositions every injected estate read answers (src/sfx-api/estate.js).
 * @typedef {{disposition: 'answer', body: unknown, digest: string}
 *   | {disposition: 'not-found'|'ended'|'unavailable'}} EstateRead
 * @typedef {{
 *   readCatalog: (token: string) => Promise<EstateRead>,
 *   readDetails: (req: {capabilityId: string, token: string}) => Promise<EstateRead>,
 *   readScenario: (req: {capabilityId: string, token: string}) => Promise<EstateRead>,
 *   readInspection: (req: {providerId: string, token: string}) => Promise<EstateRead>,
 * }} DeclarationReads
 * @typedef {import('../../content/workbench.js').WorkbenchService} WorkbenchService
 * @typedef {import('../../content/workbench.js').WorkbenchProvider} WorkbenchProvider
 */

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
  void store, policy, logger, now;
  /** @param {WorkbenchService} s @param {'declared'|'not-declared'|'unavailable'} state */
  const itemOf = (s, state) => ({ id: s.id, capabilityId: s.capabilityId, namespaceId: s.namespaceId, state, input: { name: s.input.name, maxLength: s.input.maxLength } });

  return {
    /**
     * The home's declared services (contracts/workbench/view.schema.json services).
     * @param {string | null} principalId @param {string | null} token
     * @returns {Promise<Record<string, any>>}
     */
    async services(principalId, token) {
      const state = !reads ? 'disabled' : !principalId || !token ? 'needs-identity' : 'unavailable';
      return { state, items: services.map((s) => itemOf(s, 'unavailable')) };
    },

    /**
     * The composer's chip for one service (view composer.service), or null when the id names no declared service.
     * @param {string} serviceId @param {string | null} principalId @param {string | null} token @param {string} [value]
     * @returns {Promise<Record<string, any> | null>}
     */
    async chip(serviceId, principalId, token, value) {
      void principalId, token;
      const s = services.find((x) => x.id === serviceId);
      if (!s) return null;
      return { id: s.id, capabilityId: s.capabilityId, state: 'unavailable', input: { name: s.input.name, maxLength: s.input.maxLength, ...(value ? { value } : {}) } };
    },

    /**
     * The objective a service composes from its template and the declared input, with the turn's provenance
     * (journey serviceRef). The input has already passed the service's generated rule (workbench/input/service).
     * @param {string} serviceId @param {string} value
     * @returns {{objective: string, service: Record<string, any>} | null}
     */
    compose(serviceId, value) {
      const s = services.find((x) => x.id === serviceId);
      if (!s) return null;
      return {
        objective: s.objective.replaceAll('{input}', value),
        service: { serviceId: s.id, capabilityId: s.capabilityId, namespaceId: s.namespaceId, input: { name: s.input.name, value } },
      };
    },

    /**
     * The scope block of a ready turn started from a service (view scope), read from the declaration.
     * @param {Record<string, any>} serviceRef @param {string | null} principalId @param {string | null} token
     * @returns {Promise<Record<string, any>>}
     */
    async scope(serviceRef, principalId, token) {
      void serviceRef, principalId, token;
      return { state: 'unavailable' };
    },

    /**
     * Every declared provider's latest stored inspection, by provider entry id (GD10).
     * @returns {Promise<Map<string, Record<string, any>>>}
     */
    async inspections() {
      return new Map();
    },

    /**
     * Read one declared provider's inspection with the viewer's own bearer and store it with its provenance (the
     * inspect post). A read: it admits nothing.
     * @param {string} entryId @param {{principalId: string, name: string}} by @param {string} token
     * @returns {Promise<'provider-read'|'unavailable'|'ended'|'disabled'|'not-found'>}
     */
    async capture(entryId, by, token) {
      void by, token;
      if (!providers.some((p) => p.id === entryId)) return 'not-found';
      return reads ? 'unavailable' : 'disabled';
    },
  };
}

/** @typedef {ReturnType<typeof createDeclarations>} Declarations */

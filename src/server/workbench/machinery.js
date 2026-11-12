// @ts-check
/**
 * The network's machinery tabs (docs/gcp-integration-plan.md GD6, GD10, section 6.9; pure): the Providers tab from
 * the declared providers and their latest stored inspections, and the Service levels tab. No store, no API, no
 * request: viewing a tab makes no inspection call and runs nothing (F).
 *
 * FOUNDATION: a working first version; agent C owns and refines it.
 */

/** @typedef {import('../../content/workbench.js').WorkbenchProvider} WorkbenchProvider */

/**
 * The Providers tab (contracts/workbench/view.schema.json providers).
 * @param {{
 *   providers: readonly WorkbenchProvider[],
 *   inspections: Map<string, Record<string, any>>,
 *   viewerPrincipal: string | null,
 *   run: {canRun: boolean, reason?: 'disabled'|'needs-identity'},
 * }} input
 */
export function providersOf({ providers, inspections, viewerPrincipal, run }) {
  return {
    canRead: run.canRun,
    ...(run.reason ? { reason: run.reason } : {}),
    items: providers.map((p) => {
      const doc = inspections.get(p.id);
      if (!doc) return { id: p.id, providerId: p.providerId, state: 'not-read' };
      return {
        id: p.id,
        providerId: p.providerId,
        state: 'read',
        inspection: {
          readAt: doc.readAt,
          digest: doc.digest,
          capturedBy: doc.capturedBy.name,
          own: viewerPrincipal !== null && doc.capturedBy.principalId === viewerPrincipal.toLowerCase(),
          sections: doc.sections,
          ...(doc.truncated ? { truncated: true } : {}),
        },
      };
    }),
  };
}

/**
 * The Service levels tab: no evaluation capability is declared yet (unit 9, U11), so there is nothing to show or
 * evaluate (X8).
 */
export function serviceLevelsOf() {
  return { state: 'no-capability' };
}

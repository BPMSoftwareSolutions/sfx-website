// @ts-check
/**
 * The network's machinery tabs (docs/gcp-integration-plan.md GD6, GD10, section 6.9; pure): the Providers tab from
 * the declared providers and their latest stored inspections, and the Service levels tab. No store, no API, no
 * request: viewing a tab makes no inspection call and runs nothing (F, X2).
 *
 *   Providers       every declared provider, in declared order: read, with its latest stored inspection and whose
 *                   read it is (GD10, W3: one person's read is never shown as another's without saying so), or not
 *                   read yet (X8). Whether this viewer can read from the registry (their own session, sign-in on).
 *   Service levels  no evaluation capability is declared yet (unit 9, U11), so there is nothing to evaluate or show
 *                   (8.7, X8). The evaluation states join with the evaluate action.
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
 *   inspections: each declared provider's latest stored inspection (contracts/workbench/inspection.schema.json), by
 *   provider entry id. viewerPrincipal: the viewer's SideFX principal, null without one.
 */
export function providersOf({ providers, inspections, viewerPrincipal, run }) {
  const viewer = viewerPrincipal?.toLowerCase() ?? null;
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
          own: viewer !== null && doc.capturedBy.principalId.toLowerCase() === viewer,
          sections: doc.sections,
          ...(doc.truncated ? { truncated: true } : {}),
        },
      };
    }),
  };
}

/** The Service levels tab (view serviceLevels): no evaluation capability is declared yet (8.7). */
export function serviceLevelsOf() {
  return { state: 'no-capability' };
}

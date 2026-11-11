// @ts-check
/**
 * The agentic workbench under the adminWorkbench endpoint (docs/workbench-plan.md): a person states an
 * objective, approves it, and OV3 pursues it; the workbench keeps their conversations, moves them into
 * projects, and shows each run's turns and outcome as the API answered them.
 *
 * Every request: admin enabled (else 404), the admin gate with role `workbench` (Basic or a signed-in SideFX
 * identity, the shared lockout, X-Robots-Tag), private caching. Every POST, in this order, as the editor's:
 * same-origin -> content type -> bounded body -> a signed form token bound to the viewer -> the intent's input
 * contract (contracts/workbench/input/) -> the service. Successful posts redirect (303) with a notice code
 * (contracts/query/workbench.schema.json).
 *
 * FOUNDATION STUB: agent A (engine) builds the routes of the plan's section 5 here, with the service and store
 * beside it (src/server/workbench/). The dependencies below are what the composition root provides.
 */

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/**
 * @param {{
 *   config: {siteUrl: string | null},
 *   gate: import('../admin-auth.js').AdminGate,
 *   store: import('../../store/content/documents.js').ContentStore,
 *   runs: import('../../sfx-api/runs.js').Runs | null,
 *   estate: ReturnType<typeof import('../../sfx-api/estate.js').createEstate> | null,
 *   apiState: () => 'ok'|'unavailable'|'unknown'|'disabled',
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   copy: any,
 *   projects: readonly import('../../content/workbench.js').WorkbenchProject[],
 *   renderer: import('../render.js').Renderer,
 *   http: import('../../lib/http.js').Http,
 *   respond: import('../respond.js').Responder,
 *   logger: import('../../lib/logger.js').Logger,
 *   tokens: ReturnType<typeof import('../../lib/form-token.js').createFormTokens>,
 *   endpoints: {adminWorkbench: string},
 *   protocol: {badRequest: {title: string, text: string}, forbidden: {title: string, text: string}, unsupportedEncoding: {title: string, text: string}},
 *   now: () => number,
 *   signOutForm: (viewer: import('../viewer.js').Viewer) => {action: string, token: string} | undefined,
 *   bearer: (req: Req) => string | null,
 * }} deps
 *   runs: OV3 runs through the SideFX API (null while SideFX sign-in is off). estate: the circuit catalog the
 *   network page counts (null likewise). apiState: the API's last known state for the header pill (the client's
 *   last call, or disabled). bearer: the viewer's own API bearer, from their sealed session after the gate
 *   admitted the request; null without a SideFX session. It never reaches a view, a URL or a log (H5, W3).
 */
export function createWorkbenchAdmin(deps) {
  const { gate, renderer } = deps;
  return {
    /** @param {Req} req @param {Res} res @param {URL} url */
    async admin(req, res, url) {
      if (!gate.enabled()) return renderer.notFound(req, res, url);
      const viewer = await gate.authenticate(req, res, 'workbench');
      if (!viewer) return;
      // Agent A (engine): the routes of docs/workbench-plan.md section 5.
      return renderer.notFound(req, res, url);
    },
  };
}

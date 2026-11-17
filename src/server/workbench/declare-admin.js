// @ts-check
/**
 * The declare page's route under the adminWorkbench endpoint (/declare; docs/authoring-flight-foundation.md): a signed-in
 * person writes or pastes a capability's DSL source and checks it (compiled in the estate database, nothing written) or
 * declares it there (src/server/workbench/estate-database.js). src/server/workbench/admin.js has already run the admin
 * gate (role workbench), the method guard and, for a post, the pipeline (same-origin, content type, body limit, a signed
 * token bound to the viewer, the intent's input contract); a post refused only for what was typed (a blank or too long
 * source) arrives as fieldErrors and the page is shown again with the source.
 *
 * A result is not a redirect target: the answer of the estate database is drawn on the response to the post, once, and
 * nothing of it is stored here. The source is never logged or kept; the estate database module logs ids and codes only.
 * Viewing the page never calls the estate database.
 */
/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/**
 * @typedef {{
 *   req: Req, res: Res, url: URL, viewer: Viewer, route: {kind: 'declare'},
 *   post: {intent: string, input: Record<string, string>, expired: boolean, fieldErrors?: string[]} | undefined,
 *   base: Record<string, any>,
 * }} DeclareCtx
 */

/** The intents the route accepts. */
export const DECLARE_INTENTS = Object.freeze({ declare: ['declare'] });

/** The members of a post that are what was typed (a refusal for anything else is a bad request). */
export const DECLARE_TYPED = Object.freeze(new Set(['source']));

/** @param {{kind: string}} route @returns {route is {kind: 'declare'}} */
export const isDeclareRoute = (route) => route.kind === 'declare';

/**
 * @param {{
 *   estateDatabase: import('./estate-database.js').EstateDatabase,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: 'declare', page: {title: string, description: string}, data: Record<string, any>, status?: number) => unknown,
 *   page: {title: string, description: string},
 * }} deps
 *   page: the page's title and description (src/content/workbench-declare.json), handed in by the composition root:
 *   server modules never import content.
 */
export function createDeclareAdmin({ estateDatabase, policy, renderPage, page }) {
  const sourceMaxChars = policy.compose.promotion.sourceMaxChars;
  const isMcpToolingDefault = Boolean(policy.compose.promotion.change.payload.isMcpTooling);

  /** @param {DeclareCtx} ctx @param {{source?: string, isMcpTooling?: boolean, result?: Record<string, any>, invalid?: boolean, expired?: boolean, status?: number}} [state] */
  function show(ctx, state = {}) {
    const { target } = estateDatabase;
    const data = {
      ...ctx.base,
      estate: { configured: estateDatabase.configured, ...(target ? { target: { server: target.server, database: target.database, signIn: target.signIn } } : {}) },
      limits: { sourceMaxChars },
      form: { source: [...(state.source ?? '')].slice(0, sourceMaxChars).join(''), isMcpTooling: state.isMcpTooling ?? isMcpToolingDefault },
      ...(state.invalid ? { invalid: true } : {}),
      ...(state.expired ? { expired: true } : {}),
      ...(state.result ? { result: state.result } : {}),
    };
    return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'declare', page, data, state.status);
  }

  /** The estate database's answer as the view's result: only the members the view's contract names. @param {'check'|'declare'|'status'} mode @param {Record<string, any>} answer */
  const resultOf = (mode, answer) => {
    const { disposition, capabilityId, capabilityVersion, isMcpTooling, sourceDigest, documentDigest, changeId, receipt, status, code, message, reason, diagnostics, change } = answer;
    const members = { capabilityId, capabilityVersion, isMcpTooling, sourceDigest, documentDigest, changeId, receipt, status, code, message, reason, diagnostics, change };
    return { mode, disposition, ...Object.fromEntries(Object.entries(members).filter(([, v]) => v !== undefined)) };
  };

  /** Who sends a change, as the estate database module's log lines name them: a principal id, or a Basic viewer's name. @param {Viewer} viewer */
  const actorOf = (viewer) => (viewer.kind === 'basic' ? viewer.name : viewer.principalId);

  /** @param {DeclareCtx} ctx */
  async function postDeclare(ctx) {
    const post = /** @type {NonNullable<DeclareCtx['post']>} */ (ctx.post);
    const { input } = post;
    const typed = { source: input.source ?? '', isMcpTooling: input.isMcpTooling === 'on' };
    if (post.expired) return show(ctx, { ...typed, expired: true, status: 422 });
    if (post.fieldErrors) return show(ctx, { ...typed, invalid: true, status: 422 });
    const actor = actorOf(ctx.viewer);
    // The input contract requires capabilityId with mode status: a lookup after an uncertain declaration, nothing written.
    const mode = input.mode === 'declare' ? 'declare' : input.mode === 'status' ? 'status' : 'check';
    const answer = mode === 'declare'
      ? await estateDatabase.declare({ source: input.source, isMcpTooling: typed.isMcpTooling }, actor)
      : mode === 'status'
        ? await estateDatabase.status(input.capabilityId)
        : await estateDatabase.compile(input.source, actor);
    const status = answer.disposition === 'refused' ? 422 : 200;
    return show(ctx, { ...typed, result: resultOf(mode, answer), status });
  }

  /** One request to the declare page: the pipeline has run; the route and the post are theirs. @param {DeclareCtx} ctx */
  return async function declareAdmin(ctx) {
    return ctx.post ? postDeclare(ctx) : show(ctx);
  };
}

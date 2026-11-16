// @ts-check
/**
 * The Capability Composer's routes under the adminWorkbench endpoint (docs/capability-composer-plan.md 7.2; Ring 0):
 * the person's compositions (and the latest of them), a composition, its simulate and review pages, and an admitted
 * assembly. src/server/workbench/
 * admin.js has already run the admin gate (role workbench), the method guard and, for a post, the editor's pipeline
 * (same-origin, content type, body limit, a signed token bound to the viewer, the intent's input contract); this module
 * assembles each page's data (contracts/workbench/compose-view.schema.json) and hands each intent to the region that owns
 * it:
 *
 *   ./compose-documents.js   the compositions page, a composition's document posts, the catalog panel (screens 1-3)
 *   ./compose-edits.js       the edits of meaning and layout, drift, the inspector, the outline, the trail (4-6, 9, 14, 15)
 *   ./compose-canvas.js      the canvas and the status strip as the one SVG renderer receives them (4, 6-8, 11-14)
 *   ./compose-simulate.js    the simulate, review and assembly pages (16-20, 27-31)
 *   ./compose-ask.js         the OV3 panel and asking OV3 (21, 25, 26)
 *   ./compose-proposals.js   OV3's proposals: recognized, drawn, applied in two parts and dismissed (22-24, 26)
 *   ./compose-derive.js      a composition derived from a run's call, its scenario, an operation inspected and its claims
 *                            beside a run (docs/compose-orchestration-plan.md 7.3, 7.4)
 *
 * A composition is its owner's: the principal comes from the session, and an unknown composition and another person's
 * both answer 404 (CC12). Nothing here admits a run (CC1, CC7): an ask proposes a turn, and only the conversation's
 * approve post admits.
 */
import { firstHeader } from '../../lib/http.js';
import { readQuery } from '../../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { createComposeDocuments } from './compose-documents.js';
import { createComposeEdits } from './compose-edits.js';
import { createComposeCanvas } from './compose-canvas.js';
import { createComposeSimulate } from './compose-simulate.js';
import { createComposeAsk } from './compose-ask.js';
import { createComposeProposals } from './compose-proposals.js';
import { createComposePromotion, sourceSummary } from './compose-promotion.js';
import { createComposeDerive, runCaptureSummary } from './compose-derive.js';
import { scenarioSummary } from '../../lib/orchestration-view.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/**
 * @typedef {{kind: 'compose'}
 *   | {kind: 'compose-latest'}
 *   | {kind: 'composition', id: string}
 *   | {kind: 'compose-simulate', id: string}
 *   | {kind: 'compose-review', id: string}
 *   | {kind: 'compose-assembly', id: string}} ComposeRoute
 */
/**
 * One request, as every region's handler receives it.
 * @typedef {{
 *   req: Req, res: Res, url: URL, viewer: Viewer, route: ComposeRoute,
 *   query: Record<string, string>,
 *   post: {intent: string, input: Record<string, string>, expired: boolean, composerError?: string} | undefined,
 *   base: Record<string, any>,
 *   run: {canRun: boolean, reason?: 'disabled'|'needs-identity'},
 *   principal: string | null,
 *   token: string | null,
 * }} ComposeCtx
 *   base: what every workbench view receives (token, nav, network, notice). run: whether this viewer can approve runs.
 *   principal: the signed-in person's principal, or null (break-glass keeps no compositions). token: their own SideFX
 *   bearer, or null; it never reaches a view, a URL or a log (H5).
 */
/**
 * What the composer page shows beyond the composition (the composer's own re-render after a refused post).
 * @typedef {{status?: number, notice?: Record<string, any>, ask?: {instruction?: string, error?: string, card?: string, binding?: string}}} ComposerState
 */

/** The intents each composer route accepts (plan 7.5). */
export const COMPOSE_INTENTS = Object.freeze({
  compose: ['compose-new', 'compose-import', 'compose-derive'],
  composition: [
    'compose-rename', 'compose-duplicate', 'compose-delete',
    'compose-place', 'compose-move', 'compose-arrange', 'compose-expand', 'compose-bind', 'compose-unbind', 'compose-remove', 'compose-repin',
    'compose-undo', 'compose-redo', 'compose-restore',
    'compose-ask',
    'compose-apply', 'compose-dismiss',
    'compose-import-apply', 'compose-promote',
    // compose-derive here: a whole-run composition proposing its declaration read again (./compose-derive.js).
    'compose-derive', 'compose-derive-apply', 'compose-segment-remove',
  ],
});

/** Which region owns each intent. */
const OWNER = Object.freeze({
  'compose-new': 'documents', 'compose-rename': 'documents', 'compose-duplicate': 'documents', 'compose-delete': 'documents',
  'compose-place': 'edits', 'compose-move': 'edits', 'compose-arrange': 'edits', 'compose-expand': 'edits', 'compose-bind': 'edits',
  'compose-unbind': 'edits', 'compose-remove': 'edits', 'compose-repin': 'edits', 'compose-undo': 'edits', 'compose-redo': 'edits', 'compose-restore': 'edits',
  'compose-ask': 'ask',
  'compose-apply': 'proposals', 'compose-dismiss': 'proposals',
  'compose-import': 'promotion', 'compose-import-apply': 'promotion', 'compose-promote': 'promotion',
  'compose-derive': 'derive', 'compose-derive-apply': 'derive', 'compose-segment-remove': 'edits',
});

/**
 * The view state a post on a composition comes back to (query/workbench v4): what the person was looking at when they
 * posted, so an edit made in the Contracts viewpoint, an altitude in, the outline or a panel returns there. Read from the
 * page the post came from (the Referer: same-origin, which the pipeline has already checked, and sent whole under the
 * site's strict-origin-when-cross-origin policy), each value through the query contract; anything else is dropped. turn:
 * the proposal the inspector or the canvas shows (query/workbench v5). op and compare: the operation inspected and the run
 * the claims are compared with (query/workbench v7).
 */
const KEPT_VIEW = Object.freeze(['viewpoint', 'altitude', 'outline', 'panel', 'inspect', 'card', 'binding', 'q', 'section', 'turn', 'op', 'compare']);

/** @param {{kind: string}} route @returns {route is ComposeRoute} */
export const isComposeRoute = (route) => ['compose', 'compose-latest', 'composition', 'compose-simulate', 'compose-review', 'compose-assembly'].includes(route.kind);

/**
 * @param {{
 *   paths: import('../../lib/workbench-paths.js').WorkbenchPaths,
 *   compositions: import('./compositions.js').Compositions,
 *   declarations: import('./declarations.js').Declarations,
 *   reads: import('./declarations.js').DeclarationReads | null,
 *   service: ReturnType<typeof import('./service.js').createWorkbenchService>,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   copy: any,
 *   composeCopy: any,
 *   renderer: import('../render.js').Renderer,
 *   render: (req: Req, res: Res, url: URL, viewer: Viewer, kind: any, data: Record<string, any>, opts?: {status?: number, title?: string}) => unknown,
 *   done: (res: Res, path: string, notice: string, more?: Record<string, string>) => unknown,
 *   redirect: (res: Res, path: string) => unknown,
 *   services: readonly import('../../content/workbench.js').WorkbenchService[],
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 *   published?: (contractId: string) => Promise<any>,
 *   invocations?: import('./invocations.js').Invocations,
 *   readOutput?: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: any, digest?: string}>) | null,
 *   conversation?: (principalId: string, conversationId: string, token: string | null) => Promise<any | null>,
 *   readEvents?: ((req: {runId: string, token: string}) => Promise<import('../../sfx-api/events.js').EventsRead>) | null,
 * }} deps
 *   published: the outcome view published for a contract id (./views.js), so a record inside a kept answer (a finding)
 *   is drawn through its view, and generically without one (W10, CD12). redirect: a 303 with no notice (the latest
 *   composition). services: the declared services (content/workbench-services): a card links to the one that offers
 *   its capability (6.8).
 *   reads: the declaration reads (the scenario read among them) the canvas's expanded cards need; null while SideFX
 *   sign-in is off. service: the workbench's turn lifecycle, the only path to an admission (asking OV3 proposes a turn
 *   there; the replay reads the viewer's finished turns).
 */
export function createComposeAdmin(deps) {
  const { paths, compositions, renderer, render } = deps;

  /** The composition as the frame names it (compose-view summary). @param {any} doc */
  const summaryOf = (doc) => ({
    id: doc.compositionId,
    title: doc.title,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    ...(doc.conversationId ? { conversationId: doc.conversationId } : {}),
    candidate: { revision: doc.candidate.revision, digest: doc.candidate.digest, cards: doc.candidate.cards.length, bindings: doc.candidate.bindings.length },
    layout: { revision: doc.layout.revision },
    ...(doc.candidate.basis ? { basis: doc.candidate.basis } : {}),
    ...(doc.candidate.source ? { source: sourceSummary(doc) } : {}),
    // Compose orchestrations (compose-view v9): the scenario the candidate carries, and a derivation proposed, not applied.
    ...(doc.candidate.scenario ? { scenario: scenarioSummary(doc.candidate) } : {}),
    ...(doc.candidate.runCapture ? { runCapture: runCaptureSummary(doc.candidate.runCapture) } : {}),
    ...(doc.derivation ? { derivation: doc.derivation } : {}),
    canUndo: doc.history.undo.length > 0,
    canRedo: doc.history.redo.length > 0,
  });

  /**
   * The composer page (6.7), assembled from each region. 404 when the viewer has no such composition (CC12).
   * @param {ComposeCtx} ctx @param {ComposerState} [state]
   */
  async function showComposer(ctx, state = {}) {
    const { req, res, url, viewer, route, query, principal } = ctx;
    const id = /** @type {{id: string}} */ (route).id;
    const row = principal ? await compositions.get(principal, id) : null;
    if (!row) return renderer.notFound(req, res, url);
    const doc = row.doc;
    const drift = await edits.driftOf(ctx, doc);
    // The composition's own conversation, read once: the OV3 panel draws it, and OV3's proposals are recognized in it.
    const read = await ask.threadOf(ctx, doc);
    const proposal = await proposals.proposalsOf(ctx, doc, read, query.turn);
    // A proposed import, with its read's phase (./compose-promotion.js).
    const pending = await promotion.importOf(ctx, doc);
    // The scenario, the operation inspected and the claims beside a run (./compose-derive.js).
    const derived = await derive.viewOf(ctx, doc, query);
    // A proposal's meaning part is inspected by its turn, while that turn carries one (?inspect=proposal&turn=); an
    // operation by its id, while the scenario holds it (?inspect=operation&op=).
    const inspected = query.inspect === 'proposal'
      ? (proposal.items ?? []).some((/** @type {any} */ i) => i.turn === query.turn) ? { inspect: 'proposal', turn: query.turn } : {}
      : query.inspect === 'operation'
        ? derived.operation ? { inspect: 'operation', op: derived.operation.id } : {}
        : query.inspect ? { inspect: query.inspect } : {};
    /** @type {{card?: string, binding?: string, inspect?: any, turn?: string, op?: string}} */
    const selection = {
      ...(query.card && doc.candidate.cards.some((/** @type {any} */ c) => c.id === query.card) ? { card: query.card } : {}),
      ...(query.binding && doc.candidate.bindings.some((/** @type {any} */ b) => b.id === query.binding) ? { binding: query.binding } : {}),
      ...inspected,
    };
    const view = { selection, viewpoint: query.viewpoint ?? 'capabilities', altitude: query.altitude ?? 'assembly' };
    return render(
      req,
      res,
      url,
      viewer,
      'compose',
      {
        ...ctx.base,
        ...(state.notice ? { notice: state.notice } : {}),
        run: ctx.run,
        composition: { ...summaryOf(doc), ...(pending ? { import: pending } : {}) },
        ...view,
        outline: query.outline === '1',
        ...(query.panel ? { panel: /** @type {'catalog'|'inspector'|'ov3'} */ (query.panel) } : {}),
        confirmDelete: query.confirm === 'delete',
        catalog: await documents.catalogPanel(ctx, doc),
        canvas: await canvas.canvasOf(ctx, doc, { drift, ...view }),
        status: canvas.statusOf(ctx, doc),
        inspector: await edits.inspectorOf(ctx, doc, { drift, ...view }),
        outlineForm: await edits.outlineOf(ctx, doc, { drift, ...view }),
        ov3: await ask.panelOf(ctx, doc, state.ask, read),
        proposal,
        ...(derived.scenario ? { scenario: derived.scenario } : {}),
        ...(derived.runCapture ? { runCapture: derived.runCapture } : {}),
        ...(derived.operation ? { operation: derived.operation } : {}),
        ...(derived.compare ? { compare: derived.compare } : {}),
      },
      { status: state.status, title: doc.title }
    );
  }

  /** The view each post's response keeps, by the response it answers with (one request, one entry). @type {WeakMap<Res, {path: string, view: Record<string, string>}>} */
  const views = new WeakMap();
  /**
   * The view of the page a post came from, when that page is the composition the post changes.
   * @param {Req} req @param {string} path
   */
  function viewFrom(req, path) {
    const from = firstHeader(req.headers.referer);
    if (!from) return {};
    let url;
    try {
      url = new URL(from);
    } catch {
      return {};
    }
    if (url.pathname !== path) return {};
    const query = readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, url.searchParams);
    return Object.fromEntries(KEPT_VIEW.filter((k) => query[k] !== undefined).map((k) => [k, query[k]]));
  }
  /**
   * done(), keeping the view a post came from when it redirects back to the same composition: what the post names
   * itself (the card it placed, the binding it drew) wins.
   * @type {ComposeDeps['done']}
   */
  const keepingDone = (res, path, notice, more = {}) => {
    const kept = views.get(res);
    return deps.done(res, path, notice, kept && kept.path === path ? { ...kept.view, ...more } : more);
  };
  const shared = { ...deps, done: keepingDone, summaryOf, showComposer };
  // Import and promotion (./compose-promotion.js): the review page draws its state too.
  const promotion = createComposePromotion(/** @type {any} */ (shared));
  // Compose orchestrations (./compose-derive.js): the review page draws its scenario too.
  const derive = createComposeDerive(/** @type {any} */ (shared));
  const documents = createComposeDocuments(shared);
  const edits = createComposeEdits(shared);
  const canvas = createComposeCanvas(shared);
  // The simulate, review and assembly pages draw the canvas too (with a simulation's overlay), from the same builders.
  const simulate = createComposeSimulate({ ...shared, canvasOf: canvas.canvasOf, statusOf: canvas.statusOf, driftOf: edits.driftOf, outlineOf: edits.outlineOf, promotion, derive });
  const ask = createComposeAsk(shared);
  const proposals = createComposeProposals(shared);
  const handlers = { documents, edits, ask, proposals, promotion, derive };

  /**
   * One composer request: the pipeline has run; route and post are the composer's.
   * @param {ComposeCtx} ctx
   */
  return async function composeAdmin(ctx) {
    const { req, res, url, route, post } = ctx;
    if (post) {
      if ('id' in route && route.kind === 'composition') {
        const path = paths.composition(route.id);
        views.set(ctx.res, { path, view: viewFrom(ctx.req, path) });
      }
      const owner = /** @type {keyof typeof handlers | undefined} */ (/** @type {Record<string, string>} */ (OWNER)[post.intent]);
      if (!owner) return renderer.notFound(req, res, url);
      return handlers[owner].post(ctx);
    }
    switch (route.kind) {
      case 'compose':
        return render(req, res, url, ctx.viewer, 'compose-list', { ...(await documents.listPage(ctx)), assemblies: await simulate.assembliesOf(ctx) });
      case 'compose-latest': {
        // The latest composition (6.8, the command palette): the person's newest change, else their compositions. A
        // GET that changes nothing and has no page of its own.
        const newest = ctx.principal ? (await compositions.list(ctx.principal))[0] : undefined;
        return deps.redirect(res, newest ? paths.composition(newest.compositionId) : paths.compose());
      }
      case 'composition':
        return showComposer(ctx);
      case 'compose-simulate':
        return simulate.simulatePage(ctx);
      case 'compose-review':
        return simulate.reviewPage(ctx);
      case 'compose-assembly':
        return simulate.assemblyPage(ctx);
      default:
        return renderer.notFound(req, res, url);
    }
  };
}

/** @typedef {Parameters<typeof createComposeAdmin>[0] & {summaryOf: (doc: any) => Record<string, any>, showComposer: (ctx: ComposeCtx, state?: ComposerState) => Promise<unknown>}} ComposeDeps */
/** A composition's own page path, from a route that names one. @param {import('../../lib/workbench-paths.js').WorkbenchPaths} paths @param {ComposeRoute} route */
export const compositionPath = (paths, route) => ('id' in route ? paths.composition(route.id) : paths.compose());

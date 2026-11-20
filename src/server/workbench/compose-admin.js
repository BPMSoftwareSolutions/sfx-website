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
 *   ./compose-derive.js      a composition derived from a run, by reference: one card and the run it names
 *   ./compose-promotion.js   a composition promoted into a new declared capability, its cards bound as providers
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
import { createComposePromotion } from './compose-promotion.js';
import { createComposeDerive } from './compose-derive.js';
import { operationsOf } from '../../lib/composition-dsl.js';
import { insideCounts } from '../../lib/composition.js';
import { compositionChain } from '../../lib/composition-chain.js';
import { runCalls } from '../../lib/run-calls.js';
import { spatialView } from '../../lib/compose-spatial.js';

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
  compose: ['compose-new', 'compose-derive'],
  composition: [
    'compose-rename', 'compose-duplicate', 'compose-delete',
    'compose-place', 'compose-move', 'compose-arrange', 'compose-expand', 'compose-bind', 'compose-unbind', 'compose-remove', 'compose-repin',
    'compose-undo', 'compose-redo', 'compose-restore',
    'compose-ask',
    'compose-apply', 'compose-dismiss',
    'compose-promote',
  ],
});

/** Which region owns each intent. */
const OWNER = Object.freeze({
  'compose-new': 'documents', 'compose-rename': 'documents', 'compose-duplicate': 'documents', 'compose-delete': 'documents',
  'compose-place': 'edits', 'compose-move': 'edits', 'compose-arrange': 'edits', 'compose-expand': 'edits', 'compose-bind': 'edits',
  'compose-unbind': 'edits', 'compose-remove': 'edits', 'compose-repin': 'edits', 'compose-undo': 'edits', 'compose-redo': 'edits', 'compose-restore': 'edits',
  'compose-ask': 'ask',
  'compose-apply': 'proposals', 'compose-dismiss': 'proposals',
  'compose-promote': 'promotion',
  'compose-derive': 'derive',
});

/**
 * The view state a post on a composition comes back to (query/workbench v4): what the person was looking at when they
 * posted, so an edit made in the Contracts viewpoint, an altitude in, the outline or a panel returns there. Read from the
 * page the post came from (the Referer: same-origin, which the pipeline has already checked, and sent whole under the
 * site's strict-origin-when-cross-origin policy), each value through the query contract; anything else is dropped. turn:
 * the proposal the inspector or the canvas shows (query/workbench v5).
 */
const KEPT_VIEW = Object.freeze(['viewpoint', 'altitude', 'outline', 'panel', 'inspect', 'card', 'binding', 'q', 'section', 'turn', 'view', 'labels']);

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
 *   estate: {kinds: Record<string, any>, settings: any, pageCatalog: (kindIds: string[]) => any},
 *   renderer: import('../render.js').Renderer,
 *   render: (req: Req, res: Res, url: URL, viewer: Viewer, kind: any, data: Record<string, any>, opts?: {status?: number, title?: string}) => unknown,
 *   done: (res: Res, path: string, notice: string, more?: Record<string, string>) => unknown,
 *   redirect: (res: Res, path: string) => unknown,
 *   services: readonly import('../../content/workbench.js').WorkbenchService[],
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 *   published?: (contractId: string) => Promise<any>,
 *   estateDatabase: import('./estate-database.js').EstateDatabase,
 *   estateAuthoring: ReturnType<typeof import('./estate-authoring.js').createEstateAuthoring>,
 *   readOutput?: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: any, digest?: string}>) | null,
 *   readEvents?: ((req: {runId: string, token: string}) => Promise<import('../../sfx-api/events.js').EventsRead>) | null,
 * }} deps
 *   published: the outcome view published for a contract id (./views.js), so a record inside a kept answer (a finding)
 *   is drawn through its view, and generically without one (W10, CD12). redirect: a 303 with no notice (the latest
 *   composition). services: the declared services (content/workbench-services): a card links to the one that offers
 *   its capability (6.8).
 *   reads: the declaration reads (the scenario read among them) the canvas's expanded cards need; null while SideFX
 *   sign-in is off. service: the workbench's turn lifecycle, the only path to an admission (asking OV3 proposes a turn
 *   there; the replay reads the viewer's finished turns). estateDatabase: the one read a promotion assembles its request
 *   from, and the target's status (./compose-promotion.js). estateAuthoring: the composer's one effect, a promotion
 *   written into the estate database by the consumer's own authoring (./estate-authoring.js; the owner, 2026-11-17);
 *   it admits no run. estate: the Spatial view's data, handed in by the composition root (policy/workbench-estate: the kinds,
 *   the scene's settings, and the page catalog of the kinds a page draws).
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
    // Where the candidate was derived from: the run it names, by reference.
    ...(doc.candidate.derivedFrom ? { derivedFrom: doc.candidate.derivedFrom } : {}),
    canUndo: doc.history.undo.length > 0,
    canRedo: doc.history.redo.length > 0,
  });

  /**
   * The run a composition was derived from, as its calls (src/lib/run-calls.js), read with the person's own bearer: the
   * Orchestration tab's events read, at most once per declarationCacheSeconds for each person and run, so a page drawn
   * again after an edit reads nothing. Only the calls are held, never the events, and only in memory; nothing is stored.
   * Null when it cannot be read just now (no session, no read, an unavailable answer): the chain says so.
   * @type {Map<string, {expires: number, readAt: string, run: import('../../lib/run-calls.js').RunCalls}>}
   */
  const runsRead = new Map();
  /**
   * The run as read, and when it was.
   * @param {ComposeCtx} ctx @param {string} runId
   * @returns {Promise<{run: import('../../lib/run-calls.js').RunCalls, readAt: string} | null>}
   */
  async function derivedRunRead(ctx, runId) {
    if (!deps.readEvents || !ctx.principal || !ctx.token) return null;
    const key = `${ctx.principal}|${runId}`;
    const at = deps.now();
    const held = runsRead.get(key);
    if (held && held.expires > at) return held;
    for (const [k, v] of runsRead) if (v.expires <= at) runsRead.delete(k);
    const read = await deps.readEvents({ runId, token: ctx.token });
    if (read.kind !== 'events' || !read.events.length) return null;
    const kept = { expires: at + deps.policy.declarationCacheSeconds * 1000, readAt: new Date(at).toISOString(), run: runCalls(/** @type {any[]} */ (read.events)) };
    runsRead.set(key, kept);
    return kept;
  }
  /** @param {ComposeCtx} ctx @param {string} runId */
  const derivedRun = async (ctx, runId) => (await derivedRunRead(ctx, runId))?.run ?? null;

  /**
   * The composition as the Spatial view draws it (?view=spatial; src/lib/compose-spatial.js): from the same read of the run the chain
   * shares, so a Spatial page reads nothing more and admits nothing (CC1, CC7), with the page catalog of the kinds it draws. Only a
   * composition derived from a run with a card is drawn so; any other is drawn Flat.
   * @param {ComposeCtx} ctx @param {any} doc @param {Map<string, {state: string}>} drift @param {{card?: string, binding?: string}} selection
   */
  async function spatialOf(ctx, doc, drift, selection) {
    const read = await derivedRunRead(ctx, doc.candidate.derivedFrom.runId);
    const spatial = spatialView({
      candidate: doc.candidate,
      run: read?.run ?? null,
      ...(read ? { readAt: read.readAt } : {}),
      declarations: drift,
      roles: deps.policy.compose.roles,
      callKinds: deps.policy.compose.callKinds,
      layout: deps.estate.settings.layout,
      camera: deps.estate.settings.camera.start,
      kinds: deps.estate.kinds,
      bounds: deps.policy.compose.tree,
      selection,
      labels: ctx.query.labels === 'on' ? true : ctx.query.labels === 'off' ? false : deps.estate.settings.labels.shown,
    });
    const drawn = [...spatial.cards.map((c) => c.kind), ...spatial.cards.flatMap((c) => (c.circuit.scenarios ?? []).flatMap((s) => s.operations.map((op) => op.kind)))];
    return { spatial, spatialCatalog: deps.estate.pageCatalog(drawn) };
  }

  /**
   * A composition with cards inside another, drawn as its chain (src/lib/composition-chain.js; docs/composition-
   * lifecycle.md 2.4): its operations, then the calls the card holding the others made in the run, each reaching its card.
   * @param {ComposeCtx} ctx @param {any} doc @param {import('../../lib/composition-dsl.js').Declared} declared @param {string | undefined} open
   */
  async function chainOf(ctx, doc, declared, open) {
    const from = doc.candidate.derivedFrom;
    return compositionChain({
      candidate: doc.candidate,
      operations: 'error' in declared ? [] : declared.operations,
      ...(from ? { derivedFrom: from } : {}),
      run: from ? await derivedRun(ctx, from.runId) : null,
      ...(open ? { open } : {}),
      metrics: deps.policy.compose.tree,
    });
  }

  /**
   * The composer page (6.7), assembled from each region. 404 when the viewer has no such composition (CC12). A
   * composition with a card inside another is drawn as its chain, never as the grid (designs/derived-lifecycle; the
   * owner, 2026-11-17: “this is not matching the UX flow at all”); every other one as the grid. With ?view=spatial, a composition derived from a run is drawn as
   * its scene instead (docs/estate-engineering-plan.md), from the same read of the run.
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
    // A proposal's meaning part is inspected by its turn, while that turn carries one (?inspect=proposal&turn=).
    const inspected = query.inspect === 'proposal'
      ? (proposal.items ?? []).some((/** @type {any} */ i) => i.turn === query.turn) ? { inspect: 'proposal', turn: query.turn } : {}
      : query.inspect ? { inspect: query.inspect } : {};
    /** @type {{card?: string, binding?: string, inspect?: any, turn?: string}} */
    const selection = {
      ...(query.card && doc.candidate.cards.some((/** @type {any} */ c) => c.id === query.card) ? { card: query.card } : {}),
      ...(query.binding && doc.candidate.bindings.some((/** @type {any} */ b) => b.id === query.binding) ? { binding: query.binding } : {}),
      ...inspected,
    };
    const view = { selection, viewpoint: query.viewpoint ?? 'capabilities', altitude: query.altitude ?? 'assembly' };
    const declared = operationsOf(doc.candidate, deps.policy.compose.roles);
    // Spatial (?view=spatial): only a composition derived from a run, with a card; any other is drawn Flat.
    const spatial = query.view === 'spatial' && doc.candidate.derivedFrom && doc.candidate.cards.length > 0;
    const inside = insideCounts(doc.candidate);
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
        composition: summaryOf(doc),
        ...view,
        outline: query.outline === '1',
        // How the composition is drawn (compose-view composer v18): Spatial carries its scene and neither the canvas nor the chain.
        view: spatial ? 'spatial' : 'flat',
        ...(query.panel ? { panel: /** @type {'catalog'|'inspector'|'ov3'} */ (query.panel) } : {}),
        confirmDelete: query.confirm === 'delete',
        catalog: await documents.catalogPanel(ctx, doc),
        // Spatial: the scene. Flat: the chain while a card is inside another, else the grid (compose-view composer: one of them).
        ...(spatial
          ? await spatialOf(ctx, doc, drift, { ...(selection.card ? { card: selection.card } : {}), ...(selection.binding ? { binding: selection.binding } : {}) })
          : inside.length ? { chain: await chainOf(ctx, doc, declared, selection.card) } : { canvas: await canvas.canvasOf(ctx, doc, { drift, ...view }) }),
        status: canvas.statusOf(ctx, doc),
        inspector: await edits.inspectorOf(ctx, doc, { drift, ...view }),
        outlineForm: await edits.outlineOf(ctx, doc, { drift, ...view }),
        ov3: await ask.panelOf(ctx, doc, state.ask, read),
        proposal,
        // The operations a promotion would declare, as composed, or the bindings the estate's grammar cannot declare
        // (src/lib/composition-dsl.js; no read).
        ...('error' in declared ? { undeclarable: declared.bindings } : { operations: declared.operations }),
        // The cards inside another (2.3): no operation, drawn under the operations.
        ...(inside.length ? { inside } : {}),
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
  // Promotion (./compose-promotion.js): the review page draws its state too.
  const promotion = createComposePromotion(/** @type {any} */ (shared));
  // A composition derived from a run (./compose-derive.js).
  const derive = createComposeDerive(/** @type {any} */ (shared));
  const documents = createComposeDocuments(shared);
  const edits = createComposeEdits(shared);
  const canvas = createComposeCanvas(shared);
  // The simulate, review and assembly pages draw the canvas too (with a simulation's overlay), from the same builders.
  const simulate = createComposeSimulate({ ...shared, canvasOf: canvas.canvasOf, statusOf: canvas.statusOf, driftOf: edits.driftOf, outlineOf: edits.outlineOf, promotion });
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

// @ts-check
/**
 * The agentic workbench under the adminWorkbench endpoint (docs/workbench-plan.md; docs/gcp-integration-plan.md):
 * a person states an objective, or starts from a declared service, approves it, and OV3 pursues it; the workbench
 * keeps their conversations, moves them into projects, follows each run's progress, and shows its outcome, its
 * review and its evidence as the API answered them. The network page's tabs show the declared providers and the
 * service levels; a project that declares a program shows its board.
 *
 * Every request: admin enabled (else 404), the method guard, the admin gate with role `workbench` (Basic or a
 * signed-in SideFX identity, the shared lockout, X-Robots-Tag), private caching. Every POST, in this order, as
 * the editor's: same-origin -> content type -> bounded body (policy formBodyBytes) -> a signed form token bound
 * to the viewer -> the intent's input contract (contracts/workbench/input/) -> the service (./service.js).
 * Successful posts redirect (303) with a notice code (contracts/query/workbench.schema.json), and a move also
 * with where the conversation came from, so its notice can offer Undo. What the composer can't accept (an
 * empty or too long objective, a service input outside its rule, a limit, a busy conversation, a form left open
 * too long) is shown next to it with what was typed kept.
 *
 * Conversations are the signed-in person's own: the principal comes from the session, and an unknown
 * conversation or another person's answers 404 alike (W6). A viewer without a SideFX identity (break-glass)
 * has no principal: it sees the workbench but can't run (needs-identity) or keep anything; with SideFX sign-in
 * off, nothing can run (disabled). Views receive ctx.data exactly as contracts/workbench/view.schema.json
 * defines it, and never a credential: the bearer goes from the sealed session to the service only (H5, W3).
 *
 * Roles (docs/gcp-integration-plan.md GD6, GD15): the service-levels tab needs `operations` (403 otherwise, as
 * any surface a viewer's roles don't include); a project that declares roles is listed, reachable and a move's
 * target only for a viewer holding one of them, and answers anyone else as an undeclared project does (404).
 *
 * Outcome views (docs/outcome-views-plan.md): a finished turn's answer is drawn through the view published for its
 * contract, the generic view or Markdown (./outcomes.js). The network page's Views tab, the view editor and its
 * history (./views-admin.js) sit behind the admin gate with role `views`, granted only with `workbench` (VD3).
 *
 * The Capability Composer (docs/capability-composer-plan.md 7.2): its routes (/compose...) go to ./compose-admin.js after
 * the same gate and post pipeline; a composition is its owner's, and another person's answers 404 (CC12). A
 * composition's own conversation (CD8) is approved here like any other, and the approval, a cancel and a restore answer
 * 303 to the composition (4.5, 6.8); its page links back to the composition. /compose/latest answers 303 to the person's
 * newest composition (the command palette's entry).
 */
import { firstHeader, readBody } from '../../lib/http.js';
import { isSameOrigin } from '../../lib/security.js';
import { readQuery } from '../../lib/validate.js';
import { workbenchPaths } from '../../lib/workbench-paths.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { validators as inputValidators } from '../../generated/workbench-input.js';
import { validate as validateState } from '../../generated/validators/workbench-state.js';
import { viewerKey } from '../viewer.js';
import { createWorkbenchService, lengthOf, normalizeObjective } from './service.js';
import { createDeclarations } from './declarations.js';
import { createReview } from './review.js';
import { createActions } from './actions.js';
import { conversationOf, listOf, navOf, pollingOf, reviewOf, stateOf } from './view.js';
import { afterOf, boardOf, unitOf } from './programs.js';
import { providersOf, serviceLevelsOf } from './machinery.js';
import { outcomesOf } from './outcomes.js';
import { createOutcomeViews } from './views.js';
import { createOutcomeViewsAdmin } from './views-admin.js';
import { createCompositions } from './compositions.js';
import { COMPOSE_INTENTS, createComposeAdmin, isComposeRoute } from './compose-admin.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {import('../../lib/workbench-paths.js').WorkbenchRoute} WorkbenchRoute */
/** @typedef {import('../../content/workbench.js').WorkbenchProject} WorkbenchProject */
/** @typedef {'objective'|'service'|'approve'|'action'|'cancel'|'restore'|'rename'|'move'|'pin'|'archive'|'delete'|'inspect'|'view-save'|'view-publish'|'view-restore'|'view-archive'|'compose-new'|'compose-rename'|'compose-duplicate'|'compose-delete'|'compose-place'|'compose-move'|'compose-arrange'|'compose-expand'|'compose-bind'|'compose-unbind'|'compose-remove'|'compose-repin'|'compose-undo'|'compose-redo'|'compose-restore'|'compose-ask'} Intent */
/** @typedef {'empty'|'too-long'|'limit-conversations'|'limit-turns'|'busy'|'input'|'not-declared'} ComposerError */
/** @typedef {{objective?: string, error?: ComposerError, service?: string, input?: string, unit?: string}} ComposerState */
/** @typedef {{intent: Intent, input: Record<string, string>, expired: boolean, composerError?: ComposerError}} Post */
/**
 * The SideFX API functions the workbench's engine needs (src/app.js builds them over src/sfx-api/; G1).
 * @typedef {{
 *   openStream: import('./observe.js').OpenStream | null,
 *   declarations: import('./declarations.js').DeclarationReads | null,
 *   review: import('./review.js').ReviewReads | null,
 *   admitAction: import('./actions.js').AdmitAction | null,
 * }} WorkbenchApi
 */
/**
 * The review's two response classes (src/lib/security.js createResponseClasses; policy/http v2, GD12).
 * @typedef {import('../../lib/security.js').ResponseClasses} ResponseClasses
 */
/** A file name a download may carry: the run's id. */
const PAGE_FILE = (/** @type {string} */ runId) => `review-${runId}.html`;
/** @typedef {'home'|'conversation'|'review'|'project'|'project-after'|'projects'|'capabilities'|'network'|'network-providers'|'network-service-levels'|'archived'|'views'|'view-editor'|'view-history'|'compose-list'|'compose'|'compose-simulate'|'compose-review'|'compose-assembly'} PageKind */

/** The intents each route accepts (docs/workbench-plan.md section 5; docs/gcp-integration-plan.md 6.3; docs/outcome-views-plan.md 4.7). @type {Partial<Record<WorkbenchRoute['kind'], Intent[]>>} */
const INTENTS = {
  home: ['objective', 'service'],
  project: ['objective', 'service'],
  conversation: ['objective', 'service', 'approve', 'action', 'cancel', 'restore', 'rename', 'move', 'pin', 'archive', 'delete'],
  'network-providers': ['inspect'],
  'view-editor': ['view-save', 'view-publish', 'view-restore', 'view-archive'],
};

/** The bound of a page title (contracts/page-context.schema.json workbenchPage title). */
const PAGE_TITLE_MAX = 140;
/** The bound of the objective a refused composer shows again (contracts/workbench/view.schema.json composer). */
const SHOWN_OBJECTIVE_MAX = 8000;
/** The bound of a service input a refused composer shows again (view serviceInput value). */
const SHOWN_INPUT_MAX = 400;

/** At most `max` code points. @param {string} s @param {number} max */
const clip = (s, max) => (lengthOf(s) <= max ? s : Array.from(s).slice(0, max).join(''));

/**
 * @param {{
 *   config: {siteUrl: string | null},
 *   gate: import('../admin-auth.js').AdminGate,
 *   store: import('../../store/content/documents.js').ContentStore,
 *   runs: import('../../sfx-api/runs.js').Runs | null,
 *   estate: ReturnType<typeof import('../../sfx-api/estate.js').createEstate> | null,
 *   api: WorkbenchApi,
 *   apiState: () => 'ok'|'unavailable'|'unknown'|'disabled',
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   copy: any,
 *   composeCopy: any,
 *   projects: readonly WorkbenchProject[],
 *   services: readonly import('../../content/workbench.js').WorkbenchService[],
 *   providers: readonly import('../../content/workbench.js').WorkbenchProvider[],
 *   programs: readonly import('../../content/workbench.js').WorkbenchProgram[],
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
 *   sessionExpiry: (req: Req) => number | null,
 *   responseClasses: ResponseClasses,
 * }} deps
 *   runs: OV3 runs through the SideFX API (null while SideFX sign-in is off). estate: the circuit catalog the
 *   network page counts (null likewise). api: the SideFX API functions the journey's engine is handed by the
 *   composition root (docs/gcp-integration-plan.md 6.2): reads only, except the one admission of an approved
 *   action; each null while SideFX sign-in is off. apiState: the API's last known state for the header pill (the client's last call, or
 *   disabled). bearer: the viewer's own API bearer, from their sealed session after the gate admitted the
 *   request; null without a SideFX session. sessionExpiry: when that session ends (a follower never outlives it,
 *   X11). Neither ever reaches a view, a URL or a log (H5, W3). responseClasses: the review page's and the
 *   delivered document's headers (GD12).
 */
export function createWorkbenchAdmin(deps) {
  const { config, gate, store, runs, estate, api, apiState, policy, copy, composeCopy, projects, services, providers, programs, renderer, http, respond, logger, tokens, endpoints, protocol, now, signOutForm, bearer, sessionExpiry, responseClasses } = deps;
  const paths = workbenchPaths(endpoints.adminWorkbench);
  // The journey's engine (docs/gcp-integration-plan.md 6.2): each part is handed read functions only (X2); the
  // one admission of an approved action goes to actions alone.
  const declarations = createDeclarations({ store, reads: api.declarations, policy, services, providers, logger, now });
  const review = createReview({ reads: api.review, policy, logger, now });
  const actions = createActions({ admitAction: api.admitAction, policy, logger });
  // Outcome views (docs/outcome-views-plan.md): the views lifecycle and its editor, under role `views`. A finished
  // turn's answer is drawn through it, on a conversation's page and in a composition's OV3 panel alike.
  const lifecycle = createOutcomeViews({ store, policy: policy.outcomes, now, logger });
  /** @type {import('./service.js').AnswersOf} */
  const answersOf = (turns, principalId) => outcomesOf(turns, principalId, policy, lifecycle.published);
  const service = createWorkbenchService({ store, runs, estate, openStream: api.openStream, review, actions, meaningOf: declarations.meaning, answersOf, policy, logger, now });
  const viewAdmin = createOutcomeViewsAdmin({ paths, lifecycle, policy: policy.outcomes, renderer, render, done });
  const privateHeaders = () => ({ 'Cache-Control': http.cacheControl.private });
  // The Capability Composer (docs/capability-composer-plan.md): the person's compositions, handed reads only (CC1).
  const compositions = createCompositions({ store, declarations, policy: policy.compose, logger, now });
  const composeAdmin = createComposeAdmin({ paths, compositions, declarations, reads: api.declarations, service, policy, copy, composeCopy, renderer, render, done, redirect: (res, path) => http.redirect(res, 303, path), services, logger, now, published: lifecycle.published });

  /** Form tokens are bound to the viewer who rendered the form. @param {Viewer} viewer */
  const formId = (viewer) => `workbench|${viewerKey(viewer)}`;

  /** Whose conversations: a SideFX identity's principal; a viewer without one keeps none. @param {Viewer} viewer */
  const principalOf = (viewer) => (viewer.kind === 'identity' ? viewer.principalId : null);

  /** A project this viewer may see (GD15): it declares no roles, or the viewer holds one of them. @param {WorkbenchProject} p @param {Viewer} viewer */
  const visible = (p, viewer) => !p.roles || p.roles.some((r) => viewer.roles.includes(r));

  /** The projects this viewer sees, in file order. @param {Viewer} viewer */
  const projectsFor = (viewer) => projects.filter((p) => visible(p, viewer));

  /** The project `id` names, when this viewer may see it. @param {string} id @param {Viewer} viewer */
  const projectFor = (id, viewer) => projectsFor(viewer).find((p) => p.id === id) ?? null;

  /** @param {Viewer} viewer */
  const docsOf = async (viewer) => {
    const principal = principalOf(viewer);
    return principal ? service.list(principal) : [];
  };

  /** @param {string | null | undefined} id @param {Viewer} viewer */
  const projectName = (id, viewer) => projectsFor(viewer).find((p) => p.id === id)?.name;

  /** Who is signed in, as every workbench page shows it (contracts/identity/view.schema.json viewer). @param {Viewer} viewer */
  function viewerContext(viewer) {
    const signOut = signOutForm(viewer);
    return { kind: viewer.kind, name: viewer.name, roles: [...viewer.roles], ...(signOut ? { signOut } : {}) };
  }

  /** Whether this viewer can approve runs (view run). @param {Viewer} viewer */
  const runOf = (viewer) => /** @type {{canRun: boolean, reason?: 'disabled'|'needs-identity'}} */ (!runs ? { canRun: false, reason: 'disabled' } : viewer.kind !== 'identity' ? { canRun: false, reason: 'needs-identity' } : { canRun: true });

  /** The network page's tabs (view networkTabs). @param {Viewer} viewer @param {'overview'|'providers'|'service-levels'} active */
  const tabsOf = (viewer, active) => ({ active, serviceLevels: viewer.roles.includes('operations') });

  /**
   * The composer (view composer): the chosen service's chip and input, or the unit's request text.
   * @param {Req} req @param {Viewer} viewer @param {ComposerState} [state]
   */
  async function composerOf(req, viewer, state = {}) {
    /** @type {Record<string, any>} */
    const composer = { maxChars: policy.limits.objectiveMaxChars };
    if (state.objective) composer.objective = state.objective;
    if (state.error) composer.error = state.error;
    if (state.service) {
      const principal = principalOf(viewer);
      const chip = await declarations.chip(state.service, principal, principal ? bearer(req) : null, state.input ? clip(state.input, SHOWN_INPUT_MAX) : undefined);
      if (chip) composer.service = chip;
    }
    if (state.unit) composer.unit = state.unit;
    return composer;
  }

  /** The objective a refused composer shows again, as typed. @param {unknown} raw */
  const shownAgain = (raw) => (typeof raw === 'string' ? clip(raw.replace(/\r\n?/g, '\n'), SHOWN_OBJECTIVE_MAX) : undefined);

  /**
   * What every workbench view receives.
   * @param {Viewer} viewer @param {any[]} docs @param {Record<string, any> | undefined} notice
   */
  function baseOf(viewer, docs, notice) {
    return {
      token: tokens.issue(formId(viewer)),
      nav: navOf(docs, projectsFor(viewer), now()),
      network: { state: apiState(), capability: policy.ov3.capability, namespace: policy.ov3.namespace },
      ...(notice ? { notice } : {}),
    };
  }

  /**
   * The notice a redirect carried, with what the page needs to show it: the project a move names, and the post
   * that undoes the change while it still holds (only on the conversation it changed).
   * @param {Record<string, string>} query @param {Viewer} viewer @param {any} [doc]
   */
  function noticeOf(query, viewer, doc) {
    if (!query.notice) return undefined;
    /** @type {Record<string, any>} */
    const notice = { code: query.notice };
    if (!doc) return notice;
    const from = query.from;
    if (query.notice === 'moved' && doc.projectId) {
      notice.project = projectName(doc.projectId, viewer);
      if (from && from !== doc.projectId) notice.undo = { intent: 'move', value: from };
    } else if (query.notice === 'removed' && doc.projectId === null && from && from !== 'none') {
      notice.project = projectName(from, viewer);
      notice.undo = { intent: 'move', value: from };
    } else if (query.notice === 'pinned' && doc.pinned) notice.undo = { intent: 'pin', value: 'false' };
    else if (query.notice === 'unpinned' && !doc.pinned) notice.undo = { intent: 'pin', value: 'true' };
    else if (query.notice === 'archived' && doc.archived) notice.undo = { intent: 'archive', value: 'false' };
    else if (query.notice === 'unarchived' && !doc.archived) notice.undo = { intent: 'archive', value: 'true' };
    if (notice.project === undefined) delete notice.project;
    return notice;
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer
   * @param {PageKind} kind @param {Record<string, any>} data
   * @param {{status?: number, title?: string, headers?: Record<string, string>}} [opts] headers: a response class's own (the review page's, GD12)
   */
  function render(req, res, url, viewer, kind, data, opts = {}) {
    const p = copy.pages[kind];
    const page = { path: url.pathname, key: `workbench-${kind}`, title: clip(opts.title ?? p.title, PAGE_TITLE_MAX), description: p.description, sitemap: false, noindex: true };
    return renderer.renderPage(req, res, url, page, { data, viewer: viewerContext(viewer) }, opts.status ?? 200, { ...privateHeaders(), ...(opts.headers ?? {}) });
  }

  /** @param {Res} res @param {string} path @param {string} notice @param {Record<string, string>} [more] */
  function done(res, path, notice, more = {}) {
    return http.redirect(res, 303, paths.withQuery(path, { notice, ...more }));
  }

  /** @param {URL} url */
  const queryOf = (url) => readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, url.searchParams);

  /** @param {WorkbenchRoute} route */
  const isViewsRoute = (route) => route.kind === 'views' || route.kind === 'view-editor' || route.kind === 'view-history';

  /** @param {Req} req @param {Res} res */
  const forbidden = (req, res) => respond.sendSimple(req, res, 403, protocol.forbidden.title, protocol.forbidden.text);

  // ------------------------------------------------------------------ pages

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer
   * @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number}} [state]
   */
  async function showHome(req, res, url, viewer, state = {}) {
    const docs = await docsOf(viewer);
    const principal = principalOf(viewer);
    return render(
      req,
      res,
      url,
      viewer,
      'home',
      {
        ...baseOf(viewer, docs, state.notice),
        run: runOf(viewer),
        composer: await composerOf(req, viewer, state.composer),
        services: await declarations.services(principal, principal ? bearer(req) : null),
      },
      { status: state.status }
    );
  }

  /**
   * A conversation's page data, its running turns refreshed first (W4), each running turn followed (6.5) and
   * each ready turn from a service given its scope (6.6). Null when there is no such conversation of this viewer.
   * @param {Req} req @param {Viewer} viewer @param {string} id
   * @param {{query?: Record<string, string>, notice?: Record<string, any>, composer?: ComposerState}} state
   */
  async function conversationData(req, viewer, id, state) {
    const principal = principalOf(viewer);
    const token = principal ? bearer(req) : null;
    // A running turn's steps take the declared names this person's reads found (6.5 rule 2); reading them runs nothing.
    const labels = declarations.labels(principal);
    const refreshed = principal ? await service.refresh(principal, id, token, sessionExpiry(req), { labels }) : null;
    if (!principal || !refreshed) return null;
    const { doc, live } = refreshed;
    /** @type {Map<string, Record<string, any>>} */
    const scopes = new Map();
    for (const turn of doc.turns) if (turn.service && turn.phase === 'ready') scopes.set(turn.turnId, await declarations.scope(turn.service, principal, token));
    // Each finished turn's answer as drawn: its published view, the generic view or Markdown (docs/outcome-views-plan.md 4.4).
    const [docs, outcomes] = await Promise.all([service.list(principal), service.answers(principal, doc.turns)]);
    // A composition's own conversation links back to it while the person still has it (docs/capability-composer-plan.md 6.8).
    const composition = doc.compositionId ? (await compositions.get(principal, doc.compositionId))?.doc : undefined;
    return {
      doc,
      data: {
        ...baseOf(viewer, docs, state.notice ?? noticeOf(state.query ?? {}, viewer, doc)),
        run: runOf(viewer),
        composer: await composerOf(req, viewer, state.composer),
        conversation: conversationOf(doc, live, scopes, declarations.labels(principal), outcomes, composition ? { id: composition.compositionId, title: composition.title } : undefined),
        pollSeconds: policy.pollSeconds,
        polling: pollingOf(doc),
        confirmDelete: state.query?.confirm === 'delete',
      },
    };
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id
   * @param {{query?: Record<string, string>, notice?: Record<string, any>, composer?: ComposerState, status?: number}} [state]
   */
  async function showConversation(req, res, url, viewer, id, state = {}) {
    const shown = await conversationData(req, viewer, id, state);
    if (!shown) return renderer.notFound(req, res, url);
    return render(req, res, url, viewer, 'conversation', shown.data, { status: state.status, title: shown.doc.title });
  }

  /**
   * The conversation with the review panel open (6.7): the delivered turn ?turn= names (the latest by default),
   * on the tab ?tab= names. Opening it runs nothing. 404 when the conversation has no finished turn.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id @param {Record<string, string>} query
   */
  async function showReview(req, res, url, viewer, id, query) {
    const shown = await conversationData(req, viewer, id, { query });
    if (!shown) return renderer.notFound(req, res, url);
    const finished = shown.doc.turns.filter((/** @type {any} */ t) => t.result);
    const turn = (query.turn ? finished.find((/** @type {any} */ t) => t.turnId === query.turn) : finished[finished.length - 1]) ?? null;
    if (!turn) return renderer.notFound(req, res, url);
    const principal = /** @type {string} */ (principalOf(viewer));
    const page = await review.page({ principalId: principal, runId: turn.runId, token: bearer(req), outcome: turn.outcome });
    const tab = /** @type {'page'|'basis'|'timing'} */ (query.tab ?? 'page');
    // The one page whose response class may frame this origin: its sandboxed frame shows the delivered document (GD12).
    return render(req, res, url, viewer, 'review', { ...shown.data, review: reviewOf(shown.doc, turn.turnId, tab, page) }, { title: shown.doc.title, headers: responseClasses.reviewPage() });
  }

  /**
   * The delivered page's bytes (GD3, GD12): served only verified (X3: their SHA-256 equals a digest the retained
   * outcome named), under the delivered-document response class, inline or, with ?download=1, as an attachment.
   * Anything else answers 404: the review panel says why. Until a page read is published (U8) nothing is verified,
   * so this answers 404 without calling the API.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id @param {Record<string, string>} query
   */
  async function sendReviewPage(req, res, url, viewer, id, query) {
    const principal = principalOf(viewer);
    const row = principal ? await service.get(principal, id) : null;
    const finished = row ? row.turns.filter((/** @type {any} */ t) => t.result) : [];
    const turn = (query.turn ? finished.find((/** @type {any} */ t) => t.turnId === query.turn) : finished[finished.length - 1]) ?? null;
    if (!principal || !turn) return renderer.notFound(req, res, url);
    const page = await review.page({ principalId: principal, runId: turn.runId, token: bearer(req), outcome: turn.outcome });
    if (page.state !== 'verified') return renderer.notFound(req, res, url);
    logger.info('workbench page served', { conversationId: id, turnId: turn.turnId, runId: turn.runId, disposition: query.download ? 'download' : 'inline' });
    return http.send(req, res, {
      status: 200,
      body: page.bytes,
      contentType: responseClasses.deliveredContentType,
      cacheControl: responseClasses.deliveredCacheControl,
      headers: responseClasses.deliveredDocument({ download: query.download === '1', filename: PAGE_FILE(turn.runId) }),
      compress: false,
    });
  }

  /**
   * A project's page: its conversations, and its program's board when it declares one (GD7, R1). The board's
   * composer starts a unit: the one the page names (?unit=, or the unit a refused post named) when the workbench can
   * start it, else the next one nobody has started; it is pre-filled with that unit's request unless it shows a
   * refused objective again. Viewing the board runs nothing and reads nothing from the API.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id
   * @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number, query?: Record<string, string>}} [state]
   */
  async function showProject(req, res, url, viewer, id, state = {}) {
    const project = projectFor(id, viewer);
    if (!project) return renderer.notFound(req, res, url);
    const docs = await docsOf(viewer);
    const program = project.program ? programs.find((p) => p.id === project.program) : undefined;
    const board = program ? boardOf(program, docs) : undefined;
    const named = state.query?.unit ?? state.composer?.unit;
    const key = program ? [named, board?.next].find((k) => k !== undefined && unitOf(program, k) !== null) : undefined;
    const unit = program && key ? unitOf(program, key) : null;
    /** @type {ComposerState} */
    const typed = { ...(state.composer ?? {}) };
    delete typed.unit;
    const composer = await composerOf(req, viewer, { ...typed, ...(unit && key ? { unit: key } : {}) });
    if (unit && !composer.objective) composer.request = unit.request;
    return render(
      req,
      res,
      url,
      viewer,
      'project',
      {
        ...baseOf(viewer, docs, state.notice),
        run: runOf(viewer),
        composer,
        project: { id: project.id, name: project.name, color: project.color, ...(project.description ? { description: project.description } : {}) },
        conversations: listOf(docs, (d) => d.projectId === project.id && !d.archived),
        ...(board ? { program: board } : {}),
      },
      { status: state.status, title: project.name }
    );
  }

  /**
   * The state an open conversation polls (contracts/workbench/state.schema.json), checked before it is sent.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id
   */
  async function sendState(req, res, url, viewer, id) {
    const principal = principalOf(viewer);
    const refreshed = principal ? await service.refresh(principal, id, bearer(req), sessionExpiry(req)) : null;
    if (!principal || !refreshed) return renderer.notFound(req, res, url);
    const answer = stateOf(refreshed.doc, refreshed.live, policy.pollSeconds);
    if (!validateState(answer)) {
      logger.error('workbench state answer violates its contract', { conversationId: id, problems: (validateState.errors ?? []).slice(0, 5).map((e) => `${e.instancePath || '(root)'} ${e.keyword}`) });
      throw new Error('workbench state answer violates contracts/workbench/state.schema.json');
    }
    http.sendJson(req, res, 200, answer);
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {WorkbenchRoute} route @param {Viewer} viewer */
  async function get(req, res, url, route, viewer) {
    const query = queryOf(url);
    switch (route.kind) {
      case 'home':
        return showHome(req, res, url, viewer, { notice: noticeOf(query, viewer), composer: query.service ? { service: query.service } : {} });
      case 'conversation':
        return showConversation(req, res, url, viewer, route.id, { query, composer: query.service ? { service: query.service } : {} });
      case 'state':
        return sendState(req, res, url, viewer, route.id);
      case 'review':
        return showReview(req, res, url, viewer, route.id, query);
      case 'review-page':
        return sendReviewPage(req, res, url, viewer, route.id, query);
      case 'project':
        return showProject(req, res, url, viewer, route.id, { notice: noticeOf(query, viewer), query, composer: query.service ? { service: query.service } : {} });
      case 'project-after': {
        const project = projectFor(route.id, viewer);
        const program = project?.program ? programs.find((p) => p.id === project.program) : undefined;
        if (!project || !program) return renderer.notFound(req, res, url);
        return render(req, res, url, viewer, 'project-after', {
          ...baseOf(viewer, await docsOf(viewer), noticeOf(query, viewer)),
          project: { id: project.id, name: project.name, color: project.color, ...(project.description ? { description: project.description } : {}) },
          after: afterOf(program),
        });
      }
      case 'projects':
      case 'capabilities':
        return render(req, res, url, viewer, route.kind, baseOf(viewer, await docsOf(viewer), noticeOf(query, viewer)));
      case 'network': {
        const docs = await docsOf(viewer);
        const principal = principalOf(viewer);
        return render(req, res, url, viewer, 'network', {
          ...baseOf(viewer, docs, noticeOf(query, viewer)),
          tabs: tabsOf(viewer, 'overview'),
          entry: { capability: policy.ov3.capability, namespace: policy.ov3.namespace, inputContract: policy.ov3.inputContract },
          catalog: await service.catalog(principal, principal ? bearer(req) : null),
          recent: listOf(docs, (d) => !d.archived && d.turns.some((/** @type {any} */ t) => t.runId), 10),
        });
      }
      case 'network-providers':
        return showProviders(req, res, url, viewer, { notice: noticeOf(query, viewer) });
      case 'network-service-levels': {
        if (!viewer.roles.includes('operations')) return forbidden(req, res);
        return render(req, res, url, viewer, 'network-service-levels', {
          ...baseOf(viewer, await docsOf(viewer), noticeOf(query, viewer)),
          tabs: tabsOf(viewer, 'service-levels'),
          serviceLevels: serviceLevelsOf(),
        });
      }
      case 'archived': {
        const docs = await docsOf(viewer);
        return render(req, res, url, viewer, 'archived', { ...baseOf(viewer, docs, noticeOf(query, viewer)), conversations: listOf(docs, (d) => d.archived) });
      }
      default:
        return renderer.notFound(req, res, url);
    }
  }

  /**
   * The Providers tab (6.9): every declared provider from its latest stored inspection. Viewing it reads nothing
   * from the API (GD10).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {{notice?: Record<string, any>}} state
   */
  async function showProviders(req, res, url, viewer, state) {
    return render(req, res, url, viewer, 'network-providers', {
      ...baseOf(viewer, await docsOf(viewer), state.notice),
      tabs: tabsOf(viewer, 'providers'),
      providers: providersOf({ providers, inspections: await declarations.inspections(), viewerPrincipal: principalOf(viewer), run: runOf(viewer) }),
    });
  }

  // ------------------------------------------------------------------ POST pipeline

  /**
   * Why the composer can't take a post its contract refused only for what was typed: a blank or too long
   * objective, or a service input outside that service's rule. Anything else (a control character in an
   * objective, a missing field, an unknown service) is a bad request.
   * @param {Intent} intent @param {Record<string, string>} input @param {Array<{instancePath: string}> | null | undefined} errors
   * @returns {ComposerError | undefined}
   */
  function composerErrorOf(intent, input, errors) {
    if (!errors?.length) return undefined;
    // The service's own rule is a branch of the generated dispatch: its `if` reports the branch failed, at the root.
    if (intent === 'service') return typeof input.input === 'string' && errors.every((e) => e.instancePath === '/input' || /** @type {any} */ (e).keyword === 'if') ? 'input' : undefined;
    // An instruction to OV3 about a composition is refused like an objective: blank, or longer than its contract allows.
    // A control character in it is a bad request, like anything else its contract refuses.
    if (intent === 'compose-ask') {
      const typed = (/** @type {any} */ e) => e.instancePath === '/instruction' && ['minLength', 'maxLength', 'not'].includes(e.keyword);
      if (typeof input.instruction !== 'string' || !errors.every(typed)) return undefined;
      const instruction = normalizeObjective(input.instruction);
      return !instruction ? 'empty' : 'too-long';
    }
    if (intent !== 'objective' || typeof input.objective !== 'string' || !errors.every((e) => e.instancePath === '/objective')) return undefined;
    const objective = normalizeObjective(input.objective);
    if (!objective) return 'empty';
    if (lengthOf(objective) > policy.limits.objectiveMaxChars) return 'too-long';
    return undefined;
  }

  /**
   * The checks every workbench POST passes before the service sees it. Sends the refusal itself and returns null;
   * otherwise the post as its input contract accepted it (or the composer's reason it can't).
   * @param {Req} req @param {Res} res @param {Viewer} viewer @param {Intent[]} allowed @param {number} maxBytes
   * @returns {Promise<Post | null>}
   */
  async function readPost(req, res, viewer, allowed, maxBytes) {
    const path = (req.url ?? '').split('?')[0];
    const source = firstHeader(req.headers.origin) || firstHeader(req.headers.referer);
    if (!source || !isSameOrigin(req, config.siteUrl)) {
      req.resume();
      logger.warn('workbench post rejected: not same-origin', { path });
      forbidden(req, res);
      return null;
    }
    const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/x-www-form-urlencoded') {
      req.resume();
      respond.sendSimple(req, res, 415, protocol.unsupportedEncoding.title, protocol.unsupportedEncoding.text);
      return null;
    }
    const body = await readBody(req, maxBytes);
    /** @type {Map<string, string>} */
    const fields = new Map();
    for (const [name, value] of new URLSearchParams(body.toString('utf8'))) if (!fields.has(name)) fields.set(name, value);

    const token = tokens.verify(fields.get('_token') ?? '', formId(viewer));
    if (!token.ok && token.reason !== 'expired') {
      logger.warn('workbench post rejected: form token', { path, reason: token.reason });
      forbidden(req, res);
      return null;
    }
    const intent = /** @type {Intent} */ (fields.get('intent') ?? '');
    const input = Object.fromEntries(fields);
    const validate = allowed.includes(intent) ? /** @type {any} */ (inputValidators)[intent] : null;
    if (validate && validate(input)) return { intent, input, expired: !token.ok };
    const composerError = validate ? composerErrorOf(intent, input, validate.errors) : undefined;
    if (composerError) return { intent, input, expired: !token.ok, composerError };
    logger.warn('workbench post rejected: violates its input contract', {
      path,
      contract: validate ? intent : 'intent',
      problems: (validate?.errors ?? []).slice(0, 5).map((/** @type {any} */ e) => `${e.instancePath || '(root)'} ${e.keyword}`),
    });
    respond.sendSimple(req, res, 400, protocol.badRequest.title, protocol.badRequest.text);
    return null;
  }

  // ------------------------------------------------------------------ posts

  /**
   * An objective, or a declared service with its input, on the home or a project page: a new conversation,
   * proposed for approval (nothing runs, W1). From a program board it records the unit.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {WorkbenchRoute} route @param {Post} post
   */
  async function postStart(req, res, url, viewer, route, post) {
    const inProject = route.kind === 'project' ? route.id : null;
    const back = inProject ? paths.project(inProject) : paths.home();
    /** @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number}} state */
    const show = (state) => (inProject ? showProject(req, res, url, viewer, inProject, state) : showHome(req, res, url, viewer, state));
    const typed = post.intent === 'service' ? { service: post.input.service, input: post.input.input, ...(post.input.unit ? { unit: post.input.unit } : {}) } : { objective: shownAgain(post.input.objective), ...(post.input.unit ? { unit: post.input.unit } : {}) };
    if (post.expired) return show({ notice: { code: 'expired' }, composer: typed, status: 422 });
    if (!runs) return done(res, back, 'disabled');
    const principal = principalOf(viewer);
    if (!principal) return done(res, back, 'needs-identity');
    if (post.composerError) return show({ composer: { ...typed, error: post.composerError }, status: 422 });
    const projectId = post.input.project ?? inProject;
    if (projectId && !projectFor(projectId, viewer)) return renderer.notFound(req, res, url);
    const project = projectId ? projectFor(projectId, viewer) : null;
    const program = project?.program ? programs.find((p) => p.id === project.program) : undefined;
    const unit = program && post.input.unit ? unitOf(program, post.input.unit) : null;
    const unitRef = unit && program ? { programId: program.id, demonstration: unit.demonstration, unit: unit.unit } : undefined;
    let objective = post.input.objective;
    /** @type {Record<string, any> | undefined} */
    let serviceRef;
    if (post.intent === 'service') {
      // A service whose capability this person's catalog does not list cannot be started (X8).
      const composed = (await declarations.startable(post.input.service, principal, bearer(req))) ? declarations.compose(post.input.service, post.input.input, principal) : null;
      if (!composed) return show({ composer: { ...typed, error: 'not-declared' }, status: 422 });
      objective = composed.objective;
      serviceRef = composed.service;
    }
    const started = await service.start(principal, { objective, projectId, ...(serviceRef ? { service: serviceRef } : {}), ...(unitRef ? { unit: unitRef } : {}) });
    if (started.disposition === 'created') return done(res, paths.conversation(started.conversationId), 'created');
    return show({ composer: { ...typed, error: started.disposition }, status: 422 });
  }

  /**
   * Where an approval, a cancel and a restore answer (docs/capability-composer-plan.md 4.5, 6.8: the OV3 panel's posts
   * return to the composition): the composition whose own conversation this is, while the person still has it;
   * otherwise the conversation. Read from the stored conversation, never the request.
   * @param {string} principal @param {string} id
   */
  async function answeredTo(principal, id) {
    const compositionId = (await service.get(principal, id))?.compositionId;
    return compositionId && (await compositions.get(principal, compositionId)) ? paths.composition(compositionId) : paths.conversation(id);
  }

  /**
   * Every post on a conversation.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id @param {Post} post
   */
  async function postConversation(req, res, url, viewer, id, post) {
    const principal = principalOf(viewer);
    if (!principal) return renderer.notFound(req, res, url);
    const at = paths.conversation(id);
    const { intent, input } = post;
    /** @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number}} state */
    const show = (state) => showConversation(req, res, url, viewer, id, state);
    /** @param {string} verdict */
    const answer = (verdict) => (verdict === 'not-found' ? renderer.notFound(req, res, url) : done(res, at, verdict));

    if (post.expired) {
      if (intent === 'objective') return show({ notice: { code: 'expired' }, composer: { objective: shownAgain(input.objective) }, status: 422 });
      if (intent === 'service') return show({ notice: { code: 'expired' }, composer: { service: input.service, input: input.input }, status: 422 });
      return done(res, at, 'expired');
    }
    switch (intent) {
      case 'objective':
      case 'service': {
        const typed = intent === 'service' ? { service: input.service, input: input.input } : { objective: shownAgain(input.objective) };
        if (post.composerError) return show({ composer: { ...typed, error: post.composerError }, status: 422 });
        let objective = input.objective;
        /** @type {Record<string, any> | undefined} */
        let serviceRef;
        if (intent === 'service') {
          const composed = (await declarations.startable(input.service, principal, bearer(req))) ? declarations.compose(input.service, input.input, principal) : null;
          if (!composed) return show({ composer: { ...typed, error: 'not-declared' }, status: 422 });
          objective = composed.objective;
          serviceRef = composed.service;
        }
        const verdict = await service.followUp(principal, id, objective, serviceRef);
        if (verdict === 'not-found') return renderer.notFound(req, res, url);
        if (verdict === 'added') return done(res, at, 'added');
        if (verdict === 'conflict') return show({ notice: { code: 'conflict' }, composer: typed, status: 409 });
        return show({ composer: { ...typed, error: verdict }, status: verdict === 'busy' ? 409 : 422 });
      }
      case 'approve': {
        // An approval returns to the composition when the conversation is one's own (docs/capability-composer-plan.md
        // 4.5, CD8): the target comes from the stored conversation, never from the request.
        const verdict = await service.approve(principal, id, input.turn, bearer(req), 'objective');
        if (verdict === 'not-found') return renderer.notFound(req, res, url);
        return done(res, await answeredTo(principal, id), verdict);
      }
      case 'action':
        return answer(await service.approve(principal, id, input.turn, bearer(req), 'action'));
      case 'cancel':
      case 'restore': {
        // Cancel and restore return to the composition as approval does (6.8): the OV3 panel posts them there.
        const verdict = intent === 'cancel' ? await service.cancel(principal, id, input.turn) : await service.restore(principal, id, input.turn);
        if (verdict === 'not-found') return renderer.notFound(req, res, url);
        return done(res, await answeredTo(principal, id), verdict);
      }
      case 'rename':
        return answer(await service.rename(principal, id, input.title));
      case 'move': {
        // A project this viewer can't see is refused like an undeclared one (GD15).
        if (input.project !== 'none' && !projectFor(input.project, viewer)) {
          respond.sendSimple(req, res, 400, protocol.badRequest.title, protocol.badRequest.text);
          return;
        }
        const moved = await service.move(principal, id, input.project === 'none' ? null : input.project);
        if (moved.disposition === 'not-found') return renderer.notFound(req, res, url);
        if (moved.disposition === 'conflict') return done(res, at, 'conflict');
        if (moved.disposition === 'unchanged') return http.redirect(res, 303, at);
        return done(res, at, moved.disposition, { from: moved.from ?? 'none' });
      }
      case 'pin':
        return answer(await service.pin(principal, id, input.pinned === 'true'));
      case 'archive':
        return answer(await service.archive(principal, id, input.archived === 'true'));
      case 'delete': {
        const verdict = await service.remove(principal, id);
        return verdict === 'deleted' ? done(res, paths.home(), 'deleted') : renderer.notFound(req, res, url);
      }
      default:
        return renderer.notFound(req, res, url);
    }
  }

  /**
   * "Read from the registry" on the Providers tab (GD10): one inspection read with the viewer's own bearer,
   * stored with who read it. A read: it admits nothing (X2).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {Post} post
   */
  async function postInspect(req, res, url, viewer, post) {
    const at = paths.networkProviders();
    if (post.expired) return done(res, at, 'expired');
    const principal = principalOf(viewer);
    if (!runs) return done(res, at, 'disabled');
    if (viewer.kind !== 'identity' || !principal) return done(res, at, 'needs-identity');
    const token = bearer(req);
    if (!token) return done(res, at, 'needs-identity');
    const verdict = await declarations.capture(post.input.provider, { principalId: principal, name: viewer.name }, token);
    if (verdict === 'not-found') return renderer.notFound(req, res, url);
    return done(res, at, verdict);
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {WorkbenchRoute} route @param {Viewer} viewer */
  async function post(req, res, url, route, viewer) {
    const posted = await readPost(req, res, viewer, INTENTS[route.kind] ?? [], policy.formBodyBytes);
    if (!posted) return;
    if (route.kind === 'conversation') return postConversation(req, res, url, viewer, route.id, posted);
    if (route.kind === 'network-providers') return postInspect(req, res, url, viewer, posted);
    if (route.kind === 'project' && !projectFor(route.id, viewer)) return renderer.notFound(req, res, url);
    return postStart(req, res, url, viewer, route, posted);
  }

  /** Methods each route answers. @param {WorkbenchRoute | null} route */
  const methodsFor = (route) => (route && (INTENTS[route.kind] || /** @type {Record<string, readonly string[]>} */ (COMPOSE_INTENTS)[route.kind]) ? ['GET', 'HEAD', 'POST'] : ['GET', 'HEAD']);

  return {
    /**
     * A person's identity session ended on this site (sign-out, a failed recheck, expiry): every follower holding
     * their bearer stops now (X11). The composition root subscribes this to the session module.
     * @param {string} principalId
     */
    sessionEnded(principalId) {
      service.sessionEnded(principalId);
    },

    /** @param {Req} req @param {Res} res @param {URL} url */
    async admin(req, res, url) {
      if (!gate.enabled()) return renderer.notFound(req, res, url);
      const route = paths.parse(url.pathname);
      if (!respond.allow(req, res, methodsFor(route))) return;
      const viewRoute = route && isViewsRoute(route) ? route : null;
      const viewer = await gate.authenticate(req, res, viewRoute ? 'views' : 'workbench');
      if (!viewer) return;
      if (!route) {
        if (req.method === 'POST') req.resume();
        return renderer.notFound(req, res, url);
      }
      if (viewRoute) {
        const posted = req.method === 'POST'
          ? await readPost(req, res, viewer, INTENTS[viewRoute.kind] ?? [], policy.outcomes.formBodyBytes)
          : undefined;
        if (posted === null) return;
        const query = queryOf(url);
        const docs = await docsOf(viewer);
        return viewAdmin({ req, res, url, viewer, route: viewRoute, query, post: posted, docs, base: baseOf(viewer, docs, noticeOf(query, viewer)) });
      }
      if (isComposeRoute(route)) {
        const allowed = /** @type {Intent[]} */ ([...(/** @type {Record<string, readonly string[]>} */ (COMPOSE_INTENTS)[route.kind] ?? [])]);
        const posted = req.method === 'POST' ? await readPost(req, res, viewer, allowed, policy.formBodyBytes) : undefined;
        if (posted === null) return;
        const query = queryOf(url);
        const docs = await docsOf(viewer);
        const principal = principalOf(viewer);
        return composeAdmin({ req, res, url, viewer, route, query, post: posted, base: baseOf(viewer, docs, noticeOf(query, viewer)), run: runOf(viewer), principal, token: principal ? bearer(req) : null });
      }
      return req.method === 'POST' ? post(req, res, url, route, viewer) : get(req, res, url, route, viewer);
    },
  };
}

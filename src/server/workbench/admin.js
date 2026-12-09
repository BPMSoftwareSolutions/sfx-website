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
 * Roles (docs/gcp-integration-plan.md GD6, GD15; docs/incident-operations-plan.md RI11): every route's role is read from
 * policy/workbench surfaces: the gate admits the workbench surface's role, and a route of another surface (the network's
 * tabs, the views) also needs that surface's role, else 403. No role is a literal here. A project that declares roles is
 * listed, reachable and a move's target only for a viewer holding one of them, and answers anyone else as an undeclared
 * project does (404).
 *
 * The incident operations (docs/incident-operations-plan.md 7.1, 7.2, 7.8): the network's Service levels, Incidents,
 * Rehearsals and Runs tabs, one signal, one incident (its sections, its state answer and its propose post), one rehearsal
 * and one run (its tabs and its continue post), each answered here and drawn from its track's module (X2): the
 * business surfaces, ./conditions.js and ./rehearsals.js (health) and ./incidents.js (incident), render the kept outcomes
 * of approved estate query runs (./captures.js: the store only, never the API; the boundary correction of 2026-11-14);
 * ./runs.js (runs) is handed the run reads only; ./advisories.js (person) reads nothing, the advisory being the record the
 * person's own run carries. The propose and continue posts go through the same pipeline and only propose a turn; the
 * approve post stays the only post that admits (W1).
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
import { INCIDENT_SECTIONS, RUN_TABS, SERVICE_LEVELS_TABS, workbenchPaths } from '../../lib/workbench-paths.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { validators as inputValidators } from '../../generated/workbench-input.js';
import { validate as validateState } from '../../generated/validators/workbench-state.js';
import { viewerKey } from '../viewer.js';
import { createWorkbenchService, lengthOf, normalizeObjective } from './service.js';
import { createDeclarations } from './declarations.js';
import { createReview } from './review.js';
import { createActions, evaluationOf } from './actions.js';
import { conversationOf, listOf, navOf, pollingOf, reviewOf, stateOf } from './view.js';
import { afterOf, boardOf, ownDecision, payloadFor, unitOf } from './programs.js';
import { providersOf } from './machinery.js';
import { answerBounds, outcomesOf } from './outcomes.js';
import { createRetainedOutcomes } from './retained-outcomes.js';
import { createOutcomeViews } from './views.js';
import { createOutcomeViewsAdmin } from './views-admin.js';
import { createCompositions } from './compositions.js';
import { COMPOSE_INTENTS, createComposeAdmin, isComposeRoute } from './compose-admin.js';
import { createAuthoring } from './authoring.js';
import { createInvocations } from './invocations.js';
import { AUTHOR_INTENTS, AUTHOR_TYPED, createAuthorAdmin, isAuthorRoute } from './authoring-admin.js';
import { DECLARE_INTENTS, DECLARE_TYPED, createDeclareAdmin, isDeclareRoute } from './declare-admin.js';
import { createLibraryAdmin, isLibraryRoute } from './library-admin.js';
import { createDesignFiles, createDesignsAdmin, isDesignsRoute } from './designs-admin.js';
import { createLearningAdmin, isLearningRoute } from './learning-admin.js';
import { createSceneBuilder } from './scene-builder.js';
import { reportOf, reportHtml, reportMarkdown } from '../../lib/workspace/report.js';
import { validate as workspaceQuery } from '../../generated/validators/query-workbench-workspace.js';
import { validate as workspaceView } from '../../generated/validators/workbench-workspace-view.js';
import { sceneAdmissionsSince } from './scene-compositions.js';
import { coachAdmissionsSince, createWorkspaceCoach } from './workspace-coach.js';
import { validate as coachAnswer } from '../../generated/validators/workspace-coach-answer.js';
import { validate as coachExplanation } from '../../generated/validators/workspace-coach-explanation.js';
import { coachSchemas } from '../../generated/workspace-coach-schemas.js';
import { createSceneArtifacts } from './scene-artifacts.js';
import { validate as validateIncidentState } from '../../generated/validators/workbench-incident-state.js';
import { createConditions } from './conditions.js';
import { createRehearsals } from './rehearsals.js';
import { createIncidents } from './incidents.js';
import { createRunsInspected } from './runs.js';
import { createAdvisories } from './advisories.js';
import { createCaptures } from './captures.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {import('../../lib/workbench-paths.js').WorkbenchRoute} WorkbenchRoute */
/** @typedef {import('../../content/workbench.js').WorkbenchProject} WorkbenchProject */
/** @typedef {'objective'|'service'|'approve'|'action'|'cancel'|'restore'|'rename'|'move'|'pin'|'archive'|'delete'|'inspect'|'view-save'|'view-publish'|'view-restore'|'view-archive'|'compose-new'|'compose-rename'|'compose-duplicate'|'compose-delete'|'compose-place'|'compose-move'|'compose-arrange'|'compose-expand'|'compose-bind'|'compose-unbind'|'compose-remove'|'compose-repin'|'compose-undo'|'compose-redo'|'compose-restore'|'compose-ask'|'compose-promote'|'compose-derive'|'propose'|'continue'|'retrieve'|'author-new'|'author-import'|'author-rename'|'author-delete'|'author-feature'|'author-contracts'|'author-mechanic'|'author-case'|'author-case-remove'|'author-restore'|'author-copy'|'author-check'|'author-forms'|'declare'|'program-decision'|'learning-scene'|'coach-ask'|'coach-run'|'coach-new'} Intent */
/** @typedef {'empty'|'too-long'|'limit-conversations'|'limit-turns'|'busy'|'input'|'not-declared'} ComposerError */
/** @typedef {{objective?: string, error?: ComposerError, service?: string, input?: string, unit?: string}} ComposerState */
/**
 * @typedef {{intent: Intent, input: Record<string, string>, expired: boolean, composerError?: ComposerError, fieldErrors?: string[]}} Post
 *   fieldErrors: a capability draft's post refused only for what was typed (./authoring-admin.js shows its form again).
 */
/**
 * The SideFX API functions the workbench's engine needs (src/app.js builds them over src/sfx-api/; G1).
 * @typedef {{
 *   openStream: import('./observe.js').OpenStream | null,
 *   declarations: import('./declarations.js').DeclarationReads | null,
 *   review: import('./review.js').ReviewReads | null,
 *   admitAction: import('./actions.js').AdmitAction | null,
 *   payloadOf?: import('./actions.js').PayloadOf | null,
 *   runReads?: import('./runs.js').RunReads | null,
 * }} WorkbenchApi
 *   runReads: the four published run reads for the person's own run pages (7.8). Read functions only (X2); each null
 *   while SideFX sign-in is off. No business read is a Host operation (architecture/sfx-api-boundary): the incident
 *   operations' surfaces render kept query outcomes (./captures.js).
 */
/**
 * What an incident operations module is handed for one request (docs/incident-operations-plan.md 7.1): the viewer, their
 * principal and their own bearer (null without a SideFX session; never logged or shown, H5), whether SideFX sign-in is
 * on, and the request's query as query/workbench v6 read it.
 * @typedef {{viewer: Viewer, principalId: string | null, token: string | null, enabled: boolean, query: Record<string, string>}} OpsRequest
 */
/**
 * The review's two response classes (src/lib/security.js createResponseClasses; policy/http v2, GD12).
 * @typedef {import('../../lib/security.js').ResponseClasses} ResponseClasses
 */
/** A file name a download may carry: the run's id. */
const PAGE_FILE = (/** @type {string} */ runId) => `review-${runId}.html`;
/** @typedef {'home'|'conversation'|'review'|'project'|'project-after'|'projects'|'capabilities'|'network'|'network-providers'|'network-service-levels'|'archived'|'views'|'view-editor'|'view-history'|'compose-list'|'compose'|'compose-simulate'|'compose-review'|'compose-assembly'|'network-incidents'|'network-incident'|'network-signal'|'network-rehearsals'|'network-rehearsal'|'network-runs'|'network-run'|'author-list'|'author'|'declare'|'learning-scene-builder'|'learning-workspace'|'library-logos'|'designs'|'design'|import('./learning-admin.js').LearningKind} PageKind */

/** The id of the coach's section on the learning workspace page: where the coach's posts and links land. */
const COACH_ANCHOR = 'coach';

/** The intents each route accepts (docs/workbench-plan.md section 5; docs/gcp-integration-plan.md 6.3; docs/outcome-views-plan.md 4.7). @type {Partial<Record<WorkbenchRoute['kind'], Intent[]>>} */
const INTENTS = {
  home: ['objective', 'service'],
  // Track PA (audit F02): a program's board asks the estate for its decision (a proposed turn; it admits nothing, W1).
  project: ['objective', 'service', 'program-decision'],
  'learning-scene-builder': ['learning-scene', 'approve'],
  // A workspace's coach (policy/workspace-coach): a question, running the proposal, ending the conversation.
  'learning-workspace': ['coach-ask', 'coach-run', 'coach-new'],
  // The review's Page tab posts retrieve to its conversation (U8): it proposes one retrieval turn and admits nothing.
  conversation: ['objective', 'service', 'approve', 'action', 'cancel', 'restore', 'rename', 'move', 'pin', 'archive', 'delete', 'retrieve'],
  'network-providers': ['inspect'],
  'view-editor': ['view-save', 'view-publish', 'view-restore', 'view-archive'],
  // docs/incident-operations-plan.md 7.2, 7.8: proposing an act (RI2) and continuing a kept continuation (RN3).
  'network-incident': ['propose'],
  'network-run': ['continue'],
};

/**
 * The surface (policy/workbench surfaces) each route belongs to; every other route is the workbench surface's (RI11).
 * @type {Partial<Record<WorkbenchRoute['kind'], import('../../policy/workbench.js').Surface>>}
 */
const SURFACE = {
  network: 'overview',
  'network-providers': 'providers',
  'network-service-levels': 'service-levels',
  'network-signal': 'service-levels',
  'network-incidents': 'incidents',
  'network-incident': 'incidents',
  'network-incident-state': 'incidents',
  'network-rehearsals': 'rehearsals',
  'network-rehearsal': 'rehearsals',
  'network-runs': 'runs',
  'network-run': 'runs',
  views: 'views',
  'view-editor': 'views',
  'view-history': 'views',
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
 *   estateDatabase: import('./estate-database.js').EstateDatabase,
 *   estateAuthoring: ReturnType<typeof import('./estate-authoring.js').createEstateAuthoring>,
 *   api: WorkbenchApi,
 *   apiState: () => 'ok'|'unavailable'|'unknown'|'disabled',
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   copy: any,
 *   composeCopy: any,
 *   estateScene: {kinds: Record<string, any>, settings: any, pageCatalog: (kindIds: string[]) => any},
 *   authorCopy: any,
 *   declareCopy: {page: {title: string, description: string}},
 *   libraryCopy: {page: {title: string, description: string}, sets: Record<string, string>},
 *   marks: ReturnType<typeof import('../cms/marks.js').createMarks>,
 *   marksPageSize: number,
 *   designsCopy: {page: {title: string, description: string}, design: {own: string}},
 *   designStore: import('./designs-store.js').DesignStore,
 *   designRoots: string[],
 *   learningCopy: any,
 *   learningCatalog: any,
 *   learningSources: Readonly<Record<string, string>>,
 *   learningSourcePolicy: {maxBytes: number, languages: Record<string, {grammar?: {ignoreCase?: boolean}}>},
 *   learningSourceLanguage: (path: string) => {classify: (text: string) => import('../../lib/source-syntax.js').SyntaxToken[][]},
 *   learningHints: import('../../lib/code-hints.js').Glossary,
 *   learningReferences: {checked: string, references: ReadonlyMap<string, any>},
 *   learningCaseStudy: any,
 *   learningLabs: readonly any[],
 *   learningModules: readonly any[],
 *   learningDiagrams: ReadonlyMap<string, unknown>,
 *   learningWorkspacePlacements: ReadonlyMap<string, any>,
 *   workspaceLayer: import('../../lib/workspace/bindings.js').Layer,
 *   workspaceCoaches: Readonly<Record<string, any>>,
 *   workspaceCoachPolicy: any,
 *   learningFenceLanguage: (fence: string) => {classify: (text: string) => import('../../lib/source-syntax.js').SyntaxToken[][]},
 *   projects: readonly WorkbenchProject[],
 *   services: readonly import('../../content/workbench.js').WorkbenchService[],
 *   providers: readonly import('../../content/workbench.js').WorkbenchProvider[],
 *   programs: readonly import('../../content/workbench.js').WorkbenchProgram[],
 *   programWords?: {conversationTitle: string},
 *   renderer: import('../render.js').Renderer,
 *   http: import('../../lib/http.js').Http,
 *   respond: import('../respond.js').Responder,
 *   logger: import('../../lib/logger.js').Logger,
 *   tokens: ReturnType<typeof import('../../lib/form-token.js').createFormTokens>,
 *   endpoints: {adminWorkbench: string, designs: string},
 *   protocol: {badRequest: {title: string, text: string}, forbidden: {title: string, text: string}, unsupportedEncoding: {title: string, text: string}},
 *   now: () => number,
 *   signOutForm: (viewer: import('../viewer.js').Viewer) => {action: string, token: string} | undefined,
 *   bearer: (req: Req) => string | null,
 *   sessionExpiry: (req: Req) => number | null,
 *   responseClasses: ResponseClasses,
 * }} deps
 *   runs: OV3 runs through the SideFX API (null while SideFX sign-in is off). estate: the circuit catalog the
 *   network page counts (null likewise). estateDatabase: authoring a capability in the estate's own database,
 *   without the estate (./estate-database.js); not configured while ESTATE_DATABASE_SERVER is unset. api: the SideFX API functions the journey's engine is handed by the
 *   composition root (docs/gcp-integration-plan.md 6.2): reads only, except the one admission of an approved
 *   action; each null while SideFX sign-in is off. apiState: the API's last known state for the header pill (the client's last call, or
 *   disabled). bearer: the viewer's own API bearer, from their sealed session after the gate admitted the
 *   request; null without a SideFX session. sessionExpiry: when that session ends (a follower never outlives it,
 *   X11). Neither ever reaches a view, a URL or a log (H5, W3). responseClasses: the review page's and the
 *   delivered document's headers (GD12).
 */
export function createWorkbenchAdmin(deps) {
  const { config, gate, store, runs, estate, api, apiState, policy, copy, composeCopy, authorCopy, projects, services, providers, programs, programWords, renderer, http, respond, logger, tokens, endpoints, protocol, now, signOutForm, bearer, sessionExpiry, responseClasses } = deps;
  const paths = workbenchPaths(endpoints.adminWorkbench);
  // The journey's engine (docs/gcp-integration-plan.md 6.2): each part is handed read functions only (X2); the
  // one admission of an approved action goes to actions alone.
  const declarations = createDeclarations({ store, reads: api.declarations, policy, services, providers, logger, now });
  const invocations = createInvocations({ reads: api.declarations, policy, now });
  const actions = createActions({ admitAction: api.admitAction, payloadOf: api.payloadOf ?? null, policy, logger });
  // The review reads a retrieval's run output only (U8); which action retrieves, and its payload, are the actions engine's.
  const review = createReview({ reads: api.review, actions, policy, logger, now });
  // Outcome views (docs/outcome-views-plan.md): the views lifecycle and its editor, under role `views`. A finished
  // turn's answer is drawn through it, on a conversation's page and in a composition's OV3 panel alike.
  const lifecycle = createOutcomeViews({ store, policy: policy.outcomes, now, logger });
  // C09: the final capabilities' structured outcomes the turns keep whole, apart from the conversations (./retained-outcomes.js).
  const retained = createRetainedOutcomes({ store });
  /** @type {import('./service.js').AnswersOf} */
  const answersOf = (turns, principalId) => outcomesOf(turns, principalId, policy, lifecycle.published, retained.read);
  // The incident operations' modules (docs/incident-operations-plan.md 7.1). The business surfaces render the kept
  // outcomes of approved estate query runs (RD7: the store only, X2); the person's advisory is the record their own run
  // carries, through the service's seam (RD8: nothing is read for it).
  const captures = createCaptures({ store, policy, logger, now });
  const advisories = createAdvisories({ policy, logger, now });
  // H2 (the person track): a finished action turn keeps its result where its declared action says (policy actions keeps):
  // an evaluation in the health track's kept evaluations, or the outcome of a declared query in the kept query outcomes
  // (v7), each as the person's own run (conditions is built below; called later).
  /** @type {import('./service.js').ResultsSeam} */
  const results = {
    keep: async (as, viewer, answer) => {
      if (as !== 'evaluation') return captures.keep(opsRequest(viewer, null, {}), /** @type {import('../../policy/workbench.js').QuerySurface} */ (as), answer);
      const evaluation = evaluationOf(answer);
      return evaluation ? conditions.keepEvaluation(opsRequest(viewer, null, {}), evaluation) : 'not-an-evaluation';
    },
  };
  // The Capability Composer (docs/capability-composer-plan.md): the person's compositions, handed reads only (CC1).
  const compositions = createCompositions({ store, declarations, policy: policy.compose, logger, now });
  // A promotion prepared from a composition is admitted only while its candidate is the one the request carries.
  const service = createWorkbenchService({ store, runs, estate, openStream: api.openStream, review, actions, invocations, meaningOf: declarations.meaning, answersOf, advisories, results, retained, policy, logger, now, approvalGuard: (principalId, conversationId, turnId) => compositions.approvalCurrent(principalId, conversationId, turnId),
    // The Scene Builder's admissions count into the same hourly bound as the person's turns (W7).
    // The workspace coach's calls count into it too.
    otherAdmissions: async (principalId, since) => await sceneAdmissionsSince(store, principalId, since) + await coachAdmissionsSince(store, principalId, since) });
  // The health track (shared edit): the kept evaluations' store, and the published outcome views its records are drawn
  // through (RD5); both modules still hold read functions only (X2).
  const conditions = createConditions({ captures, store, published: lifecycle.published, policy, logger, now });
  const rehearsals = createRehearsals({ captures, published: lifecycle.published, policy, logger, now });
  const proposeTurn = service.proposeTurn.bind(service);
  // Shared edit (incident track): an incident's records are drawn through their published outcome views (RI12, W10).
  // Shared edit (incident track, fix pass): 6.7, the viewer's own conversations from an incident and the review's Timing
  // for their own request; the palette's latest rehearsal from their own last rehearsals read.
  const incidents = createIncidents({ captures, proposeTurn, policy, logger, now, published: lifecycle.published, conversations: (principalId) => service.list(principalId), latestRehearsal: rehearsals.latestOf });
  // The runs track (shared edit): a run's outcome is drawn through the view published for its contract (W10).
  const runsInspected = createRunsInspected({ reads: api.runReads ?? null, store, conversations: (principalId) => service.list(principalId), proposeTurn, published: lifecycle.published, policy, logger, now });
  // Shared edit (views track, V8 as docs/incident-operations-plan.md 4.5 restates it; RI11): a kept incident's records are
  // preview samples only for an editor who also holds the incidents surface's role.
  const viewAdmin = createOutcomeViewsAdmin({ paths, lifecycle, policy: policy.outcomes, answerBounds: answerBounds(policy), retained, renderer, render, done, keptRecords: async (viewer) => (holds(viewer, 'incidents') ? incidents.keptRecords(opsRequest(viewer, null, {})) : []) });
  const privateHeaders = () => ({ 'Cache-Control': http.cacheControl.private });
  // Capability drafts (docs/capability-authoring-port-assessment.md): the person's authoring documents, handed the
  // service's proposeTurn (a check is a proposed turn, admitted only by the person's approval: W1) and read functions:
  // the run's output, and the established scenario read an execution-pinned contract's snapshot is taken with
  // (docs/authoring-conformance-plan.md 6.4).
  const authoring = createAuthoring({
    store,
    policy,
    invocations,
    declarations,
    proposeTurn: (principalId, req) => service.proposeTurn(principalId, req),
    conversations: (principalId) => service.list(principalId),
    conversation: async (principalId, conversationId, token) => (token ? (await service.refresh(principalId, conversationId, token, null, { follow: false }))?.doc ?? null : service.get(principalId, conversationId)),
    readOutput: runs ? (req) => runs.readOutput(req) : null,
    readScenario: api.declarations?.readScenario ?? null,
    logger,
    now,
  });
  const authorAdmin = createAuthorAdmin({
    paths,
    authoring,
    policy,
    authorCopy,
    renderPage: (req, res, url, viewer, kind, page, data, status) => render(req, res, url, viewer, kind, data, { page, ...(status ? { status } : {}) }),
    redirect: (res, path) => http.redirect(res, 303, path),
    notFound: (req, res, url) => renderer.notFound(req, res, url),
    published: lifecycle.published,
  });
  const declareAdmin = createDeclareAdmin({
    estateDatabase: deps.estateDatabase,
    policy,
    renderPage: (req, res, url, viewer, kind, page, data, status) => render(req, res, url, viewer, kind, data, { page, ...(status ? { status } : {}) }),
    page: deps.declareCopy.page,
  });
  // The logo library (designs/marks): every mark the content store holds, drawn when asked for; viewing admits nothing.
  const libraryAdmin = createLibraryAdmin({
    marks: deps.marks,
    href: paths.libraryLogos(),
    titles: deps.libraryCopy.sets,
    pageSize: deps.marksPageSize,
    renderPage: (req, res, url, viewer, kind, page, data) => render(req, res, url, viewer, kind, data, { page }),
    page: deps.libraryCopy.page,
  });
  // Workbench › Designs (policy/designs): every published design, one framed where the app serves it, and the designs themselves at the
  // designs endpoint, behind this gate; viewing writes nothing and admits nothing, and the app starts no design's server.
  const designsAdmin = createDesignsAdmin({
    designs: deps.designStore,
    href: paths.designs(),
    hrefOf: paths.design,
    served: endpoints.designs,
    headers: responseClasses.designPage,
    renderPage: (req, res, url, viewer, kind, page, data, headers) => render(req, res, url, viewer, kind, data, { page, ...(headers ? { headers } : {}) }),
    notFound: (req, res, url) => renderer.notFound(req, res, url),
    page: deps.designsCopy.page,
    own: deps.designsCopy.design.own,
  });
  const designPaths = [...new Set([endpoints.designs, ...deps.designRoots.map((root) => `/${root}`)])];
  const designFiles = createDesignFiles({
    designs: deps.designStore,
    served: endpoints.designs,
    list: paths.designs(),
    enabled: () => gate.enabled(),
    authenticate: (req, res) => gate.authenticate(req, res, policy.surfaces.workbench),
    allow: (req, res, methods) => respond.allow(req, res, methods),
    redirect: (res, status, location) => http.redirect(res, status, location),
    notFound: (req, res, url) => renderer.notFound(req, res, url),
    headers: responseClasses.designFile,
    logger,
  });
  // The Learning Studio (designs/learning-studio): declared content drawn as it is, under the project that hosts it, and
  // the course's retained source, checked against its declared digests once, here.
  const learningAdmin = createLearningAdmin({
    catalog: deps.learningCatalog,
    copy: deps.learningCopy,
    sources: deps.learningSources,
    sourcePolicy: deps.learningSourcePolicy,
    languageOf: deps.learningSourceLanguage,
    hints: deps.learningHints,
    references: deps.learningReferences,
    caseStudy: deps.learningCaseStudy,
    labs: deps.learningLabs,
    modules: deps.learningModules,
    diagrams: deps.learningDiagrams,
    fenceLanguage: deps.learningFenceLanguage,
    renderPage: (req, res, url, viewer, kind, page, data) => render(req, res, url, viewer, kind, data, { page }),
    notFound: (req, res, url) => renderer.notFound(req, res, url),
  });
  const sceneBuilder = createSceneBuilder({
    store, artifacts: createSceneArtifacts({ store }), now, logger, modules: deps.learningModules, catalog: deps.learningCatalog,
    limits: policy.limits, admissionsInLastHour: service.admissionsInLastHour,
    paths, service, invocations, runs, pollSeconds: policy.pollSeconds,
    redirect: (res, path) => http.redirect(res, 303, path),
    renderPage: (req, res, url, viewer, page, data, status) => render(req, res, url, viewer, 'learning-scene-builder', data, { page, status }),
    notFound: (req, res, url) => renderer.notFound(req, res, url),
  });
  // The workspace coach (policy/workspace-coach): a person's conversation about a workspace, each model call an admission of the estate's ask-model as them.
  const workspaceCoach = createWorkspaceCoach({
    store, invocations, runs, policy: deps.workspaceCoachPolicy, coaches: deps.workspaceCoaches, layer: deps.workspaceLayer,
    validators: { answer: coachAnswer, explanation: coachExplanation, schemas: coachSchemas },
    pollSeconds: policy.pollSeconds, now, logger, limits: policy.limits, admissionsInLastHour: service.admissionsInLastHour,
  });
  const composeAdmin = createComposeAdmin({ paths, compositions, declarations, reads: api.declarations, service, policy, copy, composeCopy, renderer, render, done, redirect: (res, path) => http.redirect(res, 303, path), services, logger, now, published: lifecycle.published,
    // The Spatial view's kinds, settings and page catalog (policy/workbench-estate), from the composition root.
    estate: deps.estateScene,
    // Promotion (./compose-promotion.js) writes the capability into the estate database with the consumer's own
    // authoring (./estate-authoring.js; the owner, 2026-11-17), assembled from one read of it. The finished run's output
    // read with the person's bearer serves the check's findings.
    estateDatabase: deps.estateDatabase,
    estateAuthoring: deps.estateAuthoring,
    readOutput: runs ? (req) => runs.readOutput(req) : null,
    // A composition derived from a run (./compose-derive.js): the run's events and output, read with the person's own
    // bearer, name what it binds. A read (X2).
    readEvents: api.runReads ? (req) => /** @type {NonNullable<typeof api.runReads>} */ (api.runReads).readEvents(req) : null,
  });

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

  /** Whether this viewer holds a surface's role (policy/workbench surfaces, RI11). @param {Viewer} viewer @param {import('../../policy/workbench.js').Surface} surface */
  const holds = (viewer, surface) => viewer.roles.includes(policy.surfaces[surface]);

  /**
   * The network page's tab bar (view networkTabs, 6.7): one list, in the policy's order, of the network surfaces whose
   * role the viewer holds.
   * @param {Viewer} viewer @param {import('../../policy/workbench.js').Surface} active
   */
  const tabsOf = (viewer, active) => ({
    active,
    items: /** @type {import('../../policy/workbench.js').Surface[]} */ (Object.keys(policy.surfaces)).filter((k) => k !== 'workbench' && holds(viewer, k)),
  });

  /**
   * One request as an incident operations module sees it (OpsRequest).
   * @param {Viewer} viewer @param {Req | null} req @param {Record<string, string>} query
   * @returns {OpsRequest}
   */
  function opsRequest(viewer, req, query) {
    const principalId = principalOf(viewer);
    return { viewer, principalId, token: principalId && req ? bearer(req) : null, enabled: Boolean(runs), query };
  }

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
   * What every workbench view receives. A viewer holding the incidents surface's role also gets the incident pill and the
   * palette's operations entries (nav.operations: their own last read, never a live probe; 6.7).
   * @param {Viewer} viewer @param {any[]} docs @param {Record<string, any> | undefined} notice
   */
  async function baseOf(viewer, docs, notice) {
    const operations = holds(viewer, 'incidents') ? await incidents.navOf(opsRequest(viewer, null, {})) : undefined;
    return {
      token: tokens.issue(formId(viewer)),
      nav: { ...navOf(docs, projectsFor(viewer), now()), ...(operations ? { operations } : {}) },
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
   * @param {{status?: number, title?: string, headers?: Record<string, string>, page?: {title: string, description: string}}} [opts] headers: a response
   *   class's own (the review page's, GD12); page: a surface's own title and description (the capability drafts' copy)
   */
  function render(req, res, url, viewer, kind, data, opts = {}) {
    const p = opts.page ?? /** @type {any} */ (copy.pages)[kind];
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
        ...(await baseOf(viewer, docs, state.notice)),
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
    const refreshed = principal ? await service.refresh(principal, id, token, sessionExpiry(req), { labels, viewer }) : null;
    if (!principal || !refreshed) return null;
    const { doc, live } = refreshed;
    /** @type {Map<string, Record<string, any>>} */
    const scopes = new Map();
    for (const turn of doc.turns) if (turn.service && turn.phase === 'ready') scopes.set(turn.turnId, await declarations.scope(turn.service, principal, token));
    // Each finished turn's answer as drawn: its published view, the generic view or Markdown (docs/outcome-views-plan.md 4.4).
    const [docs, outcomes] = await Promise.all([service.list(principal), service.answers(principal, doc.turns)]);
    // A composition's own conversation links back to it while the person still has it (docs/capability-composer-plan.md 6.8).
    const composition = doc.compositionId ? (await compositions.get(principal, doc.compositionId))?.doc : undefined;
    const conversation = conversationOf(doc, live, scopes, declarations.labels(principal), outcomes, composition ? { id: composition.compositionId, title: composition.title } : undefined);
    // The incident operations' members of each turn, from their tracks' modules (docs/incident-operations-plan.md 7.3):
    // the advisory the run carries while it is open (RD8), else as kept, and an undelivered turn's end; the run a turn
    // continues (RN3); the incident an act is about (RD6); and the incident the conversation was started from.
    const viewed = advisories.onView({ doc });
    for (const t of conversation.turns) {
      const stored = doc.turns.find((/** @type {any} */ x) => x.turnId === t.turnId);
      const advisory = refreshed.advisories.get(t.turnId) ?? viewed.get(t.turnId) ?? advisories.viewOf(stored);
      const continues = runsInspected.continuesOf(stored);
      const about = incidents.aboutOf(stored, holds(viewer, 'incidents'));
      Object.assign(t, advisory ? { advisory } : {}, continues ? { continues } : {}, about ? { about } : {});
    }
    // Shared edit (incident track, fix pass; RD6): a turn or a conversation links into its incident only for a viewer holding its role.
    const startedFrom = incidents.startedFromOf(doc, holds(viewer, 'incidents'));
    if (startedFrom) Object.assign(conversation, { incident: startedFrom });
    return {
      doc,
      data: {
        ...(await baseOf(viewer, docs, state.notice ?? noticeOf(state.query ?? {}, viewer, doc))),
        run: runOf(viewer),
        composer: await composerOf(req, viewer, state.composer),
        conversation,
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
    const page = await review.page({ principalId: principal, doc: shown.doc, turnId: turn.turnId, token: bearer(req), roles: viewer.roles });
    const tab = /** @type {'page'|'basis'|'timing'} */ (query.tab ?? 'page');
    // The one page whose response class may frame this origin: its sandboxed frame shows the delivered document (GD12).
    return render(req, res, url, viewer, 'review', { ...shown.data, review: reviewOf(shown.doc, turn.turnId, tab, page) }, { title: shown.doc.title, headers: responseClasses.reviewPage() });
  }

  /**
   * The delivered page's bytes (GD3, GD12): served only verified (X3: their SHA-256 equals a digest the retained
   * outcome named), under the delivered-document response class, inline or, with ?download=1, as an attachment.
   * Anything else answers 404: the review panel says why. The bytes are those of the person's own approved retrieval
   * (U8: the declared action that keeps artifact), read again through the run output read; with no finished retrieval
   * nothing is verified, so this answers 404 without calling the API, and it never admits anything (X2).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id @param {Record<string, string>} query
   */
  async function sendReviewPage(req, res, url, viewer, id, query) {
    const principal = principalOf(viewer);
    const row = principal ? await service.get(principal, id) : null;
    const finished = row ? row.turns.filter((/** @type {any} */ t) => t.result) : [];
    const turn = (query.turn ? finished.find((/** @type {any} */ t) => t.turnId === query.turn) : finished[finished.length - 1]) ?? null;
    if (!principal || !turn) return renderer.notFound(req, res, url);
    const page = await review.page({ principalId: principal, doc: row, turnId: turn.turnId, token: bearer(req), roles: viewer.roles });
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
   * A program's board for the viewer (GD7; track PA, docs/consumer-stability-audit.md F02, C05): each unit's own run
   * progress, and the estate's decisions as the viewer's own latest kept decision for the program delivered them
   * (workbench/query-capture surface program, ./programs.js ownDecision), with whose approved run it was and when; and
   * whether a declared action keeps program, so the viewer can ask the estate. The store only: viewing reads nothing from
   * the API and admits nothing (X2).
   * @param {Viewer} viewer @param {import('../../content/workbench.js').WorkbenchProgram} program @param {any[]} docs
   */
  async function boardFor(viewer, program, docs) {
    const query = captures.queryOf('program');
    const kept = ownDecision(await captures.list('program', program.id), program.id, principalOf(viewer));
    return boardOf(program, docs, { query: { state: query.state }, ...(kept ? { kept, asRead: captures.asReadOf(opsRequest(viewer, null, {}), kept) } : {}) });
  }

  /**
   * A project's page: its conversations, and its program's board when it declares one (GD7, R1). The board's
   * composer starts a unit: the one the page names (?unit=, or the unit a refused post named) when the workbench can
   * start it, else the unit the estate's decision names next (C05: the board never picks one itself); it is pre-filled
   * with that unit's request unless it shows a refused objective again. Viewing the board runs nothing and reads nothing
   * from the API.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id
   * @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number, query?: Record<string, string>}} [state]
   */
  async function showProject(req, res, url, viewer, id, state = {}) {
    const project = projectFor(id, viewer);
    if (!project) return renderer.notFound(req, res, url);
    const docs = await docsOf(viewer);
    const program = project.program ? programs.find((p) => p.id === project.program) : undefined;
    const board = program ? await boardFor(viewer, program, docs) : undefined;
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
        ...(await baseOf(viewer, docs, state.notice)),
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
    const refreshed = principal ? await service.refresh(principal, id, bearer(req), sessionExpiry(req), { viewer }) : null;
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
          ...(await baseOf(viewer, await docsOf(viewer), noticeOf(query, viewer))),
          project: { id: project.id, name: project.name, color: project.color, ...(project.description ? { description: project.description } : {}) },
          after: afterOf(program),
        });
      }
      case 'projects':
      case 'capabilities':
        return render(req, res, url, viewer, route.kind, await baseOf(viewer, await docsOf(viewer), noticeOf(query, viewer)));
      case 'network': {
        const docs = await docsOf(viewer);
        const principal = principalOf(viewer);
        return render(req, res, url, viewer, 'network', {
          ...(await baseOf(viewer, docs, noticeOf(query, viewer))),
          tabs: tabsOf(viewer, 'overview'),
          entry: { capability: policy.ov3.capability, namespace: policy.ov3.namespace, inputContract: policy.ov3.inputContract },
          catalog: await service.catalog(principal, principal ? bearer(req) : null),
          recent: listOf(docs, (d) => !d.archived && d.turns.some((/** @type {any} */ t) => t.runId), 10),
        });
      }
      case 'network-providers':
        return showProviders(req, res, url, viewer, { notice: noticeOf(query, viewer) });
      case 'network-service-levels':
      case 'network-signal':
      case 'network-incidents':
      case 'network-incident':
      case 'network-incident-state':
      case 'network-rehearsals':
      case 'network-rehearsal':
      case 'network-runs':
      case 'network-run':
        return showOperations(req, res, url, viewer, route, query);
      case 'archived': {
        const docs = await docsOf(viewer);
        return render(req, res, url, viewer, 'archived', { ...(await baseOf(viewer, docs, noticeOf(query, viewer))), conversations: listOf(docs, (d) => d.archived) });
      }
      default:
        return renderer.notFound(req, res, url);
    }
  }

  /**
   * The incident operations' pages (docs/incident-operations-plan.md 7.2, 7.8): the chrome (form token, sidebar, network
   * state, notice, the network's tab bar) around the region's part from its track's module. The route's surface role was
   * checked before this (RI11). A query value of another route's list is ignored (query/workbench v6 tab). Viewing reads
   * with the viewer's own bearer at most and admits nothing (X2).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {WorkbenchRoute} route @param {Record<string, string>} query
   */
  async function showOperations(req, res, url, viewer, route, query) {
    const r = opsRequest(viewer, req, query);
    const tab = /** @param {readonly string[]} list @param {string} fallback */ (list, fallback) => (query.tab && list.includes(query.tab) ? query.tab : fallback);
    /** @param {PageKind} kind @param {import('../../policy/workbench.js').Surface} surface @param {Record<string, any>} part @param {string} [title] @param {number} [status] */
    const page = async (kind, surface, part, title, status) =>
      render(req, res, url, viewer, kind, { ...(await baseOf(viewer, await docsOf(viewer), noticeOf(query, viewer))), tabs: tabsOf(viewer, surface), ...part }, { ...(title ? { title } : {}), ...(status ? { status } : {}) });
    switch (route.kind) {
      case 'network-service-levels':
        return page('network-service-levels', 'service-levels', { serviceLevels: await conditions.serviceLevels(r, { tab: /** @type {any} */ (tab(SERVICE_LEVELS_TABS, 'objectives')), ...(query.service ? { service: query.service } : {}) }) });
      case 'network-signal': {
        const signal = await conditions.signal(r, route.id);
        return signal ? page('network-signal', 'service-levels', { signal }) : renderer.notFound(req, res, url);
      }
      case 'network-incidents':
        return page('network-incidents', 'incidents', { incidents: await incidents.list(r) });
      case 'network-incident': {
        const incident = await incidents.page(r, route.id, /** @type {any} */ (tab(INCIDENT_SECTIONS, 'overview')));
        return incident ? page('network-incident', 'incidents', { incident }) : renderer.notFound(req, res, url);
      }
      case 'network-incident-state': {
        const answer = await incidents.state(r, route.id);
        if (!answer) return renderer.notFound(req, res, url);
        if (!validateIncidentState(answer)) {
          logger.error('workbench incident state answer violates its contract', { incidentId: route.id, problems: (validateIncidentState.errors ?? []).slice(0, 5).map((e) => `${e.instancePath || '(root)'} ${e.keyword}`) });
          throw new Error('workbench incident state answer violates contracts/workbench/incident-state.schema.json');
        }
        return http.sendJson(req, res, 200, answer);
      }
      case 'network-rehearsals':
        return page('network-rehearsals', 'rehearsals', { rehearsals: await rehearsals.list(r) });
      case 'network-rehearsal': {
        const rehearsal = await rehearsals.one(r, route.id);
        return rehearsal ? page('network-rehearsal', 'rehearsals', { rehearsal }) : renderer.notFound(req, res, url);
      }
      case 'network-runs': {
        // "Inspect a run by its id" (7.8; the runs track's shared edit): a run id (policy/sfx-api's runId pattern) answers
        // 303 to its page; anything else answers the Runs tab saying it is not a run id, never echoed.
        const asked = query.run ? runsInspected.inspected(query.run) : null;
        if (asked) return http.redirect(res, 303, paths.networkRun(asked));
        return page('network-runs', 'runs', { runs: await runsInspected.list(r, query.run ? { state: 'invalid' } : undefined) });
      }
      case 'network-run': {
        // The Orchestration tab's URL state (query/workbench v7; docs/compose-orchestration-plan.md 7.4): each read through
        // the query contract, so an invalid value is ignored.
        const view = { ...(query.open ? { open: query.open } : {}), ...(query.steps ? { steps: query.steps } : {}), ...(query.derive ? { derive: query.derive } : {}), ...(query.outline === '1' ? { outline: true } : {}) };
        const run = await runsInspected.page(r, route.id, /** @type {any} */ (tab(RUN_TABS, 'summary')), view);
        // Not one of the person's runs (the API answered 404, as it does for another principal's, W6): the Runs tab says
        // so, answering 404 (the runs track's shared edit).
        return run ? page('network-run', 'runs', { run }) : page('network-runs', 'runs', { runs: await runsInspected.list(r, { state: 'not-found', runId: route.id }) }, undefined, 404);
      }
      default:
        return renderer.notFound(req, res, url);
    }
  }

  /**
   * The propose post on an incident's page (RI2, RD6) and the continue post on a run's page (RN3): each proposes one
   * turn waiting for approval in the viewer's own conversation (303 to it) and admits nothing; the approve post stays the
   * only post that admits (W1). Anything else answers 303 back with its notice.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {WorkbenchRoute} route @param {Post} post
   */
  async function postOperations(req, res, url, viewer, route, post) {
    const back = route.kind === 'network-incident' ? paths.networkIncident(/** @type {any} */ (route).id) : paths.networkRun(/** @type {any} */ (route).id);
    if (post.expired) return done(res, back, 'expired');
    if (!runs) return done(res, back, 'disabled');
    if (!principalOf(viewer)) return done(res, back, 'needs-identity');
    // RI3 (the person track): an action is proposed only for a viewer holding its declared role; otherwise 403, nothing stored.
    if (route.kind === 'network-incident' && actions.forbids(post.input.action, viewer.roles)) return forbidden(req, res);
    const r = opsRequest(viewer, req, {});
    const answer = route.kind === 'network-incident'
      ? await incidents.propose(r, /** @type {any} */ (route).id, { act: post.input.act, action: post.input.action })
      : await runsInspected.continue(r, /** @type {any} */ (route).id);
    if (answer.conversationId) return done(res, paths.conversation(answer.conversationId), answer.notice);
    return done(res, back, answer.notice);
  }

  /**
   * The Providers tab (6.9): every declared provider from its latest stored inspection. Viewing it reads nothing
   * from the API (GD10).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {{notice?: Record<string, any>}} state
   */
  async function showProviders(req, res, url, viewer, state) {
    return render(req, res, url, viewer, 'network-providers', {
      ...(await baseOf(viewer, await docsOf(viewer), state.notice)),
      tabs: tabsOf(viewer, 'providers'),
      providers: providersOf({ providers, inspections: await declarations.inspections(), viewerPrincipal: principalOf(viewer), run: runOf(viewer) }),
    });
  }

  // ------------------------------------------------------------------ POST pipeline

  /**
   * Why the composer can't take a post its contract refused only for what was typed: a blank or too long
   * objective, or a service input outside that service's rule. Anything else (a control character in an
   * objective, a missing field, an unknown service) is a bad request.
   * @param {Intent} intent @param {Record<string, string>} input @param {Array<{instancePath: string, keyword?: string}> | null | undefined} errors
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
    if (intent === 'coach-ask') {
      const typed = (/** @type {any} */ e) => e.instancePath === '/question' && ['minLength', 'maxLength', 'not'].includes(e.keyword);
      if (typeof input.question !== 'string' || !errors.every(typed)) return undefined;
      return !normalizeObjective(input.question) ? 'empty' : 'too-long';
    }
    if (intent === 'learning-scene' && typeof input.description === 'string' && !normalizeObjective(input.description) &&
        errors.every((e) => e.instancePath === '/description' && ['minLength', 'not'].includes(e.keyword))) return 'empty';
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
    // A capability draft's post refused only for what was typed: its form is shown again with those fields. A refusal of
    // anything else (the token's intent, a revision, a concern, a case position) is a bad request, as everywhere.
    const typedNames = intent.startsWith('author-') ? AUTHOR_TYPED : intent === 'declare' ? DECLARE_TYPED : null;
    if (validate && typedNames) {
      const fields = (/** @type {any[]} */ (validate.errors ?? [])).map((e) => String(e.instancePath).split('/')[1] ?? '');
      if (fields.length && fields.every((name) => typedNames.has(name))) return { intent, input, expired: !token.ok, fieldErrors: [...new Set(fields)] };
    }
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
      case 'action': {
        // RI3 (the person track): an action is admitted only for a viewer holding its declared role; otherwise 403, and
        // nothing is written or admitted.
        const verdict = await service.approve(principal, id, input.turn, bearer(req), 'action', viewer.roles);
        return verdict === 'forbidden' ? forbidden(req, res) : answer(verdict);
      }
      case 'retrieve': {
        // U8 (corrected 2026-11-14): "Retrieve the page" proposes one turn of the declared action that keeps artifact, about
        // the delivered turn, its payload from that turn's outcome; it admits nothing (the person approves it on its card,
        // W1). Neither the action nor the payload comes from this post.
        const actionId = actions.retrieval();
        if (!actionId) return done(res, at, 'not-declared');
        if (actions.forbids(actionId, viewer.roles)) return forbidden(req, res);
        if (!runs) return done(res, at, 'disabled');
        const row = await service.get(principal, id);
        const shownTurn = row?.turns.find((/** @type {any} */ t) => t.turnId === input.turn && t.result);
        if (!row || !shownTurn) return renderer.notFound(req, res, url);
        const delivered = actions.keepsOf(shownTurn) === 'artifact' ? row.turns.find((/** @type {any} */ t) => t.turnId === shownTurn.action.about) : shownTurn;
        const payload = delivered ? actions.payloadAbout(actionId, delivered.outcome) : null;
        if (!payload) return done(res, at, 'not-declared');
        const proposed = await service.proposeTurn(principal, { conversationId: id, action: { actionId, payload, about: delivered.turnId } });
        if (proposed.disposition === 'not-found') return renderer.notFound(req, res, url);
        return done(res, at, proposed.disposition === 'proposed' ? 'act-proposed' : proposed.disposition);
      }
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
    if (route.kind === 'network-incident' || route.kind === 'network-run') return postOperations(req, res, url, viewer, route, posted);
    if (route.kind === 'project' && !projectFor(route.id, viewer)) return renderer.notFound(req, res, url);
    if (route.kind === 'project' && posted.intent === 'program-decision') return postDecision(req, res, url, viewer, route.id, posted);
    return postStart(req, res, url, viewer, route, posted);
  }

  /**
   * "Ask the estate" on a program's board (track PA; docs/consumer-stability-audit.md F02, C05): proposes one turn of the
   * declared action that keeps program (policy/workbench actions keeps; ./captures.js queryOf), its payload the viewer
   * and the board's program (./programs.js payloadFor), in a conversation of its own moved into the board's project. It
   * admits nothing (W1): the person approves it on its card, the approved run's decision is kept by the service's finish
   * (./captures.js keep) and the board displays it. The action, its capability and its payload come from the policy, the
   * route and the session, never from the post; while no declared action keeps program, nothing is proposed (X8).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} projectId @param {Post} post
   */
  async function postDecision(req, res, url, viewer, projectId, post) {
    const back = paths.project(projectId);
    if (post.expired) return done(res, back, 'expired');
    const project = projectFor(projectId, viewer);
    const program = project?.program ? programs.find((p) => p.id === project.program) : undefined;
    if (!project || !program) return renderer.notFound(req, res, url);
    const query = captures.queryOf('program');
    if (query.state !== 'ok') return done(res, back, 'not-declared');
    if (actions.forbids(query.action, viewer.roles)) return forbidden(req, res);
    if (!runs) return done(res, back, 'disabled');
    const principal = principalOf(viewer);
    if (!principal) return done(res, back, 'needs-identity');
    const payload = payloadFor(api.payloadOf ? api.payloadOf(query.action) : [], { principalId: principal.toLowerCase(), programId: program.id });
    if (!payload) return done(res, back, 'not-declared');
    const title = programWords ? programWords.conversationTitle.replace('{program}', program.title) : program.title;
    const proposed = await service.proposeTurn(principal, { action: { actionId: query.action, payload }, title });
    if (proposed.disposition !== 'proposed') return done(res, back, proposed.disposition === 'empty' || proposed.disposition === 'too-long' ? 'not-declared' : proposed.disposition);
    // The decision's conversation lives in the board's project, beside the program's other conversations (GD15).
    await service.move(principal, proposed.conversationId, project.id);
    logger.info('workbench program decision proposed', { programId: program.id, conversationId: proposed.conversationId, turnId: proposed.turnId });
    return done(res, paths.conversation(proposed.conversationId), 'act-proposed');
  }

  /** Methods each route answers. @param {WorkbenchRoute | null} route */
  const methodsFor = (route) => (route && (INTENTS[route.kind] || /** @type {Record<string, readonly string[]>} */ (COMPOSE_INTENTS)[route.kind] || /** @type {Record<string, readonly string[]>} */ (AUTHOR_INTENTS)[route.kind] || /** @type {Record<string, readonly string[]>} */ (DECLARE_INTENTS)[route.kind]) ? ['GET', 'HEAD', 'POST'] : ['GET', 'HEAD']);

  return {
    /** The published designs at the designs endpoint (policy/endpoints designs), behind this gate. @param {Req} req @param {Res} res @param {URL} url */
    designs: (req, res, url) => designFiles(req, res, url),
    /**
     * Whether a path is one the published designs answer: under the designs endpoint, or under a repository folder a design's pages read
     * from the root as its own server served it (policy/designs files.roots: /public/css/site.css, say), which nothing else of the app
     * serves. @param {string} pathname
     */
    designsAt: (pathname) => designPaths.some((at) => pathname === at || pathname.startsWith(`${at}/`)),

    /**
     * A person's identity session ended on this site (sign-out, a failed recheck, expiry): every follower holding
     * their bearer stops now (X11). The composition root subscribes this to the session module.
     * @param {string} principalId
     */
    sessionEnded(principalId) {
      service.sessionEnded(principalId);
      sceneBuilder.sessionEnded(principalId);
      workspaceCoach.sessionEnded(principalId);
    },

    /** @param {Req} req @param {Res} res @param {URL} url */
    async admin(req, res, url) {
      if (!gate.enabled()) return renderer.notFound(req, res, url);
      const route = paths.parse(url.pathname);
      if (!respond.allow(req, res, methodsFor(route))) return;
      const viewRoute = route && isViewsRoute(route) ? route : null;
      // RI11: the workbench surface's role for every route, and a route of another surface also needs that surface's
      // role (policy/workbench surfaces), else 403, as any surface a viewer's roles don't include.
      const viewer = await gate.authenticate(req, res, policy.surfaces.workbench);
      if (!viewer) return;
      // The marks a drawing names by reference (`mark:<id>`) resolve from the held index: read once, then kept current in the background.
      await deps.marks.current().catch((err) => logger.warn('workbench: the marks could not be read; references to them draw nothing', { error: /** @type {Error} */ (err).message }));
      if (!route) {
        if (req.method === 'POST') req.resume();
        return renderer.notFound(req, res, url);
      }
      const surface = SURFACE[route.kind];
      if (surface && !holds(viewer, surface)) {
        if (req.method === 'POST') req.resume();
        return forbidden(req, res);
      }
      if (viewRoute) {
        const posted = req.method === 'POST'
          ? await readPost(req, res, viewer, INTENTS[viewRoute.kind] ?? [], policy.outcomes.formBodyBytes)
          : undefined;
        if (posted === null) return;
        const query = queryOf(url);
        const docs = await docsOf(viewer);
        return viewAdmin({ req, res, url, viewer, route: viewRoute, query, post: posted, docs, base: { ...(await baseOf(viewer, docs, noticeOf(query, viewer))), tabs: tabsOf(viewer, 'views') } });
      }
      if (isAuthorRoute(route)) {
        const allowed = /** @type {Intent[]} */ ([...(/** @type {Record<string, readonly string[]>} */ (AUTHOR_INTENTS)[route.kind] ?? [])]);
        const posted = req.method === 'POST' ? await readPost(req, res, viewer, allowed, policy.formBodyBytes) : undefined;
        if (posted === null) return;
        const principal = principalOf(viewer);
        return authorAdmin({ req, res, url, viewer, route, post: posted, base: await baseOf(viewer, await docsOf(viewer), undefined), run: runOf(viewer), principal, token: principal ? bearer(req) : null });
      }
      if (isDeclareRoute(route)) {
        const allowed = /** @type {Intent[]} */ ([...DECLARE_INTENTS.declare]);
        // Its own bound, sized from the source's (policy/workbench declare.formBodyBytes).
        const posted = req.method === 'POST' ? await readPost(req, res, viewer, allowed, policy.declare.formBodyBytes) : undefined;
        if (posted === null) return;
        return declareAdmin({ req, res, url, viewer, route, post: posted, base: await baseOf(viewer, await docsOf(viewer), undefined) });
      }
      if (isLibraryRoute(route)) return libraryAdmin({ req, res, url, viewer, route, base: await baseOf(viewer, await docsOf(viewer), undefined) });
      if (isDesignsRoute(route)) return designsAdmin({ req, res, url, viewer, route, base: await baseOf(viewer, await docsOf(viewer), undefined) });
      if (isComposeRoute(route)) {
        const allowed = /** @type {Intent[]} */ ([...(/** @type {Record<string, readonly string[]>} */ (COMPOSE_INTENTS)[route.kind] ?? [])]);
        const posted = req.method === 'POST' ? await readPost(req, res, viewer, allowed, policy.formBodyBytes) : undefined;
        if (posted === null) return;
        const query = queryOf(url);
        const docs = await docsOf(viewer);
        const principal = principalOf(viewer);
        return composeAdmin({ req, res, url, viewer, route, query, post: posted, base: await baseOf(viewer, docs, noticeOf(query, viewer)), run: runOf(viewer), principal, token: principal ? bearer(req) : null });
      }
      if (route.kind === 'learning-scene-builder') {
        const project = projectFor(route.id, viewer);
        if (!project || project.id !== deps.learningCopy.project) return renderer.notFound(req, res, url);
        const post = req.method === 'POST' ? await readPost(req, res, viewer, INTENTS[route.kind] ?? [], policy.formBodyBytes) : undefined;
        if (post === null) return;
        const principal = principalOf(viewer);
        const base = await baseOf(viewer, await docsOf(viewer), undefined);
        return sceneBuilder({ req, res, url, viewer, route, project: { id: project.id, name: project.name, color: project.color }, base, principal, token: principal ? bearer(req) : null, post });
      }
      if (route.kind === 'learning-workspace') {
        const project = projectFor(route.id, viewer);
        const placement = deps.learningWorkspacePlacements.get(route.workspace);
        if (!project || placement?.placement.project !== project.id) return renderer.notFound(req, res, url);
        const inputs = Object.fromEntries(url.searchParams);
        if (!workspaceQuery(inputs)) return respond.sendSimple(req, res, 400, protocol.badRequest.title, protocol.badRequest.text);
        if (route.report) {
          const report = reportOf(deps.workspaceLayer, placement.placement.workspace, { inputs, provenance: placement.provenance });
          const html = route.report === 'html';
          return http.send(req, res, {
            body: html ? reportHtml(deps.workspaceLayer, report) : reportMarkdown(deps.workspaceLayer, report),
            contentType: html ? 'text/html; charset=utf-8' : 'text/markdown; charset=utf-8',
            headers: { ...privateHeaders(), 'Content-Disposition': `attachment; filename="${placement.placement.workspace}-report.${route.report}"` },
          });
        }
        const workspaceId = placement.placement.workspace;
        const coached = !route.figure && Object.hasOwn(deps.workspaceCoaches, workspaceId);
        const address = paths.learningWorkspace(project.id, route.workspace);
        /** The page at a query, at the coach's anchor. @param {string} query */
        const hrefAt = (query) => `${address}${query ? `?${query}` : ''}#${COACH_ANCHOR}`;
        const principal = principalOf(viewer);
        const token = principal ? bearer(req) : null;
        const signInHref = /** @type {any} */ (endpoints).adminSignIn;
        /** @type {{state?: string, notice?: string, question?: string, metric?: string, scenario?: string, status?: number}} */
        let again = {};
        if (req.method === 'POST') {
          if (!coached || route.report || route.figure) return renderer.notFound(req, res, url);
          const post = await readPost(req, res, viewer, INTENTS[route.kind] ?? [], policy.formBodyBytes);
          if (post === null) return;
          if (!principal || !token) return forbidden(req, res);
          if (post.intent === 'coach-new') {
            const ended = await workspaceCoach.reset(principal, workspaceId);
            return http.redirect(res, 303, hrefAt('baseline' in ended ? ended.baseline : ''));
          }
          if (post.intent === 'coach-run') {
            const ran = await workspaceCoach.run(principal, token, workspaceId, { turn: post.input.turn });
            if (ran.state === 'not-found') return renderer.notFound(req, res, url);
            if (ran.state === 'started') return http.redirect(res, 303, hrefAt(ran.experiment));
            if (ran.state === 'refused') return http.redirect(res, 303, hrefAt(ran.scenario));
            again = { notice: 'notice' in ran ? ran.notice : undefined, scenario: 'scenario' in ran ? ran.scenario : undefined, status: ran.state === 'limit' ? 422 : 409 };
          } else {
            const posted = Object.fromEntries(new URLSearchParams(post.input.scenario ?? ''));
            if (!workspaceQuery(posted)) return respond.sendSimple(req, res, 400, protocol.badRequest.title, protocol.badRequest.text);
            const scenario = new URLSearchParams(posted).toString();
            const metric = post.input.metric;
            if (post.composerError === 'empty' || post.composerError === 'too-long') {
              again = { scenario, question: post.input.question, metric, status: 422,
                notice: workspaceCoach.notice(post.composerError) };
            } else if (post.expired) {
              again = { scenario, question: post.input.question, metric, status: 422, notice: workspaceCoach.notice('expired') };
            } else {
              const asked = await workspaceCoach.ask(principal, token, workspaceId, { question: post.input.question, metric, scenario });
              if (asked.state === 'started') return http.redirect(res, 303, hrefAt(scenario));
              if (asked.state === 'invalid') return renderer.notFound(req, res, url);
              again = { scenario, question: post.input.question, metric, notice: 'notice' in asked ? asked.notice : undefined, status: asked.state === 'busy' ? 409 : 422 };
            }
          }
        }
        const shown = again.scenario !== undefined ? Object.fromEntries(new URLSearchParams(again.scenario)) : inputs;
        const query = again.scenario ?? url.search.slice(1);
        const coach = coached ? await workspaceCoach.view(principal, workspaceId, query, {
          address, href: hrefAt, ...(signInHref ? { signIn: { href: signInHref } } : {}),
          ...(again.question ? { question: again.question } : {}), ...(again.metric ? { metric: again.metric } : {}), ...(again.notice ? { notice: again.notice } : {}),
        }) : undefined;
        const data = { ...await baseOf(viewer, await docsOf(viewer), undefined),
          project: { id: project.id, name: project.name, color: project.color }, workspace: placement.route, inputs: shown,
          ...(route.figure ? { figure: route.figure } : {}),
          ...(coach ? { coach } : {}),
        };
        if (!workspaceView(data)) throw new Error('Learning workspace view does not satisfy its contract');
        // Ask redirects to #coach. Refreshing that fragment can stay in the same document. Target the scenario's GET explicitly.
        const headers = coach?.state === 'running' ? { Refresh: `${policy.pollSeconds}; url=${paths.withQuery(address, shown)}` } : {};
        return render(req, res, url, viewer, 'learning-workspace', data, { headers, page: { title: placement.title, description: placement.summary }, ...(again.status ? { status: again.status } : {}) });
      }
      if (isLearningRoute(route)) {
        // GET and HEAD only (no intents). A project this viewer can't see answers 404, as its own page does (GD15).
        const project = projectFor(route.id, viewer);
        if (!project) return renderer.notFound(req, res, url);
        return learningAdmin({ req, res, url, viewer, route, project: { id: project.id, name: project.name, color: project.color }, base: await baseOf(viewer, await docsOf(viewer), undefined) });
      }
      return req.method === 'POST' ? post(req, res, url, route, viewer) : get(req, res, url, route, viewer);
    },
  };
}

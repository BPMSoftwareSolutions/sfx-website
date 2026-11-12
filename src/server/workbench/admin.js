// @ts-check
/**
 * The agentic workbench under the adminWorkbench endpoint (docs/workbench-plan.md): a person states an
 * objective, approves it, and OV3 pursues it; the workbench keeps their conversations, moves them into
 * projects, and shows each run's turns and outcome as the API answered them.
 *
 * Every request: admin enabled (else 404), the method guard, the admin gate with role `workbench` (Basic or a
 * signed-in SideFX identity, the shared lockout, X-Robots-Tag), private caching. Every POST, in this order, as
 * the editor's: same-origin -> content type -> bounded body (policy formBodyBytes) -> a signed form token bound
 * to the viewer -> the intent's input contract (contracts/workbench/input/) -> the service (./service.js).
 * Successful posts redirect (303) with a notice code (contracts/query/workbench.schema.json), and a move also
 * with where the conversation came from, so its notice can offer Undo. What the composer can't accept (an
 * empty or too long objective, a limit, a busy conversation, a form left open too long) is shown next to it with
 * the objective kept.
 *
 * Conversations are the signed-in person's own: the principal comes from the session, and an unknown
 * conversation or another person's answers 404 alike (W6). A viewer without a SideFX identity (break-glass)
 * has no principal: it sees the workbench but can't run (needs-identity) or keep anything; with SideFX sign-in
 * off, nothing can run (disabled). Views receive ctx.data exactly as contracts/workbench/view.schema.json
 * defines it, and never a credential: the bearer goes from the sealed session to the service only (H5, W3).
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
import { conversationOf, listOf, navOf, pollingOf, stateOf } from './view.js';
import { outcomesOf } from './outcomes.js';
import { createOutcomeViews } from './views.js';
import { createOutcomeViewsAdmin } from './views-admin.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {import('../../lib/workbench-paths.js').WorkbenchRoute} WorkbenchRoute */
/** @typedef {'objective'|'approve'|'cancel'|'restore'|'rename'|'move'|'pin'|'archive'|'delete'|'view-save'|'view-publish'|'view-restore'|'view-archive'} Intent */
/** @typedef {'empty'|'too-long'|'limit-conversations'|'limit-turns'|'busy'} ComposerError */
/** @typedef {{objective?: string, error?: ComposerError}} ComposerState */
/** @typedef {{intent: Intent, input: Record<string, string>, expired: boolean, composerError?: ComposerError}} Post */

/** The intents each route accepts (docs/workbench-plan.md section 5). @type {Partial<Record<WorkbenchRoute['kind'], Intent[]>>} */
const INTENTS = {
  home: ['objective'],
  project: ['objective'],
  conversation: ['objective', 'approve', 'cancel', 'restore', 'rename', 'move', 'pin', 'archive', 'delete'],
  'view-editor': ['view-save', 'view-publish', 'view-restore', 'view-archive'],
};

/** The bound of a page title (contracts/page-context.schema.json workbenchPage title). */
const PAGE_TITLE_MAX = 140;
/** The bound of the objective a refused composer shows again (contracts/workbench/view.schema.json composer). */
const SHOWN_OBJECTIVE_MAX = 8000;

/** At most `max` code points. @param {string} s @param {number} max */
const clip = (s, max) => (lengthOf(s) <= max ? s : Array.from(s).slice(0, max).join(''));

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
  const { config, gate, store, runs, estate, apiState, policy, copy, projects, renderer, http, respond, logger, tokens, endpoints, protocol, now, signOutForm, bearer } = deps;
  const paths = workbenchPaths(endpoints.adminWorkbench);
  const service = createWorkbenchService({ store, runs, estate, policy, logger, now });
  const lifecycle = createOutcomeViews({ store, policy: policy.outcomes, now, logger });
  const viewAdmin = createOutcomeViewsAdmin({ paths, lifecycle, policy: policy.outcomes, renderer, render, done });
  const privateHeaders = () => ({ 'Cache-Control': http.cacheControl.private });

  /** Form tokens are bound to the viewer who rendered the form. @param {Viewer} viewer */
  const formId = (viewer) => `workbench|${viewerKey(viewer)}`;

  /** Whose conversations: a SideFX identity's principal; a viewer without one keeps none. @param {Viewer} viewer */
  const principalOf = (viewer) => (viewer.kind === 'identity' ? viewer.principalId : null);

  /** @param {Viewer} viewer */
  const docsOf = async (viewer) => {
    const principal = principalOf(viewer);
    return principal ? service.list(principal) : [];
  };

  /** @param {string | null | undefined} id */
  const projectName = (id) => projects.find((p) => p.id === id)?.name;

  /** Who is signed in, as every workbench page shows it (contracts/identity/view.schema.json viewer). @param {Viewer} viewer */
  function viewerContext(viewer) {
    const signOut = signOutForm(viewer);
    return { kind: viewer.kind, name: viewer.name, roles: [...viewer.roles], ...(signOut ? { signOut } : {}) };
  }

  /** Whether this viewer can approve runs (view run). @param {Viewer} viewer */
  const runOf = (viewer) => (!runs ? { canRun: false, reason: 'disabled' } : viewer.kind !== 'identity' ? { canRun: false, reason: 'needs-identity' } : { canRun: true });

  /** @param {ComposerState} [state] */
  const composerOf = (state = {}) => ({
    maxChars: policy.limits.objectiveMaxChars,
    ...(state.objective ? { objective: state.objective } : {}),
    ...(state.error ? { error: state.error } : {}),
  });

  /** The objective a refused composer shows again, as typed. @param {unknown} raw */
  const shownAgain = (raw) => (typeof raw === 'string' ? clip(raw.replace(/\r\n?/g, '\n'), SHOWN_OBJECTIVE_MAX) : undefined);

  /**
   * What every workbench view receives.
   * @param {Viewer} viewer @param {any[]} docs @param {Record<string, any> | undefined} notice
   */
  function baseOf(viewer, docs, notice) {
    return {
      token: tokens.issue(formId(viewer)),
      nav: navOf(docs, projects, now()),
      network: { state: apiState(), capability: policy.ov3.capability, namespace: policy.ov3.namespace },
      ...(notice ? { notice } : {}),
    };
  }

  /**
   * The notice a redirect carried, with what the page needs to show it: the project a move names, and the post
   * that undoes the change while it still holds (only on the conversation it changed).
   * @param {Record<string, string>} query @param {any} [doc]
   */
  function noticeOf(query, doc) {
    if (!query.notice) return undefined;
    /** @type {Record<string, any>} */
    const notice = { code: query.notice };
    if (!doc) return notice;
    const from = query.from;
    if (query.notice === 'moved' && doc.projectId) {
      notice.project = projectName(doc.projectId);
      if (from && from !== doc.projectId) notice.undo = { intent: 'move', value: from };
    } else if (query.notice === 'removed' && doc.projectId === null && from && from !== 'none') {
      notice.project = projectName(from);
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
   * @param {'home'|'conversation'|'project'|'projects'|'capabilities'|'network'|'archived'|'views'|'view-editor'|'view-history'} kind @param {Record<string, any>} data
   * @param {{status?: number, title?: string}} [opts]
   */
  function render(req, res, url, viewer, kind, data, opts = {}) {
    const p = copy.pages[kind];
    const page = { path: url.pathname, key: `workbench-${kind}`, title: clip(opts.title ?? p.title, PAGE_TITLE_MAX), description: p.description, sitemap: false, noindex: true };
    return renderer.renderPage(req, res, url, page, { data, viewer: viewerContext(viewer) }, opts.status ?? 200, privateHeaders());
  }

  /** @param {Res} res @param {string} path @param {string} notice @param {Record<string, string>} [more] */
  function done(res, path, notice, more = {}) {
    return http.redirect(res, 303, paths.withQuery(path, { notice, ...more }));
  }

  /** @param {URL} url */
  const queryOf = (url) => readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, url.searchParams);

  /** @param {WorkbenchRoute} route */
  const isViewsRoute = (route) => route.kind === 'views' || route.kind === 'view-editor' || route.kind === 'view-history';

  // ------------------------------------------------------------------ pages

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer
   * @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number}} [state]
   */
  async function showHome(req, res, url, viewer, state = {}) {
    const docs = await docsOf(viewer);
    return render(req, res, url, viewer, 'home', { ...baseOf(viewer, docs, state.notice), run: runOf(viewer), composer: composerOf(state.composer) }, { status: state.status });
  }

  /**
   * A conversation, its running turns refreshed first (W4).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id
   * @param {{query?: Record<string, string>, notice?: Record<string, any>, composer?: ComposerState, status?: number}} [state]
   */
  async function showConversation(req, res, url, viewer, id, state = {}) {
    const principal = principalOf(viewer);
    const refreshed = principal ? await service.refresh(principal, id, bearer(req)) : null;
    if (!principal || !refreshed) return renderer.notFound(req, res, url);
    const { doc, live } = refreshed;
    const [docs, outcomes] = await Promise.all([
      service.list(principal),
      outcomesOf(doc.turns, principal, policy, lifecycle.published),
    ]);
    return render(
      req,
      res,
      url,
      viewer,
      'conversation',
      {
        ...baseOf(viewer, docs, state.notice ?? noticeOf(state.query ?? {}, doc)),
        run: runOf(viewer),
        composer: composerOf(state.composer),
        conversation: conversationOf(doc, live, outcomes),
        pollSeconds: policy.pollSeconds,
        polling: pollingOf(doc),
        confirmDelete: state.query?.confirm === 'delete',
      },
      { status: state.status, title: doc.title }
    );
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id
   * @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number}} [state]
   */
  async function showProject(req, res, url, viewer, id, state = {}) {
    const project = projects.find((p) => p.id === id);
    if (!project) return renderer.notFound(req, res, url);
    const docs = await docsOf(viewer);
    return render(
      req,
      res,
      url,
      viewer,
      'project',
      {
        ...baseOf(viewer, docs, state.notice),
        run: runOf(viewer),
        composer: composerOf(state.composer),
        project: { id: project.id, name: project.name, color: project.color, ...(project.description ? { description: project.description } : {}) },
        conversations: listOf(docs, (d) => d.projectId === project.id && !d.archived),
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
    const refreshed = principal ? await service.refresh(principal, id, bearer(req)) : null;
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
        return showHome(req, res, url, viewer, { notice: noticeOf(query) });
      case 'conversation':
        return showConversation(req, res, url, viewer, route.id, { query });
      case 'state':
        return sendState(req, res, url, viewer, route.id);
      case 'project':
        return showProject(req, res, url, viewer, route.id, { notice: noticeOf(query) });
      case 'projects':
      case 'capabilities':
        return render(req, res, url, viewer, route.kind, baseOf(viewer, await docsOf(viewer), noticeOf(query)));
      case 'network': {
        const docs = await docsOf(viewer);
        const principal = principalOf(viewer);
        return render(req, res, url, viewer, 'network', {
          ...baseOf(viewer, docs, noticeOf(query)),
          entry: { capability: policy.ov3.capability, namespace: policy.ov3.namespace, inputContract: policy.ov3.inputContract },
          catalog: await service.catalog(principal, principal ? bearer(req) : null),
          recent: listOf(docs, (d) => !d.archived && d.turns.some((/** @type {any} */ t) => t.runId), 10),
        });
      }
      case 'archived': {
        const docs = await docsOf(viewer);
        return render(req, res, url, viewer, 'archived', { ...baseOf(viewer, docs, noticeOf(query)), conversations: listOf(docs, (d) => d.archived) });
      }
      default:
        return renderer.notFound(req, res, url);
    }
  }

  // ------------------------------------------------------------------ POST pipeline

  /**
   * Why the composer can't take a post its contract refused only for the objective: blank, or longer than the
   * policy allows. Anything else (a control character, a missing field) is a bad request.
   * @param {Record<string, string>} input @param {Array<{instancePath: string}> | null | undefined} errors
   * @returns {ComposerError | undefined}
   */
  function composerErrorOf(input, errors) {
    if (typeof input.objective !== 'string' || !errors?.length || !errors.every((e) => e.instancePath === '/objective')) return undefined;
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
      respond.sendSimple(req, res, 403, protocol.forbidden.title, protocol.forbidden.text);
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
      respond.sendSimple(req, res, 403, protocol.forbidden.title, protocol.forbidden.text);
      return null;
    }
    const intent = /** @type {Intent} */ (fields.get('intent') ?? '');
    const input = Object.fromEntries(fields);
    const validate = allowed.includes(intent) ? /** @type {any} */ (inputValidators)[intent] : null;
    if (validate && validate(input)) return { intent, input, expired: !token.ok };
    const composerError = validate && intent === 'objective' ? composerErrorOf(input, validate.errors) : undefined;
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
   * An objective on the home or a project page: a new conversation, proposed for approval (nothing runs, W1).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {WorkbenchRoute} route @param {Post} post
   */
  async function postStart(req, res, url, viewer, route, post) {
    const inProject = route.kind === 'project' ? route.id : null;
    const back = inProject ? paths.project(inProject) : paths.home();
    /** @param {{notice?: Record<string, any>, composer?: ComposerState, status?: number}} state */
    const show = (state) => (inProject ? showProject(req, res, url, viewer, inProject, state) : showHome(req, res, url, viewer, state));
    const objective = shownAgain(post.input.objective);
    if (post.expired) return show({ notice: { code: 'expired' }, composer: { objective }, status: 422 });
    if (!runs) return done(res, back, 'disabled');
    const principal = principalOf(viewer);
    if (!principal) return done(res, back, 'needs-identity');
    if (post.composerError) return show({ composer: { objective, error: post.composerError }, status: 422 });
    const started = await service.start(principal, { objective: post.input.objective, projectId: post.input.project ?? inProject });
    if (started.disposition === 'created') return done(res, paths.conversation(started.conversationId), 'created');
    return show({ composer: { objective, error: started.disposition }, status: 422 });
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
      return done(res, at, 'expired');
    }
    switch (intent) {
      case 'objective': {
        const objective = shownAgain(input.objective);
        if (post.composerError) return show({ composer: { objective, error: post.composerError }, status: 422 });
        const verdict = await service.followUp(principal, id, input.objective);
        if (verdict === 'not-found') return renderer.notFound(req, res, url);
        if (verdict === 'added') return done(res, at, 'added');
        if (verdict === 'conflict') return show({ notice: { code: 'conflict' }, composer: { objective }, status: 409 });
        return show({ composer: { objective, error: verdict }, status: verdict === 'busy' ? 409 : 422 });
      }
      case 'approve':
        return answer(await service.approve(principal, id, input.turn, bearer(req)));
      case 'cancel':
        return answer(await service.cancel(principal, id, input.turn));
      case 'restore':
        return answer(await service.restore(principal, id, input.turn));
      case 'rename':
        return answer(await service.rename(principal, id, input.title));
      case 'move': {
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

  /** @param {Req} req @param {Res} res @param {URL} url @param {WorkbenchRoute} route @param {Viewer} viewer */
  async function post(req, res, url, route, viewer) {
    const posted = await readPost(req, res, viewer, INTENTS[route.kind] ?? [], policy.formBodyBytes);
    if (!posted) return;
    if (route.kind === 'conversation') return postConversation(req, res, url, viewer, route.id, posted);
    if (route.kind === 'project' && !projects.some((p) => p.id === route.id)) return renderer.notFound(req, res, url);
    return postStart(req, res, url, viewer, route, posted);
  }

  /** Methods each route answers. @param {WorkbenchRoute | null} route */
  const methodsFor = (route) => (route && INTENTS[route.kind] ? ['GET', 'HEAD', 'POST'] : ['GET', 'HEAD']);

  return {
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
        return viewAdmin({ req, res, url, viewer, route: viewRoute, query, post: posted, docs, base: baseOf(viewer, docs, noticeOf(query)) });
      }
      return req.method === 'POST' ? post(req, res, url, route, viewer) : get(req, res, url, route, viewer);
    },
  };
}

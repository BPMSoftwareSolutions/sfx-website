// @ts-check
/**
 * Composition root for the SideFX website.
 *
 *   const app = createApp({ config, store, content, logger });
 *   http.createServer(app.handler).listen(config.port);
 *
 * This is the ONLY server module that imports content (Ring 2). It reads the page registry, lead
 * forms, careers, changelog and messages, and injects them into the server modules in src/server/,
 * which never import content or views themselves (test/invariants/deps.test.js):
 *
 *   server/router.js    request lifecycle and dispatch
 *   server/render.js    PageContext, view rendering, 404/500
 *   server/respond.js   protocol pages and the method guard
 *   server/forms.js     lead-form pipeline (anti-abuse order is a security invariant)
 *   server/admin-auth.js the admin gate: Basic auth and the lockout shared by everything under /admin
 *   server/admin.js     lead listing, CSV export
 *   server/health.js    /healthz, /healthz/ready
 *   server/feeds.js     robots.txt, sitemap.xml, Atom changelog
 *   server/cms/         publishing service (lifecycle, visibility), public delivery, editor interface
 *
 * Views are loaded lazily through `loadView(key)` (default: import src/views/pages/<key>.js),
 * which tests replace with stubs.
 *
 * Policy: every security header, CSP directive, cache class, compression level, static content type,
 * request/limiter bound, admin limit and timeout comes from src/policy/http.json; system endpoint paths
 * from src/policy/endpoints.json; robots rules from src/policy/crawlers.json. Each is validated against
 * its contract (contracts/policy/*.schema.json, which encode the invariants) when imported, so an
 * invalid policy stops the server at startup; this root injects them. No module below holds a policy
 * literal.
 */
import path from 'node:path';
import { ROOT_DIR } from './config.js';
import { pages, errorPages, findPage, thanksPath, site } from './content/site.js';
import { forms, formIds, validationMessage } from './content/forms.js';
import { entries as changelogEntries } from './content/changelog.js';
import { contentExists, loadContent } from './content/load.js';
import { articlesCopy } from './content/articles.js';
import { validators } from './generated/lead-forms.js';
import { schemas as querySchemas } from './generated/query.js';
import { httpPolicy } from './policy/http.js';
import { cmsPolicy } from './policy/cms.js';
import { designsPolicy } from './policy/designs.js';
import { createDesignHost } from './server/workbench/design-host.js';
import { endpoints } from './policy/endpoints.js';
import { crawlerPolicy } from './policy/crawlers.js';
import { sfxApiPolicy } from './policy/sfx-api.js';
import { accessPolicy } from './policy/access.js';
import { estateReadingsPolicy } from './policy/estate-readings.js';
import { workbenchPolicy } from './policy/workbench.js';
import { learningWorkspacePlacements, workspaceCoachPolicy, workspaceCoaches, workspaceLayer } from './policy/workspace.js';
import { estateDatabasePolicy } from './policy/estate-database.js';
import { createEstateDatabase } from './server/workbench/estate-database.js';
import { estateAuthoringPolicy } from './policy/estate-authoring.js';
import { createEstateAuthoring } from './server/workbench/estate-authoring.js';
import { estateKinds, estateSettings, pageCatalog as estatePageCatalog } from './policy/workbench-estate.js';
import { workbenchCopy, workbenchProjects, workbenchServices, workbenchProviders, workbenchPrograms, composeCopy, authorCopy, machineryCopy, declareCopy, libraryCopy, designsCopy, learningCopy, learningCatalog, learningSources, learningHints, learningReferences, learningCaseStudy, learningLabs, learningModules } from './content/workbench.js';
import { learningSourcePolicy, sourceLanguage, fenceLanguage } from './policy/learning-source.js';
// The studio's teaching diagrams: laid out, linted and checked against the catalog when the app loads; a violation stops the server (src/policy/learning-diagram.js).
import { learningDiagrams } from './policy/learning-diagram.js';
import { createSfxApiClient } from './sfx-api/client.js';
import { createIdentity } from './sfx-api/identity.js';
import { createEstate, estateExample } from './sfx-api/estate.js';
import { createRuns } from './sfx-api/runs.js';
import { createStreamReader } from './sfx-api/stream.js';
import { createRunEvidence } from './sfx-api/events.js';
import { createSealer } from './lib/seal.js';
import { createSessions } from './server/session.js';
import { createSignIn } from './server/sign-in.js';
import { createSignOutForm } from './server/viewer.js';
import { createHttp } from './lib/http.js';
import { createStaticAssets } from './lib/static.js';
import { createResponseClasses, createSecurityHeaders } from './lib/security.js';
import { createRateLimiter } from './lib/rate-limit.js';
import { createFormTokens } from './lib/form-token.js';
import { ViewNotFoundError, defaultViewLoader as moduleViewLoader } from './server/views.js';
import { parseUrl } from './server/url.js';
import { createResponder } from './server/respond.js';
import { createRenderer } from './server/render.js';
import { assertPrefillRules, createFormPipeline } from './server/forms.js';
import { createAdmin } from './server/admin.js';
import { createAdminGate } from './server/admin-auth.js';
import { createHealth } from './server/health.js';
import { createFeeds } from './server/feeds.js';
import { createHandler } from './server/router.js';
import { createCms } from './server/cms/service.js';
import { createCmsPublic } from './server/cms/public.js';
import { createMarks } from './server/cms/marks.js';
import { createCmsAdmin } from './server/cms/admin.js';
import { createReadings } from './server/cms/readings.js';
import { createWorkbenchAdmin } from './server/workbench/admin.js';

export { ViewNotFoundError, parseUrl };

/**
 * The production view loader: a page's module (src/views/pages/<key>.js) when it has code, otherwise its
 * content file (src/content/pages/<key>.json). A page made only of blocks is data alone. The block renderer
 * is loaded on first use, like every view.
 * @returns {ViewLoader}
 */
export function defaultViewLoader() {
  return moduleViewLoader(undefined, {
    contentView: async (key) => (await import('./views/blocks/page.js')).contentPageView(key),
  });
}

/** @typedef {import('./server/views.js').ViewLoader} ViewLoader */
/** @typedef {import('./server/forms.js').Notices} Notices */

/**
 * Server and admin copy (contracts/content/messages.schema.json).
 * @typedef {{
 *   notices: Notices,
 *   protocol: import('./server/respond.js').RespondCopy & import('./server/render.js').RenderCopy & {
 *     badRequest: {title: string, text: string},
 *     forbidden: {title: string, text: string},
 *     unsupportedEncoding: {title: string, text: string},
 *   },
 *   admin: import('./server/admin.js').AdminCopy & import('./server/admin-auth.js').GateCopy,
 * }} Messages
 */

/** @type {Messages} */
const messages = loadContent('messages.json');

/** Content-management interface copy (contracts/content/cms-admin.schema.json); the server uses the page titles. */
const cmsAdminCopy = loadContent('cms-admin.json');

/** Admin sign-in copy (contracts/content/identity.schema.json): page titles, outcome messages, the break-glass challenge. */
const identityCopy = loadContent('identity.json');

/** The registered page that lists the articles collection; articles live at <its path>/<slug>. */
const articlesPath = pages.find((p) => p.collection === 'articles')?.path ?? null;

/**
 * The estate reading kinds each content page cites (contracts/content/evidence.schema.json estate-reading, an
 * evidence record {kind: 'estate-reading', reading: <kind>} anywhere in its blocks), by page key. Only these pages
 * read the stored readings while rendering.
 * @type {ReadonlyMap<string, ReadonlySet<string>>}
 */
const READING_CITATIONS = new Map(
  pages
    .filter((p) => contentExists(`pages/${p.key}.json`))
    .map((p) => /** @type {const} */ ([p.key, citedReadings(loadContent(`pages/${p.key}.json`))]))
    .filter(([, kinds]) => kinds.size > 0)
);

/**
 * Every estate reading kind a content value cites (also the observation tests' and guards' source for which pages cite one).
 * @param {unknown} value @param {Set<string>} [out]
 * @returns {Set<string>}
 */
export function citedReadings(value, out = new Set()) {
  if (Array.isArray(value)) for (const v of value) citedReadings(v, out);
  else if (value !== null && typeof value === 'object') {
    const v = /** @type {Record<string, unknown>} */ (value);
    if (v.kind === 'estate-reading' && typeof v.reading === 'string') out.add(v.reading);
    for (const child of Object.values(v)) citedReadings(child, out);
  }
  return out;
}

// Cross-contract check (route prefill rules vs lead-form and query contracts): fail fast at startup.
assertPrefillRules(pages, forms, /** @type {any} */ (querySchemas));

/** Form-level messages rendered by the form views as `ctx.form.notice` (copy: src/content/messages.json). */
export const NOTICES = messages.notices;

/**
 * @param {{
 *   config: import('./config.js').Config,
 *   store: import('./store/keys.js').LeadStore,
 *   content: import('./store/content/documents.js').ContentStore,
 *   logger: import('./lib/logger.js').Logger,
 *   loadView?: ViewLoader,
 *   publicDir?: string,
 *   now?: () => number,
 *   sfxApiPolicy?: import('./policy/sfx-api.js').SfxApiPolicy,
 *   accessPolicy?: import('./policy/access.js').AccessPolicy,
 *   estateReadingsPolicy?: import('./policy/estate-readings.js').EstateReadingsPolicy,
 *   workbenchPolicy?: import('./policy/workbench.js').WorkbenchPolicy,
 *   estateDatabase?: import('./server/workbench/estate-database.js').EstateDatabase,
 *   estateAuthoring?: ReturnType<typeof import('./server/workbench/estate-authoring.js').createEstateAuthoring>,
 *   learningSources?: Readonly<Record<string, string>>,
 *   designsRoot?: string,
 * }} opts  designsRoot: tests only, a folder holding a designs folder of its own in place of the repository's (policy/designs).
 *   sfxApiPolicy: tests only, e.g. a short timeout against the fake API; it must satisfy
 *   contracts/policy/sfx-api.schema.json like the shipped file (test/helpers/sfx-api.js checks it).
 *   accessPolicy: tests only, e.g. admitting the fake API's account; it must satisfy
 *   contracts/policy/access.schema.json like the shipped file (test/helpers/identity.js checks it)
 *   estateReadingsPolicy: tests only, e.g. no kinds; it must satisfy contracts/policy/estate-readings.schema.json
 *   workbenchPolicy: tests only, e.g. small limits; it must satisfy contracts/policy/workbench.schema.json
 *   estateDatabase: tests only, a stand-in for the estate's own database (src/server/workbench/estate-database.js)
 *   estateAuthoring: tests only, a stand-in for the consumer's own authoring (src/server/workbench/estate-authoring.js)
 *   learningSources: tests only, retained course source objects by digest (content/workbench-learning-sources), so a
 *   observation run sees a held or a missing file drawn as one
 */
export function createApp(opts) {
  const { config, store, content, logger } = opts;
  const now = opts.now ?? Date.now;
  const loadView = opts.loadView ?? defaultViewLoader();
  const http = createHttp(httpPolicy);
  const assets = createStaticAssets(opts.publicDir ?? path.join(ROOT_DIR, 'public'), { dev: !config.isProduction, policy: httpPolicy });
  const startedAt = now();
  const copy = messages.protocol;

  const respond = createResponder({ http, assetUrl: assets.url, stylesheet: endpoints.stylesheet, siteName: site.name, copy });
  // The header's "Sign in" link, the same for every visitor, whenever admin has a way in: SideFX sign-in
  // (SFX_API_ORIGIN, which the env contract pairs with SESSION_KEY) or the admin password. The sign-in endpoint
  // decides where it leads: its page, or the Basic challenge while SideFX sign-in is off.
  const signInHref = config.sfxApi.origin || config.adminPassword ? endpoints.adminSignIn : null;
  // The declared SideFX API (docs/sfx-api-integration-plan.md): admin sign-in with a SideFX identity is enabled
  // exactly when SFX_API_ORIGIN is set; the env contract then requires SESSION_KEY. Unset, admin is Basic only.
  const apiPolicy = opts.sfxApiPolicy ?? sfxApiPolicy;
  const apiClient = config.sfxApi.origin ? createSfxApiClient({ origin: config.sfxApi.origin, policy: apiPolicy, logger, now }) : null;
  const identity = apiClient ? createIdentity({ client: apiClient, now }) : null;
  const estate = apiClient ? createEstate({ client: apiClient }) : null;
  // Estate readings (plan section 4.6): captured by an editor with their own session, rendered from the store.
  const readings = createReadings({
    store: content,
    estate,
    policy: opts.estateReadingsPolicy ?? estateReadingsPolicy,
    api: { prefix: apiPolicy.prefix, operations: apiPolicy.operations },
    origin: config.sfxApi.origin ?? null,
    example: estateExample,
    ttlSeconds: cmsPolicy.cache.publicTtlSeconds,
    logger,
    now,
  });
  // A page whose content cites an estate reading renders its latest stored value: from the store, never the API.
  /** @param {import('./content/site.js').PageDef} page */
  const pageReadings = async (page) => {
    const cited = READING_CITATIONS.get(page.key);
    if (!cited) return undefined;
    const latest = await readings.latest();
    return Object.fromEntries([...cited].filter((kind) => Object.hasOwn(latest, kind)).map((kind) => [kind, latest[kind]]));
  };
  const renderer = createRenderer({ http, loadView, assetUrl: assets.url, siteUrl: config.siteUrl, logger, errorPages, respond, copy, signInHref, pageReadings });

  const formPipeline = createFormPipeline({
    config,
    http,
    policy: httpPolicy.limits,
    forms,
    validators,
    validationMessage,
    thanksPath,
    tokens: createFormTokens({
      secret: config.formSecret,
      minSeconds: config.formMinSeconds,
      maxAgeSeconds: httpPolicy.formTokens.maxAgeSeconds,
      maxClockSkewSeconds: httpPolicy.formTokens.maxClockSkewSeconds,
      now,
    }),
    limiter: createRateLimiter({
      max: config.rateLimitMax,
      windowMs: config.rateLimitWindowSeconds * 1000,
      maxKeys: httpPolicy.limits.rateLimiterMaxKeys,
      now,
    }),
    store,
    logger,
    now,
    notices: NOTICES,
    copy,
    renderer,
    respond,
  });

  const cms = createCms({ store: content, policy: cmsPolicy, mediaPath: endpoints.media, logger, now });
  // Product logos named by reference (collection marks; designs/marks), served beside media.
  const marks = createMarks({ store: content, extensions: cmsPolicy.media.extensions, path: endpoints.marks, ttlSeconds: cmsPolicy.cache.publicTtlSeconds, now, logger });
  // The site date: the sitemap's lastmod for registered pages, and the feeds' date when they are empty.
  const lastmod = new Date(startedAt).toISOString().slice(0, 10);
  const cmsPublic = createCmsPublic({
    cms,
    marks,
    http,
    renderer,
    policy: cmsPolicy,
    endpoints,
    articlesPath,
    siteName: site.name,
    feedCopy: articlesCopy.feed,
    lastmod,
  });
  const sealer = config.sfxApi.sessionKey
    ? createSealer({ keys: [config.sfxApi.sessionKey, ...(config.sfxApi.previousSessionKey ? [config.sfxApi.previousSessionKey] : [])] })
    : null;
  const sessions = createSessions({ policy: apiPolicy.session, sealer, identity, access: opts.accessPolicy ?? accessPolicy, config, logger, now });
  const gate = createAdminGate({ config, logger, policy: httpPolicy, now, copy: messages.admin, respond, http, sessions, endpoints, identityCopy });
  // Sign-out forms: issued on every admin and editor page, verified by the sign-out post (bound to the viewer).
  const signOutTokens = createFormTokens({
    secret: config.formSecret,
    minSeconds: 0,
    maxAgeSeconds: httpPolicy.formTokens.maxAgeSeconds,
    maxClockSkewSeconds: httpPolicy.formTokens.maxClockSkewSeconds,
    now,
  });
  const signOutForm = createSignOutForm({ tokens: signOutTokens, action: endpoints.adminSignOut });
  // The viewer's own API bearer, for an estate read or an objective run: only from a sealed identity session,
  // never from the request (plan H5). Null for a viewer without a SideFX session.
  /** @param {import('node:http').IncomingMessage} req */
  const identityBearer = (req) => {
    const p = sessions.peek(req);
    return p?.kind === 'identity' ? p.token : null;
  };
  // When the viewer's identity session ends: a workbench follower holding their bearer stops by then (X11).
  /** @param {import('node:http').IncomingMessage} req */
  const identityExpiry = (req) => {
    const p = sessions.peek(req);
    return p?.kind === 'identity' ? Date.parse(p.expiresAt) : null;
  };
  const signIn = createSignIn({
    sessions,
    renderer,
    signOutTokens,
    identity,
    gate,
    config,
    http,
    respond,
    logger,
    endpoints,
    copy: identityCopy,
    protocol: copy,
    policy: apiPolicy.signIn,
    robots: httpPolicy.headers.privateRobots,
  });
  const cmsAdmin = createCmsAdmin({
    config,
    gate,
    cms,
    http,
    renderer,
    respond,
    logger,
    // Editor forms: signed like lead forms, bound to the signed-in editor, no minimum fill time.
    tokens: createFormTokens({
      secret: config.formSecret,
      minSeconds: 0,
      maxAgeSeconds: httpPolicy.formTokens.maxAgeSeconds,
      maxClockSkewSeconds: httpPolicy.formTokens.maxClockSkewSeconds,
      now,
    }),
    policy: cmsPolicy,
    endpoints,
    articlesPath,
    copy: cmsAdminCopy,
    protocol: copy,
    now,
    signOutForm,
    readings,
    editorBearer: identityBearer,
  });
  // The agentic workbench (docs/workbench-plan.md): objectives a person approves run on OV3 with their own session.
  const activeWorkbenchPolicy = opts.workbenchPolicy ?? workbenchPolicy;
  // The SideFX API functions the GCP integration's journey is handed (docs/gcp-integration-plan.md 6.2): reads only.
  // Only this root imports the API client (G1), and it hands each part exactly the reads it needs, so the follower,
  // the declarations and the review can never reach an admission (X2). The stream's bounds are policy/workbench
  // observe's; the events read's decoded bound is policy/sfx-api readRunEvents'. The actions engine alone is handed the
  // admission of an approved declared action (A1): the shipped policy declares retrieve-page, the review's Page tab
  // retrieving the delivered page through the estate capability read-retained-artifact (U8). The review reads that
  // approved run's output through the established run output read, never a Host read of its own.
  const evidenceReads = apiClient ? createRunEvidence({ client: apiClient, maxDecodedBytes: apiPolicy.operations.readRunEvents.maxDecodedBytes, logger }) : null;
  const objectiveRuns = apiClient ? createRuns({ client: apiClient, policy: activeWorkbenchPolicy }) : null;
  // The incident operations (docs/incident-operations-plan.md 7.1, 7.4) add no Host operation: their business reads are
  // declared estate capabilities, admitted through the actions engine's admission and kept as captures, and the person's
  // advisory is carried in their own run's events and output (the boundary correction of 2026-11-14). The run pages' four
  // reads are published (7.8): the run, its output, its retained events and the retained run, handed to the runs module
  // as read functions only (X2 by injection).
  /** @type {import('./server/workbench/admin.js').WorkbenchApi} */
  const workbenchApi = {
    openStream: apiClient ? createStreamReader({ client: apiClient, bounds: activeWorkbenchPolicy.observe, logger, now }) : null,
    declarations: estate
      ? {
          readCatalog: (token) => estate.read('readCircuits', token),
          readDetails: (req) => estate.readDetails(req),
          readInspection: (req) => estate.readInspection(req),
          // The Capability Composer's expanded cards read a capability's circuit (docs/capability-composer-plan.md 3.5).
          readScenario: (req) => estate.readScenario(req),
        }
      : null,
    review: evidenceReads
      ? {
          readEvents: (req) => evidenceReads.readEvents(req),
          readGraph: (req) => evidenceReads.readGraph(req),
          readOutput: (req) => /** @type {NonNullable<typeof objectiveRuns>} */ (objectiveRuns).readOutput(req),
        }
      : null,
    // A1 (person track, shared edit): the one admission of an approved declared action, handed to the actions engine only
    // (src/server/workbench/actions.js); what it may admit is the policy's actions (X8): retrieve-page in the shipped file.
    admitAction: objectiveRuns ? (req) => objectiveRuns.admitAction(req) : null,
    // What a declared action's body contract requires of its payload (the review's retrieval takes it from the outcome, U8).
    payloadOf: objectiveRuns ? (actionId) => objectiveRuns.payloadMembers(actionId) : null,
    runReads:
      objectiveRuns && evidenceReads
        ? {
            readRun: (req) => objectiveRuns.read(req),
            readOutput: (req) => objectiveRuns.readOutput(req),
            readEvents: (req) => evidenceReads.readEvents(req),
            readRetainedRun: (req) => evidenceReads.readRetainedRun(req),
          }
        : null,
  };
  // Authoring in the estate's own database, without the estate (the owner, 2026-11-17): the same declared change the
  // promotion turn sends, compiled and applied by the estate's own procedures there.
  const estateDatabase =
    opts.estateDatabase ??
    createEstateDatabase({
      connection: config.estateDatabase,
      identity: config.identity,
      clientId: config.storage.clientId,
      policy: estateDatabasePolicy,
      change: activeWorkbenchPolicy.compose.promotion.change,
      logger,
    });
  // The consumer's own deterministic authoring (the owner, 2026-11-17: the foundational invariant that depends on
  // nothing in the estate): a promotion's capability, written into the estate database by the consumer's own SQL.
  const estateAuthoring =
    opts.estateAuthoring ??
    createEstateAuthoring({
      connection: config.estateDatabase,
      identity: config.identity,
      clientId: config.storage.clientId,
      policy: estateAuthoringPolicy,
      logger,
    });
  const workbench = createWorkbenchAdmin({
    config,
    gate,
    store: content,
    runs: objectiveRuns,
    estate,
    estateDatabase,
    estateAuthoring,
    api: workbenchApi,
    apiState: () => (apiClient ? apiClient.last() : 'disabled'),
    policy: activeWorkbenchPolicy,
    copy: workbenchCopy,
    composeCopy,
    // The Composer's Spatial view data (policy/workbench-estate): the kinds, the scene's settings and the page catalog.
    estateScene: { kinds: estateKinds, settings: estateSettings, pageCatalog: estatePageCatalog },
    authorCopy,
    declareCopy,
    // The logo library (designs/marks): the marks the content store holds, its words and its page size (policy/cms marks).
    libraryCopy,
    marks,
    marksPageSize: cmsPolicy.marks.pageSize,
    // Workbench › Designs (policy/designs): the repository's designs, served on this machine when one is opened. The deployed image carries
    // no designs folder, so there it has nothing to list or start; an observation run may hand in another root.
    designsCopy,
    designHost: createDesignHost({ root: opts.designsRoot ?? ROOT_DIR, policy: designsPolicy, logger }),
    designsPolicy,
    learningCopy,
    learningCatalog,
    // The course source the image retains (content/workbench-learning-sources); an observation run may hand in other objects to
    // see a held or a missing file drawn as one.
    learningSources: opts.learningSources ?? learningSources,
    learningSourcePolicy,
    learningSourceLanguage: sourceLanguage,
    // The code tooltips' glossary (content/workbench-learning-hints), checked against the reader's languages at startup.
    learningHints,
    learningReferences,
    learningCaseStudy,
    learningLabs,
    // The modules taught to the authoring standard (content/workbench-learning-module), checked against what they name at startup.
    learningModules,
    learningDiagrams,
    learningFenceLanguage: fenceLanguage,
    learningWorkspacePlacements,
    workspaceLayer,
    // The coaches of the workspaces that have one, and the coach's policy: its model binding, its stations and every word it says.
    workspaceCoaches,
    workspaceCoachPolicy,
    projects: workbenchProjects,
    services: workbenchServices,
    providers: workbenchProviders,
    programs: workbenchPrograms,
    // Track PA: the words a program decision's conversation is titled with (content/workbench-machinery program.decision).
    programWords: machineryCopy.program.decision,
    renderer,
    http,
    respond,
    logger,
    // Workbench forms: signed like editor forms, bound to the signed-in viewer, no minimum fill time.
    tokens: createFormTokens({
      secret: config.formSecret,
      minSeconds: 0,
      maxAgeSeconds: httpPolicy.formTokens.maxAgeSeconds,
      maxClockSkewSeconds: httpPolicy.formTokens.maxClockSkewSeconds,
      now,
    }),
    endpoints,
    protocol: copy,
    now,
    signOutForm,
    bearer: identityBearer,
    sessionExpiry: identityExpiry,
    // The review page and the delivered document it frames (GD12): their own headers over the site-wide ones.
    responseClasses: createResponseClasses({ isProduction: config.isProduction, policy: httpPolicy }),
  });
  // A person's session ending anywhere on this site stops their workbench followers (X11).
  sessions.onEnd((principalId) => workbench.sessionEnded(principalId));

  const handler = createHandler({
    config,
    endpoints,
    http,
    logger,
    assets,
    applySecurityHeaders: createSecurityHeaders({ isProduction: config.isProduction, policy: httpPolicy }),
    findPage,
    hasForm: (formId) => Object.hasOwn(forms, formId),
    copy,
    respond,
    renderer,
    forms: formPipeline,
    admin: createAdmin({ config, gate, store, logger, http, policy: httpPolicy, endpoints, now, formIds, forms, copy: messages.admin, renderer, respond, signOutForm }),
    health: createHealth({ config, store, content, logger, http, policy: httpPolicy.health, endpoints, now, startedAt, identity }),
    feeds: createFeeds({
      pages,
      changelogEntries,
      crawlers: crawlerPolicy,
      sitemapPath: endpoints.sitemap,
      siteName: site.name,
      lastmod,
      origin: renderer.origin,
      http,
      contentUrls: cmsPublic.contentUrls,
    }),
    cms: { listing: cmsPublic.listing, item: cmsPublic.item, media: cmsPublic.media, marks: cmsPublic.marks, feed: cmsPublic.feed, admin: cmsAdmin },
    signIn,
    workbench,
  });

  return { handler, assets, store, content, cms, cmsPublic, marks, readings, config };
}

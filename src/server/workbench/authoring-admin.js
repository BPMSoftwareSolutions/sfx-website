// @ts-check
/**
 * The capability drafts' routes under the adminWorkbench endpoint (docs/capability-authoring-port-assessment.md;
 * Ring 0): /author (the person's drafts: start one, import a document) and /author/{draftId} (one draft: its feature,
 * contracts, mechanic and proof forms, its candidate as constructed, the estate checks, its revisions and document).
 * src/server/workbench/admin.js has already run the admin gate (role workbench), the method guard and, for a post, the
 * editor's pipeline (same-origin, content type, body limit, a signed token bound to the viewer, the intent's input
 * contract); a post refused only for what was typed arrives with its fields, and the page is shown again with them.
 *
 * Every post redirects (Post/Redirect/Get) with a notice code (query/workbench-author); the page data is
 * workbench/author-view. A draft is its owner's: the principal comes from the session, and an unknown draft and another
 * person's both answer 404 (W6). Nothing here admits a run: a check is a proposed turn (X2, W1).
 *
 * One draft's view data is the core members built here and the members of its three parts, each built by its owner's
 * module from one ViewContext (src/server/workbench/authoring.js): authoring.requests.view (workbench/author/requests),
 * authoring.evidence.view (workbench/author/checks) and authoring.profiles.view (workbench/author/profile). The
 * author-forms post goes to authoring.profiles.select.
 */
import { readQuery } from '../../lib/validate.js';
import { construct, featureText } from '../../lib/authoring.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { validate as validateDocument } from '../../generated/validators/workbench-authoring-document.js';
import { createComposeRecords } from './compose-records.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {import('../../lib/authoring.js').AuthoringDocument} AuthoringDocument */
/** @typedef {{kind: 'author-list'} | {kind: 'author', id: string}} AuthorRoute */
/**
 * @typedef {{
 *   req: Req, res: Res, url: URL, viewer: Viewer, route: AuthorRoute,
 *   post: {intent: string, input: Record<string, string>, expired: boolean, fieldErrors?: string[]} | undefined,
 *   base: Record<string, any>, run: {canRun: boolean, reason?: 'disabled'|'needs-identity'},
 *   principal: string | null, token: string | null,
 * }} AuthorCtx
 */

/** The intents each route accepts. */
export const AUTHOR_INTENTS = Object.freeze({
  'author-list': ['author-new', 'author-import'],
  author: ['author-rename', 'author-delete', 'author-feature', 'author-contracts', 'author-mechanic', 'author-case', 'author-case-remove', 'author-restore', 'author-copy', 'author-check', 'author-forms', 'author-proposal', 'author-apply', 'author-invoke'],
});

/** The members of a post that are what was typed (a refusal for anything else is a bad request). */
export const AUTHOR_TYPED = Object.freeze(new Set(['title', 'document', 'capabilityId', 'featureIntent', 'outcome', 'inquiries', 'given', 'when', 'then', 'inputContractId', 'inputSchema', 'outputContractId', 'outputSchema', 'variants', 'profile', 'language', 'provider', 'mediaType', 'source', 'references', 'name', 'input', 'expectPath', 'expectEquals']));

/** @param {{kind: string}} route @returns {route is AuthorRoute} */
export const isAuthorRoute = (route) => route.kind === 'author-list' || route.kind === 'author';

/** Which form each intent's error belongs to on its page. */
const FORM = Object.freeze({
  'author-new': 'new', 'author-import': 'import', 'author-rename': 'rename', 'author-feature': 'feature', 'author-contracts': 'contracts',
  'author-mechanic': 'mechanic', 'author-case': 'case', 'author-copy': 'copy',
});
/** The revision a post's by names (workbench/authoring-revision by). */
const BY = Object.freeze({ 'author-feature': 'feature', 'author-contracts': 'contracts', 'author-mechanic': 'mechanic', 'author-case': 'case', 'author-case-remove': 'case-remove' });

/** A blank form field is a member not written. @param {string | undefined} v */
const given = (v) => (v === undefined || v === '' ? undefined : v);
/** Lines of a textarea, blank ones left out. @param {string | undefined} v */
const linesOf = (v) => (v ?? '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');

/**
 * @param {{
 *   paths: ReturnType<typeof import('../../lib/workbench-paths.js').workbenchPaths>,
 *   authoring: import('./authoring.js').Authoring,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   authorCopy: any,
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: 'author-list'|'author', page: {title: string, description: string}, data: Record<string, any>, status?: number) => unknown,
 *   redirect: (res: Res, path: string) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 *   published: (contractId: string) => Promise<any>,
 * }} deps
 */
export function createAuthorAdmin({ paths, authoring, policy, authorCopy, renderPage, redirect, notFound, published }) {
  const records = createComposeRecords({ policy, published });
  const bounds = policy.authoring;
  const words = authorCopy;

  /** @param {Res} res @param {string} path @param {string} notice @param {Record<string, string>} [more] */
  const done = (res, path, notice, more = {}) => redirect(res, paths.withQuery(path, { notice, ...more }));
  /** @param {URL} url */
  const queryOf = (url) => /** @type {Record<string, string>} */ (readQuery(/** @type {any} */ (querySchemas)['workbench-author'], /** @type {any} */ (queryValidators)['workbench-author'], url.searchParams));
  /** @param {Record<string, any>} base @param {Record<string, string>} query */
  const withNotice = (base, query) => {
    const { notice: _drop, ...rest } = base;
    return { ...rest, ...(query.notice ? { notice: { code: query.notice } } : {}) };
  };

  // ------------------------------------------------------------------ the list

  /** @param {any} doc */
  const summaryOf = (doc) => ({
    id: doc.draftId,
    title: doc.title,
    ...(doc.document.feature.capabilityId ? { capabilityId: doc.document.feature.capabilityId } : {}),
    ...(doc.document.profile ? { profile: doc.document.profile.id } : {}),
    revision: doc.revision,
    updatedAt: doc.updatedAt,
    digest: doc.candidate.digest,
    complete: doc.candidate.complete,
    diagnostics: doc.candidate.diagnostics.length,
    ...(doc.origin ? { origin: doc.origin.kind } : {}),
  });

  /** @param {AuthorCtx} ctx @param {Record<string, any>} [error] @param {number} [status] @param {string} [notice] a refusal's own notice */
  async function showList(ctx, error, status, notice) {
    /** @type {Record<string, string>} */
    const query = notice ? { notice } : queryOf(ctx.url);
    const rows = ctx.principal ? await authoring.list(ctx.principal) : [];
    const drafts = rows.map((r) => r.doc).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0)).map(summaryOf);
    const shown = !ctx.principal && !query.notice ? { notice: 'needs-identity' } : query;
    const data = {
      ...withNotice(ctx.base, shown),
      run: ctx.run,
      drafts,
      limits: { drafts: bounds.draftsPerPrincipal, titleMaxChars: bounds.titleMaxChars, importMaxChars: bounds.importMaxChars },
      ...(error ? { error } : {}),
    };
    return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'author-list', words.pages['author-list'], data, status);
  }

  // ------------------------------------------------------------------ one draft

  /**
   * @param {AuthorCtx} ctx @param {string} draftId
   * @param {{error?: Record<string, any>, status?: number}} [state]
   */
  async function showDraft(ctx, draftId, state = {}) {
    if (!ctx.principal) return notFound(ctx.req, ctx.res, ctx.url);
    const query = state.error ? {} : queryOf(ctx.url);
    const row = await authoring.get(ctx.principal, draftId);
    if (!row) return notFound(ctx.req, ctx.res, ctx.url);
    const kept = await authoring.revisions(ctx.principal, draftId);
    const viewingRevision = query.revision !== undefined ? Number(query.revision) : undefined;
    const viewed = viewingRevision !== undefined && viewingRevision !== row.doc.revision ? kept.find((r) => r.revision === viewingRevision) : undefined;
    if (viewingRevision !== undefined && viewingRevision !== row.doc.revision && !viewed) return done(ctx.res, paths.authorDraft(draftId), 'not-found');
    // The checks are read first: kept evidence (and what the profiles make of a profile check's) is written to the draft,
    // so the parts are built from the draft as it is after that.
    const drawn = await authoring.evidence.checksOf(ctx.principal, row.doc, ctx.token);
    const doc = (await authoring.get(ctx.principal, draftId))?.doc ?? row.doc;
    /** @type {AuthoringDocument} */
    const document = viewed ? viewed.document : doc.document;
    const candidate = viewed ? viewed.candidate : doc.candidate;
    const withResult = drawn.filter((c) => c.check.evidence?.result);
    const models = await records.modelsOf(withResult.map((c) => c.check.evidence.result), ctx.principal);
    /** @type {import('./authoring.js').ViewContext} */
    const parts = {
      principalId: ctx.principal,
      draft: doc,
      shown: { revision: viewed ? viewed.revision : doc.revision, document, candidate },
      readOnly: !!viewed,
      drawn,
      outcomes: new Map(withResult.map((c, i) => [c.check.checkId, models[i]])),
      words,
      token: ctx.token,
    };
    const text = featureText(document.feature);
    /** @param {any} r */
    const row_ = (r) => ({ revision: r.revision, at: r.at, by: r.by, ...(r.from !== undefined ? { from: r.from } : {}), digest: r.candidate.digest, complete: r.candidate.complete, current: r.revision === doc.revision });
    const data = {
      ...withNotice(ctx.base, query),
      run: ctx.run,
      draft: {
        id: doc.draftId,
        title: doc.title,
        revision: doc.revision,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        digest: doc.candidate.digest,
        complete: doc.candidate.complete,
        ...(doc.origin ? { origin: doc.origin } : {}),
        ...(doc.conversationId ? { conversationId: doc.conversationId } : {}),
      },
      ...(viewed ? { viewing: row_(viewed) } : {}),
      document,
      documentText: JSON.stringify(document, null, 2),
      candidate,
      proposalSources: await authoring.proposalSources(ctx.principal),
      invocationTargets: await authoring.invocationTargets(ctx.principal, ctx.token),
      ...(doc.proposal ? { proposal: { record: doc.proposal, current: doc.proposal.target.revision === doc.revision && doc.proposal.target.candidateDigest === doc.candidate.digest, candidate: construct(doc.proposal.document, authoring.judges) } } : {}),
      ...(text !== undefined && !candidate.diagnostics.some((/** @type {any} */ d) => d.concern === 'feature') ? { featureText: text } : {}),
      // The parts, each its owner's (workbench/author/requests, /checks, /profile v1).
      ...(await authoring.requests.view(parts)),
      ...(await authoring.evidence.view(parts)),
      ...(await authoring.profiles.view(parts)),
      revisions: [...kept].reverse().map(row_),
      ...(query.confirm === 'delete' && !viewed ? { confirmDelete: true } : {}),
      limits: { titleMaxChars: bounds.titleMaxChars, lineMaxChars: bounds.lineMaxChars, schemaMaxChars: bounds.schemaMaxChars, sourceMaxChars: bounds.sourceMaxChars, casesMax: bounds.casesMax, objectiveMaxChars: policy.limits.objectiveMaxChars },
      ...(state.error ? { error: state.error } : {}),
    };
    return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'author', { title: doc.title, description: words.pages.author.description }, data, state.status);
  }

  // ------------------------------------------------------------------ posts

  /**
   * A refused form shown again with its fields and what was typed.
   * @param {AuthorCtx} ctx @param {string} intent @param {string[]} fields @param {Record<string, string>} input @param {string[]} [problems]
   * @param {string} [notice] the notice that names the refusal (an import's not-json or outside-grammar)
   */
  function refusedForm(ctx, intent, fields, input, problems, notice) {
    const form = /** @type {Record<string, string>} */ (FORM)[intent] ?? 'feature';
    const values = Object.fromEntries(Object.entries(input).filter(([k, v]) => AUTHOR_TYPED.has(k) && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 60000)]));
    const unique = [...new Set(fields)].filter((f) => /^[a-zA-Z]{1,40}$/.test(f));
    const error = { form, fields: unique.length ? unique : ['title'], values, ...(problems?.length ? { problems: problems.map((p) => p.slice(0, 400)) } : {}) };
    if (ctx.route.kind === 'author-list') {
      const listFields = error.fields.filter((f) => f === 'title' || f === 'document');
      return showList(ctx, { ...error, fields: listFields.length ? listFields : ['document'] }, 422, notice);
    }
    const caseIndex = intent === 'author-case' && input.case !== undefined ? { case: Number(input.case) } : {};
    return showDraft(ctx, /** @type {any} */ (ctx.route).id, { error: { form, fields: error.fields, values, ...caseIndex }, status: 422 });
  }

  /**
   * A change of meaning from a form, as a function of the document, or the fields that make it impossible.
   * @param {string} intent @param {Record<string, string>} input
   * @returns {(doc: AuthoringDocument) => import('./authoring.js').Change}
   */
  function changeOf(intent, input) {
    return (doc) => {
      /** @type {string[]} */
      const bad = [];
      /** @param {string} field @param {string | undefined} text @param {(v: unknown) => boolean} ok */
      const json = (field, text, ok) => {
        if (text === undefined) return undefined;
        try {
          const v = JSON.parse(text);
          if (ok(v)) return v;
        } catch {
          /* refused below */
        }
        bad.push(field);
        return undefined;
      };
      const isObject = (/** @type {unknown} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v);
      if (intent === 'author-feature') {
        doc.feature = {
          ...(given(input.capabilityId) ? { capabilityId: input.capabilityId } : {}),
          ...(given(input.featureIntent) ? { intent: input.featureIntent } : {}),
          ...(given(input.outcome) ? { outcome: input.outcome } : {}),
          inquiries: linesOf(input.inquiries),
          scenario: { ...(given(input.given) ? { given: input.given } : {}), ...(given(input.when) ? { when: input.when } : {}), ...(given(input.then) ? { then: input.then } : {}) },
        };
        if (doc.feature.inquiries.length > bounds.inquiriesMax) bad.push('inquiries');
      } else if (intent === 'author-contracts') {
        for (const which of /** @type {const} */ (['input', 'output'])) {
          const text = given(input[`${which}Schema`]);
          if (text && [...text].length > bounds.schemaMaxChars) bad.push(`${which}Schema`);
          const schema = json(`${which}Schema`, text, isObject);
          const id = given(input[`${which}ContractId`]);
          doc.contracts[which] = { ...(id ? { contractId: id } : {}), ...(schema ? { schema } : {}) };
        }
        const variants = linesOf(input.variants).map((line) => {
          const [variantId, classification, ...rest] = line.split(/\s+/);
          if (rest.length || (classification !== 'success' && classification !== 'failure') || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/.test(variantId ?? '')) bad.push('variants');
          return { variantId, classification: /** @type {'success'|'failure'} */ (classification) };
        });
        if (variants.length > bounds.variantsMax) bad.push('variants');
        doc.contracts.variants = variants;
      } else if (intent === 'author-mechanic') {
        doc.profile = given(input.profile) ? { id: input.profile } : null;
        const source = given(input.source);
        if (source && [...source].length > bounds.sourceMaxChars) bad.push('source');
        const references = linesOf(input.references).map((line) => {
          const [role, ref, ...rest] = line.split(/\s+/);
          if (rest.length || !ref) bad.push('references');
          return { role, ref };
        });
        if (references.length > bounds.referencesMax) bad.push('references');
        doc.mechanic = {
          ...(given(input.language) ? { language: input.language } : {}),
          ...(given(input.provider) ? { provider: input.provider } : {}),
          ...(source ? { source: { mediaType: given(input.mediaType) ?? 'text/plain', text: source } } : {}),
          references,
        };
      } else if (intent === 'author-case') {
        const caseInput = json('input', input.input, isObject);
        const path = given(input.expectPath);
        const equalsText = given(input.expectEquals);
        if ((path === undefined) !== (equalsText === undefined)) bad.push(path === undefined ? 'expectPath' : 'expectEquals');
        const equals = json('expectEquals', equalsText, () => true);
        const at = input.case !== undefined ? Number(input.case) : doc.proof.cases.length;
        if (at > doc.proof.cases.length || (input.case !== undefined && at >= doc.proof.cases.length)) return { error: 'not-found' };
        if (input.case === undefined && doc.proof.cases.length >= bounds.casesMax) bad.push('name');
        const k = { name: input.name, input: caseInput ?? {}, ...(path !== undefined && equalsText !== undefined && !bad.includes('expectEquals') ? { expect: { path, equals } } : {}) };
        doc.proof.cases = [...doc.proof.cases.slice(0, at), k, ...doc.proof.cases.slice(at + 1)];
      } else if (intent === 'author-case-remove') {
        const at = Number(input.case);
        if (at >= doc.proof.cases.length) return { error: 'not-found' };
        doc.proof.cases = doc.proof.cases.filter((_, i) => i !== at);
      }
      if (bad.length) return { error: 'invalid', fields: bad };
      // The stored contract is the final word on what the document may hold: a refusal names the fields it came from.
      if (!validateDocument(doc)) return { error: 'invalid', fields: fieldsOf(/** @type {any} */ (validateDocument).errors ?? []) };
      return { document: doc };
    };
  }

  /**
   * The form fields a refusal of the document points at.
   * @param {Array<{instancePath: string}>} errors
   */
  function fieldsOf(errors) {
    /** @type {Record<string, string>} */
    const map = {
      '/feature/capabilityId': 'capabilityId', '/feature/intent': 'featureIntent', '/feature/outcome': 'outcome', '/feature/inquiries': 'inquiries',
      '/feature/scenario/given': 'given', '/feature/scenario/when': 'when', '/feature/scenario/then': 'then',
      '/contracts/input': 'inputContractId', '/contracts/output': 'outputContractId', '/contracts/variants': 'variants',
      '/profile': 'profile', '/mechanic/language': 'language', '/mechanic/provider': 'provider', '/mechanic/source': 'source', '/mechanic/references': 'references',
      '/proof/cases': 'name',
    };
    const out = errors.map((e) => Object.entries(map).find(([p]) => e.instancePath === p || e.instancePath.startsWith(`${p}/`))?.[1] ?? 'name');
    return [...new Set(out)];
  }

  /**
   * One post on a draft's page.
   * @param {AuthorCtx} ctx @param {string} draftId
   */
  async function postDraft(ctx, draftId) {
    const post = /** @type {NonNullable<AuthorCtx['post']>} */ (ctx.post);
    const at = paths.authorDraft(draftId);
    if (!ctx.principal) return done(ctx.res, paths.author(), 'needs-identity');
    if (post.expired) return done(ctx.res, at, 'expired');
    if (post.fieldErrors) return refusedForm(ctx, post.intent, post.fieldErrors, post.input);
    const { input, intent } = post;
    const revision = Number(input.revision);
    if (intent === 'author-proposal') {
      const r = await authoring.reviewProposal(ctx.principal, draftId, revision, { conversationId: input.conversationId, turnId: input.turnId, pointer: input.pointer, ...(input.encoding ? { encoding: input.encoding } : {}) }, ctx.token);
      return done(ctx.res, at, r.disposition);
    }
    if (intent === 'author-apply') {
      const r = await authoring.applyProposal(ctx.principal, draftId, revision, input.proposalDigest);
      return done(ctx.res, at, r.disposition === 'invalid' ? 'proposal-invalid' : r.disposition);
    }
    if (intent === 'author-rename') return done(ctx.res, at, await authoring.rename(ctx.principal, draftId, input.title));
    if (intent === 'author-delete') {
      const d = await authoring.remove(ctx.principal, draftId);
      return d === 'not-found' ? notFound(ctx.req, ctx.res, ctx.url) : done(ctx.res, paths.author(), d);
    }
    if (intent === 'author-copy') {
      const r = await authoring.copy(ctx.principal, draftId, revision, input.capabilityId, input.title);
      return 'draftId' in r ? done(ctx.res, paths.authorDraft(r.draftId), r.disposition) : done(ctx.res, at, r.disposition);
    }
    if (intent === 'author-check' || intent === 'author-invoke') {
      if (!ctx.run.canRun) return done(ctx.res, at, ctx.run.reason === 'disabled' ? 'disabled' : 'needs-identity');
      const concern = /** @type {import('../../lib/authoring.js').CheckConcern} */ (input.concern);
      const r = await authoring.ask(ctx.principal, draftId, revision, concern, words, ctx.token,
        intent === 'author-invoke' ? { target: input.target, inputContract: input.inputContract, pointer: input.pointer, encoding: input.encoding } : undefined);
      // The check is proposed in the person's conversation: approving it there is what runs it (W1).
      if ('conversationId' in r && r.conversationId) return redirect(ctx.res, paths.withQuery(paths.conversation(/** @type {string} */ (r.conversationId)), {}));
      return done(ctx.res, at, r.disposition);
    }
    if (intent === 'author-forms') {
      // Draft state, not meaning: no revision, nothing runs (workbench/input/author-forms v1).
      /** @type {import('./authoring-profiles.js').Choice} */
      const choice = input.source === 'profile' ? { source: 'profile', profile: { id: input.profileId, revision: input.profileRevision, digest: input.profileDigest } } : { source: 'grammar' };
      const r = await authoring.profiles.select(ctx.principal, draftId, choice);
      return r.disposition === 'not-found' ? notFound(ctx.req, ctx.res, ctx.url) : done(ctx.res, at, r.disposition);
    }
    if (intent === 'author-restore') {
      const to = Number(input.to);
      const kept = await authoring.revisionOf(ctx.principal, draftId, to);
      if (!kept) return done(ctx.res, at, 'not-found');
      const r = await authoring.edit(ctx.principal, draftId, revision, 'restore', () => ({ document: structuredClone(kept.document) }), to);
      return done(ctx.res, at, r.disposition === 'invalid' ? 'not-found' : r.disposition);
    }
    const by = /** @type {Record<string, string>} */ (BY)[intent];
    if (!by) return notFound(ctx.req, ctx.res, ctx.url);
    const r = await authoring.edit(ctx.principal, draftId, revision, by, changeOf(intent, input));
    if (r.disposition === 'invalid') return refusedForm(ctx, intent, /** @type {any} */ (r).fields, input);
    if (r.disposition === 'not-found') return notFound(ctx.req, ctx.res, ctx.url);
    return done(ctx.res, at, r.disposition);
  }

  /**
   * One post on the drafts page.
   * @param {AuthorCtx} ctx
   */
  async function postList(ctx) {
    const post = /** @type {NonNullable<AuthorCtx['post']>} */ (ctx.post);
    if (!ctx.principal) return done(ctx.res, paths.author(), 'needs-identity');
    if (post.expired) return done(ctx.res, paths.author(), 'expired');
    if (post.fieldErrors) return refusedForm(ctx, post.intent, post.fieldErrors, post.input);
    if (post.intent === 'author-new') {
      const r = await authoring.create(ctx.principal, post.input.title);
      return 'draftId' in r ? done(ctx.res, paths.authorDraft(r.draftId), r.disposition) : done(ctx.res, paths.author(), r.disposition);
    }
    const r = await authoring.importDocument(ctx.principal, post.input.title, post.input.document);
    if ('draftId' in r) return done(ctx.res, paths.authorDraft(r.draftId), r.disposition);
    if (r.disposition === 'outside-grammar') return refusedForm(ctx, post.intent, ['document'], post.input, /** @type {any} */ (r).problems, 'outside-grammar');
    if (r.disposition === 'not-json') return refusedForm(ctx, post.intent, ['document'], post.input, undefined, 'not-json');
    return done(ctx.res, paths.author(), r.disposition);
  }

  /**
   * One request to the capability drafts: the pipeline has run; the route and the post are theirs.
   * @param {AuthorCtx} ctx
   */
  return async function authorAdmin(ctx) {
    if (ctx.route.kind === 'author-list') return ctx.post ? postList(ctx) : showList(ctx);
    return ctx.post ? postDraft(ctx, ctx.route.id) : showDraft(ctx, ctx.route.id);
  };
}

// @ts-check
/**
 * Lead-form pipeline (Ring 0). The order of checks is a security invariant and must not change:
 *   origin -> content type -> body size -> validate -> rate limit -> honeypot -> token -> errors -> save -> PRG
 * Everything form-specific (which forms exist, their fields, validators, messages, copy) is injected
 * by the composition root (src/app.js); this module never imports content or views.
 */
import { firstHeader, readBody } from '../lib/http.js';
import { isSameOrigin } from '../lib/security.js';
import { clientIp } from '../lib/client-ip.js';
import { emptyValues, readQuery, validateSubmission } from '../lib/validate.js';
import { errorFields } from '../lib/logger.js';
import { LeadContractError, assertNewLead } from '../store/records.js';
import { schemas as querySchemas, validators as queryValidators } from '../generated/query.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../content/site.js').PageDef} PageDef */
/** @typedef {import('../content/forms.js').FieldDef} FieldDef */
/** @typedef {import('../content/forms.js').FormState} FormState */
/** @typedef {{kind: 'error'|'info', text: string}} Notice */
/** @typedef {{rateLimited: Notice, tooFast: Notice, expired: Notice, storeFailed: Notice}} Notices */
/** @typedef {(data: unknown) => boolean} Validator */

/**
 * `policy` is the HTTP policy's `limits` section (contracts/policy/http.schema.json).
 * @param {{
 *   config: {siteUrl: string | null, trustProxyHops: number},
 *   http: import('../lib/http.js').Http,
 *   policy: {formBodyBytes: number},
 *   forms: Record<string, Record<string, FieldDef>>,
 *   validators: Record<string, Validator>,
 *   validationMessage: (name: string, def: FieldDef, issue: {keyword: string, params?: Record<string, unknown>}) => string,
 *   thanksPath: (page: PageDef) => string,
 *   tokens: ReturnType<typeof import('../lib/form-token.js').createFormTokens>,
 *   limiter: ReturnType<typeof import('../lib/rate-limit.js').createRateLimiter>,
 *   store: import('../store/keys.js').LeadStore,
 *   logger: import('../lib/logger.js').Logger,
 *   now: () => number,
 *   notices: Notices,
 *   copy: {forbidden: {title: string, text: string}, unsupportedEncoding: {title: string, text: string}},
 *   renderer: import('./render.js').Renderer,
 *   respond: import('./respond.js').Responder,
 * }} deps
 */
export function createFormPipeline(deps) {
  const { config, http, policy, forms, validators, validationMessage, thanksPath, tokens, limiter, store, logger, now, notices, copy, renderer, respond } = deps;

  /**
   * The query contract a form page reads: exactly its route's `query` declaration
   * (src/content/routes.json, validated against the generated query-names enum). No declaration means
   * the page reads no query parameters at all.
   * @param {PageDef} page
   */
  function queryContract(page) {
    return page.query && Object.hasOwn(queryValidators, page.query) ? page.query : undefined;
  }

  /**
   * Fresh FormState for a GET render. The query string is read ONLY through the page's query contract
   * (undeclared parameters are never read, invalid values are ignored), and it reaches the form ONLY
   * through the route's declared `prefill` rules (src/content/routes.json), applied in order, later
   * rules winning. No form-specific behavior lives in this module.
   * @param {string} formId @param {URL} url @param {PageDef} page
   * @returns {FormState}
   */
  function freshForm(formId, url, page) {
    const values = emptyValues(forms[formId]);
    const name = queryContract(page);
    /** @type {Record<string, string>} */
    const query = name ? readQuery(/** @type {any} */ (querySchemas)[name], /** @type {any} */ (queryValidators)[name], url.searchParams) : {};
    for (const rule of page.prefill ?? []) {
      if ('fromQuery' in rule) {
        if (query[rule.fromQuery] !== undefined) values[rule.field] = query[rule.fromQuery];
      } else if (rule.whenQuery === undefined || query[rule.whenQuery] !== undefined) {
        values[rule.field] = rule.value;
      }
    }
    return { values, errors: {}, token: tokens.issue(formId), notice: null };
  }

  /**
   * Re-render a form after a failed submission.
   * @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page @param {string} formId
   * @param {{values: Record<string, string>, errors?: Record<string, string>, notice?: Notice}} state
   * @param {number} status
   * @param {Record<string, string>} [headers]
   */
  function renderForm(req, res, url, page, formId, state, status, headers = {}) {
    /** @type {FormState} */
    const form = {
      values: { ...emptyValues(forms[formId]), ...state.values },
      errors: state.errors ?? {},
      token: tokens.issue(formId),
      notice: state.notice ?? null,
    };
    return renderer.renderPage(req, res, url, page, { form }, status, { 'Cache-Control': http.cacheControl.private, ...headers });
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page @param {string} formId */
  async function handlePost(req, res, url, page, formId) {
    if (!isSameOrigin(req, config.siteUrl)) {
      req.resume();
      logger.warn('form rejected: cross-origin request', { form: formId, origin: firstHeader(req.headers.origin) });
      return respond.sendSimple(req, res, 403, copy.forbidden.title, copy.forbidden.text);
    }

    const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/x-www-form-urlencoded') {
      req.resume();
      return respond.sendSimple(req, res, 415, copy.unsupportedEncoding.title, copy.unsupportedEncoding.text);
    }

    const body = await readBody(req, policy.formBodyBytes);
    const params = new URLSearchParams(body.toString('utf8'));
    const fields = forms[formId];
    const { values, submission, issues } = validateSubmission(fields, /** @type {any} */ (validators[formId]), params);
    const errors = Object.fromEntries(Object.entries(issues).map(([name, issue]) => [name, validationMessage(name, fields[name], issue)]));

    const limit = limiter.hit(`form:${clientIp(req, config.trustProxyHops)}`);
    if (!limit.allowed) {
      logger.warn('form rate limited', { form: formId });
      return renderForm(req, res, url, page, formId, { values, notice: notices.rateLimited }, 429, {
        'Retry-After': String(limit.retryAfterSeconds),
      });
    }

    // Honeypot: bots fill every field. Pretend success so they learn nothing.
    if ((params.get('website') ?? '').trim()) {
      logger.info('form honeypot triggered', { form: formId });
      return http.redirect(res, 303, thanksPath(page));
    }

    const token = tokens.verify(params.get('_token') ?? '', formId);
    if (!token.ok) {
      logger.info('form token rejected', { form: formId, reason: token.reason });
      return renderForm(req, res, url, page, formId, { values, notice: token.reason === 'too-fast' ? notices.tooFast : notices.expired }, 422);
    }

    if (Object.keys(errors).length > 0) {
      return renderForm(req, res, url, page, formId, { values, errors }, 422);
    }

    // contracts/lead.schema.json: the validated fields, then the system fields LAST so nothing
    // submitted can overwrite them (lead-form contracts also forbid those names).
    const lead = {
      ...submission,
      type: formId,
      createdAt: new Date(now()).toISOString(),
      source: page.path,
      userAgent: String(req.headers['user-agent'] ?? '').slice(0, 256),
    };
    // The lead contract is checked before anything is written. A violation here is a server bug, not
    // bad input (the submission already passed its lead-form contract): 500, logged without content.
    try {
      assertNewLead(lead);
    } catch (err) {
      if (err instanceof LeadContractError) logger.error('lead violates its contract; not saved', { type: formId, problems: err.problems });
      throw err;
    }
    try {
      const { id } = await store.save(lead);
      logger.info('lead saved', { id, type: formId, store: store.kind });
    } catch (err) {
      if (err instanceof LeadContractError) {
        logger.error('store rejected a lead that violates its contract', { type: formId, store: store.kind, problems: err.problems });
        throw err;
      }
      logger.error('lead save failed', { type: formId, store: store.kind, ...errorFields(err) });
      return renderForm(req, res, url, page, formId, { values, notice: notices.storeFailed }, 503);
    }
    return http.redirect(res, 303, thanksPath(page));
  }

  return { freshForm, handlePost };
}

/** @typedef {ReturnType<typeof createFormPipeline>} FormPipeline */

/**
 * Cross-contract check of every route's `prefill` rules, run once by the composition root at startup:
 * each rule's `field` must be a field of the route's lead form (contracts/lead-form/<form>.schema.json),
 * and each `fromQuery` / `whenQuery` must be a parameter of the route's query contract
 * (contracts/query/<query>.schema.json). The rule SHAPE is the route contract's job; this checks the
 * relation between two contracts that a single JSON Schema cannot see. Throws listing every problem.
 * @param {PageDef[]} pages
 * @param {Record<string, Record<string, unknown>>} formFields   form id -> fields
 * @param {Record<string, {properties?: Record<string, unknown>}>} querySchemasByName
 */
export function assertPrefillRules(pages, formFields, querySchemasByName) {
  const problems = [];
  for (const page of pages) {
    for (const [i, rule] of (page.prefill ?? []).entries()) {
      const at = `${page.path} prefill[${i}]`;
      if (!page.form || !formFields[page.form]) problems.push(`${at}: the route has no lead form`);
      else if (!Object.hasOwn(formFields[page.form], rule.field)) problems.push(`${at}: "${rule.field}" is not a field of lead form "${page.form}"`);
      const params = page.query ? querySchemasByName[page.query]?.properties ?? {} : {};
      for (const key of /** @type {const} */ (['fromQuery', 'whenQuery'])) {
        const name = /** @type {Record<string, unknown>} */ (rule)[key];
        if (typeof name === 'string' && !Object.hasOwn(params, name)) problems.push(`${at}: ${key} "${name}" is not a parameter of query contract "${page.query ?? '(none)'}"`);
      }
    }
  }
  if (problems.length) throw new Error(`Route prefill rules don't match their contracts:\n  ${problems.join('\n  ')}`);
}

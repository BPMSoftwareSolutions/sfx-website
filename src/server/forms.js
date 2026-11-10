// @ts-check
/**
 * Lead-form pipeline (Ring 0). The order of checks is a security invariant and must not change:
 *   origin -> content type -> body size -> validate -> rate limit -> honeypot -> token -> errors -> save -> PRG
 * Everything form-specific (which forms exist, their fields, validators, messages, copy) is injected
 * by the composition root (src/app.js); this module never imports content or views.
 */
import { firstHeader, readBody, redirect } from '../lib/http.js';
import { isSameOrigin } from '../lib/security.js';
import { clientIp } from '../lib/client-ip.js';
import { emptyValues, validateSubmission } from '../lib/validate.js';
import { errorFields } from '../lib/logger.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../content/site.js').PageDef} PageDef */
/** @typedef {import('../content/forms.js').FieldDef} FieldDef */
/** @typedef {import('../content/forms.js').FormState} FormState */
/** @typedef {{kind: 'error'|'info', text: string}} Notice */
/** @typedef {{rateLimited: Notice, tooFast: Notice, expired: Notice, storeFailed: Notice}} Notices */
/** @typedef {(data: unknown) => boolean} Validator */

const BODY_LIMIT = 32 * 1024;

/**
 * @param {{
 *   config: {siteUrl: string | null, trustProxyHops: number},
 *   forms: Record<string, Record<string, FieldDef>>,
 *   validators: Record<string, Validator>,
 *   validationMessage: (name: string, def: FieldDef, issue: {keyword: string, params?: Record<string, unknown>}) => string,
 *   isOpenRole: (slug: string) => boolean,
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
  const { config, forms, validators, validationMessage, isOpenRole, thanksPath, tokens, limiter, store, logger, now, notices, copy, renderer, respond } = deps;

  /**
   * Fresh FormState for a GET render.
   *
   * /contact prefills (the only place this happens; views never read the query string for form state):
   *   ?role=<slug>   kept only if it is an open careers role (the contract's `position` enum is generated
   *                  from the same careers content), and then the topic is "careers"
   *   ?topic=<id>    kept only if it is one of the contract's topic options; otherwise "sales"
   * @param {string} formId @param {URL} url
   * @returns {FormState}
   */
  function freshForm(formId, url) {
    const values = emptyValues(forms[formId]);
    if (formId === 'contact') {
      const role = url.searchParams.get('role') ?? '';
      const topic = url.searchParams.get('topic') ?? '';
      values.position = isOpenRole(role) ? role : '';
      values.topic = values.position ? 'careers' : (forms.contact.topic.options ?? []).includes(topic) ? topic : 'sales';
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
    return renderer.renderPage(req, res, url, page, { form }, status, { 'Cache-Control': 'no-store', ...headers });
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

    const body = await readBody(req, BODY_LIMIT);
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
      return redirect(res, 303, thanksPath(page));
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
    try {
      const { id } = await store.save(lead);
      logger.info('lead saved', { id, type: formId, store: store.kind });
    } catch (err) {
      logger.error('lead save failed', { type: formId, store: store.kind, ...errorFields(err) });
      return renderForm(req, res, url, page, formId, { values, notice: notices.storeFailed }, 503);
    }
    return redirect(res, 303, thanksPath(page));
  }

  return { freshForm, handlePost };
}

/** @typedef {ReturnType<typeof createFormPipeline>} FormPipeline */

// @ts-check
/**
 * /admin and /admin/leads.csv: HTTP Basic auth (disabled unless ADMIN_PASSWORD is set), failed-attempt
 * limiting, the lead listing and the CSV export. Which forms exist, their CSV columns and all copy are
 * injected by the composition root (src/app.js).
 */
import { send } from '../lib/http.js';
import { clientIp } from '../lib/client-ip.js';
import { checkCredentials, parseBasicAuth } from '../lib/basic-auth.js';
import { createRateLimiter } from '../lib/rate-limit.js';
import { toCsv } from '../lib/csv.js';
import { errorFields } from '../lib/logger.js';
import { fill } from './text.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../content/forms.js').FieldDef} FieldDef */

const LIST_LIMIT = 500;
const CSV_LIMIT = 10_000;
const MAX_FAILURES = 10;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;

/**
 * @typedef {Object} AdminCopy
 * @property {string} realm                       Basic auth realm (no quotes; contract-checked)
 * @property {string} csvFilename                 `{type}` and `{date}` placeholders
 * @property {string} storageError                shown when the store can't list leads
 * @property {{title: string, description: string}} page
 * @property {{createdAt: string, type: string, source: string, id: string}} csvColumns   headers of the system columns
 * @property {{title: string, text: string}} tooManyAttempts
 * @property {{title: string, text: string}} signIn
 */

/**
 * CSV export columns: system fields around every lead-form field (deduplicated, in form order).
 * @param {readonly string[]} formIds
 * @param {Record<string, Record<string, FieldDef>>} forms
 * @param {AdminCopy['csvColumns']} headers
 */
export function csvColumns(formIds, forms, headers) {
  return [
    { key: 'createdAt', header: headers.createdAt },
    { key: 'type', header: headers.type },
    ...[...new Map(formIds.flatMap((id) => Object.entries(forms[id]).map(([key, def]) => [key, { key, header: def.column }]))).values()],
    { key: 'source', header: headers.source },
    { key: 'id', header: headers.id },
  ];
}

/**
 * @param {{
 *   config: {adminUser: string, adminPassword: string | null, trustProxyHops: number},
 *   store: import('../store/keys.js').LeadStore,
 *   logger: import('../lib/logger.js').Logger,
 *   now: () => number,
 *   formIds: readonly string[],
 *   forms: Record<string, Record<string, FieldDef>>,
 *   copy: AdminCopy,
 *   renderer: import('./render.js').Renderer,
 *   respond: import('./respond.js').Responder,
 * }} deps
 */
export function createAdmin({ config, store, logger, now, formIds, forms, copy, renderer, respond }) {
  const limiter = createRateLimiter({ max: MAX_FAILURES, windowMs: FAILURE_WINDOW_MS, now });
  const columns = csvColumns(formIds, forms, copy.csvColumns);

  /** @param {Req} req @param {Res} res @param {URL} url @param {'page'|'csv'} kind */
  return async function admin(req, res, url, kind) {
    if (!config.adminPassword) return renderer.notFound(req, res, url);
    if (!respond.allow(req, res, ['GET', 'HEAD'])) return;
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    const ip = clientIp(req, config.trustProxyHops);
    const limiterKey = `admin:${ip}`;
    if (limiter.isBlocked(limiterKey)) {
      return respond.sendSimple(req, res, 429, copy.tooManyAttempts.title, copy.tooManyAttempts.text, { 'Retry-After': '900' });
    }
    const header = req.headers.authorization;
    if (!checkCredentials(parseBasicAuth(header), config.adminUser, config.adminPassword)) {
      // Browsers always make one unauthenticated request first; only count wrong credentials.
      if (header) {
        limiter.hit(limiterKey);
        logger.warn('admin authentication failed', { ip });
      }
      return respond.sendSimple(req, res, 401, copy.signIn.title, copy.signIn.text, {
        'WWW-Authenticate': `Basic realm="${copy.realm}", charset="UTF-8"`,
      });
    }

    const typeParam = url.searchParams.get('type') ?? '';
    const type = formIds.includes(typeParam) ? typeParam : 'all';

    if (kind === 'csv') {
      const leads = await store.list({ type: type === 'all' ? undefined : type, limit: CSV_LIMIT });
      const date = new Date(now()).toISOString().slice(0, 10);
      return send(req, res, {
        body: toCsv(leads, columns),
        contentType: 'text/csv; charset=utf-8',
        cacheControl: 'no-store',
        headers: { 'Content-Disposition': `attachment; filename="${fill(copy.csvFilename, { type, date })}"` },
      });
    }

    /** @type {import('../store/keys.js').Lead[]} */
    let all = [];
    /** @type {import('../store/keys.js').Lead[]} */
    let leads = [];
    /** @type {string | undefined} */
    let error;
    try {
      all = await store.list({ limit: LIST_LIMIT });
      leads = type === 'all' ? all : await store.list({ type, limit: LIST_LIMIT });
    } catch (err) {
      logger.error('admin lead listing failed', { store: store.kind, ...errorFields(err) });
      error = copy.storageError;
    }
    /** Counts within the most recent LIST_LIMIT leads (not all-time totals). */
    const counts = { all: all.length, ...Object.fromEntries(formIds.map((id) => [id, all.filter((l) => l.type === id).length])) };
    const page = { path: '/admin', key: 'admin', title: copy.page.title, description: copy.page.description, sitemap: false, noindex: true };
    return renderer.renderPage(req, res, url, page, { data: { leads, type, counts, limit: LIST_LIMIT, error } }, error ? 503 : 200, {
      'Cache-Control': 'no-store',
    });
  };
}

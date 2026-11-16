// @ts-check
/**
 * /admin and /admin/leads.csv: the lead listing and the CSV export, behind the admin gate (./admin-auth.js:
 * the `leads` role, HTTP Basic or a signed-in SideFX identity, and the failed-attempt lockout shared with the
 * content-management interface; 404 while the gate is disabled). The page shows who is signed in
 * (`viewer`). Which forms exist, their CSV columns and all copy are injected by the composition root (src/app.js).
 */
import { toCsv } from '../lib/csv.js';
import { errorFields } from '../lib/logger.js';
import { readQuery } from '../lib/validate.js';
import { newReadReport } from '../store/records.js';
import { schemas as querySchemas, validators as queryValidators } from '../generated/query.js';
import { fill } from './text.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../content/forms.js').FieldDef} FieldDef */

/**
 * @typedef {Object} AdminCopy
 * @property {string} csvFilename                 `{type}` and `{date}` placeholders
 * @property {string} storageError                shown when the store can't list leads
 * @property {{title: string, description: string}} page
 * @property {{createdAt: string, type: string, source: string, id: string}} csvColumns   headers of the system columns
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
 * `policy` is the HTTP policy (admin listing limits) and `endpoints` the system endpoints; both are
 * contracted data (contracts/policy/http.schema.json, contracts/policy/endpoints.schema.json).
 * @param {{
 *   config?: unknown,
 *   gate: import('./admin-auth.js').AdminGate,
 *   store: import('../store/keys.js').LeadStore,
 *   logger: import('../lib/logger.js').Logger,
 *   http: import('../lib/http.js').Http,
 *   policy: import('../policy/http.js').HttpPolicy,
 *   endpoints: {admin: string},
 *   now: () => number,
 *   formIds: readonly string[],
 *   forms: Record<string, Record<string, FieldDef>>,
 *   copy: AdminCopy,
 *   renderer: import('./render.js').Renderer,
 *   respond: import('./respond.js').Responder,
 *   signOutForm: (viewer: import('./viewer.js').Viewer) => {action: string, token: string} | undefined,
 * }} deps  signOutForm: the sign-out form the page shows its viewer (src/server/viewer.js createSignOutForm)
 */
export function createAdmin({ gate, store, logger, http, policy, endpoints, now, formIds, forms, copy, renderer, respond, signOutForm }) {
  const { listLimit, csvExportLimit } = policy.admin;
  const columns = csvColumns(formIds, forms, copy.csvColumns);

  /**
   * Who is signed in, as the inbox shows it (contracts/identity/view.schema.json viewer): never a credential,
   * only the name, the roles and the sign-out form when the viewer holds a session.
   * @param {import('./viewer.js').Viewer} viewer
   */
  const viewerContext = (viewer) => {
    const signOut = signOutForm(viewer);
    return { kind: viewer.kind, name: viewer.name, roles: [...viewer.roles], ...(signOut ? { signOut } : {}) };
  };

  /** @param {Req} req @param {Res} res @param {URL} url @param {'page'|'csv'} kind */
  return async function admin(req, res, url, kind) {
    if (!gate.enabled()) return renderer.notFound(req, res, url);
    if (!respond.allow(req, res, ['GET', 'HEAD'])) return;
    const viewer = await gate.authenticate(req, res, 'leads');
    if (!viewer) return;

    // contracts/query/admin.schema.json: ?type is "all" or a lead form id; anything else is ignored.
    const query = readQuery(querySchemas.admin, /** @type {any} */ (queryValidators.admin), url.searchParams);
    const type = query.type ?? 'all';

    /** @param {import('../store/records.js').ReadReport} report */
    const reportUnreadable = (report) => {
      if (report.unreadable) {
        logger.warn('stored leads excluded: they violate the lead contract', { count: report.unreadable, ids: report.unreadableIds.slice(0, 50) });
      }
    };

    if (kind === 'csv') {
      const report = newReadReport();
      const leads = await store.list({ type: type === 'all' ? undefined : type, limit: csvExportLimit, report });
      reportUnreadable(report);
      const date = new Date(now()).toISOString().slice(0, 10);
      return http.send(req, res, {
        body: toCsv(leads, columns),
        contentType: 'text/csv; charset=utf-8',
        cacheControl: http.cacheControl.private,
        headers: { 'Content-Disposition': `attachment; filename="${fill(copy.csvFilename, { type, date })}"` },
      });
    }

    /** @type {import('../store/keys.js').Lead[]} */
    let all = [];
    /** @type {import('../store/keys.js').Lead[]} */
    let leads = [];
    /** @type {string | undefined} */
    let error;
    const report = newReadReport();
    try {
      all = await store.list({ limit: listLimit, report });
      leads = type === 'all' ? all : await store.list({ type, limit: listLimit });
    } catch (err) {
      logger.error('admin lead listing failed', { store: store.kind, ...errorFields(err) });
      error = copy.storageError;
    }
    reportUnreadable(report);
    /** Counts within the most recent `listLimit` leads (not all-time totals). */
    const counts = { all: all.length, ...Object.fromEntries(formIds.map((id) => [id, all.filter((l) => l.type === id).length])) };
    const page = { path: endpoints.admin, key: 'admin', title: copy.page.title, description: copy.page.description, sitemap: false, noindex: true };
    const data = { leads, type, counts, limit: listLimit, unreadable: report.unreadable, error };
    return renderer.renderPage(req, res, url, page, { data, viewer: viewerContext(viewer) }, error ? 503 : 200, {
      'Cache-Control': http.cacheControl.private,
    });
  };
}

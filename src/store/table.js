// @ts-check
/**
 * Azure Table storage lead store over the REST API (no SDK).
 *
 *   PartitionKey = lead type (a lead form id; see LEAD_TYPES)
 *   RowKey       = lead id (inverted timestamp, so each partition reads newest-first)
 *   other props  = strings
 */
import { LEAD_TYPES, newLeadId, newestFirst } from './keys.js';

const API_VERSION = '2019-02-02';
const TRANSIENT = new Set([408, 429, 500, 502, 503, 504]);
const SYSTEM_PROPS = new Set(['PartitionKey', 'RowKey', 'Timestamp', 'etag']);

export class TableError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(`Table storage ${status}${code ? ` ${code}` : ''}: ${message}`);
    this.name = 'TableError';
    this.status = status;
    this.code = code;
  }
}

/** @param {Response} res */
async function tableError(res) {
  const text = await res.text().catch(() => '');
  let code = '';
  let message = text.slice(0, 300);
  try {
    const json = JSON.parse(text);
    const err = json['odata.error'] ?? json.error ?? {};
    code = err.code ?? '';
    message = err.message?.value ?? err.message ?? message;
  } catch {
    // not JSON
  }
  return new TableError(res.status, code, String(message));
}

/** @param {number} ms */
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {{
 *   endpoint: string,
 *   tableName: string,
 *   auth: import('./azure-auth.js').TableAuth,
 *   logger?: import('../lib/logger.js').Logger,
 *   fetchImpl?: typeof fetch,
 *   retryDelaysMs?: number[],
 *   timeoutMs?: number,
 * }} opts
 * @returns {import('./keys.js').LeadStore & {endpoint: string}}
 */
export function createTableStore({ endpoint, tableName, auth, logger, fetchImpl = fetch, retryDelaysMs = [200, 800], timeoutMs = 10_000 }) {
  const base = endpoint.replace(/\/+$/, '');

  /**
   * One logical request with retries for network errors / transient statuses and a single
   * credential refresh on 401.
   * @param {'GET'|'POST'} method
   * @param {string} pathAndQuery
   * @param {Record<string, unknown>} [body]
   * @returns {Promise<{res: Response, attempt: number}>}
   */
  async function request(method, pathAndQuery, body) {
    const url = new URL(base + pathAndQuery);
    /** @type {unknown} */
    let lastError;
    let refreshedAuth = false;
    for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
      if (attempt > 0) await delay(retryDelaysMs[attempt - 1]);
      const date = new Date().toUTCString();
      /** @type {Record<string, string>} */
      const headers = {
        'x-ms-date': date,
        'x-ms-version': API_VERSION,
        Accept: 'application/json;odata=nometadata',
        DataServiceVersion: '3.0;NetFx',
        MaxDataServiceVersion: '3.0;NetFx',
        ...(await auth.headers(method, url, date)),
      };
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        headers.Prefer = 'return-no-content';
      }
      /** @type {Response} */
      let res;
      try {
        res = await fetchImpl(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        lastError = err;
        logger?.warn('table request failed, retrying', { method, path: url.pathname, attempt, error: String(err) });
        continue;
      }
      if (res.status === 401 && auth.invalidate && !refreshedAuth) {
        refreshedAuth = true;
        auth.invalidate();
        lastError = await tableError(res);
        continue;
      }
      if (TRANSIENT.has(res.status) && attempt < retryDelaysMs.length) {
        lastError = await tableError(res);
        logger?.warn('table request transient failure, retrying', { method, path: url.pathname, status: res.status, attempt });
        continue;
      }
      return { res, attempt };
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  /** @param {Record<string, unknown>} entity @returns {import('./keys.js').Lead} */
  function toLead(entity) {
    /** @type {Record<string, string>} */
    const lead = { id: String(entity.RowKey), type: String(entity.PartitionKey) };
    for (const [k, v] of Object.entries(entity)) {
      if (SYSTEM_PROPS.has(k) || k.includes('@odata') || k.startsWith('odata.')) continue;
      lead[k] = v == null ? '' : String(v);
    }
    return /** @type {import('./keys.js').Lead} */ (lead);
  }

  /**
   * @param {string} partition
   * @param {number} limit
   */
  async function queryPartition(partition, limit) {
    /** @type {Record<string, unknown>[]} */
    const rows = [];
    /** @type {{pk: string, rk: string} | null} */
    let next = null;
    do {
      const filter = `PartitionKey eq '${partition.replace(/'/g, "''")}'`;
      let query = `?$filter=${encodeURIComponent(filter)}&$top=${Math.min(1000, limit - rows.length)}`;
      if (next) {
        query += `&NextPartitionKey=${encodeURIComponent(next.pk)}`;
        if (next.rk) query += `&NextRowKey=${encodeURIComponent(next.rk)}`;
      }
      const { res } = await request('GET', `/${tableName}()${query}`);
      if (!res.ok) throw await tableError(res);
      const json = /** @type {{value?: Record<string, unknown>[]}} */ (await res.json());
      rows.push(...(json.value ?? []));
      const pk = res.headers.get('x-ms-continuation-nextpartitionkey');
      next = pk ? { pk, rk: res.headers.get('x-ms-continuation-nextrowkey') ?? '' } : null;
    } while (next && rows.length < limit);
    return rows;
  }

  return {
    kind: 'azure-table',
    endpoint: base,

    async init() {
      const { res } = await request('POST', '/Tables', { TableName: tableName });
      if (res.ok || res.status === 409) return; // created, or TableAlreadyExists
      if (res.status === 403) {
        logger?.warn('no permission to create the leads table; assuming it already exists', { table: tableName });
        return;
      }
      throw await tableError(res);
    },

    async save(lead) {
      const id = newLeadId();
      /** @type {Record<string, string>} */
      const entity = { PartitionKey: lead.type, RowKey: id };
      for (const [k, v] of Object.entries(lead)) {
        if (k === 'type' || k === 'id' || v == null) continue;
        entity[k] = String(v);
      }
      const { res, attempt } = await request('POST', `/${tableName}`, entity);
      if (res.ok) return { id };
      // A retried insert that already landed the first time: same RowKey, so this is our row.
      if (res.status === 409 && attempt > 0) return { id };
      throw await tableError(res);
    },

    async list({ type, limit = 100 } = {}) {
      const partitions = type ? [type] : [...LEAD_TYPES];
      /** @type {import('./keys.js').Lead[]} */
      const leads = [];
      for (const p of partitions) {
        for (const row of await queryPartition(p, limit)) leads.push(toLead(row));
      }
      return leads.sort(newestFirst).slice(0, limit);
    },

    async check() {
      const { res } = await request('GET', `/${tableName}()?$top=1`);
      if (!res.ok) throw await tableError(res);
      await res.arrayBuffer();
    },
  };
}

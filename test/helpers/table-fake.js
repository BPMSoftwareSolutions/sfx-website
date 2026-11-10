// @ts-check
/**
 * A minimal in-memory imitation of the Azure Table service REST API (create table, insert entity, paged
 * query), on an ephemeral port. It records every request, so tests can observe the entities the Table store
 * writes against contracts/external/table-entity.schema.json.
 */
import http from 'node:http';

/** The well-known Azurite development key (public; documented by Microsoft). */
export const DEV_KEY = 'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==';

/**
 * @param {{after: (fn: () => unknown) => void}} t
 * @param {{requireAuth?: (req: http.IncomingMessage) => boolean}} [opts]
 */
export async function fakeTableServer(t, opts = {}) {
  /** @type {{method: string, url: string, headers: http.IncomingHttpHeaders, body: string}[]} */
  const requests = [];
  /** @type {Map<string, Record<string, string>[]>} */
  const tables = new Map();

  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      requests.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body });
      const url = new URL(req.url ?? '/', 'http://x');
      /** @param {number} status @param {unknown} data @param {Record<string, string>} [headers] */
      const json = (status, data, headers = {}) => {
        res.writeHead(status, { 'Content-Type': 'application/json;odata=nometadata', ...headers });
        res.end(data === undefined ? '' : JSON.stringify(data));
      };
      if (opts.requireAuth && !opts.requireAuth(req)) return json(401, { 'odata.error': { code: 'InvalidAuthenticationInfo', message: { value: 'denied' } } });

      const parts = url.pathname.split('/').filter(Boolean); // [account, resource]
      const resource = decodeURIComponent(parts[parts.length - 1] ?? '');
      if (req.method === 'POST' && resource === 'Tables') {
        const name = JSON.parse(body).TableName;
        if (tables.has(name)) return json(409, { 'odata.error': { code: 'TableAlreadyExists', message: { value: 'exists' } } });
        tables.set(name, []);
        return json(204, undefined);
      }
      if (req.method === 'POST') {
        const rows = tables.get(resource);
        if (!rows) return json(404, { 'odata.error': { code: 'TableNotFound', message: { value: 'nope' } } });
        const entity = JSON.parse(body);
        if (rows.some((r) => r.PartitionKey === entity.PartitionKey && r.RowKey === entity.RowKey)) {
          return json(409, { 'odata.error': { code: 'EntityAlreadyExists', message: { value: 'dup' } } });
        }
        rows.push(entity);
        return json(204, undefined);
      }
      if (req.method === 'GET') {
        const table = resource.replace(/\(\)$/, '');
        const rows = tables.get(table) ?? [];
        const pk = /PartitionKey eq '([^']*)'/.exec(url.searchParams.get('$filter') ?? '')?.[1];
        const top = Number(url.searchParams.get('$top') ?? 1000);
        let matched = rows.filter((r) => !pk || r.PartitionKey === pk).sort((a, b) => (a.PartitionKey + a.RowKey < b.PartitionKey + b.RowKey ? -1 : 1));
        const nextRk = url.searchParams.get('NextRowKey');
        if (nextRk) matched = matched.filter((r) => r.RowKey >= nextRk);
        const page = matched.slice(0, top);
        const rest = matched.slice(top);
        const headers = rest.length ? { 'x-ms-continuation-NextPartitionKey': rest[0].PartitionKey, 'x-ms-continuation-NextRowKey': rest[0].RowKey } : {};
        return json(200, { value: page.map((r) => ({ ...r, Timestamp: '2026-01-01T00:00:00Z' })) }, headers);
      }
      json(400, {});
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', () => r(undefined)));
  t.after(() => new Promise((r) => server.close(() => r(undefined))));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  return {
    requests,
    tables,
    endpoint: `http://127.0.0.1:${port}/devstoreaccount1`,
    /** Bodies of every entity the store inserted into a lead table. */
    insertedEntities: () => requests.filter((r) => r.method === 'POST' && !r.url.endsWith('/Tables')).map((r) => JSON.parse(r.body)),
  };
}

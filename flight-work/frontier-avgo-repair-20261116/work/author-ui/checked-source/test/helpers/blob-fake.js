// @ts-check
/**
 * A minimal in-memory imitation of the Azure Blob service REST API (path-style, like Azurite): create
 * container, put/get/delete blob with ETag preconditions, and paged List Blobs (XML). It verifies every
 * request's Shared Key signature with its OWN canonicalization of the request as received on the wire, so
 * a header the client sends but doesn't sign (or signs differently) is refused with 403, as Azure would.
 * It records every request and every list page it serves, so tests can observe what the Blob store writes
 * and reads against their contracts.
 */
import crypto from 'node:crypto';
import http from 'node:http';
import { DEV_KEY } from './table-fake.js';

export const DEV_ACCOUNT = 'devstoreaccount1';
export { DEV_KEY };

/**
 * Shared Key signature of a received request, computed independently of src/store/content/blob.js.
 * @param {http.IncomingMessage} req @param {string} account @param {string} key
 */
function expectedSignature(req, account, key) {
  const url = new URL(req.url ?? '/', 'http://fake');
  const header = (/** @type {string} */ name) => {
    const v = req.headers[name];
    return v === undefined ? '' : Array.isArray(v) ? v.join(',') : String(v);
  };
  const length = header('content-length') === '0' ? '' : header('content-length');
  const msHeaders = Object.keys(req.headers)
    .filter((h) => h.startsWith('x-ms-'))
    .sort()
    .map((h) => `${h}:${header(h).replace(/\s+/g, ' ').trim()}\n`)
    .join('');
  const query = [...new Set([...url.searchParams.keys()].map((k) => k.toLowerCase()))]
    .sort()
    .map((k) => `\n${k}:${url.searchParams.getAll(k).sort().join(',')}`)
    .join('');
  const stringToSign =
    [req.method ?? '', header('content-encoding'), header('content-language'), length, header('content-md5'), header('content-type'), '', header('if-modified-since'), header('if-match'), header('if-none-match'), header('if-unmodified-since'), header('range')]
      .map((f) => `${f}\n`)
      .join('') +
    msHeaders +
    `/${account}${url.pathname}${query}`;
  return crypto.createHmac('sha256', Buffer.from(key, 'base64')).update(stringToSign, 'utf8').digest('base64');
}

/** @param {string} s */
const xmlEscape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * @param {{after: (fn: () => unknown) => void}} t
 * @param {{pageSize?: number}} [opts]  pageSize: cap on List Blobs page size, to exercise continuation
 */
export async function fakeBlobServer(t, opts = {}) {
  /** @type {{method: string, url: string, headers: http.IncomingHttpHeaders, body: Buffer}[]} */
  const requests = [];
  /** List Blobs pages served, as XML. @type {string[]} */
  const listPages = [];
  /** container -> blob name -> stored blob @type {Map<string, Map<string, {body: Buffer, etag: string, contentType: string}>>} */
  const containers = new Map();
  let version = 0;
  const nextEtag = () => `"0x8DC${(++version).toString(16).toUpperCase().padStart(12, '0')}"`;

  const server = http.createServer((req, res) => {
    /** @type {Buffer[]} */
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      requests.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body });
      /** @param {number} status @param {string} code @param {Record<string, string>} [headers] */
      const fail = (status, code, headers = {}) => {
        res.writeHead(status, { 'Content-Type': 'application/xml', 'x-ms-error-code': code, ...headers });
        res.end(`<?xml version="1.0" encoding="utf-8"?><Error><Code>${code}</Code><Message>${code}</Message></Error>`);
      };
      const auth = String(req.headers.authorization ?? '');
      if (auth !== `SharedKey ${DEV_ACCOUNT}:${expectedSignature(req, DEV_ACCOUNT, DEV_KEY)}`) return fail(403, 'AuthenticationFailed');

      const url = new URL(req.url ?? '/', 'http://fake');
      const [account, container, ...rest] = url.pathname.split('/').filter(Boolean);
      if (account !== DEV_ACCOUNT || !container) return fail(400, 'InvalidUri');
      const name = rest.join('/');
      const blobs = containers.get(container);

      if (!name && url.searchParams.get('restype') === 'container') {
        if (req.method === 'PUT') {
          if (blobs) return fail(409, 'ContainerAlreadyExists');
          containers.set(container, new Map());
          res.writeHead(201, { ETag: nextEtag() });
          return res.end();
        }
        if (req.method === 'GET' && url.searchParams.get('comp') === 'list') {
          if (!blobs) return fail(404, 'ContainerNotFound');
          const prefix = url.searchParams.get('prefix') ?? '';
          const marker = url.searchParams.get('marker') ?? '';
          const max = Math.min(Number(url.searchParams.get('maxresults') ?? 5000), opts.pageSize ?? 5000);
          const matching = [...blobs.keys()].filter((n) => n.startsWith(prefix) && n >= marker).sort();
          const page = matching.slice(0, max);
          const next = matching[max] ?? '';
          const xml =
            `<?xml version="1.0" encoding="utf-8"?><EnumerationResults ServiceEndpoint="http://127.0.0.1/${DEV_ACCOUNT}/" ContainerName="${container}">` +
            `<Prefix>${xmlEscape(prefix)}</Prefix>${marker ? `<Marker>${xmlEscape(marker)}</Marker>` : ''}<MaxResults>${max}</MaxResults><Blobs>` +
            page
              .map((n) => {
                const b = /** @type {{body: Buffer, etag: string, contentType: string}} */ (blobs.get(n));
                return `<Blob><Name>${xmlEscape(n)}</Name><Properties><Last-Modified>Mon, 09 Nov 2026 12:00:00 GMT</Last-Modified><Etag>${b.etag.replace(/"/g, '')}</Etag><Content-Length>${b.body.length}</Content-Length><Content-Type>${xmlEscape(b.contentType)}</Content-Type><BlobType>BlockBlob</BlobType></Properties></Blob>`;
              })
              .join('') +
            `</Blobs>${next ? `<NextMarker>${xmlEscape(next)}</NextMarker>` : '<NextMarker />'}</EnumerationResults>`;
          listPages.push(xml);
          res.writeHead(200, { 'Content-Type': 'application/xml' });
          return res.end(xml);
        }
        return fail(400, 'UnsupportedHttpVerb');
      }

      if (!blobs) return fail(404, 'ContainerNotFound');
      const current = blobs.get(name);
      if (req.method === 'PUT') {
        if (req.headers['x-ms-blob-type'] !== 'BlockBlob') return fail(400, 'MissingRequiredHeader');
        if (req.headers['if-none-match'] === '*' && current) return fail(409, 'BlobAlreadyExists');
        if (req.headers['if-match'] && req.headers['if-match'] !== current?.etag) return fail(412, 'ConditionNotMet');
        const etag = nextEtag();
        blobs.set(name, { body, etag, contentType: String(req.headers['content-type'] ?? 'application/octet-stream') });
        res.writeHead(201, { ETag: etag });
        return res.end();
      }
      if (req.method === 'GET') {
        if (!current) return fail(404, 'BlobNotFound');
        if (req.headers['if-none-match'] === current.etag) {
          res.writeHead(304, { ETag: current.etag });
          return res.end();
        }
        res.writeHead(200, { ETag: current.etag, 'Content-Type': current.contentType, 'Content-Length': String(current.body.length) });
        return res.end(current.body);
      }
      if (req.method === 'DELETE') {
        if (!current) return fail(404, 'BlobNotFound');
        blobs.delete(name);
        res.writeHead(202);
        return res.end();
      }
      fail(400, 'UnsupportedHttpVerb');
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', () => r(undefined)));
  t.after(() => new Promise((r) => server.close(() => r(undefined))));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  return {
    requests,
    listPages,
    containers,
    endpoint: `http://127.0.0.1:${port}/${DEV_ACCOUNT}`,
    /** Every blob body the client wrote, by blob name, in write order. */
    written: () => requests.filter((r) => r.method === 'PUT' && !new URL(r.url, 'http://fake').searchParams.has('restype')).map((r) => ({ name: new URL(r.url, 'http://fake').pathname.split('/').slice(3).join('/'), body: r.body })),
  };
}

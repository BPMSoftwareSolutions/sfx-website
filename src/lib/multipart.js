// @ts-check
/**
 * A bounded multipart/form-data parser (Ring 0, no dependencies) for the editor's uploads. The body is read
 * through readBody (src/lib/http.js), so its size limit is enforced while it streams in; this module only
 * splits an in-memory body into text fields and file parts. Anything malformed is a 400, never a guess.
 */
import { HttpError } from './http.js';

/**
 * @typedef {{name: string, filename: string, contentType: string, data: Buffer}} FilePart
 * @typedef {{fields: Map<string, string[]>, files: FilePart[]}} Multipart
 */

/**
 * The boundary of a multipart/form-data Content-Type (RFC 2046: 1 to 70 characters), or null.
 * @param {string | undefined} contentType
 */
export function multipartBoundary(contentType) {
  const value = String(contentType ?? '');
  if (value.split(';')[0].trim().toLowerCase() !== 'multipart/form-data') return null;
  const m = /;\s*boundary=(?:"([^"]{1,70})"|([^\s;"]{1,70}))/i.exec(value);
  return m ? (m[1] ?? m[2]) : null;
}

/**
 * Parse a part's header block into lower-cased names and values.
 * @param {string} block
 */
function headers(block) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const line of block.split('\r\n')) {
    const i = line.indexOf(':');
    if (i <= 0) throw new HttpError(400, 'Malformed multipart header');
    out[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return out;
}

/** A Content-Disposition parameter (quoted or token). @param {string} disposition @param {string} param */
function dispositionParam(disposition, param) {
  const m = new RegExp(`;\\s*${param}="((?:[^"\\\\]|\\\\.)*)"|;\\s*${param}=([^;\\s]+)`, 'i').exec(disposition);
  if (!m) return undefined;
  return m[1] !== undefined ? m[1].replace(/\\(.)/g, '$1') : m[2];
}

/**
 * Split a multipart/form-data body.
 * @param {Buffer} body
 * @param {string} boundary  from multipartBoundary()
 * @param {{maxParts: number}} limits
 * @returns {Multipart}
 */
export function parseMultipart(body, boundary, { maxParts }) {
  const delimiter = Buffer.from(`--${boundary}`);
  /** @type {Map<string, string[]>} */
  const fields = new Map();
  /** @type {FilePart[]} */
  const files = [];
  let pos = body.indexOf(delimiter);
  if (pos !== 0) throw new HttpError(400, 'Malformed multipart body');
  let parts = 0;
  for (;;) {
    pos += delimiter.length;
    if (body.subarray(pos, pos + 2).toString('latin1') === '--') break; // closing delimiter
    if (body.subarray(pos, pos + 2).toString('latin1') !== '\r\n') throw new HttpError(400, 'Malformed multipart body');
    pos += 2;
    const headerEnd = body.indexOf('\r\n\r\n', pos);
    if (headerEnd < 0) throw new HttpError(400, 'Malformed multipart part');
    const next = body.indexOf(Buffer.concat([Buffer.from('\r\n'), delimiter]), headerEnd + 4);
    if (next < 0) throw new HttpError(400, 'Unterminated multipart body');
    if (++parts > maxParts) throw new HttpError(400, 'Too many multipart parts');
    const h = headers(body.subarray(pos, headerEnd).toString('utf8'));
    const disposition = h['content-disposition'] ?? '';
    if (!/^form-data\b/i.test(disposition)) throw new HttpError(400, 'Malformed multipart part');
    const name = dispositionParam(disposition, 'name');
    if (!name) throw new HttpError(400, 'Multipart part without a name');
    const data = body.subarray(headerEnd + 4, next);
    const filename = dispositionParam(disposition, 'filename');
    if (filename !== undefined) {
      files.push({ name, filename, contentType: h['content-type'] ?? 'application/octet-stream', data: Buffer.from(data) });
    } else {
      fields.set(name, [...(fields.get(name) ?? []), data.toString('utf8')]);
    }
    pos = next + 2;
  }
  return { fields, files };
}

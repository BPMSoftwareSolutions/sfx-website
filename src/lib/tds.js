// @ts-check
/**
 * A minimal TDS 7.4 client for SQL Server and Azure SQL, without dependencies (the site has none). One connection runs
 * one batch and closes. After MS-TDS:
 *
 *   - PRELOGIN asks for encryption. The TLS handshake runs inside PRELOGIN packets and the session is then encrypted
 *     throughout (TLS 1.2, the server certificate verified against the host name). A server that will not encrypt is
 *     refused.
 *   - LOGIN7 signs in with an Entra access token (the FEDAUTH feature, security-token library) or a SQL login.
 *   - Azure SQL's gateway may answer the login with a route (ENVCHANGE 20): the connection closes and the login is made
 *     once more at the routed host and port.
 *   - SQL_BATCH sends the text. The reply's tokens are read into result sets (column names and rows), informational
 *     messages and server errors; the caller decides what an error means.
 *
 * Not supported, and refused by name when met: RPC parameters, MARS, and the column types TEXT, NTEXT, IMAGE, XML,
 * SQL_VARIANT and UDT. Every failure is a TdsError carrying its phase, so a caller can tell nothing-sent (connect,
 * login) from sent-but-unanswered (request).
 */
import net from 'node:net';
import os from 'node:os';
import tls from 'node:tls';
import { Duplex } from 'node:stream';

const TYPE = Object.freeze({ BATCH: 0x01, TABULAR: 0x04, LOGIN7: 0x10, PRELOGIN: 0x12 });
const EOM = 0x01;
const HEADER = 8;
const TDS_7_4 = 0x74000004;
const LOGIN_PACKET_SIZE = 4096;
/** Days from 0001-01-01 to 1970-01-01, and from 1900-01-01 to 1970-01-01. */
const DAYS_TO_EPOCH = 719162;
const DAYS_1900_TO_EPOCH = 25567;
const DAY_MS = 86400000;

/**
 * @typedef {{kind: 'token', token: string} | {kind: 'login', user: string, password: string}} TdsAuth
 * @typedef {{number: number, state: number, class: number, message: string, procedure: string, line: number}} ServerMessage
 * @typedef {{columns: string[], rows: unknown[][]}} ResultSet
 * @typedef {{resultSets: ResultSet[], messages: ServerMessage[], errors: ServerMessage[]}} BatchAnswer
 * @typedef {'connect' | 'login' | 'request'} Phase
 * @typedef {{
 *   host: string, port: number, database: string, auth: TdsAuth, sql: string, appName: string,
 *   connectTimeoutMs: number, requestTimeoutMs: number, maxAnswerBytes: number,
 * }} BatchOptions
 */

/** A failure with the phase it happened in: connect and login sent nothing; request may have been applied. */
export class TdsError extends Error {
  /** @param {string} message @param {{phase: Phase, code: string, server?: ServerMessage}} detail */
  constructor(message, { phase, code, server }) {
    super(message);
    this.name = 'TdsError';
    this.phase = phase;
    this.code = code;
    this.server = server ?? null;
  }
}

/**
 * Run one batch: connect, encrypt, sign in (following one route), send, read the whole reply, close.
 * @param {BatchOptions} o
 * @returns {Promise<BatchAnswer>}
 */
export async function executeBatch(o) {
  // Connect, encrypt and sign in share one deadline, a route included.
  const deadline = Date.now() + o.connectTimeoutMs;
  const first = await attempt(o, o.host, o.port, deadline);
  if (first.kind === 'answered') return first.answer;
  const second = await attempt(o, first.host, first.port, deadline);
  if (second.kind === 'answered') return second.answer;
  throw new TdsError('The server routed the login twice', { phase: 'login', code: 'ROUTE_LOOP' });
}

/**
 * @param {BatchOptions} o @param {string} host @param {number} port @param {number} deadline when connecting and signing in must be done
 * @returns {Promise<{kind: 'answered', answer: BatchAnswer} | {kind: 'routed', host: string, port: number}>}
 */
async function attempt(o, host, port, deadline) {
  const left = () => Math.max(1, deadline - Date.now());
  const socket = await connect(host, port, left());
  const seq = { id: 0 };
  /** @type {Phase} */
  let phase = 'connect';
  /** @type {TlsFramer | null} */
  let framer = null;
  const plain = new MessageReader(o.maxAnswerBytes);
  const reader = new MessageReader(o.maxAnswerBytes);
  /** @param {string} message @param {string} code */
  const lost = (message, code) => {
    // A server that drops the connection at sign-in is refusing it (Azure SQL does so for a token it will not accept).
    const error = phase === 'login' ? new TdsError(`The server closed the connection at sign-in: ${message}`, { phase, code: 'LOGIN_FAILED' }) : new TdsError(message, { phase, code });
    plain.fail(error);
    reader.fail(error);
    framer?.destroy();
  };
  socket.on('data', (d) => (framer ? framer.feed(d) : plain.feed(d)));
  socket.on('error', (e) => lost(`Connection failed: ${e.message}`, 'CONNECT_FAILED'));
  socket.on('close', () => lost('The server closed the connection', 'CLOSED'));
  try {
    const fedAuth = o.auth.kind === 'token';
    socket.write(packets(TYPE.PRELOGIN, preloginPayload({ fedAuth }), LOGIN_PACKET_SIZE, seq));
    const pre = parsePrelogin((await timed(plain.next(), left(), 'connect')).payload);
    // ENCRYPT_ON (1) or ENCRYPT_REQ (3): the whole session is encrypted.
    if (pre.encryption !== 0x01 && pre.encryption !== 0x03) throw new TdsError('The server will not encrypt the connection', { phase: 'connect', code: 'ENCRYPTION_REFUSED' });
    framer = new TlsFramer(socket, seq);
    framer.on('error', (e) => lost(`Connection failed: ${e.message}`, 'PROTOCOL'));
    const secure = await tlsOver(framer, host, left());
    framer.handshake = false;
    secure.on('data', (d) => reader.feed(d));
    secure.on('error', (e) => lost(`Connection failed: ${e.message}`, 'CONNECT_FAILED'));
    secure.on('close', () => lost('The server closed the connection', 'CLOSED'));

    phase = 'login';
    await timed(send(secure, packets(TYPE.LOGIN7, login7Payload({ host, database: o.database, appName: o.appName, auth: o.auth, fedAuthEcho: pre.fedAuthRequired }), LOGIN_PACKET_SIZE, seq)), left(), 'login');
    const login = parseTokens((await timed(reader.next(), left(), 'login')).payload);
    // A route is followed once, by the caller; a session the server routes elsewhere is never used.
    if (login.routing) return { kind: 'routed', host: login.routing.host, port: login.routing.port };
    if (!login.loginAck) {
      const server = login.errors[0];
      throw new TdsError(server ? `Login failed: ${server.message}` : 'Login failed', { phase: 'login', code: 'LOGIN_FAILED', server });
    }

    phase = 'request';
    // One deadline covers writing the batch and reading its whole reply.
    const until = Date.now() + o.requestTimeoutMs;
    await timed(send(secure, packets(TYPE.BATCH, batchPayload(o.sql), login.packetSize ?? LOGIN_PACKET_SIZE, seq)), o.requestTimeoutMs, 'request');
    const reply = parseTokens((await timed(reader.next(), Math.max(1, until - Date.now()), 'request')).payload);
    return { kind: 'answered', answer: { resultSets: reply.resultSets, messages: reply.messages, errors: reply.errors } };
  } catch (err) {
    // The phase is where the failure happened: before the batch was sent, nothing was applied.
    if (err instanceof TdsError) {
      err.phase = phase;
      throw err;
    }
    throw new TdsError(`Protocol failure: ${/** @type {Error} */ (err).message}`, { phase, code: 'PROTOCOL' });
  } finally {
    socket.destroy();
  }
}

/**
 * Write a message packet by packet, each write finished before the next. Over TLS each packet is then sealed in its own
 * record: SQL Server reads one packet per record, and resets a connection whose record carries two (observed against
 * Azure SQL on 2026-11-17: a two-packet LOGIN7 written at once was reset; written packet by packet, it signed in).
 * @param {import('node:stream').Writable} stream @param {Buffer} framed
 */
async function send(stream, framed) {
  for (let at = 0; at < framed.length; ) {
    const length = framed.readUInt16BE(at + 2);
    const one = framed.subarray(at, at + length);
    await new Promise((resolve, reject) => stream.write(one, (err) => (err ? reject(err) : resolve(undefined))));
    at += length;
  }
}

/** @param {string} host @param {number} port @param {number} timeoutMs @returns {Promise<net.Socket>} */
function connect(host, port, timeoutMs) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port });
    socket.setNoDelay(true);
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new TdsError(`No connection to ${host}:${port} within ${timeoutMs} ms`, { phase: 'connect', code: 'TIMEOUT' }));
    }, timeoutMs);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('error', (e) => {
      clearTimeout(timer);
      reject(new TdsError(`No connection to ${host}:${port}: ${e.message}`, { phase: 'connect', code: 'CONNECT_FAILED' }));
    });
  });
}

/** @param {TlsFramer} framer @param {string} host @param {number} timeoutMs @returns {Promise<tls.TLSSocket>} */
function tlsOver(framer, host, timeoutMs) {
  return new Promise((resolve, reject) => {
    // TDS 7.x carries TLS 1.2; 1.3 is TDS 8 only.
    const secure = tls.connect({ socket: /** @type {any} */ (framer), servername: host, minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2' });
    const timer = setTimeout(() => {
      secure.destroy();
      reject(new TdsError('The TLS handshake did not finish in time', { phase: 'connect', code: 'TIMEOUT' }));
    }, timeoutMs);
    secure.once('secureConnect', () => {
      clearTimeout(timer);
      resolve(secure);
    });
    // A connection closed or reset mid-handshake ends it now, not at the timer. After secureConnect this does nothing.
    secure.once('close', () => {
      clearTimeout(timer);
      reject(new TdsError('The connection closed during the TLS handshake', { phase: 'connect', code: 'CLOSED' }));
    });
    // A listener for every error, not only the first: an unheard error event would end the process.
    secure.on('error', (e) => {
      clearTimeout(timer);
      reject(new TdsError(`TLS failed: ${e.message}`, { phase: 'connect', code: 'TLS_FAILED' }));
    });
  });
}

/**
 * @template T @param {Promise<T>} promise @param {number} ms @param {Phase} phase @returns {Promise<T>}
 */
function timed(promise, ms, phase) {
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const expiry = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new TdsError(`No answer within ${ms} ms`, { phase, code: 'TIMEOUT' })), ms);
  });
  return /** @type {Promise<T>} */ (Promise.race([promise, expiry]).finally(() => clearTimeout(timer)));
}

/**
 * The TLS handshake travels in PRELOGIN packets; once it is done, TLS records pass through unframed.
 */
class TlsFramer extends Duplex {
  /** @param {net.Socket} socket @param {{id: number}} seq */
  constructor(socket, seq) {
    super();
    this.socket = socket;
    this.seq = seq;
    this.handshake = true;
    /** @type {Buffer} */
    this.pending = Buffer.alloc(0);
  }

  _read() {}

  /** @param {Buffer} chunk @param {BufferEncoding} _encoding @param {(error?: Error | null) => void} callback */
  _write(chunk, _encoding, callback) {
    this.socket.write(this.handshake ? packets(TYPE.PRELOGIN, chunk, LOGIN_PACKET_SIZE, this.seq) : chunk, callback);
  }

  /** Bytes from the socket: unframed during the handshake, passed through after it. @param {Buffer} data */
  feed(data) {
    if (!this.handshake) {
      this.push(data);
      return;
    }
    this.pending = Buffer.concat([this.pending, data]);
    while (this.pending.length >= HEADER) {
      const length = this.pending.readUInt16BE(2);
      if (length < HEADER) {
        this.destroy(new Error('a packet shorter than its header'));
        return;
      }
      if (this.pending.length < length) return;
      this.push(this.pending.subarray(HEADER, length));
      this.pending = this.pending.subarray(length);
    }
  }

  /** @param {(error?: Error | null) => void} callback */
  _final(callback) {
    this.socket.end();
    callback();
  }

  /** @param {Error | null} error @param {(error?: Error | null) => void} callback */
  _destroy(error, callback) {
    this.socket.destroy();
    callback(error);
  }
}

/** Assembles packets into messages (a message ends at the packet whose status carries EOM). */
class MessageReader {
  /** @param {number} maxBytes */
  constructor(maxBytes) {
    this.maxBytes = maxBytes;
    /** @type {Buffer} */
    this.buffer = Buffer.alloc(0);
    /** @type {Buffer[]} */
    this.parts = [];
    this.size = 0;
    /** @type {{type: number, payload: Buffer}[]} */
    this.messages = [];
    /** @type {{resolve: (m: {type: number, payload: Buffer}) => void, reject: (e: Error) => void}[]} */
    this.waiters = [];
    /** @type {Error | null} */
    this.error = null;
  }

  /** @param {Buffer} chunk */
  feed(chunk) {
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
    while (this.buffer.length >= HEADER) {
      const length = this.buffer.readUInt16BE(2);
      if (length < HEADER) return this.fail(new TdsError('A packet shorter than its header', { phase: 'request', code: 'PROTOCOL' }));
      if (this.buffer.length < length) return;
      const type = this.buffer[0];
      const status = this.buffer[1];
      const body = this.buffer.subarray(HEADER, length);
      this.buffer = this.buffer.subarray(length);
      this.size += body.length;
      if (this.size > this.maxBytes) return this.fail(new TdsError(`The answer passed ${this.maxBytes} bytes`, { phase: 'request', code: 'ANSWER_TOO_LARGE' }));
      this.parts.push(body);
      if (status & EOM) {
        const message = { type, payload: Buffer.concat(this.parts) };
        this.parts = [];
        this.size = 0;
        const waiter = this.waiters.shift();
        if (waiter) waiter.resolve(message);
        else this.messages.push(message);
      }
    }
  }

  /** @param {Error} error */
  fail(error) {
    if (this.error) return;
    this.error = error;
    for (const w of this.waiters.splice(0)) w.reject(error);
  }

  /** @returns {Promise<{type: number, payload: Buffer}>} */
  next() {
    const ready = this.messages.shift();
    if (ready) return Promise.resolve(ready);
    if (this.error) return Promise.reject(this.error);
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }
}

/**
 * A message as packets: each at most `packetSize` bytes, the last one marked EOM.
 * @param {number} type @param {Buffer} payload @param {number} packetSize @param {{id: number}} seq
 */
export function packets(type, payload, packetSize, seq) {
  const max = packetSize - HEADER;
  /** @type {Buffer[]} */
  const out = [];
  for (let offset = 0; ; offset += max) {
    const body = payload.subarray(offset, offset + max);
    const last = offset + max >= payload.length;
    const header = Buffer.alloc(HEADER);
    header.writeUInt8(type, 0);
    header.writeUInt8(last ? EOM : 0, 1);
    header.writeUInt16BE(body.length + HEADER, 2);
    seq.id = (seq.id + 1) % 256;
    header.writeUInt8(seq.id, 6);
    out.push(header, body);
    if (last) break;
  }
  return Buffer.concat(out);
}

/** PRELOGIN options: version, encryption on, the default instance, thread, no MARS, and FEDAUTHREQUIRED for a token. @param {{fedAuth: boolean}} o */
export function preloginPayload({ fedAuth }) {
  /** @type {[number, Buffer][]} */
  const options = [
    [0x00, Buffer.alloc(6)],
    [0x01, Buffer.from([0x01])],
    [0x02, Buffer.from([0x00])],
    [0x03, Buffer.alloc(4)],
    [0x04, Buffer.from([0x00])],
  ];
  if (fedAuth) options.push([0x06, Buffer.from([0x01])]);
  const headLength = options.length * 5 + 1;
  const head = Buffer.alloc(headLength);
  let offset = headLength;
  options.forEach(([token, data], i) => {
    head.writeUInt8(token, i * 5);
    head.writeUInt16BE(offset, i * 5 + 1);
    head.writeUInt16BE(data.length, i * 5 + 3);
    offset += data.length;
  });
  head.writeUInt8(0xff, headLength - 1);
  return Buffer.concat([head, ...options.map(([, data]) => data)]);
}

/** @param {Buffer} payload @returns {{encryption: number | undefined, fedAuthRequired: boolean}} */
export function parsePrelogin(payload) {
  /** @type {Map<number, Buffer>} */
  const options = new Map();
  for (let i = 0; i < payload.length && payload[i] !== 0xff; i += 5) {
    const offset = payload.readUInt16BE(i + 1);
    options.set(payload[i], payload.subarray(offset, offset + payload.readUInt16BE(i + 3)));
  }
  return { encryption: options.get(0x01)?.[0], fedAuthRequired: options.get(0x06)?.[0] === 0x01 };
}

/** The password obfuscation LOGIN7 asks for: each byte's nibbles swapped, then XOR 0xA5. @param {Buffer} b */
const scramble = (b) => Buffer.from(b.map((x) => (((x & 0x0f) << 4) | (x >> 4)) ^ 0xa5));

/**
 * LOGIN7: TDS 7.4, the ODBC defaults (ANSI_NULLS, QUOTED_IDENTIFIER and the rest on), the database to open, and either
 * a SQL login or the FEDAUTH feature carrying an access token.
 * @param {{host: string, database: string, appName: string, auth: TdsAuth, fedAuthEcho: boolean}} o
 */
export function login7Payload({ host, database, appName, auth, fedAuthEcho }) {
  const ucs2 = (/** @type {string} */ s) => Buffer.from(s, 'utf16le');
  const token = auth.kind === 'token';
  const extensionPointer = Buffer.alloc(token ? 4 : 0);
  /** @type {[Buffer, number][]} each field's bytes and its length as LOGIN7 counts it (characters; bytes for the extension) */
  const fields = [
    [ucs2(os.hostname().slice(0, 128)), 0],
    [auth.kind === 'login' ? ucs2(auth.user) : Buffer.alloc(0), 0],
    [auth.kind === 'login' ? scramble(ucs2(auth.password)) : Buffer.alloc(0), 0],
    [ucs2(appName), 0],
    [ucs2(host), 0],
    [extensionPointer, extensionPointer.length],
    [ucs2('sfx-website'), 0],
    [Buffer.alloc(0), 0],
    [ucs2(database), 0],
  ];
  const FIXED = 94;
  const header = Buffer.alloc(FIXED);
  let offset = FIXED;
  fields.forEach(([bytes, count], i) => {
    header.writeUInt16LE(offset, 36 + i * 4);
    header.writeUInt16LE(i === 5 ? count : bytes.length / 2, 38 + i * 4);
    offset += bytes.length;
  });
  // SSPI, attach-file and change-password: empty, at the end of the data.
  header.writeUInt16LE(offset, 78);
  header.writeUInt16LE(offset, 82);
  header.writeUInt16LE(offset, 86);
  let feature = Buffer.alloc(0);
  if (token) {
    extensionPointer.writeUInt32LE(offset, 0);
    const value = ucs2(auth.token);
    const head = Buffer.alloc(10);
    head.writeUInt8(0x02, 0); // FEDAUTH
    head.writeUInt32LE(1 + 4 + value.length, 1);
    head.writeUInt8((0x01 << 1) | (fedAuthEcho ? 1 : 0), 5); // security-token library, echoing the server's FEDAUTHREQUIRED
    head.writeUInt32LE(value.length, 6);
    feature = Buffer.concat([head, value, Buffer.from([0xff])]);
  }
  header.writeUInt32LE(offset + feature.length, 0);
  header.writeUInt32LE(TDS_7_4, 4);
  header.writeUInt32LE(LOGIN_PACKET_SIZE, 8);
  header.writeUInt32LE(7, 12);
  header.writeUInt32LE(process.pid, 16);
  header.writeUInt8(0xe0, 24); // fUseDB, fDatabase (the database must open), fSetLang
  header.writeUInt8(0x03, 25); // fLanguage, fODBC
  header.writeUInt8(token ? 0x10 : 0x00, 27); // fExtension
  header.writeUInt32LE(0x0409, 32);
  return Buffer.concat([header, ...fields.map(([bytes]) => bytes), feature]);
}

/** SQL_BATCH: the transaction-descriptor header (auto-commit), then the text. @param {string} sql */
export function batchPayload(sql) {
  const headers = Buffer.alloc(22);
  headers.writeUInt32LE(22, 0);
  headers.writeUInt32LE(18, 4);
  headers.writeUInt16LE(2, 8);
  headers.writeUInt32LE(1, 18);
  return Buffer.concat([headers, Buffer.from(sql, 'utf16le')]);
}

/** Little-endian reads over one message. */
class Cursor {
  /** @param {Buffer} b */
  constructor(b) {
    this.b = b;
    this.p = 0;
  }
  /** @param {number} n */
  need(n) {
    if (this.p + n > this.b.length) throw new TdsError('The answer ended inside a token', { phase: 'request', code: 'PROTOCOL' });
  }
  u8() {
    this.need(1);
    return this.b.readUInt8(this.p++);
  }
  u16() {
    this.need(2);
    const v = this.b.readUInt16LE(this.p);
    this.p += 2;
    return v;
  }
  i16() {
    this.need(2);
    const v = this.b.readInt16LE(this.p);
    this.p += 2;
    return v;
  }
  u24() {
    this.need(3);
    const v = this.b.readUIntLE(this.p, 3);
    this.p += 3;
    return v;
  }
  u32() {
    this.need(4);
    const v = this.b.readUInt32LE(this.p);
    this.p += 4;
    return v;
  }
  i32() {
    this.need(4);
    const v = this.b.readInt32LE(this.p);
    this.p += 4;
    return v;
  }
  i64() {
    this.need(8);
    const v = this.b.readBigInt64LE(this.p);
    this.p += 8;
    return v;
  }
  u64() {
    this.need(8);
    const v = this.b.readBigUInt64LE(this.p);
    this.p += 8;
    return v;
  }
  f32() {
    this.need(4);
    const v = this.b.readFloatLE(this.p);
    this.p += 4;
    return v;
  }
  f64() {
    this.need(8);
    const v = this.b.readDoubleLE(this.p);
    this.p += 8;
    return v;
  }
  /** @param {number} n */
  bytes(n) {
    this.need(n);
    const v = this.b.subarray(this.p, this.p + n);
    this.p += n;
    return v;
  }
  /** @param {number} n */
  skip(n) {
    this.need(n);
    this.p += n;
  }
  /** A string with a one-byte character count. */
  bVarchar() {
    return this.bytes(this.u8() * 2).toString('utf16le');
  }
  /** A string with a two-byte character count. */
  usVarchar() {
    return this.bytes(this.u16() * 2).toString('utf16le');
  }
  /** Bytes with a two-byte length; 0xFFFF is NULL. */
  usBytes() {
    const n = this.u16();
    return n === 0xffff ? null : this.bytes(n);
  }
  /** Partially length-prefixed bytes (a MAX column): a total, then chunks until a zero-length one. */
  plp() {
    const total = this.u64();
    if (total === 0xffffffffffffffffn) return null;
    /** @type {Buffer[]} */
    const chunks = [];
    for (let n = this.u32(); n !== 0; n = this.u32()) chunks.push(this.bytes(n));
    return Buffer.concat(chunks);
  }
}

/**
 * @typedef {{name: string, type: number, size?: number, precision?: number, scale?: number, plp?: boolean, collation?: Buffer}} Column
 */

/** @param {number} type */
const unsupported = (type) => new TdsError(`Column type 0x${type.toString(16)} is not supported`, { phase: 'request', code: 'TYPE_UNSUPPORTED' });

/** @param {Cursor} c @returns {Omit<Column, 'name'>} */
function typeInfo(c) {
  const type = c.u8();
  switch (type) {
    case 0x1f: case 0x30: case 0x32: case 0x34: case 0x38: case 0x7f: case 0x3a: case 0x3b: case 0x3c: case 0x3d: case 0x3e: case 0x7a:
      return { type };
    case 0x26: case 0x68: case 0x6d: case 0x6e: case 0x6f: case 0x24:
      return { type, size: c.u8() };
    case 0x6a: case 0x6c:
      return { type, size: c.u8(), precision: c.u8(), scale: c.u8() };
    case 0x28:
      return { type };
    case 0x29: case 0x2a: case 0x2b:
      return { type, scale: c.u8() };
    case 0xa5: case 0xad: {
      const size = c.u16();
      return { type, size, plp: size === 0xffff };
    }
    case 0xa7: case 0xaf: case 0xe7: case 0xef: {
      const size = c.u16();
      return { type, size, plp: size === 0xffff, collation: c.bytes(5) };
    }
    default:
      throw unsupported(type);
  }
}

/** A bigint as a number when exact, else its decimal text. @param {bigint} v */
const integer = (v) => (v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v.toString());

/** @param {number} ms */
const iso = (ms) => new Date(ms).toISOString();

/** Time units of 10^-scale seconds, little-endian over 3 to 5 bytes, as milliseconds. @param {Buffer} b @param {number} scale */
const timeMs = (b, scale) => {
  let units = 0n;
  for (let i = b.length - 1; i >= 0; i--) units = (units << 8n) | BigInt(b[i]);
  return Number((units * 1000n) / 10n ** BigInt(scale));
};

/** @param {Cursor} c */
const datetime8 = (c) => {
  const days = c.i32();
  const ticks = c.u32();
  return iso((days - DAYS_1900_TO_EPOCH) * DAY_MS + Math.round((ticks * 10) / 3));
};

/** @param {Cursor} c */
const smalldatetime = (c) => {
  const days = c.u16();
  const minutes = c.u16();
  return iso((days - DAYS_1900_TO_EPOCH) * DAY_MS + minutes * 60000);
};

/** @param {Cursor} c */
const money8 = (c) => {
  const high = BigInt(c.i32());
  const low = BigInt(c.u32());
  return Number((high << 32n) | low) / 10000;
};

/** Sign byte (1 positive) and a little-endian magnitude, as exact decimal text. @param {number} sign @param {Buffer} magnitude @param {number} scale */
function decimal(sign, magnitude, scale) {
  let m = 0n;
  for (let i = magnitude.length - 1; i >= 0; i--) m = (m << 8n) | BigInt(magnitude[i]);
  const digits = m.toString().padStart(scale + 1, '0');
  const text = scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits;
  return sign === 1 ? text : `-${text}`;
}

/** @param {Buffer} b */
function guid(b) {
  const hex = (/** @type {Buffer} */ x) => x.toString('hex');
  const rev = (/** @type {Buffer} */ x) => Buffer.from(x).reverse();
  return `${hex(rev(b.subarray(0, 4)))}-${hex(rev(b.subarray(4, 6)))}-${hex(rev(b.subarray(6, 8)))}-${hex(b.subarray(8, 10))}-${hex(b.subarray(10, 16))}`;
}

/** SQL collation sort ids whose code page is Windows-1252 (SQL_Latin1_General_CP1_*). */
const CP1252_SORT_IDS = new Set([51, 52, 53, 54, 183, 184, 185, 186]);

/**
 * Single-byte text in its collation's code page: UTF-8 collations as UTF-8, ASCII as itself, Windows-1252 collations
 * (Latin1_General, SQL_Latin1_General_CP1) as Windows-1252. Other text in another code page is refused by name, never
 * misread. @param {Buffer} b @param {Buffer | undefined} collation
 */
function chars(b, collation) {
  const info = collation ? collation.readUInt32LE(0) : 0;
  if ((info >>> 26) & 1) return b.toString('utf8');
  if (!b.some((x) => x >= 0x80)) return b.toString('latin1');
  const lcid = info & 0xfffff;
  const sortId = collation ? collation[4] : 0;
  const cp1252 = sortId === 0 ? lcid === 0x0409 || lcid === 0x0809 : CP1252_SORT_IDS.has(sortId);
  if (!cp1252) throw new TdsError('Text in a code page other than UTF-8 or Windows-1252 is not supported', { phase: 'request', code: 'TYPE_UNSUPPORTED' });
  return new TextDecoder('windows-1252').decode(b);
}

/** @param {Cursor} c @param {Column} col */
function value(c, col) {
  switch (col.type) {
    case 0x1f: return null;
    case 0x30: return c.u8();
    case 0x32: return c.u8() !== 0;
    case 0x34: return c.i16();
    case 0x38: return c.i32();
    case 0x7f: return integer(c.i64());
    case 0x3b: return c.f32();
    case 0x3e: return c.f64();
    case 0x3c: return money8(c);
    case 0x7a: return c.i32() / 10000;
    case 0x3d: return datetime8(c);
    case 0x3a: return smalldatetime(c);
    case 0x26: {
      const n = c.u8();
      return n === 0 ? null : n === 1 ? c.u8() : n === 2 ? c.i16() : n === 4 ? c.i32() : integer(c.i64());
    }
    case 0x68: {
      const n = c.u8();
      return n === 0 ? null : c.u8() !== 0;
    }
    case 0x6d: {
      const n = c.u8();
      return n === 0 ? null : n === 4 ? c.f32() : c.f64();
    }
    case 0x6e: {
      const n = c.u8();
      return n === 0 ? null : n === 4 ? c.i32() / 10000 : money8(c);
    }
    case 0x6f: {
      const n = c.u8();
      return n === 0 ? null : n === 4 ? smalldatetime(c) : datetime8(c);
    }
    case 0x24: {
      const n = c.u8();
      return n === 0 ? null : guid(c.bytes(n));
    }
    case 0x6a: case 0x6c: {
      const n = c.u8();
      if (n === 0) return null;
      const sign = c.u8();
      return decimal(sign, c.bytes(n - 1), col.scale ?? 0);
    }
    case 0x28: {
      const n = c.u8();
      return n === 0 ? null : iso((c.u24() - DAYS_TO_EPOCH) * DAY_MS).slice(0, 10);
    }
    case 0x29: {
      const n = c.u8();
      return n === 0 ? null : iso(timeMs(c.bytes(n), col.scale ?? 7)).slice(11, 23);
    }
    case 0x2a: {
      const n = c.u8();
      if (n === 0) return null;
      const time = c.bytes(n - 3);
      return iso((c.u24() - DAYS_TO_EPOCH) * DAY_MS + timeMs(time, col.scale ?? 7));
    }
    case 0x2b: {
      const n = c.u8();
      if (n === 0) return null;
      const time = c.bytes(n - 5);
      const days = c.u24();
      c.i16(); // the offset; date and time are already UTC
      return iso((days - DAYS_TO_EPOCH) * DAY_MS + timeMs(time, col.scale ?? 7));
    }
    case 0xa5: case 0xad: {
      const b = col.plp ? c.plp() : c.usBytes();
      return b === null ? null : b.toString('hex');
    }
    case 0xa7: case 0xaf: {
      const b = col.plp ? c.plp() : c.usBytes();
      return b === null ? null : chars(b, col.collation);
    }
    case 0xe7: case 0xef: {
      const b = col.plp ? c.plp() : c.usBytes();
      return b === null ? null : b.toString('utf16le');
    }
    default:
      throw unsupported(col.type);
  }
}

/** @param {Cursor} c */
function serverMessage(c) {
  const end = c.u16() + c.p;
  const number = c.i32();
  const state = c.u8();
  const cls = c.u8();
  const message = c.usVarchar();
  c.bVarchar(); // server name
  const procedure = c.bVarchar();
  const line = c.i32();
  c.p = end;
  return { number, state, class: cls, message, procedure, line };
}

/**
 * The tokens of one reply.
 * @param {Buffer} payload
 * @returns {BatchAnswer & {loginAck: boolean, routing: {host: string, port: number} | null, packetSize: number | null}}
 */
export function parseTokens(payload) {
  const c = new Cursor(payload);
  /** @type {ResultSet[]} */
  const resultSets = [];
  /** @type {ServerMessage[]} */
  const messages = [];
  /** @type {ServerMessage[]} */
  const errors = [];
  /** @type {Column[]} */
  let columns = [];
  let loginAck = false;
  /** @type {{host: string, port: number} | null} */
  let routing = null;
  /** @type {number | null} */
  let packetSize = null;
  while (c.p < payload.length) {
    const token = c.u8();
    switch (token) {
      case 0x81: { // COLMETADATA
        const count = c.u16();
        columns = [];
        if (count === 0xffff) break;
        for (let i = 0; i < count; i++) {
          c.u32(); // user type
          c.u16(); // flags
          const info = typeInfo(c);
          columns.push({ ...info, name: c.bVarchar() });
        }
        resultSets.push({ columns: columns.map((col) => col.name), rows: [] });
        break;
      }
      case 0xd1: { // ROW
        const row = columns.map((col) => value(c, col));
        resultSets.at(-1)?.rows.push(row);
        break;
      }
      case 0xd2: { // NBCROW
        const bitmap = c.bytes(Math.ceil(columns.length / 8));
        const row = columns.map((col, i) => ((bitmap[i >> 3] >> (i & 7)) & 1 ? null : value(c, col)));
        resultSets.at(-1)?.rows.push(row);
        break;
      }
      case 0xfd: case 0xfe: case 0xff: // DONE, DONEPROC, DONEINPROC
        c.skip(12);
        break;
      case 0xaa:
        errors.push(serverMessage(c));
        break;
      case 0xab:
        messages.push(serverMessage(c));
        break;
      case 0xe3: { // ENVCHANGE
        const length = c.u16();
        const end = c.p + length;
        const kind = c.u8();
        if (kind === 4) packetSize = Number(c.bVarchar()) || null;
        if (kind === 20) {
          c.u16(); // routing value length
          c.u8(); // protocol: TCP
          const port = c.u16();
          routing = { host: c.usVarchar(), port };
        }
        c.p = end;
        break;
      }
      case 0xad: // LOGINACK
        c.skip(c.u16());
        loginAck = true;
        break;
      case 0xae: // FEATUREEXTACK
        for (let id = c.u8(); id !== 0xff; id = c.u8()) c.skip(c.u32());
        break;
      case 0x79: // RETURNSTATUS
        c.skip(4);
        break;
      case 0xa9: case 0xa4: case 0xa5: case 0xed: // ORDER, TABNAME, COLINFO, SSPI
        c.skip(c.u16());
        break;
      case 0xee: case 0xe4: // FEDAUTHINFO, SESSIONSTATE
        c.skip(c.u32());
        break;
      default:
        throw new TdsError(`Token 0x${token.toString(16)} is not supported`, { phase: 'request', code: 'PROTOCOL' });
    }
  }
  return { resultSets, messages, errors, loginAck, routing, packetSize };
}

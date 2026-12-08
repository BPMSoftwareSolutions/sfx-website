// @ts-check
/**
 * Values of the T-SQL engine: errors, binary, temporal, SHA-256, types, conversion, comparison, LIKE.
 * Pure functions; nothing here reads a clock or a random source.
 */

export class SqlError extends Error {
  /**
   * @param {number} number
   * @param {string} message
   * @param {{level?:number,state?:number,abort?:boolean,line?:number}} [o]
   */
  constructor(number, message, o = {}) {
    super(message);
    this.number = number;
    this.level = o.level ?? 16;
    this.state = o.state ?? 1;
    this.abort = !!o.abort;
    this.line = o.line;
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();
/** @param {string} s */ export const utf8 = (s) => enc.encode(s);
/** @param {string} s */ export const utf16le = (s) => { const b = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); b[2 * i] = c & 255; b[2 * i + 1] = c >> 8; } return b; };

/** Binary value. */
export class Bin {
  /** @param {{hex?:string,text?:string,bytes?:Uint8Array,wide?:boolean}} o */
  constructor(o) {
    if (o.bytes) { this.bytes = o.bytes; this.text = o.text; }
    else if (o.hex !== undefined) {
      const h = o.hex.replace(/^0x/i, '');
      const even = h.length % 2 ? '0' + h : h;
      const b = new Uint8Array(even.length / 2);
      for (let i = 0; i < b.length; i++) b[i] = parseInt(even.substr(i * 2, 2), 16);
      this.bytes = b; this.text = undefined;
    } else { this.text = o.text ?? ''; this.bytes = o.wide ? utf16le(this.text) : utf8(this.text); }
  }
  get length() { return this.bytes.length; }
  hex() { let s = ''; for (const x of this.bytes) s += (x < 16 ? '0' : '') + x.toString(16); return s.toUpperCase(); }
  toString() { const n = this.bytes.length; let s = '0x'; const m = Math.min(n, 32); for (let i = 0; i < m; i++) s += (this.bytes[i] < 16 ? '0' : '') + this.bytes[i].toString(16).toUpperCase(); return n > 32 ? s + '…' : s; }
  /** the text this was built from, or its bytes read as UTF-8 */
  asText() { return this.text !== undefined ? this.text : dec.decode(this.bytes); }
}

// ---------- SHA-256 ----------
const PRIMES = (() => { const p = []; for (let n = 2; p.length < 64; n++) if (p.every((q) => n % q)) p.push(n); return p; })();
const K256 = Uint32Array.from(PRIMES, (p) => Math.floor((Math.cbrt(p) % 1) * 4294967296));
const H256 = Uint32Array.from(PRIMES.slice(0, 8), (p) => Math.floor((Math.sqrt(p) % 1) * 4294967296));
/** @param {Uint8Array} data @returns {Uint8Array} */
export function sha256(data) {
  const n = data.length, total = ((n + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(total); m.set(data); m[n] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor((n * 8) / 4294967296)); dv.setUint32(total - 4, (n * 8) >>> 0);
  const h = Uint32Array.from(H256), w = new Uint32Array(64);
  const rr = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0; }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32), ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i] >>> 0);
  return out;
}

// ---------- types ----------
/** @typedef {{k:string,len?:number|'max',p?:number,s?:number}} T */
export const INT_KINDS = new Set(['tinyint', 'smallint', 'int', 'bigint', 'bit']);
export const NUM_KINDS = new Set(['tinyint', 'smallint', 'int', 'bigint', 'bit', 'decimal', 'numeric', 'float', 'real', 'money']);
export const STR_KINDS = new Set(['varchar', 'nvarchar', 'char', 'nchar', 'text', 'ntext', 'sysname']);
export const TIME_KINDS = new Set(['datetimeoffset', 'datetime2', 'datetime', 'smalldatetime', 'date', 'time']);
export const BIN_KINDS = new Set(['binary', 'varbinary']);
/** @type {Record<string,T>} */
export const T = {
  int: { k: 'int' }, bigint: { k: 'bigint' }, bit: { k: 'bit' }, tinyint: { k: 'tinyint' }, smallint: { k: 'smallint' },
  float: { k: 'float' }, dec: { k: 'decimal', p: 18, s: 6 }, varchar: { k: 'varchar', len: 'max' }, nvarchar: { k: 'nvarchar', len: 'max' },
  guid: { k: 'uniqueidentifier' }, dto: { k: 'datetimeoffset', s: 7 }, dt2: { k: 'datetime2', s: 7 }, dt: { k: 'datetime', s: 3 }, date: { k: 'date' }, time: { k: 'time', s: 7 },
  bin: { k: 'varbinary', len: 'max' }, nul: { k: 'null' }, unk: { k: 'unknown' },
};
/** @param {string} name @param {*} [len] @param {*} [s] @returns {T} */
export function mkType(name, len, s) {
  const k = name.toLowerCase();
  if (k === 'numeric' || k === 'decimal' || k === 'dec') return { k: 'decimal', p: typeof len === 'number' ? len : 18, s: s ?? 0 };
  if (k === 'datetimeoffset' || k === 'datetime2' || k === 'time') return { k, s: typeof len === 'number' ? len : 7 };
  if (k === 'datetime') return { k, s: 3 };
  if (k === 'double precision') return { k: 'float' };
  if (STR_KINDS.has(k) || BIN_KINDS.has(k)) return { k: k === 'sysname' ? 'nvarchar' : k, len: len ?? (k === 'varchar' || k === 'nvarchar' || k === 'varbinary' || k === 'binary' ? 30 : 1) };
  return { k };
}
export const isStr = (t) => !!t && STR_KINDS.has(t.k);
export const isNum = (t) => !!t && NUM_KINDS.has(t.k);
export const isInt = (t) => !!t && INT_KINDS.has(t.k);
export const isTime = (t) => !!t && TIME_KINDS.has(t.k);
/** @param {T} t */
export function typeName(t) {
  if (!t) return 'unknown';
  if (t.k === 'decimal') return `decimal(${t.p},${t.s})`;
  if (t.len !== undefined && (STR_KINDS.has(t.k) || BIN_KINDS.has(t.k))) return `${t.k}(${t.len})`;
  if ((t.k === 'datetimeoffset' || t.k === 'datetime2' || t.k === 'time') && t.s !== undefined && t.s !== 7) return `${t.k}(${t.s})`;
  return t.k;
}
/** bytes a value of this type is expected to take, for page arithmetic */
export function typeBytes(t) {
  switch (t.k) {
    case 'bit': case 'tinyint': return 1; case 'smallint': return 2; case 'int': case 'real': case 'date': return 4;
    case 'bigint': case 'float': case 'datetime': return 8; case 'uniqueidentifier': case 'datetimeoffset': return 16; case 'datetime2': return 8; case 'decimal': return 9;
    case 'binary': return Number(t.len) || 1;
    case 'char': return Number(t.len) || 1; case 'nchar': return 2 * (Number(t.len) || 1);
    case 'varchar': case 'varbinary': return t.len === 'max' ? 120 : Math.min(Number(t.len) || 30, 120) / 2 + 2;
    case 'nvarchar': return t.len === 'max' ? 240 : Math.min(Number(t.len) || 30, 120) + 2;
    default: return 8;
  }
}

// ---------- temporal ----------
const pad = (n, w) => String(n).padStart(w, '0');
export class DT {
  /** @param {number} sec epoch seconds @param {number} frac 100ns ticks 0..9999999 @param {number} off minutes @param {string} kind @param {number} [scale] */
  constructor(sec, frac, off, kind, scale = 7) { this.sec = sec; this.frac = frac; this.off = off; this.kind = kind; this.scale = scale; }
  /** UTC ISO with 7 digits */
  iso() { const d = new Date(this.sec * 1000); return d.toISOString().slice(0, 19) + '.' + pad(this.frac, 7) + 'Z'; }
  /** SSMS display */
  toString() {
    const d = new Date((this.sec + (this.kind === 'datetimeoffset' ? this.off * 60 : 0)) * 1000);
    const ds = `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
    if (this.kind === 'date') return ds;
    const sc = this.scale, f = sc > 0 ? '.' + pad(this.frac, 7).slice(0, sc) : '';
    const ts = `${pad(d.getUTCHours(), 2)}:${pad(d.getUTCMinutes(), 2)}:${pad(d.getUTCSeconds(), 2)}${f}`;
    if (this.kind === 'time') return ts;
    if (this.kind === 'datetimeoffset') { const o = this.off, a = Math.abs(o); return `${ds} ${ts} ${o < 0 ? '-' : '+'}${pad(Math.floor(a / 60), 2)}:${pad(a % 60, 2)}`; }
    return `${ds} ${ts}`;
  }
  /** ISO 8601 as the JSON-ish style 126/127 */
  toIso(z) { const s = this.toString().replace(' ', 'T'); return this.kind === 'datetimeoffset' ? s.replace(/ ([+-]\d\d:\d\d)$/, z ? 'Z' : '$1') : s; }
  /** local-time epoch seconds */
  local() { return this.sec + (this.kind === 'datetimeoffset' ? this.off * 60 : 0); }
}
/** @param {string} s @param {string} [kind] @param {number} [scale] @returns {DT|null} */
export function parseDT(s, kind = 'datetimeoffset', scale = 7) {
  const str = s.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,7}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i.exec(str);
  if (!m) { const m2 = /^(\d{4})(\d{2})(\d{2})$/.exec(str); if (!m2) return null; m = [str, m2[1], m2[2], m2[3]]; }
  const [y, mo, d, h = '0', mi = '0', se = '0', fr = '', tz] = m.slice(1);
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59 || +se > 59) return null;
  let off = 0;
  if (tz && !/^z$/i.test(tz)) { const z = /^([+-])(\d{2}):?(\d{2})?$/.exec(tz); if (z) off = (z[1] === '-' ? -1 : 1) * (+z[2] * 60 + +(z[3] || 0)); }
  const sec = Date.UTC(+y, +mo - 1, +d, +h, +mi, +se) / 1000 - off * 60;
  if (Number.isNaN(sec)) return null;
  const dt = new DT(sec, +(fr + '0000000').slice(0, 7), kind === 'datetimeoffset' ? off : 0, kind, scale);
  if (kind !== 'datetimeoffset' && off) { dt.sec += off * 60; dt.sec -= off * 60; dt.sec = Date.UTC(+y, +mo - 1, +d, +h, +mi, +se) / 1000; }
  if (kind === 'date') { dt.frac = 0; dt.sec = Math.floor(dt.sec / 86400) * 86400; }
  return dt;
}
/** @param {DT} a @param {DT} b */
export const cmpDT = (a, b) => (a.sec - b.sec) || (a.frac - b.frac);
export const fmtOffset = (o) => `${o < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(o) / 60), 2)}:${pad(Math.abs(o) % 60, 2)}`;
/** @param {string} tz minutes offset of a zone name */
export function zoneOffset(tz) {
  const z = tz.trim();
  if (/^(utc|gmt|coordinated universal time)$/i.test(z)) return 0;
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(z); if (m) return (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]);
  // Documented simplification: zone names map to their standard offset (December), no daylight saving.
  const names = { 'eastern standard time': -300, 'central standard time': -360, 'mountain standard time': -420, 'pacific standard time': -480, 'central european standard time': 60, 'w. europe standard time': 60, 'gmt standard time': 0, 'india standard time': 330, 'tokyo standard time': 540 };
  const v = names[z.toLowerCase()];
  if (v === undefined) throw new SqlError(9818, `The time zone parameter '${tz}' provided to AT TIME ZONE clause is invalid.`);
  return v;
}

// ---------- conversion ----------
const trunc = (n) => (n < 0 ? Math.ceil(n) : Math.floor(n));
const RANGE = { tinyint: [0, 255], smallint: [-32768, 32767], int: [-2147483648, 2147483647], bigint: [-9223372036854775808, 9223372036854775807] };
/** @param {number} n @param {number} s */
export const roundTo = (n, s) => { const f = 10 ** s; const r = Math.round(Math.abs(n) * f + 1e-9) / f; return n < 0 ? -r : r; };
/** @param {*} v @param {T} [t] text form for a value of static type t */
export function toText(v, t, style) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'number') {
    if (t && t.k === 'decimal') return v.toFixed(t.s ?? 0);
    if (t && (t.k === 'float' || t.k === 'real')) return fmtFloat(v);
    if (Number.isInteger(v)) return String(v);
    return String(v);
  }
  if (v instanceof DT) {
    if (style === 126 || style === 127) return v.toIso(style === 127);
    if (style === 23 || style === 120 && false) return v.toString().slice(0, 10);
    if (style === 112) return v.toString().slice(0, 10).replace(/-/g, '');
    if (style === 120) return v.toString().slice(0, 19);
    if (style === 121) return v.toString().slice(0, 23);
    return v.toString();
  }
  if (v instanceof Bin) { if (style === 1) return v.toString(); if (style === 2) return v.hex(); return v.asText(); }
  return String(v);
}
const fmtFloat = (v) => { if (v === 0) return '0'; const a = Math.abs(v); if (a >= 1e15 || a < 1e-4) return v.toExponential(5).replace(/\.?0+e/, 'e').replace('e+', 'e+').replace(/e([+-])(\d)$/, 'e$10$2'); return String(+v.toPrecision(15)); };
/** @param {*} v @param {T} t @param {{try?:boolean,style?:number,src?:T}} [o] */
export function castTo(v, t, o = {}) {
  if (v === null || v === undefined) return null;
  const fail = (e) => { if (o.try) return null; throw e; };
  const src = o.src;
  const k = t.k;
  const srcName = src ? src.k : typeof v === 'string' ? 'varchar' : typeof v === 'number' ? 'int' : 'varchar';
  if (k in RANGE || k === 'bit') {
    let n;
    if (typeof v === 'number') n = v;
    else if (typeof v === 'string') {
      const s = v.trim();
      if (k === 'bit' && /^(true|false)$/i.test(s)) n = /^true$/i.test(s) ? 1 : 0;
      else if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) && (/^[+-]?\d+$/.test(s) || k === 'bit')) n = Number(s);
      else if (/^[+-]?\d+\.\d*$/.test(s) && k !== 'bit') return fail(new SqlError(245, `Conversion failed when converting the ${srcName} value '${v}' to data type ${k}.`));
      else return fail(new SqlError(245, `Conversion failed when converting the ${srcName} value '${v}' to data type ${k}.`));
    } else if (v instanceof Bin) n = parseInt(v.hex() || '0', 16);
    else if (v instanceof DT) return fail(new SqlError(529, `Explicit conversion from data type ${v.kind} to ${k} is not allowed.`));
    else n = Number(v);
    if (k === 'bit') return n === 0 ? 0 : 1;
    n = trunc(n);
    const [lo, hi] = RANGE[k];
    if (n < lo || n > hi) return fail(new SqlError(typeof v === 'string' ? 248 : 8115, typeof v === 'string' ? `The conversion of the ${srcName} value '${v}' overflowed an ${k} column.` : `Arithmetic overflow error converting ${src && src.k === 'decimal' ? 'numeric' : (src ? src.k : 'int')} to data type ${k}.`));
    return n;
  }
  if (k === 'decimal' || k === 'float' || k === 'real' || k === 'money') {
    let n;
    if (typeof v === 'number') n = v;
    else if (typeof v === 'string') { const s = v.trim(); if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return fail(new SqlError(8114, `Error converting data type ${srcName} to ${k === 'decimal' ? 'numeric' : k}.`)); n = Number(s); }
    else if (v instanceof DT) return fail(new SqlError(529, `Explicit conversion from data type ${v.kind} to ${k} is not allowed.`));
    else n = Number(v);
    if (k === 'decimal') {
      const r = roundTo(n, t.s ?? 0);
      if (Math.abs(r) >= 10 ** ((t.p ?? 18) - (t.s ?? 0))) return fail(new SqlError(8115, `Arithmetic overflow error converting ${srcName === 'varchar' ? 'varchar' : 'numeric'} to data type numeric.`));
      return r;
    }
    return n;
  }
  if (STR_KINDS.has(k)) {
    let s = toText(v, src, o.style);
    if (s === null) return null;
    if (typeof t.len === 'number' && s.length > t.len) s = s.slice(0, t.len);
    if ((k === 'char' || k === 'nchar') && typeof t.len === 'number') s = s.padEnd(t.len, ' ');
    return s;
  }
  if (k === 'uniqueidentifier') {
    const s = typeof v === 'string' ? v.trim() : v instanceof Bin ? hexGuid(v) : String(v);
    if (!/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(s.replace(/^\{|\}$/g, ''))) return fail(new SqlError(8169, `Conversion failed when converting from a character string to uniqueidentifier.`));
    const h = s.replace(/[{}-]/g, '').toUpperCase();
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  if (TIME_KINDS.has(k)) {
    if (v instanceof DT) {
      if (k === v.kind) { const d = new DT(v.sec, v.frac, v.off, k, t.s ?? v.scale); return d; }
      if (k === 'datetimeoffset') return new DT(v.sec, v.frac, 0, k, t.s ?? 7);
      const loc = v.local(); const d = new DT(loc, v.frac, 0, k, t.s ?? (k === 'datetime' ? 3 : 7));
      if (k === 'date') { d.frac = 0; d.sec = Math.floor(loc / 86400) * 86400; }
      return d;
    }
    if (typeof v === 'string') {
      const d = parseDT(v, k, t.s ?? (k === 'datetime' ? 3 : 7));
      if (!d) return fail(new SqlError(k === 'datetimeoffset' || k === 'datetime2' ? 241 : 241, k === 'datetimeoffset' ? 'Conversion failed when converting date and/or time from character string.' : 'Conversion failed when converting date and/or time from character string.'));
      return d;
    }
    return fail(new SqlError(529, `Explicit conversion from data type ${srcName} to ${k} is not allowed.`));
  }
  if (BIN_KINDS.has(k)) {
    let b;
    if (v instanceof Bin) b = v;
    else if (typeof v === 'string') b = o.style === 1 || o.style === 2 ? new Bin({ hex: v }) : new Bin({ text: v, wide: !!src && (src.k === 'nvarchar' || src.k === 'nchar') });
    else if (typeof v === 'number') { const x = new Uint8Array(4); new DataView(x.buffer).setInt32(0, v); b = new Bin({ bytes: x }); }
    else return fail(new SqlError(529, `Explicit conversion from data type ${srcName} to ${k} is not allowed.`));
    if (typeof t.len === 'number' && b.length > t.len) b = new Bin({ bytes: b.bytes.slice(0, t.len) });
    return b;
  }
  return v;
}
const hexGuid = (b) => { const h = b.hex().padEnd(32, '0'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };

/** Convert a fixture value to the column's runtime value. @param {*} v @param {T} t */
export function loadValue(v, t) {
  if (v === null || v === undefined) return null;
  const k = t.k;
  if (k === 'binary' || k === 'varbinary') {
    if (v instanceof Bin) return v;
    if (typeof v === 'string') return /^0x[0-9a-f]*$/i.test(v) ? new Bin({ hex: v }) : new Bin({ text: v });
    if (v && typeof v === 'object' && 'text' in v) return new Bin({ text: v.text });
    if (v && typeof v === 'object' && 'hex' in v) return new Bin({ hex: v.hex });
    return v;
  }
  if (TIME_KINDS.has(k)) { if (v instanceof DT) return v; const d = parseDT(String(v), k, t.s ?? 7); if (!d) throw new SqlError(241, `Conversion failed when converting date and/or time from character string: '${v}'`); d.off = 0; return d; }
  if (k === 'uniqueidentifier') return String(v).toUpperCase();
  if (k === 'bit' && typeof v === 'boolean') return v ? 1 : 0;
  return v;
}
/** value for the host: temporals as strings, Bin kept */
export function outValue(v) { return v instanceof DT ? v.toString() : v; }

// ---------- comparison ----------
const norm = (s) => s.replace(/ +$/, '').toLowerCase();
/** Total order for non-null values; null sorts lowest. Strings compare case-insensitively. */
export function compare(a, b) {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === 'string' && typeof b === 'string') { const x = norm(a), y = norm(b); return x < y ? -1 : x > y ? 1 : 0; }
  if (a instanceof DT) { const y = b instanceof DT ? b : typeof b === 'string' ? castTo(b, { k: a.kind, s: a.scale }) : null; if (!y) throw new SqlError(402, 'The data types are incompatible in the comparison.'); return Math.sign(cmpDT(a, y)); }
  if (b instanceof DT) return -compare(b, a);
  if (a instanceof Bin && b instanceof Bin) { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) if (a.bytes[i] !== b.bytes[i]) return a.bytes[i] < b.bytes[i] ? -1 : 1; return Math.sign(a.length - b.length); }
  if (typeof a === 'number' && typeof b === 'string') return compare(a, castTo(b, T.float));
  if (typeof a === 'string' && typeof b === 'number') return compare(castTo(a, T.float), b);
  const x = String(a), y = String(b); return x < y ? -1 : x > y ? 1 : 0;
}
/** SQL equality/ordering with NULL → null. @param {string} op */
export function cmpOp(op, a, b) {
  if (a === null || b === null || a === undefined || b === undefined) return null;
  const c = compare(a, b);
  switch (op) { case '=': return c === 0; case '<>': case '!=': return c !== 0; case '<': return c < 0; case '>': return c > 0; case '<=': case '!>': return c <= 0; case '>=': case '!<': return c >= 0; default: return null; }
}
/** hash key such that equal (compare===0) values share a key */
export function keyOf(v) {
  if (v === null || v === undefined) return '\u0000';
  if (typeof v === 'number') return 'n' + v;
  if (typeof v === 'string') return 's' + norm(v);
  if (v instanceof DT) return 't' + v.sec + '.' + v.frac;
  if (v instanceof Bin) return 'b' + v.hex();
  return 'o' + String(v);
}
/** @param {string} pattern @param {string|undefined} esc */
export function likeRegex(pattern, esc) {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (esc && c === esc && i + 1 < pattern.length) { re += pattern[++i].replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'); continue; }
    if (c === '%') re += '[\\s\\S]*'; else if (c === '_') re += '[\\s\\S]';
    else if (c === '[') { const j = pattern.indexOf(']', i + 1); if (j < 0) re += '\\['; else { let cls = pattern.slice(i + 1, j); let neg = ''; if (cls[0] === '^') { neg = '^'; cls = cls.slice(1); } re += '[' + neg + cls.replace(/[\\\]]/g, '\\$&') + ']'; i = j; } }
    else re += c.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
  }
  return new RegExp('^' + re + '$', 'is');
}

// @ts-check
import { SqlError, T, Bin, DT, castTo, toText, compare, roundTo, sha256, utf8, utf16le, typeBytes, isStr, isNum, isInt, isTime, mkType, fmtOffset, zoneOffset, parseDT } from './values.js';
import { jsonValue, jsonQuery, parseJson } from './json.js';

/**
 * Scalar function table. Each entry: ret(argTypes) → type, f(args, rt, argTypes) → value.
 * Arguments are evaluated before the call; unless `raw`, a NULL argument makes the result NULL.
 * @typedef {{ret:(ts:any[])=>any, f:(a:any[], rt:any, ts:any[])=>any, raw?:boolean}} Fn
 */
const wide = (t) => !!t && (t.k === 'nvarchar' || t.k === 'nchar');
const strT = (ts) => (ts.some(wide) ? T.nvarchar : T.varchar);
const first = (ts) => ts[0] || T.unk;
const s = (v) => (typeof v === 'string' ? v : toText(v) ?? '');
const pad2 = (n) => String(n).padStart(2, '0');
const DAY = 86400;

/** @param {DT|string|*} v @param {any} [t] */
export function asDT(v, kind = 'datetime2') {
  if (v instanceof DT) return v;
  if (typeof v === 'string') { const d = parseDT(v, kind, 7); if (!d) throw new SqlError(241, 'Conversion failed when converting date and/or time from character string.'); return d; }
  throw new SqlError(8116, 'Argument data type is invalid for argument of date function.');
}
const parts = (d) => { const x = new Date(d.local() * 1000); return { y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate(), h: x.getUTCHours(), mi: x.getUTCMinutes(), s: x.getUTCSeconds(), wd: x.getUTCDay() + 1, x }; };
const normPart = (p) => ({ yy: 'year', yyyy: 'year', qq: 'quarter', q: 'quarter', mm: 'month', m: 'month', dy: 'dayofyear', y: 'dayofyear', dd: 'day', d: 'day', wk: 'week', ww: 'week', dw: 'weekday', w: 'weekday', hh: 'hour', mi: 'minute', n: 'minute', ss: 'second', s: 'second', ms: 'millisecond', mcs: 'microsecond', ns: 'nanosecond', tz: 'tzoffset' }[p] || p);
const mk = (d, sec, frac) => new DT(sec, frac, d.off, d.kind, d.scale);
export function dateAdd(part, n, d) {
  part = normPart(part); n = Math.trunc(n);
  const unit = { second: 1, minute: 60, hour: 3600, day: DAY, week: 7 * DAY }[part];
  if (unit) return mk(d, d.sec + n * unit, d.frac);
  if (part === 'year' || part === 'month' || part === 'quarter') {
    const p = parts(d); const months = part === 'year' ? n * 12 : part === 'quarter' ? n * 3 : n;
    const tm = p.y * 12 + (p.mo - 1) + months; const y = Math.floor(tm / 12), mo = tm % 12;
    const dim = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    const local = Date.UTC(y, mo, Math.min(p.d, dim), p.h, p.mi, p.s) / 1000;
    return mk(d, local - (d.kind === 'datetimeoffset' ? d.off * 60 : 0), d.frac);
  }
  const ticks = { millisecond: 10000, microsecond: 10, nanosecond: 0.01 }[part];
  if (ticks === undefined) throw new SqlError(155, `'${part}' is not a recognized dateadd option.`);
  let t = d.frac + Math.round(n * ticks), sec = d.sec;
  const carry = Math.floor(t / 1e7); t -= carry * 1e7; sec += carry;
  return mk(d, sec, t);
}
export function dateDiff(part, a, b) {
  part = normPart(part);
  const la = a.local(), lb = b.local();
  const pa = parts(a), pb = parts(b);
  switch (part) {
    case 'year': return pb.y - pa.y;
    case 'quarter': return (pb.y - pa.y) * 4 + Math.floor((pb.mo - 1) / 3) - Math.floor((pa.mo - 1) / 3);
    case 'month': return (pb.y - pa.y) * 12 + pb.mo - pa.mo;
    case 'day': case 'dayofyear': return Math.floor(lb / DAY) - Math.floor(la / DAY);
    case 'week': return Math.floor((Math.floor(lb / DAY) - 3) / 7) - Math.floor((Math.floor(la / DAY) - 3) / 7);
    case 'hour': return Math.floor(lb / 3600) - Math.floor(la / 3600);
    case 'minute': return Math.floor(lb / 60) - Math.floor(la / 60);
    case 'second': return lb - la;
    case 'millisecond': return (lb - la) * 1000 + Math.floor(b.frac / 1e4) - Math.floor(a.frac / 1e4);
    case 'microsecond': return (lb - la) * 1e6 + Math.floor(b.frac / 10) - Math.floor(a.frac / 10);
    case 'nanosecond': return (lb - la) * 1e9 + (b.frac - a.frac) * 100;
    default: throw new SqlError(155, `'${part}' is not a recognized datediff option.`);
  }
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function datePart(part, d) {
  part = normPart(part); const p = parts(d);
  switch (part) {
    case 'year': return p.y; case 'month': return p.mo; case 'day': return p.d; case 'hour': return p.h; case 'minute': return p.mi; case 'second': return p.s;
    case 'quarter': return Math.floor((p.mo - 1) / 3) + 1; case 'weekday': return p.wd;
    case 'dayofyear': return Math.floor((Date.UTC(p.y, p.mo - 1, p.d) - Date.UTC(p.y, 0, 1)) / 86400000) + 1;
    case 'week': { const doy = Math.floor((Date.UTC(p.y, p.mo - 1, p.d) - Date.UTC(p.y, 0, 1)) / 86400000); const jan1 = new Date(Date.UTC(p.y, 0, 1)).getUTCDay(); return Math.floor((doy + jan1) / 7) + 1; }
    case 'millisecond': return Math.floor(d.frac / 1e4); case 'microsecond': return Math.floor(d.frac / 10); case 'nanosecond': return (d.frac % 10) * 100 + Math.floor(d.frac / 10) * 1000 - Math.floor(d.frac / 10) * 1000 + (d.frac % 10) * 0;
    case 'tzoffset': return d.off;
    default: throw new SqlError(155, `'${part}' is not a recognized datepart option.`);
  }
}
export function dateTrunc(part, d) {
  part = normPart(part); const p = parts(d);
  const off = d.kind === 'datetimeoffset' ? d.off * 60 : 0;
  const L = (y, mo, dd, h = 0, mi = 0, ss = 0) => new DT(Date.UTC(y, mo, dd, h, mi, ss) / 1000 - off, 0, d.off, d.kind, d.scale);
  switch (part) {
    case 'year': return L(p.y, 0, 1); case 'quarter': return L(p.y, Math.floor((p.mo - 1) / 3) * 3, 1); case 'month': return L(p.y, p.mo - 1, 1);
    case 'week': return L(p.y, p.mo - 1, p.d - (p.wd - 1)); case 'day': return L(p.y, p.mo - 1, p.d); case 'hour': return L(p.y, p.mo - 1, p.d, p.h);
    case 'minute': return L(p.y, p.mo - 1, p.d, p.h, p.mi); case 'second': return L(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
    case 'millisecond': return new DT(d.sec, Math.floor(d.frac / 1e4) * 1e4, d.off, d.kind, d.scale);
    default: throw new SqlError(155, `'${part}' is not a recognized datetrunc option.`);
  }
}
const numFmt = (n, dec) => { const r = roundTo(n, dec); const [i, f] = Math.abs(r).toFixed(dec).split('.'); return (r < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? '.' + f : ''); };
const num = (v) => (typeof v === 'number' ? v : Number(castTo(v, T.float)));
const mathT = (ts) => (isInt(first(ts)) || first(ts).k === 'decimal' ? first(ts) : T.float);

/** @type {Record<string,Fn>} */
export const FUNCS = {
  len: { ret: () => T.int, f: ([x]) => (x instanceof Bin ? x.length : s(x).replace(/ +$/, '').length) },
  datalength: { ret: () => T.int, f: ([x], rt, ts) => (typeof x === 'string' ? (wide(ts[0]) ? 2 : 1) * x.length : x instanceof Bin ? x.length : typeBytes(ts[0] || T.int)), raw: false },
  left: { ret: strT, f: ([x, n]) => { if (n < 0) throw new SqlError(536, 'Invalid length parameter passed to the left function.'); return s(x).slice(0, n); } },
  right: { ret: strT, f: ([x, n]) => { if (n < 0) throw new SqlError(536, 'Invalid length parameter passed to the right function.'); return n === 0 ? '' : s(x).slice(-n); } },
  substring: { ret: first, f: ([x, st, n]) => { if (n < 0) throw new SqlError(536, 'Invalid length parameter passed to the substring function.'); const str = s(x); const b = st - 1; if (b < 0) return str.slice(0, Math.max(0, n + b)); return str.substr(b, n); } },
  upper: { ret: first, f: ([x]) => s(x).toUpperCase() }, lower: { ret: first, f: ([x]) => s(x).toLowerCase() },
  ltrim: { ret: first, f: ([x]) => s(x).replace(/^ +/, '') }, rtrim: { ret: first, f: ([x]) => s(x).replace(/ +$/, '') }, trim: { ret: first, f: ([x]) => s(x).replace(/^[ ]+|[ ]+$/g, '') },
  replace: { ret: first, f: ([x, a, b]) => (s(a) === '' ? s(x) : s(x).split(s(a)).join(s(b))) },
  replicate: { ret: first, f: ([x, n]) => s(x).repeat(Math.max(0, n)) }, space: { ret: () => T.varchar, f: ([n]) => ' '.repeat(Math.max(0, n)) },
  reverse: { ret: first, f: ([x]) => [...s(x)].reverse().join('') },
  stuff: { ret: first, f: ([x, st, n, y]) => { const str = s(x); if (st < 1 || st > str.length) return null; return str.slice(0, st - 1) + s(y) + str.slice(st - 1 + n); } },
  charindex: { ret: () => T.int, f: ([a, b, st]) => s(b).toLowerCase().indexOf(s(a).toLowerCase(), st ? st - 1 : 0) + 1 },
  patindex: { ret: () => T.int, f: ([p, x]) => { const m = new RegExp(String(p).replace(/[\\^$.*+?()|{}/]/g, '\\$&').replace(/%/g, '[\\s\\S]*').replace(/_/g, '[\\s\\S]'), 'i').exec(s(x)); return m ? m.index + 1 : 0; } },
  concat: { ret: (ts) => (ts.some(wide) ? T.nvarchar : T.varchar), raw: true, f: (a, rt, ts) => a.map((x, i) => (x === null ? '' : toText(x, ts[i]))).join('') },
  concat_ws: { ret: (ts) => strT(ts), raw: true, f: ([sep, ...a], rt, ts) => a.filter((x) => x !== null).map((x) => toText(x)).join(s(sep)) },
  format: { ret: () => T.nvarchar, f: ([x, f]) => { if (typeof x === 'number') { const m = /^[Nn](\d*)$/.exec(f); if (m) return numFmt(x, m[1] === '' ? 2 : +m[1]); const m2 = /^0\.(0+)$/.exec(f); if (m2) return x.toFixed(m2[1].length); if (/^0+$/.test(f)) return String(Math.round(x)).padStart(f.length, '0'); const m3 = /^[Ff](\d*)$/.exec(f); if (m3) return x.toFixed(m3[1] === '' ? 2 : +m3[1]); } if (x instanceof DT) { return String(f).replace(/yyyy/g, String(parts(x).y)).replace(/MM/g, pad2(parts(x).mo)).replace(/dd/g, pad2(parts(x).d)).replace(/HH/g, pad2(parts(x).h)).replace(/mm/g, pad2(parts(x).mi)).replace(/ss/g, pad2(parts(x).s)); } return toText(x); } },
  str: { ret: () => T.varchar, f: ([x, len = 10, dec = 0]) => { const r = roundTo(num(x), dec).toFixed(dec); return r.length > len ? '*'.repeat(len) : r.padStart(len, ' '); } },
  char: { ret: () => T.varchar, f: ([n]) => String.fromCharCode(n) }, nchar: { ret: () => T.nvarchar, f: ([n]) => String.fromCharCode(n) },
  ascii: { ret: () => T.int, f: ([x]) => s(x).charCodeAt(0) }, unicode: { ret: () => T.int, f: ([x]) => s(x).codePointAt(0) },
  quotename: { ret: () => T.nvarchar, f: ([x]) => `[${s(x).replace(/]/g, ']]')}]` },
  isnumeric: { ret: () => T.int, f: ([x]) => (typeof x === 'number' || /^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*$/i.test(s(x)) ? 1 : 0) },
  isdate: { ret: () => T.int, f: ([x]) => (x instanceof DT || (typeof x === 'string' && parseDT(x, 'datetime2') ? 1 : 0) ? 1 : 0) },
  abs: { ret: first, f: ([x]) => Math.abs(x) }, sign: { ret: first, f: ([x]) => Math.sign(x) },
  round: { ret: first, f: ([x, n, tr]) => (tr ? (n >= 0 ? Math.trunc(x * 10 ** n) / 10 ** n : Math.trunc(x / 10 ** -n) * 10 ** -n) : n >= 0 ? roundTo(x, n) : roundTo(x / 10 ** -n, 0) * 10 ** -n) },
  floor: { ret: first, f: ([x]) => Math.floor(x) }, ceiling: { ret: first, f: ([x]) => Math.ceil(x) },
  power: { ret: (ts) => (isInt(first(ts)) ? first(ts) : T.float), f: ([x, y]) => x ** y }, sqrt: { ret: () => T.float, f: ([x]) => { if (x < 0) throw new SqlError(3623, 'An invalid floating point operation occurred.'); return Math.sqrt(x); } },
  square: { ret: mathT, f: ([x]) => x * x }, exp: { ret: () => T.float, f: ([x]) => Math.exp(x) }, pi: { ret: () => T.float, f: () => Math.PI },
  log: { ret: () => T.float, f: ([x, b]) => { if (x <= 0) throw new SqlError(3623, 'An invalid floating point operation occurred.'); return b ? Math.log(x) / Math.log(b) : Math.log(x); } }, log10: { ret: () => T.float, f: ([x]) => Math.log10(x) },
  greatest: { ret: first, f: (a) => a.reduce((m, x) => (compare(x, m) > 0 ? x : m)) }, least: { ret: first, f: (a) => a.reduce((m, x) => (compare(x, m) < 0 ? x : m)) },
  json_value: { ret: () => ({ k: 'nvarchar', len: 4000 }), f: ([j, p]) => jsonValue(s(j), s(p)) },
  json_query: { ret: () => T.nvarchar, f: ([j, p]) => jsonQuery(s(j), s(p === undefined ? '$' : p)) },
  isjson: { ret: () => T.int, f: ([j]) => (parseJson(s(j)).ok && /^\s*[[{]/.test(s(j)) ? 1 : 0) },
  json_array: { ret: () => T.nvarchar, raw: true, f: (a) => JSON.stringify(a.map((x) => (x instanceof DT ? x.toString() : x))) },
  dateadd: { ret: (ts) => (isTime(ts[2]) ? ts[2] : T.dt2), f: ([p, n, d]) => dateAdd(p, n, asDT(d)) },
  datediff: { ret: () => T.int, f: ([p, a, b]) => { const r = dateDiff(p, asDT(a), asDT(b)); if (Math.abs(r) > 2147483647) throw new SqlError(535, `The datediff function resulted in an overflow. The number of dateparts separating two date/time instances is too large. Try to use datediff with a less precise datepart.`); return r; } },
  datediff_big: { ret: () => T.bigint, f: ([p, a, b]) => dateDiff(p, asDT(a), asDT(b)) },
  datepart: { ret: () => T.int, f: ([p, d]) => datePart(p, asDT(d)) },
  datename: { ret: () => T.nvarchar, f: ([p, d]) => { const dd = asDT(d), pp = normPart(p); if (pp === 'weekday') return DAYS[parts(dd).wd - 1]; if (pp === 'month') return MONTHS[parts(dd).mo - 1]; return String(datePart(p, dd)); } },
  datetrunc: { ret: (ts) => (isTime(ts[1]) ? ts[1] : T.dt2), f: ([p, d]) => dateTrunc(p, asDT(d)) },
  year: { ret: () => T.int, f: ([d]) => datePart('year', asDT(d)) }, month: { ret: () => T.int, f: ([d]) => datePart('month', asDT(d)) }, day: { ret: () => T.int, f: ([d]) => datePart('day', asDT(d)) },
  eomonth: { ret: () => T.date, f: ([d, m = 0]) => { const x = dateAdd('month', m, asDT(d)); const p = parts(x); return new DT(Date.UTC(p.y, p.mo, 0) / 1000, 0, 0, 'date'); } },
  switchoffset: { ret: () => T.dto, f: ([d, tz]) => { const x = asDT(d, 'datetimeoffset'); if (x.kind !== 'datetimeoffset') throw new SqlError(8116, 'Argument data type is invalid for argument 1 of switchoffset function.'); return new DT(x.sec, x.frac, typeof tz === 'number' ? tz : zoneOffset(s(tz)), 'datetimeoffset', x.scale); } },
  todatetimeoffset: { ret: () => T.dto, f: ([d, tz]) => { const x = asDT(d); const off = typeof tz === 'number' ? tz : zoneOffset(s(tz)); const local = x.kind === 'datetimeoffset' ? x.local() : x.sec; return new DT(local - off * 60, x.frac, off, 'datetimeoffset', x.scale); } },
  sysutcdatetime: { ret: () => T.dt2, f: (a, rt) => rt.now('datetime2') },
  sysdatetime: { ret: () => T.dt2, f: (a, rt) => rt.now('datetime2') },
  sysdatetimeoffset: { ret: () => T.dto, f: (a, rt) => rt.now('datetimeoffset') },
  getutcdate: { ret: () => T.dt, f: (a, rt) => rt.now('datetime') }, getdate: { ret: () => T.dt, f: (a, rt) => rt.now('datetime') }, current_timestamp: { ret: () => T.dt, f: (a, rt) => rt.now('datetime') },
  hashbytes: { ret: () => ({ k: 'varbinary', len: 8000 }), f: ([alg, x], rt, ts) => { if (!/^sha2_256$/i.test(s(alg))) throw new SqlError(10314, `Unsupported hash algorithm '${s(alg)}' in this engine (only SHA2_256).`); const b = x instanceof Bin ? x.bytes : wide(ts[1]) ? utf16le(s(x)) : utf8(s(x)); return new Bin({ bytes: sha256(b) }); } },
  newid: { ret: () => T.guid, f: (a, rt) => rt.newid(), raw: true },
  db_name: { ret: () => T.nvarchar, f: (a, rt) => rt.db.name, raw: true },
  suser_sname: { ret: () => T.nvarchar, f: (a, rt) => rt.session.login, raw: true }, suser_name: { ret: () => T.nvarchar, f: (a, rt) => rt.session.login, raw: true }, original_login: { ret: () => T.nvarchar, f: (a, rt) => rt.session.login, raw: true },
  current_user: { ret: () => T.nvarchar, f: () => 'dbo', raw: true }, user: { ret: () => T.nvarchar, f: () => 'dbo', raw: true }, session_user: { ret: () => T.nvarchar, f: () => 'dbo', raw: true }, user_name: { ret: () => T.nvarchar, f: () => 'dbo', raw: true },
  host_name: { ret: () => T.nvarchar, f: (a, rt) => rt.session.host, raw: true }, app_name: { ret: () => T.nvarchar, f: (a, rt) => rt.session.program, raw: true },
  object_id: { ret: () => T.int, f: ([n], rt) => rt.db.objectId(s(n), rt.session) },
  object_name: { ret: () => T.nvarchar, f: ([i], rt) => rt.db.objectName(i, rt.session) },
  schema_name: { ret: () => T.nvarchar, f: ([i], rt) => rt.db.schemaName(i) },
  schema_id: { ret: () => T.int, f: ([n], rt) => rt.db.schemaId(s(n)) },
  type_name: { ret: () => T.nvarchar, f: ([i], rt) => rt.db.typeName(i) },
  error_number: { ret: () => T.int, f: (a, rt) => rt.frame.err?.number ?? null, raw: true }, error_message: { ret: () => T.nvarchar, f: (a, rt) => rt.frame.err?.message ?? null, raw: true },
  error_severity: { ret: () => T.int, f: (a, rt) => rt.frame.err?.level ?? null, raw: true }, error_state: { ret: () => T.int, f: (a, rt) => rt.frame.err?.state ?? null, raw: true }, error_line: { ret: () => T.int, f: (a, rt) => rt.frame.err?.line ?? null, raw: true },
  xact_state: { ret: () => T.int, f: (a, rt) => (rt.session.tran ? 1 : 0), raw: true },
};
export const AGG_NAMES = new Set(['count', 'count_big', 'sum', 'avg', 'min', 'max', 'stdev', 'stdevp', 'var', 'varp', 'string_agg']);
export const WIN_ONLY = new Set(['row_number', 'rank', 'dense_rank', 'ntile', 'lag', 'lead', 'first_value', 'last_value', 'percentile_cont', 'percentile_disc', 'cume_dist', 'percent_rank']);
export { fmtOffset, mkType, isStr, isNum };

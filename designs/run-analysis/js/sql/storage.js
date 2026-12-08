// @ts-check
import { loadValue, keyOf, TIME_KINDS, BIN_KINDS, mkType, typeBytes, SqlError } from './values.js';

/**
 * Row storage with copy-on-write tables and row versions.
 * A table's `rows` array holds entries: a plain array (a committed row nobody has touched) or a Rec (a row some transaction has written).
 * Fixture rows are converted lazily, once, and the converted array is shared by every database built from the same fixture array.
 */
export class Rec {
  /** @param {any[]|null} cur @param {{seq:number,data:any[]|null}[]} hist @param {number} writer */
  constructor(cur, hist, writer) { this.cur = cur; this.hist = hist; this.writer = writer; /** @type {{sp:number,prev:any[]|null}[]} */ this.undo = []; }
  clone() { const r = new Rec(this.cur, this.hist.slice(), this.writer); r.undo = this.undo.slice(); return r; }
  committed() { return this.hist.length ? this.hist[this.hist.length - 1].data : null; }
}

const CONVERTED = new WeakMap();
const needsLoad = (t) => TIME_KINDS.has(t.k) || BIN_KINDS.has(t.k) || t.k === 'uniqueidentifier' || t.k === 'bit';

/** copy a row keeping lazy cells lazy @param {any[]} src @param {number} extra */
export function copyRow(src, extra = 0) {
  if (!src.lz) { const out = src.slice(); if (extra) out.length += extra; return out; }
  const out = new Array(src.length + extra); const lz = [];
  for (let i = 0; i < src.length; i++) {
    const d = Object.getOwnPropertyDescriptor(src, i);
    if (d && d.get) { lz.push(i); Object.defineProperty(out, i, { configurable: true, enumerable: true, get() { const v = src[i]; Object.defineProperty(out, i, { value: v, writable: true, configurable: true, enumerable: true }); return v; } }); }
    else out[i] = src[i];
  }
  if (lz.length) out.lz = lz;
  return out;
}
/** concatenate two rows keeping lazy cells lazy */
export function concatRows(a, b) {
  if (!a.lz && !b.lz) return a.concat(b);
  const out = copyRow(a, b.length);
  const off = a.length;
  for (let i = 0; i < b.length; i++) {
    const d = Object.getOwnPropertyDescriptor(b, i);
    if (d && d.get) { Object.defineProperty(out, off + i, { configurable: true, enumerable: true, get() { const v = b[i]; Object.defineProperty(out, off + i, { value: v, writable: true, configurable: true, enumerable: true }); return v; } }); out.lz = out.lz || []; }
    else out[off + i] = b[i];
  }
  return out;
}

/** @param {any[]} src raw fixture rows @param {{name:string,t:any}[]} cols */
export function convertRows(src, cols) {
  let done = CONVERTED.get(src);
  if (done && done.cols === cols.map((c) => c.name).join('|')) return done.rows;
  const need = cols.map((c) => needsLoad(c.t));
  const out = new Array(src.length);
  for (let r = 0; r < src.length; r++) {
    const obj = src[r]; const row = new Array(cols.length); let lz = null;
    for (let i = 0; i < cols.length; i++) {
      let v = obj[cols[i].name];
      if (typeof v === 'function') {
        const fn = v; const t = cols[i].t; (lz || (lz = [])).push(i);
        Object.defineProperty(row, i, { configurable: true, enumerable: true, get() { let x = fn(); x = x === undefined ? null : need[i] ? loadValue(x, t) : x; Object.defineProperty(row, i, { value: x, writable: true, configurable: true, enumerable: true }); return x; } });
        continue;
      }
      row[i] = v === undefined || v === null ? null : need[i] ? loadValue(v, cols[i].t) : v;
    }
    if (lz) row.lz = lz;
    out[r] = row;
  }
  CONVERTED.set(src, { cols: cols.map((c) => c.name).join('|'), rows: out });
  return out;
}

/** @typedef {{name:string,t:any,nullable:boolean,identity?:boolean,seed?:number,inc?:number,hidden?:boolean,def?:any}} Col */
export class Table {
  /** @param {{key:string,schema:string,name:string,cols:Col[],pk:number[],indexes?:any[],fks?:any[],temp?:boolean,owner?:number,id:number,type?:string,created?:string,pkName?:string}} info @param {any[]|null} src */
  constructor(info, src) {
    Object.assign(this, info);
    /** @type {any[]|null} */ this.src = src; /** @type {any[]|null} */ this.rows = null; this.cow = false;
    /** @type {Map<string,any>|null} */ this.pkIdx = null; this.nextId = info.cols.some((c) => c.identity) ? 1 : 0;
    this.rowBytes = info.cols.reduce((n, c) => n + typeBytes(c.t), 8);
  }
  /** @returns {any[]} */
  getRows() { if (!this.rows) { this.rows = this.src ? convertRows(this.src, this.cols) : []; this.cow = true; } return this.rows; }
  count() { return this.rows ? this.rows.length : this.src ? this.src.length : 0; }
  /** a handle on the same rows; both sides copy before they write */
  fork() {
    const t = Object.create(Table.prototype); Object.assign(t, this);
    this.cow = true; t.cow = true; t.pkIdx = null;
    if (this.rows === null && this.src) { /* still lazy: shares src */ }
    return t;
  }
  /** make the rows writable */
  own() {
    const rows = this.getRows();
    if (this.cow) { this.rows = rows.map((e) => (e instanceof Rec ? e.clone() : e)); this.cow = false; this.pkIdx = null; }
    return /** @type {any[]} */ (this.rows);
  }
  /** key of a row by primary key, or null when the table has none */
  pkKey(data) { if (!this.pk.length) return null; let s = ''; for (const i of this.pk) s += keyOf(data[i]) + '\u0001'; return s; }
  pkIndex() {
    if (this.pkIdx) return this.pkIdx;
    const m = new Map();
    if (this.pk.length) { const rows = this.getRows(); for (let i = 0; i < rows.length; i++) { const e = rows[i]; const d = e instanceof Rec ? (e.cur || e.committed()) : e; if (d) m.set(this.pkKey(d), i); } }
    this.pkIdx = m; return m;
  }
  /** lock resource name of a row */
  resource(data) {
    if (!this.pk.length) return null;
    return `KEY: ${this.key} (${this.pk.map((i) => `${this.cols[i].name} = ${fmtLit(data[i])}`).join(', ')})`;
  }
}
const fmtLit = (v) => (typeof v === 'string' ? `'${v}'` : v === null ? 'NULL' : String(v));

/** visibility of an entry: {mode:'dirty'|'committed'|'snapshot', tid, seq} */
export function visible(e, vis) {
  if (!(e instanceof Rec)) return e;
  switch (vis.mode) {
    case 'dirty': return e.cur;
    case 'snapshot': { if (e.writer === vis.tid) return e.cur; for (let i = e.hist.length - 1; i >= 0; i--) if (e.hist[i].seq <= vis.seq) return e.hist[i].data; return null; }
    default: return e.writer && e.writer !== vis.tid ? e.committed() : e.cur;
  }
}

/** column info from an objects.json column @param {*} c @returns {Col} */
export function colFromObject(c) {
  const len = c.length === 'max' ? 'max' : c.length;
  const t = mkType(c.type, len, c.scale);
  if (c.precision && c.type === 'decimal') { t.p = c.precision; t.s = c.scale; }
  return { name: c.name, t, nullable: c.nullable !== false, identity: !!c.identity };
}
export { SqlError };

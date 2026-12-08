// @ts-check
import { SqlError, DT, T, parseDT, sha256, utf8, typeName, mkType } from './values.js';
import { Table, Rec, colFromObject, convertRows } from './storage.js';
import { virtualViews, TYPE_NAMES } from './catalog.js';
import { setDbName, tableRef } from './dml.js';
import { runRequest, executeBatch } from './exec.js';
export { Bin } from './values.js';

const lc = (s) => s.toLowerCase();
const OBJECT_BASE = 1000003;

class Session {
  /** @param {number} spid @param {{login?:string,program?:string,host?:string}} o @param {string} now */
  constructor(spid, o, now) {
    this.spid = spid; this.login = o.login || 'sa'; this.program = o.program || ''; this.host = o.host || '';
    this.status = 'sleeping'; this.isolation = 'READ COMMITTED';
    /** @type {any} */ this.tran = null; /** @type {any} */ this.req = null;
    /** @type {Map<string,Table>} */ this.temps = new Map();
    this.options = { nocount: false, statsIO: false, statsTime: false, xactAbort: false, lockTimeout: -1 };
    this.lastBatch = now; this.connectedAt = now; this.rowcount = 0; this.lastError = 0;
  }
}

export class Database {
  /** @param {any} opts @param {Database|null} from */
  constructor(opts, from) {
    this.opts = opts; this.name = opts.name || 'sfx-identity'; this.engine = opts.engine || {};
    this.clock = opts.clock || (() => '2026-01-01T00:00:00.0000000Z');
    setDbName(this.name);
    this.userFunctions = new Map(Object.entries(opts.functions || {}).map(([k, v]) => [lc(k), v]));
    this.procDefs = new Map(Object.entries(opts.procedures || {}).map(([k, v]) => [lc(k), v]));
    this.progCache = from ? from.progCache : new Map();
    /** @type {Map<string,Table>} */ this.tables = new Map(); this.globalTemps = new Map();
    /** @type {Map<number,Session>} */ this.sessionMap = new Map();
    /** @type {Map<string,{spid:number,mode:string}[]>} */ this.lockTable = new Map();
    this.seq = 0; this.nextTid = 1; this.nextSpid = 51; this.guid = 0; this.objSeq = 0; this.pending = []; this.lockEvent = false;
    if (from) return;
    this.metas = []; this.byName = new Map(); this.schemas = new Set();
    const rowsBy = new Map(Object.entries(opts.rows || {}).map(([k, v]) => [lc(k), v]));
    (opts.objects || []).forEach((o, i) => {
      const id = OBJECT_BASE + i * 16; this.schemas.add(o.schema);
      const key = `${o.schema}.${o.name}`;
      if (o.type === 'table') {
        const cols = o.columns.map(colFromObject);
        const pkIx = (o.indexes || []).find((x) => x.primary);
        const pk = pkIx ? pkIx.keys.map((k) => cols.findIndex((c) => lc(c.name) === lc(String(k).replace(/\s+(ASC|DESC)$/i, '')))) : [];
        const t = new Table({ key, schema: o.schema, name: o.name, cols, pk, indexes: o.indexes || [], fks: o.foreignKeys || [], foreignKeys: o.foreignKeys || [], id, type: 'table', created: o.created, modified: o.modified, pkName: pkIx ? pkIx.name : undefined }, rowsBy.get(lc(key)) || null);
        this.tables.set(lc(key), t); this.byName.set(lc(key), t);
        const cur = cols.find((c) => c.identity); if (cur) { const s = (o.identity && o.identity.seed) || 1; t.nextId = Math.max(1, (rowsBy.get(lc(key)) || []).length + s); }
      } else { const m = { ...o, id, key }; this.metas.push(m); this.byName.set(lc(key), m); }
    });
    this.objCount = (opts.objects || []).length; this.objSeq = 0;
    for (const sc of ['dbo', 'sys', 'INFORMATION_SCHEMA']) this.schemas.add(sc);
    this.guid = 0;
  }
  // ---------- identity ----------
  nextObjectId() { return 2000000 + ++this.objSeq * 16; }
  clockIso() { return this.clock(); }
  /** @param {string} kind */
  now(kind) {
    const d = parseDT(this.clock(), kind === 'datetimeoffset' ? 'datetimeoffset' : kind, kind === 'datetime' ? 3 : 7) || parseDT('2026-01-01T00:00:00Z', kind);
    if (kind === 'datetime') d.frac = Math.floor(d.frac / 1e4) * 1e4;
    return /** @type {DT} */ (d);
  }
  nowMs() { const d = this.now('datetime2'); return d.sec * 1000 + Math.floor(d.frac / 1e4); }
  newid() {
    const h = sha256(utf8(`${this.name}:${++this.guid}`)); const x = [...h.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${x.slice(0, 8)}-${x.slice(8, 12)}-4${x.slice(13, 16)}-8${x.slice(17, 20)}-${x.slice(20, 32)}`.toUpperCase();
  }
  // ---------- names ----------
  schemaNames() { return [...this.schemas]; }
  schemaId(n) { const i = [...this.schemas].findIndex((s) => lc(s) === lc(String(n))); return i < 0 ? null : i + 1; }
  schemaName(id) { return [...this.schemas][id - 1] ?? null; }
  typeName(id) { return TYPE_NAMES[id] ?? null; }
  catalogList(session) {
    const out = [];
    for (const m of this.metas) out.push(m);
    for (const t of this.tables.values()) out.push(t);
    out.sort((a, b) => a.id - b.id);
    return out;
  }
  findObject(name, session) {
    const p = name.split('.'); const nm = p[p.length - 1]; const sc = p.length >= 2 ? p[p.length - 2] : 'dbo';
    const key = lc(`${sc}.${nm}`); const t = this.tables.get(key) || this.byName.get(key); if (t) return t;
    if (nm.startsWith('#') && session) return session.temps.get(lc(nm));
    return null;
  }
  objectId(name, session) { const o = this.findObject(name.replace(/[[\]]/g, ''), session); return o ? o.id : null; }
  objectName(id) { const o = [...this.tables.values(), ...this.metas].find((x) => x.id === id); return o ? o.name : null; }
  rowCount(tbl) { return tbl.count(); }
  procBody(o) { const d = this.procDefs.get(lc(`${o.schema}.${o.name}`)); return d ? d.body : null; }
  knownFunction(name) { const m = this.byName.get(name); return m && m.type === 'scalar-function' ? { ret: T.unk } : null; }
  /** @param {string[]} parts @param {Session} s */
  findTable(parts, s) {
    const last = parts[parts.length - 1];
    if (last.startsWith('##')) return this.globalTemps.get(lc(last)) || null;
    if (last.startsWith('#')) return s.temps.get(lc(last)) || null;
    const sc = parts.length >= 2 ? parts[parts.length - 2] : 'dbo';
    return this.tables.get(lc(`${sc}.${last}`)) || null;
  }
  virtualTable(parts, rt) {
    const last = parts[parts.length - 1]; const sc = parts.length >= 2 ? lc(parts[parts.length - 2]) : '';
    if (sc !== 'sys' && sc !== 'information_schema') return null;
    const v = virtualViews(this, rt).get(`${sc}.${lc(last)}`);
    if (!v) throw new SqlError(208, `Invalid object name '${parts.slice(-2).join('.')}'.`);
    return v;
  }
  // ---------- sessions ----------
  open(o = {}) { const s = new Session(this.nextSpid++, o, this.clock()); this.sessionMap.set(s.spid, s); return { spid: s.spid }; }
  session(spid) { const s = this.sessionMap.get(spid); if (!s) throw new Error(`No such session ${spid}`); return s; }
  close(spid) {
    const s = this.sessionMap.get(spid); if (!s) return;
    if (s.req) { s.req = null; }
    if (s.tran) this.rollbackTran(s, s.tran, -1);
    this.releaseLocks(spid); s.temps.clear(); this.sessionMap.delete(spid); this.lockEvent = true;
    this.pending.push(...this.drain());
  }
  sessions() {
    return [...this.sessionMap.values()].map((s) => ({ spid: s.spid, login: s.login, program: s.program, host: s.host, status: s.status, openTran: s.tran ? s.tran.count : 0, isolation: s.isolation, waitingOn: s.req && s.req.waiting ? { spid: s.req.waiting.blockedBy, resource: s.req.waiting.resource, mode: s.req.waiting.mode, waitType: s.req.waiting.waitType, since: s.req.waiting.since } : undefined, lastBatch: s.lastBatch, connectedAt: s.connectedAt }));
  }
  // ---------- locks ----------
  conflict(spid, resource, mode) {
    const hs = this.lockTable.get(resource); if (!hs) return null;
    for (const h of hs) { if (h.spid === spid) continue; if (h.mode === 'X' || mode === 'X' || (h.mode === 'U' && mode === 'U')) return h; }
    return null;
  }
  holds(spid, resource, mode) { const hs = this.lockTable.get(resource); return !!hs && hs.some((h) => h.spid === spid && (h.mode === 'X' || h.mode === mode)); }
  acquire(s, resource, mode) {
    let hs = this.lockTable.get(resource); if (!hs) this.lockTable.set(resource, (hs = []));
    const m = mode === 'U' ? 'X' : mode;
    const mine = hs.find((h) => h.spid === s.spid); if (mine) { if (m === 'X') mine.mode = 'X'; return; }
    hs.push({ spid: s.spid, mode: m }); if (s.tran) s.tran.lockLog.push(resource);
  }
  releaseLocks(spid) { for (const [k, hs] of this.lockTable) { const rest = hs.filter((h) => h.spid !== spid); if (rest.length) { if (rest.length !== hs.length) this.lockTable.set(k, rest); } else this.lockTable.delete(k); } }
  releaseResource(spid, resource) { const hs = this.lockTable.get(resource); if (!hs) return; const rest = hs.filter((h) => h.spid !== spid); if (rest.length) this.lockTable.set(resource, rest); else this.lockTable.delete(resource); }
  ownerOf(tid) { for (const s of this.sessionMap.values()) if ((s.tran && s.tran.id === tid) || (s.implicit && s.implicit.id === tid)) return s.spid; return 0; }
  lockRows() {
    const out = [];
    for (const s of this.sessionMap.values()) {
      const seen = new Set();
      if (s.tran) for (const r of s.tran.tables) if (r.startsWith('p:') && !seen.has(r)) { seen.add(r); const t = this.tables.get(r.slice(2)); out.push({ spid: s.spid, resource: `OBJECT: ${t ? t.key : r.slice(2)}`, mode: 'IX', status: 'GRANT', entity: t ? t.id : 0 }); }
    }
    for (const [res, hs] of this.lockTable) for (const h of hs) out.push({ spid: h.spid, resource: res, mode: h.mode, status: 'GRANT', entity: 0 });
    for (const s of this.sessionMap.values()) if (s.req && s.req.waiting) out.push({ spid: s.spid, resource: s.req.waiting.resource, mode: s.req.waiting.mode, status: 'WAIT', entity: 0 });
    return out.sort((a, b) => a.spid - b.spid);
  }
  locks() { return this.lockRows().map(({ spid, resource, mode, status }) => ({ spid, resource, mode, status })); }
  // ---------- transactions ----------
  newTran(s, implicit) { return { id: this.nextTid++, startSeq: null, count: implicit ? 0 : 1, implicit, curSp: 0, savepoints: [], work: 0, tables: new Set(), ddl: [], lockLog: [], begin: this.clock(), name: null }; }
  /** @param {Table|undefined} t */
  resolveRef(s, ref) { const k = ref.slice(2); return ref[0] === 'p' ? this.tables.get(k) : ref[0] === 't' ? s.temps.get(k) : this.globalTemps.get(k); }
  commitTran(s, tran) {
    const seq = ++this.seq;
    for (const ref of tran.tables) {
      const t = this.resolveRef(s, ref); if (!t) continue; const rows = t.own();
      for (const e of rows) if (e instanceof Rec && e.writer === tran.id) { e.hist.push({ seq, data: e.cur }); e.writer = 0; e.undo = []; }
    }
    tran.tables.clear(); tran.ddl = [];
    this.releaseLocks(s.spid); s.tran = null; this.lockEvent = true;
  }
  /** roll back every change made at savepoint epoch >= spId (-1: everything) */
  rollbackTran(s, tran, spId) {
    for (const ref of [...tran.tables]) {
      const t = this.resolveRef(s, ref); if (!t) continue; const rows = t.own(); let dropped = false;
      for (const e of rows) if (e instanceof Rec && e.writer === tran.id) {
        while (e.undo.length && e.undo[e.undo.length - 1].sp >= spId) e.cur = e.undo.pop().prev;
        if (!e.undo.length) { e.writer = 0; e.cur = e.committed(); }
        if (e.cur === null && !e.hist.length) dropped = true;
      }
      if (dropped) t.pkIdx = null;
      if (spId < 0) tran.tables.delete(ref);
    }
    if (spId < 0) {
      for (let i = tran.ddl.length - 1; i >= 0; i--) { const d = tran.ddl[i]; const map = d.map === 'g' ? this.globalTemps : d.map === 't' ? s.temps : this.tables; if (d.op === 'create') map.delete(d.mkey); else map.set(d.mkey, d.table); }
      tran.ddl = []; this.releaseLocks(s.spid); s.tran = null; this.lockEvent = true;
    } else {
      for (const r of tran.lockLog.splice(tran.savepoints.find((p) => p.id === spId).lockN)) this.releaseResource(s.spid, r);
      tran.curSp++; this.lockEvent = true;
    }
  }
  // ---------- diagnostics ----------
  sessionRows() { return [...this.sessionMap.values()].map((s) => [s.spid, s.login, s.host, s.program, s.status, s.tran ? s.tran.count : 0, isoLevel(s.isolation), this.now('datetime2')]).map((r) => [...r, this.now('datetime2')]); }
  requestRows(rt) {
    const out = [];
    for (const s of this.sessionMap.values()) {
      const w = s.req && s.req.waiting; const cur = rt && rt.session === s;
      if (!w && !cur) continue;
      const since = w ? Date.parse(w.since) : 0;
      out.push([s.spid, 0, w ? 'suspended' : 'running', w ? w.command || 'UPDATE' : 'SELECT', w ? w.waitType : null, w ? Math.max(0, this.nowMs() - since) : 0, w ? w.resource : null, w ? w.blockedBy : 0, this.now('datetime2'), s.tran ? s.tran.count : 0, isoLevel(s.isolation), s.req ? s.req.sql : null]);
    }
    return out;
  }
  waitingRows() { return [...this.sessionMap.values()].filter((s) => s.req && s.req.waiting).map((s) => [s.spid, Math.max(0, this.nowMs() - Date.parse(s.req.waiting.since)), s.req.waiting.waitType, s.req.waiting.resource, s.req.waiting.blockedBy]); }
  tranRows() { return [...this.sessionMap.values()].filter((s) => s.tran).map((s) => ({ spid: s.spid, id: s.tran.id, name: s.tran.name || 'user_transaction', begin: this.now('datetime2') })); }
  whoRows(rt) { return [...this.sessionMap.values()].map((s) => [String(s.spid).padStart(3, ' '), s.status === 'suspended' ? 'SUSPENDED' : s.req ? 'RUNNABLE' : 'sleeping', s.login, s.host, s.req && s.req.waiting ? String(s.req.waiting.blockedBy) : '  .', this.name, s.req ? 'UPDATE' : 'AWAITING COMMAND', 0, 0, s.lastBatch, s.program]); }
  // ---------- execution ----------
  /**
   * Rows the API host's writer committed since the database was opened, as committed versions: a row new by its key is added, a row whose
   * key is held gets a newer version (an attempt that ended, a request answered). Sessions reading under a snapshot keep what they saw.
   * @param {string} key schema.table @param {any[]} src rows as the fixture keeps them @returns {number}
   */
  ingest(key, src) {
    const t = this.tables.get(lc(key));
    if (!t || !src.length) return 0;
    const conv = convertRows(src, t.cols);
    const rows = t.own(), idx = t.pkIndex();
    for (const d of conv) {
      const seq = ++this.seq, k = t.pkKey(d), i = k == null ? undefined : idx.get(k);
      if (i === undefined) { rows.push(new Rec(d, [{ seq, data: d }], 0)); if (k != null) idx.set(k, rows.length - 1); continue; }
      const e = rows[i];
      if (e instanceof Rec) { e.hist.push({ seq, data: d }); if (!e.writer) e.cur = d; } else rows[i] = new Rec(d, [{ seq: 0, data: e }, { seq, data: d }], 0);
    }
    return conv.length;
  }
  execute(spid, sql, o = {}) { return executeBatch(this, spid, sql, o); }
  tick() { const out = this.pending.splice(0); out.push(...this.drain()); return out; }
  cancel(spid) {
    const s = this.session(spid); const req = s.req;
    if (!req || !req.waiting) return { state: 'error', results: [], messages: [{ kind: 'error', text: 'There is no waiting request to cancel.', number: 0 }], rowsAffected: 0, tranCount: s.tran ? s.tran.count : 0, isolation: s.isolation, plans: [], stats: { elapsedMs: 0, logicalReads: {} } };
    req.out.messages.push({ kind: 'error', header: 'Msg 3617, Level 11, State 1, Line 0', text: 'Query was canceled by user.', number: 3617, level: 11, state: 1, line: req.waiting.line });
    s.req = null; s.status = 'sleeping';
    const ans = this.makeAnswer(s, req, 'canceled'); this.lockEvent = true; ans.released = this.drain(); return ans;
  }
  /** retry every waiting request in spid order; report the ones that completed */
  drain() {
    const done = [];
    for (let progress = true; progress;) {
      progress = false;
      for (const s of [...this.sessionMap.values()].sort((a, b) => a.spid - b.spid)) {
        if (!(s.req && s.req.waiting)) continue;
        const lt = s.options.lockTimeout;
        const timeout = lt >= 0 && this.nowMs() - Date.parse(s.req.waiting.since) > lt;
        const st = runRequest(this, s, { timeout });
        if (st !== 'waiting') { done.push({ spid: s.spid, answer: this.makeAnswer(s, s.req || s.lastReq, st) }); progress = true; break; }
      }
    }
    return done;
  }
  makeAnswer(s, req, state) {
    const out = req.out; const reads = {};
    let pages = 0;
    for (const [k, v] of out.reads) { const p = Math.max(1, Math.ceil((v.rows * v.rowBytes) / 8060)); reads[k] = p; pages += p; }
    const ans = { state, results: out.results, messages: out.messages, rowsAffected: out.rowsAffected, tranCount: s.tran ? s.tran.count : 0, isolation: s.isolation, plans: out.plans, stats: { elapsedMs: 1 + Math.floor(out.touched / 2500) + Math.floor(pages / 40), logicalReads: reads } };
    if (state === 'waiting') ans.waiting = req.waiting;
    if (req.extra && req.extra.length) ans.released = req.extra.splice(0);
    if (req.deadlock) ans.deadlock = req.deadlock;
    if (state !== 'waiting' && !out.results.length && !out.messages.length) out.messages.push({ kind: 'info', text: 'Commands completed successfully.' });
    return ans;
  }
  // ---------- clone ----------
  clone() {
    const d = new Database(this.opts, this);
    d.metas = this.metas; d.byName = this.byName; d.schemas = this.schemas; d.objCount = this.objCount;
    for (const [k, t] of this.tables) d.tables.set(k, t.fork());
    for (const [k, t] of this.globalTemps) d.globalTemps.set(k, t.fork());
    d.seq = this.seq; d.nextTid = this.nextTid; d.nextSpid = this.nextSpid; d.guid = this.guid; d.objSeq = this.objSeq;
    for (const [k, hs] of this.lockTable) d.lockTable.set(k, hs.map((h) => ({ ...h })));
    for (const s of this.sessionMap.values()) d.sessionMap.set(s.spid, cloneSession(s, d));
    d.pending = this.pending.slice();
    return d;
  }
}
const isoLevel = (n) => ({ 'READ UNCOMMITTED': 1, 'READ COMMITTED': 2, 'REPEATABLE READ': 3, SERIALIZABLE: 4, SNAPSHOT: 5 }[n] || 2);

function cloneSession(s, db) {
  const c = Object.assign(Object.create(Object.getPrototypeOf(s)), s);
  c.options = { ...s.options }; c.temps = new Map([...s.temps].map(([k, t]) => [k, t.fork()]));
  if (s.tran) c.tran = { ...s.tran, tables: new Set(s.tran.tables), savepoints: s.tran.savepoints.map((p) => ({ ...p })), lockLog: s.tran.lockLog.slice(), ddl: s.tran.ddl.map((d) => ({ ...d, table: d.table ? d.table.fork() : undefined })) };
  if (s.req) {
    const r = s.req;
    c.req = { ...r, frames: r.frames.map((f) => ({ ...f, vars: new Map([...f.vars].map(([k, v]) => [k, { ...v }])), handlers: f.handlers.slice(), err: f.err ? { ...f.err } : null })), out: { ...r.out, results: r.out.results.slice(), messages: r.out.messages.slice(), plans: r.out.plans.slice(), reads: new Map(r.out.reads) }, waiting: r.waiting ? { ...r.waiting } : null };
  }
  return c;
}

/** @param {{name?:string,objects?:any[],rows?:Record<string,any[]>,procedures?:Record<string,{body:string}>,functions?:Record<string,Function>,clock?:()=>string,engine?:any}} opts */
export function createDatabase(opts) { return new Database(opts, null); }
export { typeName, mkType, tableRef };
